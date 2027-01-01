import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { canMakeFinalDecision, canReviewStage1Or2, ROLE_LABELS } from '@/lib/constants';
import { consumeRateLimit } from '@/lib/security/rate-limit';
import { scheduleDiscordPromotionWebhook } from '@/lib/discord/webhook';
import { getPromotionRepository } from '@/lib/repository';
import { restoreAccountAccessAfterPromotionFailure } from '@/lib/account-access';

const correctionSchema = z.object({
  disciplineRecordNotes: z.string().trim().max(1500).optional().default(''),
  scoreDiscipline: z.number().min(0).max(5).int(),
  scoreReason: z.number().min(0).max(10).int(),
  scoreDutyHistory: z.number().min(0).max(10).int(),
  scoreAchievements: z.number().min(0).max(15).int(),
  scoreCommanderOpinion: z.number().min(0).max(10).int(),
  reason: z.string().trim().min(5, '점수 정정 사유를 5자 이상 입력하세요.').max(2000),
});

const correctableStatuses = [
  'STAGE1_SUBMITTED',
  'STAGE1_REVIEWING',
  'STAGE1_FAILED',
  'STAGE2_FAILED',
  'STAGE2_INTERVIEW_PENDING',
  'STAGE2_INTERVIEW_IN_PROGRESS',
  'STAGE2_REVIEW_PENDING',
  'FINAL_APPROVAL_PENDING',
  'APPROVED',
  'REJECTED',
] as const;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  }
  if (!canReviewStage1Or2(user.role)) {
    return NextResponse.json({ error: '점수 정정은 인사심의담당관 이상 심의 권한자만 할 수 있습니다.' }, { status: 403 });
  }

  const rate = await consumeRateLimit('AUTH_RATE_LIMITER', `score-correction:${user.id}`);
  if (!rate.allowed) {
    const status = rate.reason === 'limited' ? 429 : 503;
    return NextResponse.json(
      { error: rate.reason === 'limited' ? '요청이 너무 많습니다. 잠시 후 다시 시도하세요.' : '보안 요청 제한 기능을 사용할 수 없습니다. 관리자에게 문의하세요.' },
      { status, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = correctionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? '점수 정정 입력값을 확인하세요.' }, { status: 400 });
  }
  if (parsed.data.scoreDiscipline < 5 && !parsed.data.disciplineRecordNotes.trim()) {
    return NextResponse.json({ error: '징계 점수를 5점 미만으로 정정하려면 공식 조회 결과를 징계 기록 메모에 입력하세요.' }, { status: 400 });
  }

  const { id } = await context.params;
  const repo = getPromotionRepository();
  const existing = await repo.getApplicationById(id);
  if (!existing) {
    return NextResponse.json({ error: '심의 문서를 찾을 수 없습니다.' }, { status: 404 });
  }
  if (['APPROVED', 'REJECTED'].includes(existing.status) && !canMakeFinalDecision(user.role)) {
    return NextResponse.json({ error: '최종 인가 또는 반려가 완료된 건은 처장·부장만 점수를 정정할 수 있습니다.' }, { status: 403 });
  }
  if (!correctableStatuses.includes(existing.status as (typeof correctableStatuses)[number])) {
    return NextResponse.json({ error: '1차 평가가 완료된 심의 건만 점수를 정정할 수 있습니다.' }, { status: 409 });
  }
  if (!existing.stage1AiDraft) {
    return NextResponse.json({ error: 'AI 1차 평가가 생성된 이후에만 점수를 정정할 수 있습니다.' }, { status: 409 });
  }

  let application;
  let auditLogPending = false;
  try {
    const result = await repo.saveStage1Score(user, id, {
      disciplineRecordNotes: parsed.data.disciplineRecordNotes,
      scoreDiscipline: parsed.data.scoreDiscipline,
      scoreReason: parsed.data.scoreReason,
      scoreDutyHistory: parsed.data.scoreDutyHistory,
      scoreAchievements: parsed.data.scoreAchievements,
      scoreCommanderOpinion: parsed.data.scoreCommanderOpinion,
      stage1ReviewerComment: parsed.data.reason,
      finalizeStage1: false,
    });
    application = result.application;
  } catch (error) {
    const latest = await repo.getApplicationById(id).catch(() => null);
    const correctionWasCommitted = Boolean(
      latest &&
      latest.updatedAt !== existing.updatedAt &&
      latest.disciplineRecordNotes === parsed.data.disciplineRecordNotes &&
      latest.scoreDiscipline === parsed.data.scoreDiscipline &&
      latest.scoreReason === parsed.data.scoreReason &&
      latest.scoreDutyHistory === parsed.data.scoreDutyHistory &&
      latest.scoreAchievements === parsed.data.scoreAchievements &&
      latest.commanderOpinionScore === parsed.data.scoreCommanderOpinion &&
      latest.stage1ReviewerComment === parsed.data.reason
    );
    if (!correctionWasCommitted || !latest) {
      const message = error instanceof Error ? error.message : '점수 정정 중 오류가 발생했습니다.';
      return NextResponse.json({ error: message }, { status: 409 });
    }
    application = latest;
    auditLogPending = true;
    console.error('[STAGE1-CORRECTION] correction committed but audit log write failed', {
      applicationId: id,
      error: error instanceof Error ? error.message : String(error),
    });
  }

    let accountAccessRestorePending = false;
    let accountAccessAuditLogPending = false;
    if (['STAGE1_REVIEWING', 'STAGE2_INTERVIEW_PENDING', 'STAGE2_INTERVIEW_IN_PROGRESS', 'STAGE2_REVIEW_PENDING', 'FINAL_APPROVAL_PENDING'].includes(application.status)) {
      const restoration = await restoreAccountAccessAfterPromotionFailure(
        application.discordId,
        application.id,
        application.whitelistId,
      );
      accountAccessRestorePending = restoration.accessRevocationPending;
      accountAccessAuditLogPending = restoration.auditLogPending;
    }

    scheduleDiscordPromotionWebhook({
      eventTitle: '심의관 점수 정정',
      applicationId: application.id,
      documentNumber: application.documentNumber,
      applicantRoblox: application.robloxNickname,
      applicantDiscord: application.discordUsername,
      unitName: application.unitName,
      currentRank: application.currentRank,
      targetRank: application.targetRank,
      status: application.status,
      actorSummary: `${user.displayName} (${ROLE_LABELS[user.role]})`,
      summaryNote: `1차 점수가 ${application.stage1Total}/50점으로 정정되었습니다. 변경 후 상태: ${application.status}. 정정 사유: ${parsed.data.reason}`,
      useFinalChannel: true,
    });

    return NextResponse.json({ application, accountAccessRestorePending, accountAccessAuditLogPending, auditLogPending });
}
