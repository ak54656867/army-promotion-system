import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { consumeRateLimit } from '@/lib/security/rate-limit';
import { canMakeFinalDecision, ROLE_LABELS } from '@/lib/constants';
import { scheduleDiscordPromotionWebhook } from '@/lib/discord/webhook';
import { getPromotionRepository } from '@/lib/repository';
import { revokeAccountAfterPromotionFailure } from '@/lib/account-access';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  if (!canMakeFinalDecision(user.role)) {
    return NextResponse.json({ error: '1차 AI 평가 결과의 최종 인가는 인사심의처장 또는 인사참모부장만 할 수 있습니다.' }, { status: 403 });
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
  const body = await request.json().catch(() => null);
  if (!body || typeof body.authorize !== 'boolean' || typeof body.comment !== 'string' || body.comment.trim().length < 5) {
    return NextResponse.json({ error: '인가 또는 반려 선택과 사유를 5자 이상 입력하세요.' }, { status: 400 });
  }

  const repo = getPromotionRepository();
  const existing = await repo.getApplicationById(id);
  if (!existing) return NextResponse.json({ error: '심의 문서를 찾을 수 없습니다.' }, { status: 404 });
  if (!['STAGE1_REVIEWING', 'STAGE1_SUBMITTED'].includes(existing.status) || !existing.stage1AiDraft) {
    return NextResponse.json({ error: 'AI 1차 평가가 완료되어 최종 인가 대기 중인 건만 처리할 수 있습니다.' }, { status: 409 });
  }

  let application: typeof existing;
  let auditLogPending = false;
  const decisionComment = body.comment.trim().slice(0, 2000);
  try {
    application = await repo.approveStage1AiEvaluation(user, id, body.authorize, decisionComment);
  } catch (error) {
    const latest = await repo.getApplicationById(id).catch(() => null);
    const expectedStatuses = body.authorize
      ? ['STAGE2_INTERVIEW_PENDING', 'STAGE1_FAILED']
      : ['STAGE1_REVIEWING'];
    const decisionWasCommitted = Boolean(
      latest &&
      expectedStatuses.includes(latest.status) &&
      latest.stage1ReviewerComment === decisionComment &&
      latest.stage1EvaluatedByName === user.displayName &&
      latest.stage1EvaluatedAt !== existing.stage1EvaluatedAt
    );
    if (!latest || !decisionWasCommitted) {
      const message = error instanceof Error ? error.message : '1차 AI 평가 인가 처리에 실패했습니다.';
      return NextResponse.json({ error: message }, { status: 409 });
    }
    application = latest;
    auditLogPending = true;
    console.error('[STAGE1-DECISION] decision committed but audit log write failed', error);
  }

  try {
    const passed = application.status === 'STAGE2_INTERVIEW_PENDING';
    let accountAccessRevocationPending = false;
    let accountAccessAuditLogPending = false;
    if (application.status === 'STAGE1_FAILED') {
      try {
        const revocation = await revokeAccountAfterPromotionFailure(
          application.discordId,
          `1차 진급 심사 탈락: ${body.comment.trim()}`,
          application.id,
        );
        accountAccessAuditLogPending = revocation.auditLogPending;
      } catch (error) {
        accountAccessRevocationPending = true;
        // The authorization decision is committed; surface the incomplete follow-up separately.
        console.error('[STAGE1-DECISION] account access revocation failed after authorization', error);
      }
    }
    scheduleDiscordPromotionWebhook({
      eventTitle: body.authorize ? (passed ? '1차 AI 평가 인가 완료 · 2차 면접 개방' : '1차 AI 평가 인가 완료 · 기준 미달') : '1차 AI 평가 반려',
      applicationId: application.id,
      documentNumber: application.documentNumber,
      applicantRoblox: application.robloxNickname,
      applicantDiscord: application.discordUsername,
      unitName: application.unitName,
      currentRank: application.currentRank,
      targetRank: application.targetRank,
      status: application.status,
      actorSummary: user.displayName + ' (' + ROLE_LABELS[user.role] + ')',
      summaryNote: `AI 1차 평가 ${application.stage1Total}/50점. ${body.authorize ? (passed ? '최종 인가되어 2차 면접이 개방되었습니다.' : '인가되었으나 AI 평가 기준 미달로 1차 미통과 처리되었습니다.') : '최종 반려되었습니다.'} 결재 의견: ${body.comment.trim()}`,
      mentionReviewers: true,
    });
    return NextResponse.json({ application, accountAccessRevocationPending,
      accountAccessAuditLogPending, auditLogPending });
  } catch (error) {
    const message = error instanceof Error ? error.message : '1차 AI 평가 인가 처리에 실패했습니다.';
    return NextResponse.json({ error: message }, { status: 409 });
  }
}
