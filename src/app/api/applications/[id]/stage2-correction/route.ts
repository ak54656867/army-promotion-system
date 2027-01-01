import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { consumeRateLimit } from '@/lib/security/rate-limit';
import { canMakeFinalDecision, canReviewStage1Or2, ROLE_LABELS, STAGE1_PASS_CUTOFF, STAGE2_PASS_CUTOFF, TOTAL_PASS_CUTOFF } from '@/lib/constants';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getPromotionRepository } from '@/lib/repository';

const schema = z.object({
  questionScores: z.array(z.object({
    index: z.number().int().min(0).max(20),
    score: z.number().int().min(0).max(50),
    rationale: z.string().trim().min(5, '문항별 평가 근거를 5자 이상 입력하세요.').max(2000),
  })).min(1).max(20),
  comment: z.string().trim().min(5).max(2000),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  const rate = await consumeRateLimit('AUTH_RATE_LIMITER', 'stage2-correction:' + user.id);
  if (!rate.allowed) return NextResponse.json({ error: rate.reason === 'limited' ? '요청이 너무 많습니다. 잠시 후 다시 시도하세요.' : '보안 요청 제한 기능을 사용할 수 없습니다.' }, { status: rate.reason === 'limited' ? 429 : 503, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } });
  if (!canReviewStage1Or2(user.role)) return NextResponse.json({ error: '2차 평가 수정 권한이 없습니다.' }, { status: 403 });
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? '입력값을 확인하세요.' }, { status: 400 });

  const { id } = await context.params;
  const repo = getPromotionRepository();
  const application = await repo.getApplicationById(id);
  if (!application) return NextResponse.json({ error: '신청서를 찾을 수 없습니다.' }, { status: 404 });
  if (!['STAGE2_FAILED', 'FINAL_APPROVAL_PENDING', 'APPROVED', 'REJECTED'].includes(application.status)) {
    return NextResponse.json({ error: '2차 AI 평가가 완료된 신청서만 수정할 수 있습니다.' }, { status: 409 });
  }
  if (['APPROVED', 'REJECTED'].includes(application.status) && !canMakeFinalDecision(user.role)) {
    return NextResponse.json({ error: '최종 결재 완료 건의 점수 수정은 처장 또는 부장만 가능합니다.' }, { status: 403 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: '운영 DB 연결이 필요합니다.' }, { status: 503 });
  const { data: session, error: sessionError } = await admin.from('interview_sessions')
    .select('id, status, ai_draft_score, ai_draft_breakdown, updated_at').eq('application_id', id).maybeSingle();
  if (sessionError) return NextResponse.json({ error: sessionError.message }, { status: 500 });
  if (!session || session.status !== 'COMPLETED' || !session.ai_draft_breakdown || !Array.isArray(session.ai_draft_breakdown.questionScores)) {
    return NextResponse.json({ error: '완료된 2차 AI 면접의 문항별 평가 기록만 수정할 수 있습니다.' }, { status: 409 });
  }

  const original = session.ai_draft_breakdown as { questionScores: Array<Record<string, unknown>>; [key: string]: unknown };
  const submitted = new Map(parsed.data.questionScores.map((item) => [item.index, item]));
  if (submitted.size !== original.questionScores.length || original.questionScores.some((item) => !submitted.has(Number(item.index)))) {
    return NextResponse.json({ error: '기존 문항 구성을 변경할 수 없습니다. 모든 문항을 빠짐없이 수정하세요.' }, { status: 400 });
  }
  const exceedsQuestionMaximum = original.questionScores.some((item) => {
    const change = submitted.get(Number(item.index))!;
    const maxScore = Number(item.maxScore ?? 0);
    return !Number.isFinite(maxScore) || maxScore <= 0 || change.score > maxScore;
  });
  if (exceedsQuestionMaximum) return NextResponse.json({ error: '문항별 배점 범위를 초과했습니다.' }, { status: 400 });
  const nextQuestionScores = original.questionScores.map((item) => {
    const change = submitted.get(Number(item.index))!;
    return { ...item, score: change.score, rationale: change.rationale };
  });
  const total = Number(nextQuestionScores.reduce((sum, item) => sum + Number(item.score), 0).toFixed(1));
  if (total > 50) return NextResponse.json({ error: '2차 총점은 50점을 초과할 수 없습니다.' }, { status: 400 });
  const nextBreakdown = { ...original, questionScores: nextQuestionScores, correction: { comment: parsed.data.comment, correctedAt: new Date().toISOString(), correctedBy: user.displayName } };
  const before = { score: session.ai_draft_score, breakdown: original, applicationStatus: application.status };
  const stage1Score = Number(application.stage1Total ?? 0);
  const nextStatus = stage1Score < STAGE1_PASS_CUTOFF
    ? 'STAGE1_FAILED'
    : total < STAGE2_PASS_CUTOFF || total < TOTAL_PASS_CUTOFF
      ? 'STAGE2_FAILED'
      : 'FINAL_APPROVAL_PENDING';

  // Optimistic concurrency prevents two reviewers from overwriting each other's corrections.
  const { data: updatedSession, error: sessionUpdateError } = await admin.from('interview_sessions')
    .update({ ai_draft_score: total, ai_draft_breakdown: nextBreakdown })
    .eq('id', session.id)
    .eq('updated_at', session.updated_at)
    .select('updated_at')
    .maybeSingle();
  if (sessionUpdateError) return NextResponse.json({ error: sessionUpdateError.message }, { status: 500 });
  if (!updatedSession) return NextResponse.json({ error: '다른 심의관이 먼저 2차 평가를 수정했습니다. 새로고침한 뒤 다시 시도하세요.' }, { status: 409 });

  const { data: updated, error: appUpdateError } = await admin.from('promotion_applications')
    .update({ stage2_final_score: total, stage2_reviewer_comment: parsed.data.comment, status: nextStatus, final_decision: null, final_decision_comment: '', final_decided_by: null, final_decided_by_name: null, final_decided_by_role: null, final_decided_at: null, approval_serial: null })
    .eq('id', id)
    .eq('status', application.status)
    .eq('updated_at', application.updatedAt)
    .select('*')
    .maybeSingle();

  if (appUpdateError || !updated) {
    // Compensate the first write if the application row changed between the two saves.
    const { data: rolledBackSession, error: rollbackError } = await admin.from('interview_sessions')
      .update({ ai_draft_score: session.ai_draft_score, ai_draft_breakdown: session.ai_draft_breakdown })
      .eq('id', session.id)
      .eq('updated_at', updatedSession.updated_at)
      .select('id')
      .maybeSingle();
    const rollbackPending = Boolean(rollbackError || !rolledBackSession);
    if (rollbackPending) {
      console.error('[STAGE2-CORRECTION] application write failed and session rollback is pending', {
        applicationId: id,
        appUpdateError: appUpdateError?.message,
        rollbackError: rollbackError?.message,
      });
      return NextResponse.json({
        error: '2차 면접 평가 저장과 신청서 반영이 일치하지 않습니다. 원본 기록은 보존하려 했으나 복구 확인이 필요합니다.',
        recoveryRequired: true,
        rollbackPending: true,
      }, { status: 503 });
    }
    if (appUpdateError) return NextResponse.json({ error: appUpdateError.message }, { status: 500 });
    return NextResponse.json({ error: '신청서가 다른 작업으로 변경되었습니다. 새로고침한 뒤 다시 시도하세요.' }, { status: 409 });
  }
  let accountAccessRestorePending = false;
  if (application.finalDecision === 'REJECTED') {
    const { data: profile, error: profileReadError } = await admin.from('profiles').select('id').eq('discord_id', application.discordId).maybeSingle();
    if (profileReadError) accountAccessRestorePending = true;
    else if (profile) {
      const { error: profileError } = await admin.from('profiles').update({ account_access_enabled: true, promotion_access_enabled: true }).eq('id', profile.id);
      const { error: whitelistError } = await admin.from('promotion_whitelists').update({ is_active: true, applicant_profile_id: profile.id }).eq('id', application.whitelistId);
      accountAccessRestorePending = Boolean(profileError || whitelistError);
      if (profileError) console.error('[STAGE2-CORRECTION] profile access restore failed', profileError);
      if (whitelistError) console.error('[STAGE2-CORRECTION] whitelist restore failed', whitelistError);
    }
  }
  const { error: auditError } = await admin.from('audit_logs').insert({
    actor_id: user.id, actor_name: user.displayName, actor_role: user.role,
    target_type: 'application', target_id: id, action: 'STAGE2_SCORE_CORRECTED',
    summary: user.displayName + ' (' + ROLE_LABELS[user.role] + ') 2차 점수 정정: ' + before.score + ' → ' + total + '점',
    before_data: before, after_data: { score: total, breakdown: nextBreakdown, status: nextStatus, comment: parsed.data.comment, accountAccessRestorePending },
  });
  return NextResponse.json({ application: updated, score: total, status: nextStatus, accountAccessRestorePending, auditLogPending: Boolean(auditError) });
}
