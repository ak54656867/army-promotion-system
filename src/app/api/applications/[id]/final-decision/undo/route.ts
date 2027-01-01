import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { consumeRateLimit } from '@/lib/security/rate-limit';
import { canMakeFinalDecision, ROLE_LABELS, STAGE1_PASS_CUTOFF, STAGE2_PASS_CUTOFF, TOTAL_PASS_CUTOFF } from '@/lib/constants';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getPromotionRepository } from '@/lib/repository';

const schema = z.object({ reason: z.string().trim().min(5, '취소 사유를 5자 이상 입력하세요.').max(2000) });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  const rate = await consumeRateLimit('AUTH_RATE_LIMITER', 'final-decision-undo:' + user.id);
  if (!rate.allowed) return NextResponse.json({ error: rate.reason === 'limited' ? '요청이 너무 많습니다. 잠시 후 다시 시도하세요.' : '보안 요청 제한 기능을 사용할 수 없습니다.' }, { status: rate.reason === 'limited' ? 429 : 503, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } });
  if (!canMakeFinalDecision(user.role)) return NextResponse.json({ error: '최종 인가·반려 취소는 처장 또는 부장만 가능합니다.' }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? '취소 사유를 확인하세요.' }, { status: 400 });
  const { id } = await context.params;
  const repo = getPromotionRepository();
  const application = await repo.getApplicationById(id);
  if (!application) return NextResponse.json({ error: '신청서를 찾을 수 없습니다.' }, { status: 404 });
  if (!['APPROVED', 'REJECTED'].includes(application.status) || !application.finalDecision) {
    return NextResponse.json({ error: '최종 인가 또는 반려가 완료된 건만 되돌릴 수 있습니다.' }, { status: 409 });
  }
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: '운영 DB 연결이 필요합니다.' }, { status: 503 });

  const interview = await repo.getInterviewSessionByApplicationId(id);
  const stage1 = Number(application.stage1Total || application.stage1AiDraft?.suggestedTotal || 0);
  const stage2 = Number(application.stage2FinalScore ?? interview?.aiDraftScore ?? 0);
  const total = Number((stage1 + stage2).toFixed(1));
  const nextStatus = stage1 < STAGE1_PASS_CUTOFF ? 'STAGE1_FAILED' : stage2 < STAGE2_PASS_CUTOFF || total < TOTAL_PASS_CUTOFF ? 'STAGE2_FAILED' : 'FINAL_APPROVAL_PENDING';
  const before = { status: application.status, finalDecision: application.finalDecision, finalDecisionComment: application.finalDecisionComment, finalDecidedByName: application.finalDecidedByName, finalDecidedAt: application.finalDecidedAt, approvalSerial: application.approvalSerial };

  const { data: updated, error: updateError } = await admin.from('promotion_applications').update({
    status: nextStatus, final_decision: null, final_decision_comment: '', final_decided_by: null,
    final_decided_by_name: null, final_decided_by_role: null, final_decided_at: null,
    approval_serial: null,
  }).eq('id', id).eq('status', application.status).eq('final_decision', before.finalDecision).eq('updated_at', application.updatedAt).select('*').maybeSingle();
  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 });
  if (!updated) return NextResponse.json({ error: '다른 결재자가 먼저 상태를 변경했습니다. 새로고침하세요.' }, { status: 409 });

  let accountAccessRestorePending = false;
  if (before.finalDecision === 'REJECTED') {
    const { data: profile, error: profileReadError } = await admin.from('profiles').select('id').eq('discord_id', application.discordId).maybeSingle();
    if (profileReadError) accountAccessRestorePending = true;
    else if (profile) {
      const { error: profileError } = await admin.from('profiles').update({ account_access_enabled: true, promotion_access_enabled: true }).eq('id', profile.id);
      const { error: whitelistError } = await admin.from('promotion_whitelists').update({ is_active: true, applicant_profile_id: profile.id }).eq('id', application.whitelistId);
      accountAccessRestorePending = Boolean(profileError || whitelistError);
      if (profileError) console.error('[FINAL-DECISION-UNDO] profile access restore failed', profileError);
      if (whitelistError) console.error('[FINAL-DECISION-UNDO] whitelist restore failed', whitelistError);
    }
  }
  const { error: auditError } = await admin.from('audit_logs').insert({
    actor_id: user.id, actor_name: user.displayName, actor_role: user.role,
    target_type: 'application', target_id: id, action: 'FINAL_DECISION_REVOKED',
    summary: user.displayName + ' (' + ROLE_LABELS[user.role] + ') 최종 ' + before.finalDecision + ' 취소: ' + parsed.data.reason,
    before_data: before, after_data: { status: nextStatus, finalDecision: null, reason: parsed.data.reason, accountAccessRestorePending },
  });
  return NextResponse.json({ application: updated, previousDecision: before.finalDecision, status: nextStatus, accountAccessRestorePending, auditLogPending: Boolean(auditError) });
}
