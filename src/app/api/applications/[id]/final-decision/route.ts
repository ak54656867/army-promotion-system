import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { consumeRateLimit } from '@/lib/security/rate-limit';
import { canMakeFinalDecision, ROLE_LABELS, STAGE1_PASS_CUTOFF, STAGE2_PASS_CUTOFF, TOTAL_PASS_CUTOFF } from '@/lib/constants';
import { scheduleDiscordPromotionWebhook } from '@/lib/discord/webhook';
import { getPromotionRepository } from '@/lib/repository';
import { finalDecisionSchema } from '@/lib/validators';
import { revokeAccountAfterPromotionFailure } from '@/lib/account-access';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  }

  if (!canMakeFinalDecision(user.role)) {
    return NextResponse.json(
      { error: '최종 진급 인가 및 반려는 처장 또는 부장만 처리할 수 있습니다.' },
      { status: 403 }
    );
  }

  const rate = await consumeRateLimit('AUTH_RATE_LIMITER', `decision:${user.id}`);
  if (!rate.allowed) {
    const status = rate.reason === 'limited' ? 429 : 503;
    return NextResponse.json(
      { error: rate.reason === 'limited' ? '요청이 너무 많습니다. 잠시 후 다시 시도하세요.' : '보안 요청 제한 기능을 사용할 수 없습니다. 관리자에게 문의하세요.' },
      { status, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } },
    );
  }

  const { id } = await context.params;
  const repo = getPromotionRepository();
  const existing = await repo.getApplicationById(id);

  if (!existing) {
    return NextResponse.json({ error: '심의 문서를 찾을 수 없습니다.' }, { status: 404 });
  }

  const stage1Score = Number(existing.stage1Total || existing.stage1AiDraft?.suggestedTotal || 0);
  const interview = await repo.getInterviewSessionByApplicationId(id);
  const stage2Score = Number(existing.stage2FinalScore ?? interview?.aiDraftScore ?? 0);
  const totalScore = Number((stage1Score + stage2Score).toFixed(1));
  const meetsPromotionCutoff =
    stage1Score >= STAGE1_PASS_CUTOFF &&
    stage2Score >= STAGE2_PASS_CUTOFF &&
    totalScore >= TOTAL_PASS_CUTOFF;

  const body = await request.json().catch(() => null);
  const parsed = finalDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? '최종 판정 입력값을 확인하세요.' },
      { status: 400 }
    );
  }

  const correctingInvalidApproval =
    existing.status === 'APPROVED' &&
    existing.finalDecision === 'APPROVED' &&
    !meetsPromotionCutoff &&
    parsed.data.decision === 'REJECTED';
  if (
    !['FINAL_APPROVAL_PENDING', 'STAGE2_FAILED'].includes(existing.status) &&
    !correctingInvalidApproval
  ) {
    return NextResponse.json(
      { error: '2차 최종 인가 대기 건 또는 점수 기준 미달로 잘못 승인된 기존 기록만 결재할 수 있습니다.' },
      { status: 409 }
    );
  }

  if (parsed.data.decision === 'APPROVED' && !meetsPromotionCutoff) {
    return NextResponse.json(
      { error: `진급 인가 기준 미달입니다. 1차 ${stage1Score}/50점(기준 ${STAGE1_PASS_CUTOFF}), 2차 ${stage2Score}/50점(기준 ${STAGE2_PASS_CUTOFF}), 총점 ${totalScore}/100점(기준 ${TOTAL_PASS_CUTOFF}점)입니다. 최종 인가할 수 없으며 반려만 가능합니다.` },
      { status: 409 }
    );
  }

  let updated: typeof existing;
  let auditLogPending = false;
  try {
    updated = await repo.saveFinalDecision(
      user,
      id,
      parsed.data.decision,
      parsed.data.comment
    );
  } catch (error) {
    const latest = await repo.getApplicationById(id).catch(() => null);
    const expectedStatus = parsed.data.decision === 'APPROVED' ? 'APPROVED' : 'REJECTED';
    const decisionWasCommitted = Boolean(
      latest &&
      latest.status === expectedStatus &&
      latest.finalDecision === parsed.data.decision &&
      latest.finalDecisionComment === parsed.data.comment &&
      latest.finalDecidedByName === user.displayName
    );
    if (!latest || !decisionWasCommitted) {
      const message = error instanceof Error ? error.message : '최종 결재 처리 중 오류가 발생했습니다.';
      return NextResponse.json(
        { error: message },
        { status: message.includes('이미 다른 결재자') ? 409 : 500 }
      );
    }
    updated = latest;
    auditLogPending = true;
    console.error('[FINAL-DECISION] decision committed but audit log write failed', error);
  }

  const decidedTotalScore = Number(
    ((updated.stage1Total || updated.stage1AiDraft?.suggestedTotal || 0) + (updated.stage2FinalScore || 0)).toFixed(1)
  );

  let accountAccessRevocationPending = false;
    let accountAccessAuditLogPending = false;
  if (parsed.data.decision === 'REJECTED') {
    try {
      const revocation = await revokeAccountAfterPromotionFailure(
        updated.discordId,
        `최종 진급 심의 반려: ${parsed.data.comment}`,
        updated.id,
      );
      accountAccessAuditLogPending = revocation.auditLogPending;
    } catch (error) {
      accountAccessRevocationPending = true;
      // The final decision is committed already; do not report it as an uncommitted failure.
      console.error('[FINAL-DECISION] account access revocation failed after decision commit', error);
    }
  }

  scheduleDiscordPromotionWebhook({
    eventTitle:
      parsed.data.decision === 'APPROVED'
        ? '최종 진급 인가 승인 완료'
        : '최종 진급 심의 반려 처리',
    applicationId: updated.id,
    documentNumber: updated.documentNumber,
    approvalSerial: updated.approvalSerial,
    applicantRoblox: updated.robloxNickname,
    applicantDiscord: updated.discordUsername,
    unitName: updated.unitName,
    currentRank: updated.currentRank,
    targetRank: updated.targetRank,
    status: updated.status,
    actorSummary: `${user.displayName} (${ROLE_LABELS[user.role]})`,
    summaryNote:
      parsed.data.decision === 'APPROVED'
        ? `최종 합산 ${decidedTotalScore}/100점 · 인가번호 ${updated.approvalSerial} 발급 완료. 육본 인사보고서 출력이 가능합니다.`
        : `최종 합산 ${decidedTotalScore}/100점 · 최종 심의 반려 처리되었습니다.`,
    useFinalChannel: true,
  });

  return NextResponse.json({ application: updated, notification: { pending: true }, accountAccessRevocationPending,
      accountAccessAuditLogPending, auditLogPending });
}
