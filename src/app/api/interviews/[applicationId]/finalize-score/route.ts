import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { canReviewStage1Or2, ROLE_LABELS } from '@/lib/constants';
import { scheduleDiscordPromotionWebhook } from '@/lib/discord/webhook';
import { getPromotionRepository } from '@/lib/repository';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { finalizeStage2ScoreSchema } from '@/lib/validators';

export async function POST(
  _request: Request,
  _context: { params: Promise<{ applicationId: string }> }
) {
  return NextResponse.json({ error: '2차 평가는 AI가 자동 확정합니다. 사람은 최종 인가만 할 수 있습니다.' }, { status: 410 });
  /* legacy human scoring flow disabled

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  }

  if (!canReviewStage1Or2(user.role)) {
    return NextResponse.json(
      { error: '2차 면접 최종 점수 확정은 심의관·처장·부장만 수행할 수 있습니다.' },
      { status: 403 }
    );
  }

  const { applicationId } = await context.params;
  const repo = getPromotionRepository();
  const existing = await repo.getApplicationById(applicationId);
  if (!existing) {
    return NextResponse.json({ error: '심의 문서를 찾을 수 없습니다.' }, { status: 404 });
  }

  if (existing.status !== 'STAGE2_REVIEW_PENDING') {
    return NextResponse.json({ error: '면접이 정상 종료되어 2차 심의 대기 상태인 건만 점수를 확정할 수 있습니다.' }, { status: 409 });
  }
  const session = await repo.getInterviewSessionByApplicationId(applicationId);
  if (!session || session.status !== 'COMPLETED') {
    return NextResponse.json({ error: '완료된 면접 기록을 확인할 수 없습니다.' }, { status: 409 });
  }

  const body = await request.json().catch(() => null);
  const parsed = finalizeStage2ScoreSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? '2차 확정 점수를 확인하세요.' },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: '운영 DB 연결이 필요합니다.' }, { status: 503 });
  }
  const { data: panelScores, error: panelError } = await admin
    .from('stage2_reviewer_scores')
    .select('total_score, reviewer_id')
    .eq('application_id', applicationId);
  if (panelError) return NextResponse.json({ error: panelError.message }, { status: 500 });
  if (!panelScores || panelScores.length < 2) {
    return NextResponse.json({ error: '최소 2명의 심의관이 각자 독립 채점을 제출해야 평균 점수를 확정할 수 있습니다.' }, { status: 409 });
  }
  const averageScore = Number((panelScores.reduce((sum, item) => sum + Number(item.total_score), 0) / panelScores.length).toFixed(1));
  let updated;
  try {
    updated = await repo.finalizeStage2Score(
      user,
      applicationId,
      averageScore,
      `심의관 ${panelScores.length}명 독립 채점 평균: ${averageScore}/50점. ${parsed.data.stage2ReviewerComment}`
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : '2차 점수 확정 중 오류가 발생했습니다.';
    return NextResponse.json(
      { error: message },
      { status: message.includes('이미 다른 심의관') ? 409 : 500 }
    );
  }

  const totalScore = Number(
    ((updated.stage1Total || 0) + (updated.stage2FinalScore || 0)).toFixed(1)
  );

  scheduleDiscordPromotionWebhook({
    eventTitle: updated.status === 'FINAL_APPROVAL_PENDING' ? '2차 구술 면접 통과 (최종 인가 대기)' : '2차 구술 면접 미통과',
    applicationId: updated.id,
    documentNumber: updated.documentNumber,
    applicantRoblox: updated.robloxNickname,
    applicantDiscord: updated.discordUsername,
    unitName: updated.unitName,
    currentRank: updated.currentRank,
    targetRank: updated.targetRank,
    status: updated.status,
    actorSummary: `${user.displayName} (${ROLE_LABELS[user.role]})`,
    summaryNote: `심의관 ${panelScores.length}명 독립 채점 평균 ${updated.stage2FinalScore}/50점 확정 (총합 ${totalScore}/100점). ${updated.status === 'FINAL_APPROVAL_PENDING' ? '처장·부장의 최종 인가 결재 대기 상태로 전환되었습니다.' : '2차 면접 미통과로 처리되었습니다.'}`,
  });

  return NextResponse.json({ application: updated, notification: { pending: true } });
}

  */
