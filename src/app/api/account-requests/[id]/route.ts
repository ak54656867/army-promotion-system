import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { ARMY_RANKS } from '@/lib/constants';
import { consumeRateLimit } from '@/lib/security/rate-limit';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  if (!['liaison', 'personnel_review_chief', 'department_head', 'director'].includes(actor.role)) {
    return NextResponse.json({ error: '가입 신청 승인 권한이 없습니다.' }, { status: 403 });
  }
  const rate = await consumeRateLimit('AUTH_RATE_LIMITER', `account-admin:${actor.id}`);
  if (!rate.allowed) {
    const status = rate.reason === 'limited' ? 429 : 503;
    return NextResponse.json(
      { error: rate.reason === 'limited' ? '요청이 너무 많습니다. 잠시 후 다시 시도하세요.' : '보안 요청 제한 기능을 사용할 수 없습니다. 관리자에게 문의하세요.' },
      { status, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } },
    );
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const action = body?.action;
  const requestedRole = typeof body?.role === 'string' ? body.role : 'applicant';
  if (action === 'update_role') {
    if (actor.role !== 'department_head') return NextResponse.json({ error: '권한 설정은 인사참모부장만 변경할 수 있습니다.' }, { status: 403 });
    const role = typeof body?.role === 'string' ? body.role : '';
    const allowedRoles = ['applicant', 'liaison', 'personnel_review_officer', 'personnel_review_chief', 'department_head'];
    if (!allowedRoles.includes(role)) return NextResponse.json({ error: '선택한 권한이 올바르지 않습니다.' }, { status: 400 });
    const admin = createSupabaseAdminClient();
    if (!admin) return NextResponse.json({ error: 'Supabase 관리 키가 설정되지 않았습니다.' }, { status: 503 });
    const { data: row, error: readError } = await admin.from('account_requests').select('*').eq('id', id).single();
    if (readError || !row || row.status !== 'approved') return NextResponse.json({ error: '승인된 계정을 찾을 수 없습니다.' }, { status: 404 });
    const { data: profile, error: profileReadError } = await admin.from('profiles').select('role').eq('id', row.auth_user_id).single();
    if (profileReadError || !profile) return NextResponse.json({ error: '연결된 프로필을 찾을 수 없습니다.' }, { status: 404 });
    const { error: updateError } = await admin.from('profiles').update({ role }).eq('id', row.auth_user_id);
    if (updateError) return NextResponse.json({ error: updateError.message }, { status: 400 });
    const { error: auditError } = await admin.from('audit_logs').insert({
      actor_id: actor.id,
      actor_name: actor.displayName,
      actor_role: actor.role,
      target_type: 'account_request',
      target_id: id,
      action: 'ACCOUNT_ROLE_UPDATED',
      summary: row.discord_username + ' 권한 변경: ' + profile.role + ' → ' + role,
      before_data: { role: profile.role },
      after_data: { role },
    });
    return NextResponse.json({ success: true, role, auditLogPending: Boolean(auditError) });
  }
  if (action === 'update_rank') {
    if (!['personnel_review_chief', 'department_head', 'director'].includes(actor.role)) return NextResponse.json({ error: '계급 변경 권한이 없습니다.' }, { status: 403 });
    const currentRank = typeof body?.currentRank === 'string' ? body.currentRank.trim() : '';
    if (!ARMY_RANKS.includes(currentRank as typeof ARMY_RANKS[number])) return NextResponse.json({ error: '올바른 계급을 선택하세요.' }, { status: 400 });
    const admin = createSupabaseAdminClient();
    if (!admin) return NextResponse.json({ error: 'Supabase 관리 키가 설정되지 않았습니다.' }, { status: 503 });
    const { data: row, error: readError } = await admin.from('account_requests').select('*').eq('id', id).single();
    if (readError || !row || row.status !== 'approved') return NextResponse.json({ error: '승인된 계정을 찾을 수 없습니다.' }, { status: 404 });
    const { data: profile, error: profileReadError } = await admin.from('profiles').select('current_rank, role').eq('id', row.auth_user_id).single();
    if (profileReadError || !profile) return NextResponse.json({ error: '연결된 프로필을 찾을 수 없습니다.' }, { status: 404 });
    const { data: profileUpdated, error: profileUpdateError } = await admin.from('profiles')
      .update({ current_rank: currentRank })
      .eq('id', row.auth_user_id)
      .select('id')
      .maybeSingle();
    if (profileUpdateError || !profileUpdated) {
      return NextResponse.json({ error: '프로필 계급을 변경하지 못했습니다.' }, { status: 503 });
    }
    const { data: requestUpdated, error: requestUpdateError } = await admin.from('account_requests')
      .update({ current_rank: currentRank })
      .eq('id', id)
      .select('id')
      .maybeSingle();
    if (requestUpdateError || !requestUpdated) {
      const { error: rollbackError } = await admin.from('profiles')
        .update({ current_rank: profile.current_rank })
        .eq('id', row.auth_user_id)
        .eq('current_rank', currentRank);
      if (rollbackError) console.error('[ACCOUNT-REQUEST] rank update rollback failed', { requestId: id, error: rollbackError.message });
      return NextResponse.json({
        error: '가입 신청과 프로필의 계급 정보를 함께 갱신하지 못했습니다.',
        rollbackPending: Boolean(rollbackError),
      }, { status: 503 });
    }
    const { error: auditError } = await admin.from('audit_logs').insert({
      actor_id: actor.id,
      actor_name: actor.displayName,
      actor_role: actor.role,
      target_type: 'account_request',
      target_id: id,
      action: 'ACCOUNT_RANK_UPDATED',
      summary: row.discord_username + ' 계급 변경: ' + profile.current_rank + ' → ' + currentRank,
      before_data: { current_rank: profile.current_rank },
      after_data: { current_rank: currentRank },
    });
    return NextResponse.json({ success: true, currentRank, auditLogPending: Boolean(auditError) });
  }
  const allowedRoles = ['applicant', 'liaison', 'personnel_review_officer', 'personnel_review_chief', 'department_head'];
  if (!allowedRoles.includes(requestedRole)) return NextResponse.json({ error: '선택한 권한이 올바르지 않습니다.' }, { status: 400 });
  const rejectionReason = typeof body?.rejectionReason === 'string' ? body.rejectionReason.trim().slice(0, 500) : '';
  if (action !== 'approve' && action !== 'reject') {
    return NextResponse.json({ error: '처리 구분이 올바르지 않습니다.' }, { status: 400 });
  }
  if (action === 'approve' && actor.role === 'liaison' && requestedRole !== 'applicant') {
    return NextResponse.json({ error: '육군연락망은 진급신청자 권한만 부여할 수 있습니다.' }, { status: 403 });
  }
  if (action === 'approve' && ['personnel_review_chief', 'director'].includes(actor.role) && !['applicant', 'liaison', 'personnel_review_officer'].includes(requestedRole)) return NextResponse.json({ error: '인사심의처장은 심의처장·인사참모부장 권한을 부여할 수 없습니다.' }, { status: 403 });
  if (action === 'reject' && rejectionReason.length < 3) {
    return NextResponse.json({ error: '반려 사유를 3자 이상 입력하세요.' }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: 'Supabase 관리 키가 설정되지 않았습니다.' }, { status: 503 });

  const { data: row, error: readError } = await admin.from('account_requests').select('*').eq('id', id).single();
  if (readError || !row) return NextResponse.json({ error: '가입 신청을 찾을 수 없습니다.' }, { status: 404 });
  if (row.status !== 'pending') return NextResponse.json({ error: '이미 처리된 신청입니다.' }, { status: 409 });

  if (action === 'reject') {
    const { data: rejectedRequest, error } = await admin.from('account_requests').update({
      status: 'rejected',
      reviewed_by: actor.id,
      reviewed_by_name: actor.displayName,
      reviewed_at: new Date().toISOString(),
      rejection_reason: rejectionReason,
    }).eq('id', id).eq('status', 'pending').select('id').maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 503 });
    if (!rejectedRequest) return NextResponse.json({ error: '다른 관리자가 먼저 처리한 신청입니다. 목록을 새로고침하세요.' }, { status: 409 });
    const { error: auditError } = await admin.from('audit_logs').insert({
      actor_id: actor.id,
      actor_name: actor.displayName,
      actor_role: actor.role,
      target_type: 'account_request',
      target_id: id,
      action: 'ACCOUNT_REQUEST_REJECTED',
      summary: row.discord_username + ' 가입 신청 반려',
      before_data: { status: 'pending' },
      after_data: { status: 'rejected', rejection_reason: rejectionReason },
    });
    return NextResponse.json({ success: true, status: 'rejected', auditLogPending: Boolean(auditError) });
  }

  const { data: duplicate, error: duplicateError } = await admin
    .from('profiles')
    .select('id')
    .eq('discord_id', row.discord_id)
    .maybeSingle();
  if (duplicateError) {
    return NextResponse.json({ error: 'Discord 계정 연결 상태를 확인하지 못했습니다. 잠시 후 다시 시도하세요.' }, { status: 503 });
  }
  if (duplicate && duplicate.id !== row.auth_user_id) {
    return NextResponse.json({ error: '해당 Discord 계정은 이미 다른 프로필에 연결되어 있습니다.' }, { status: 409 });
  }

  // Claim the pending request atomically before provisioning any active profile.
  // A competing approver/rejector cannot subsequently win the same request.
  const reviewedAt = new Date().toISOString();
  const { data: approvedRequest, error: requestError } = await admin
    .from('account_requests')
    .update({
      status: 'approved',
      reviewed_by: actor.id,
      reviewed_by_name: actor.displayName,
      reviewed_at: reviewedAt,
      rejection_reason: null,
    })
    .eq('id', id)
    .eq('status', 'pending')
    .select('id')
    .maybeSingle();
  if (requestError) {
    return NextResponse.json({ error: '가입 신청 승인 상태를 저장하지 못했습니다.' }, { status: 503 });
  }
  if (!approvedRequest) {
    return NextResponse.json({ error: '다른 관리자가 먼저 처리한 신청입니다. 목록을 새로고침하세요.' }, { status: 409 });
  }

  const { error: profileError } = await admin.from('profiles').upsert({
    id: row.auth_user_id,
    email: null,
    display_name: row.display_name,
    role: requestedRole,
    account_access_enabled: true,
    promotion_access_enabled: true,
    unit_name: row.unit_name,
    current_rank: row.current_rank,
    roblox_nickname: row.roblox_nickname,
    discord_username: row.discord_username,
    discord_id: row.discord_id,
  }, { onConflict: 'id' });
  if (profileError) {
    // No active profile was provisioned. Return the request to pending for safe retry.
    const { error: rollbackError } = await admin.from('account_requests').update({
      status: 'pending',
      reviewed_by: null,
      reviewed_by_name: null,
      reviewed_at: null,
      rejection_reason: null,
    }).eq('id', id).eq('status', 'approved');
    if (rollbackError) {
      console.error('[ACCOUNT-REQUEST] profile provisioning failed and request rollback failed', {
        requestId: id,
        rollbackError: rollbackError.message,
      });
    }
    return NextResponse.json({ error: profileError.message, rollbackPending: Boolean(rollbackError) }, { status: 400 });
  }

  let whitelistLinkPending = false;
  if (requestedRole === 'applicant') {
    const { data: whitelist, error: whitelistReadError } = await admin.from('promotion_whitelists')
      .select('id').eq('discord_id', row.discord_id).eq('is_active', true).limit(1).maybeSingle();
    if (whitelistReadError) {
      whitelistLinkPending = true;
      console.error('[ACCOUNT-REQUEST] approved applicant whitelist lookup failed', { requestId: id, error: whitelistReadError.message });
    } else if (whitelist) {
      const { error: whitelistUpdateError } = await admin.from('promotion_whitelists')
        .update({ applicant_profile_id: row.auth_user_id }).eq('id', whitelist.id);
      const { error: applicationUpdateError } = await admin.from('promotion_applications')
        .update({ applicant_profile_id: row.auth_user_id }).eq('whitelist_id', whitelist.id);
      if (whitelistUpdateError || applicationUpdateError) {
        whitelistLinkPending = true;
        console.error('[ACCOUNT-REQUEST] approved applicant whitelist linkage incomplete', {
          requestId: id,
          whitelistUpdateError: whitelistUpdateError?.message,
          applicationUpdateError: applicationUpdateError?.message,
        });
      }
    }
  }

  const { error: auditError } = await admin.from('audit_logs').insert({
    actor_id: actor.id,
    actor_name: actor.displayName,
    actor_role: actor.role,
    target_type: 'account_request',
    target_id: id,
    action: 'ACCOUNT_REQUEST_APPROVED',
    summary: `${row.discord_username} 가입 신청 승인 (권한: ${requestedRole})`,
    before_data: { status: 'pending' },
    after_data: { status: 'approved', profileId: row.auth_user_id },
  });

  return NextResponse.json({
    success: true,
    status: 'approved',
    whitelistLinkPending,
    auditLogPending: Boolean(auditError),
   });
}
