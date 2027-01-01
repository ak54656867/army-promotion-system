import { createSupabaseAdminClient } from '@/lib/supabase/admin';

/**
 * 진급 심사에서 탈락한 신청자의 시스템 계정 전체 권한을 회수한다.
 * 심사 자료는 보존하고, 재가입 신청은 새 계정 신청 절차로 받는다.
 */
export async function revokeAccountAfterPromotionFailure(
  discordId: string,
  reason: string,
  applicationId: string,
): Promise<{ auditLogPending: boolean }> {
  const admin = createSupabaseAdminClient();
  if (!admin) throw new Error('계정 권한 회수를 위한 Supabase 관리 키가 설정되지 않았습니다.');

  const { data: profile, error: profileReadError } = await admin
    .from('profiles')
    .select('id, role')
    .eq('discord_id', discordId)
    .maybeSingle();

  if (profileReadError) throw new Error('탈락 계정 조회 실패: ' + profileReadError.message);
  if (!profile) return { auditLogPending: false };

  // 먼저 프로필 접근을 차단한다. 이후 화이트리스트·가입 신청 상태도 갱신하며,
  // 재가입 API는 이전 반려 이후 새로 등록된 화이트리스트만 자동 인증에 사용한다.
  const { error: profileUpdateError } = await admin
    .from('profiles')
    .update({
      account_access_enabled: false,
      promotion_access_enabled: false,
    })
    .eq('id', profile.id);
  if (profileUpdateError) throw new Error('전체 계정 권한 회수 실패: ' + profileUpdateError.message);

  const { error: whitelistError } = await admin
    .from('promotion_whitelists')
    .update({ is_active: false, applicant_profile_id: null })
    .eq('discord_id', discordId);
  if (whitelistError) throw new Error('기존 화이트리스트 비활성화 실패: ' + whitelistError.message);

  const { error: requestUpdateError } = await admin
    .from('account_requests')
    .update({
      status: 'rejected',
      reviewed_by: null,
      reviewed_by_name: '진급 심사 자동 처리',
      reviewed_at: new Date().toISOString(),
      rejection_reason: reason.slice(0, 500),
    })
    .eq('auth_user_id', profile.id);
  if (requestUpdateError) throw new Error('재가입 신청 상태 갱신 실패: ' + requestUpdateError.message);

  const { error: auditError } = await admin.from('audit_logs').insert({
    actor_id: null,
    actor_name: '시스템 자동 처리',
    actor_role: profile.role,
    target_type: 'application',
    target_id: applicationId,
    action: 'PROMOTION_FAILURE_ACCOUNT_ACCESS_REVOKED',
    summary: '진급 심사 탈락에 따라 계정 전체 권한 회수 및 재가입 신청 상태로 전환',
    before_data: { role: profile.role, account_access_enabled: true },
    after_data: { account_access_enabled: false, reason },
  });
  if (auditError) {
    console.error('[ACCOUNT-ACCESS] account disabled but audit log write failed', {
      applicationId,
      profileId: profile.id,
      error: auditError.message,
    });
  }
  return { auditLogPending: Boolean(auditError) };
}
