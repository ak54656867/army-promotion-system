import { after, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ROLE_LABELS } from '@/lib/constants';
import { getStage1Evaluator } from '@/lib/ai/stage1-evaluator';
import type { Stage1AiDraft } from '@/types/domain';
import { sendDiscordPromotionWebhook } from '@/lib/discord/webhook';
import { getPromotionRepository } from '@/lib/repository';
import { submitApplicationSchema } from '@/lib/validators';
import { consumeRateLimit } from '@/lib/security/rate-limit';
import { consumeRateLimit } from '@/lib/security/rate-limit';

export const maxDuration = 60;

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  if (user.role === 'applicant' && user.promotionAccessEnabled === false) return NextResponse.json({ error: '진급 신청 권한이 회수된 계정입니다.' }, { status: 403 });
  const repo = getPromotionRepository();
  const applications = await repo.listApplications(user);
  return NextResponse.json({ applications, mode: repo.mode });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  if (user.role !== 'applicant' || user.promotionAccessEnabled === false) {
    return NextResponse.json({ error: '1차 진급 신청서는 화이트리스트에 등록된 진급신청자 본인만 제출할 수 있습니다.' }, { status: 403 });
  }

  const rate = await consumeRateLimit('AI_RATE_LIMITER', `app-submit:${user.id}`, 3);
  if (!rate.allowed) {
    const status = rate.reason === 'limited' ? 429 : 503;
    return NextResponse.json(
      { error: rate.reason === 'limited' ? '요청이 너무 많습니다. 잠시 후 다시 시도하세요.' : '보안 요청 제한 기능을 사용할 수 없습니다. 잠시 후 다시 시도하세요.' },
      { status, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } },
    );
  }

  const rate = await consumeRateLimit('AI_RATE_LIMITER', `app-submit:${user.id}`, 3);
  if (!rate.allowed) {
    const status = rate.reason === 'limited' ? 429 : 503;
    return NextResponse.json(
      { error: rate.reason === 'limited' ? '요청이 너무 많습니다. 잠시 후 다시 시도하세요.' : '보안 요청 제한 기능을 사용할 수 없습니다. 잠시 후 다시 시도하세요.' },
      { status, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } },
    );
  }
  const body = await request.json().catch(() => null);
  const parsed = submitApplicationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? '신청서 항목을 확인하세요.' }, { status: 400 });
  }

  const repo = getPromotionRepository();
  const existing = await repo.getApplicationById(parsed.data.applicationId);
  if (!existing) return NextResponse.json({ error: '화이트리스트에 연결된 신청서를 찾을 수 없습니다.' }, { status: 404 });
  if (existing.discordId !== user.discordId) {
    return NextResponse.json({ error: '본인 계정에 부여된 진급 신청 권한이 아닙니다.' }, { status: 403 });
  }
  if (existing.status !== 'WHITELISTED') {
    return NextResponse.json({ error: '이미 1차 신청서가 제출되었거나 제출 가능한 상태가 아닙니다.' }, { status: 409 });
  }

  const { applicationId, ...submitData } = parsed.data;
  const updated = await repo.submitApplication(user, applicationId, submitData);

  // The application is committed first. AI scoring and Discord delivery continue
  // after the response so the applicant is not blocked by third-party latency.
  after(async () => {
    let aiDraft: Stage1AiDraft | null = null;
    let aiError: string | null = null;
    let latest = updated;

    try {
      const evaluator = getStage1Evaluator();
      aiDraft = await evaluator.evaluateStage1(updated);
      latest = await repo.saveStage1AiDraft(user, applicationId, aiDraft);
    } catch (error) {
      aiError = error instanceof Error ? error.message : 'AI 평가 처리 중 오류';
    }

    const applicationDetails = [
      '입대일: ' + latest.enlistmentDate,
      '공식 징계·주의·경고 기록: ' + (latest.disciplineRecordNotes || '미입력 — 공식 기록 확인 필요'),
      '현재 보직: ' + latest.currentPosition,
      '현 계급 복무 기간: ' + latest.timeInGrade,
      '누적 복무 및 보직 이력: ' + latest.serviceHistorySummary,
      '',
      '[작성 무결성 기록]',
      `작성 소요 시간: ${latest.applicationDurationSeconds ?? 0}초`,
      `제출 시도 횟수: ${latest.applicationSubmitAttempts ?? 1}회`,
      `붙여넣기 차단: ${latest.applicationPasteBlockCount ?? 0}회`,
      `탭 이탈: ${latest.applicationTabSwitchCount ?? 0}회`,
      '상훈 및 표창: ' + latest.commendationsSummary,
      '',
      '[진급 신청 사유 / 10점]',
      latest.promotionReason,
      '',
      '[직무 수행 이력 / 10점]',
      latest.dutyPerformanceHistory,
      '',
      '[전입 후 업무 성과 / 15점]',
      latest.postTransferAchievements,
      '',
      '[향후 복무 계획 / 별도 배점 없음]',
      latest.futureServicePlan || '미기재',
      '',
      '[부대장 종합의견 / 10점]',
      latest.commanderOpinionText || '미제출',
      '',
      '[증빙 링크]',
      ...(latest.evidenceLinks.length ? latest.evidenceLinks.map((link) => link.label + ': ' + link.url) : ['없음']),
      '',
      aiError ? '[AI 평가 오류] ' + aiError : '',
    ].filter(Boolean).join('\n');

    await sendDiscordPromotionWebhook({
      eventTitle: '1차 진급 신청서 신규 접수 및 AI 정식 평가',
      applicationId: latest.id,
      documentNumber: latest.documentNumber,
      applicantRoblox: latest.robloxNickname,
      applicantDiscord: latest.discordUsername,
      unitName: latest.unitName,
      currentRank: latest.currentRank,
      targetRank: latest.targetRank,
      status: latest.status,
      actorSummary: user.displayName + ' (' + ROLE_LABELS[user.role] + ')',
      summaryNote: aiDraft
        ? '1차 서류 접수 및 AI 정식 평가가 완료되었습니다. 인사심의처장 또는 인사참모부장의 최종 인가를 기다립니다.'
        : '1차 서류는 접수되었습니다. AI 자동평가에 실패하여 관리자 확인이 필요합니다.',
      applicationDetails,
      aiDraft,
      mentionReviewers: true,
    });
  });

  return NextResponse.json({
    application: updated,
    aiEvaluation: { completed: false, pending: true },
    notification: { pending: true },
  }, { status: 202 });
}
