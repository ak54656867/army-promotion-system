import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import {
  canReviewStage1Or2,
  canMakeFinalDecision,
  ROLE_LABELS,
  STAGE1_PASS_CUTOFF,
} from '@/lib/constants';
import { scheduleDiscordPromotionWebhook } from '@/lib/discord/webhook';
import { getPromotionRepository } from '@/lib/repository';
import { stage1ScoreSchema } from '@/lib/validators';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  }

  if (!canReviewStage1Or2(user.role)) {
    return NextResponse.json(
      { error: '1차 심의 채점은 심의관·처장·부장만 수행할 수 있습니다.' },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const repo = getPromotionRepository();
  const existing = await repo.getApplicationById(id);

  if (!existing) {
    return NextResponse.json({ error: '심의 문서를 찾을 수 없습니다.' }, { status: 404 });
  }

  const postStage1Statuses = [
    'STAGE1_FAILED',
    'STAGE2_FAILED',
    'STAGE2_INTERVIEW_PENDING',
    'STAGE2_INTERVIEW_IN_PROGRESS',
    'STAGE2_REVIEW_PENDING',
    'FINAL_APPROVAL_PENDING',
    'APPROVED',
    'REJECTED',
  ];
  const isPostStage1Correction = postStage1Statuses.includes(existing.status);
  const canCorrectCompletedScore = canMakeFinalDecision(user.role);

  if (
    !['STAGE1_SUBMITTED', 'STAGE1_REVIEWING', 'STAGE1_FAILED'].includes(existing.status) &&
    !(isPostStage1Correction && canCorrectCompletedScore)
  ) {
    return NextResponse.json(
      { error: '현재 상태에서는 1차 점수를 수정할 수 없습니다. 2차 진행 또는 최종 인가 대기 건의 점수 정정은 처장·부장만 가능합니다.' },
      { status: 409 }
    );
  }

  if (isPostStage1Correction && !canCorrectCompletedScore) {
    return NextResponse.json(
      { error: '2차 진행 또는 최종 인가 대기 건의 1차 점수 정정은 처장·부장만 가능합니다.' },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = stage1ScoreSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? '채점 입력값을 확인하세요.' },
      { status: 400 }
    );
  }

  if (parsed.data.finalizeStage1 && parsed.data.disciplineRecordNotes.trim().length < 5) {
    return NextResponse.json(
      { error: '징계 기록을 확인한 결과를 5자 이상 입력해야 1차 평가를 확정할 수 있습니다. 무징계라면 공식 조회 결과를 기재하세요.' },
      { status: 409 }
    );
  }

  if (parsed.data.finalizeStage1 && existing.commanderOpinionScore === null) {
    return NextResponse.json(
      {
        error:
          '소속 부대 지휘관 종합 의견(10점)이 아직 입력되지 않았습니다. 임시 저장(미확정)하거나 지휘관 의견 등록 후 1차 평가를 확정하세요.',
      },
      { status: 409 }
    );
  }

  const { application, nextStatus } = await repo.saveStage1Score(user, id, parsed.data);

  const eventTitle = isPostStage1Correction
    ? '최종 인가 전 1차 AI 평가 점수 정정'
    : nextStatus === 'STAGE2_INTERVIEW_PENDING'
      ? '1차 서류 심의 통과 (2차 AI 구술 면접 전환)'
      : nextStatus === 'STAGE1_FAILED'
        ? '1차 서류 심의 탈락 확정'
        : '1차 심의 점수 임시 저장';

  const summaryNote = isPostStage1Correction
    ? `최종 인가 전 1차 평가 점수가 ${application.stage1Total}/50점으로 정정되었습니다. 현재 심의 상태(${application.status})는 유지됩니다.`
    : nextStatus === 'STAGE2_INTERVIEW_PENDING'
      ? `1차 평가 합계 ${application.stage1Total}/50점 (기준 ${STAGE1_PASS_CUTOFF}점 이상)으로 2차 웹 AI 구술 면접 응시 권한이 열렸습니다.`
      : nextStatus === 'STAGE1_FAILED'
        ? `1차 평가 합계 ${application.stage1Total}/50점 (기준 ${STAGE1_PASS_CUTOFF}점 미만)으로 1차 탈락 처리되었습니다.`
        : `1차 심의 중간 점수(${application.stage1Total}/50점)가 저장되었습니다.`;

  const webhookResult = scheduleDiscordPromotionWebhook({
    eventTitle,
    applicationId: application.id,
    documentNumber: application.documentNumber,
    applicantRoblox: application.robloxNickname,
    applicantDiscord: application.discordUsername,
    unitName: application.unitName,
    currentRank: application.currentRank,
    targetRank: application.targetRank,
    status: application.status,
    actorSummary: `${user.displayName} (${ROLE_LABELS[user.role]})`,
    summaryNote,
  });

  return NextResponse.json({ application, notification: { pending: true } });
}
