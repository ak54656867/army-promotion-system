import { createSupabaseAdminClient } from '@/lib/supabase/admin';

type WhitelistAccessSnapshot = {
  id: string;
  is_active: boolean;
  applicant_profile_id: string | null;
};

type AccountRequestSnapshot = {
  id: string;
  status: string;
  reviewed_by: string | null;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
};

type AccessSnapshot = {
  role: string;
  account_access_enabled: boolean;
  promotion_access_enabled: boolean;
  whitelists: WhitelistAccessSnapshot[];
  account_request: AccountRequestSnapshot | null;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

/**
 * 진급 심사에서 탈락한 신청자의 시스템 계정 전체 권한을 회수한다.
 * 회수 직전 계정·화이트리스트 상태를 감사 로그에 먼저 스냅샷으로 남겨
 * 추후 정정/결재 취소 시 기존 권한 상태를 안전하게 복원할 수 있게 한다.
 * 심사 자료는 삭제하지 않는다.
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
    .select('id, role, account_access_enabled, promotion_access_enabled')
    .eq('discord_id', discordId)
    .maybeSingle();

  if (profileReadError) throw new Error('탈락 계정 조회 실패: ' + profileReadError.message);
  if (!profile) return { auditLogPending: false };

  // 모든 복원 기준은 실제 변경 전에 읽는다. 조회에 실패하면 임의의 기본값으로
  // 상태를 덮어쓰지 않고 권한 회수 단계 자체를 중단한다.
  const [whitelistRead, accountRequestRead] = await Promise.all([
    admin.from('promotion_whitelists')
      .select('id, is_active, applicant_profile_id')
      .eq('discord_id', discordId),
    admin.from('account_requests')
      .select('id, status, reviewed_by, reviewed_by_name, reviewed_at, rejection_reason')
      .eq('auth_user_id', profile.id)
      .maybeSingle(),
  ]);

  if (whitelistRead.error) throw new Error('기존 화이트리스트 상태를 조회하지 못했습니다: ' + whitelistRead.error.message);
  if (accountRequestRead.error) throw new Error('기존 가입 신청 상태를 조회하지 못했습니다: ' + accountRequestRead.error.message);

  const currentSnapshot: AccessSnapshot = {
    role: profile.role,
    account_access_enabled: profile.account_access_enabled !== false,
    promotion_access_enabled: profile.promotion_access_enabled !== false,
    whitelists: (whitelistRead.data ?? []).map((row) => ({
      id: row.id,
      is_active: row.is_active,
      applicant_profile_id: row.applicant_profile_id,
    })),
    account_request: accountRequestRead.data
      ? {
          id: accountRequestRead.data.id,
          status: accountRequestRead.data.status,
          reviewed_by: accountRequestRead.data.reviewed_by,
          reviewed_by_name: accountRequestRead.data.reviewed_by_name,
          reviewed_at: accountRequestRead.data.reviewed_at,
          rejection_reason: accountRequestRead.data.rejection_reason,
        }
      : null,
  };

  const [previousRevocationRead, previousRestorationRead] = await Promise.all([
    admin.from('audit_logs')
      .select('before_data, created_at')
      .eq('target_type', 'application')
      .eq('target_id', applicationId)
      .in('action', ['PROMOTION_FAILURE_ACCOUNT_ACCESS_SNAPSHOT', 'PROMOTION_FAILURE_ACCOUNT_ACCESS_REVOKED'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin.from('audit_logs')
      .select('after_data, created_at')
      .eq('target_type', 'application')
      .eq('target_id', applicationId)
      .eq('action', 'PROMOTION_FAILURE_ACCOUNT_ACCESS_RESTORED')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (previousRevocationRead.error) throw new Error('기존 권한 회수 스냅샷을 확인하지 못했습니다: ' + previousRevocationRead.error.message);
  if (previousRestorationRead.error) throw new Error('기존 권한 복구 이력을 확인하지 못했습니다: ' + previousRestorationRead.error.message);

  const previousRestorationAfter = asRecord(previousRestorationRead.data?.after_data);
  const restorationCompletedAfterLatestRevocation = Boolean(
    previousRestorationRead.data?.created_at &&
    (!previousRevocationRead.data?.created_at ||
      previousRestorationRead.data.created_at > previousRevocationRead.data.created_at)
  );
  const previousRestorationPending = previousRestorationAfter?.accessRevocationPending === true;
  const canStartNewRevocationCycle =
    !previousRevocationRead.data ||
    (restorationCompletedAfterLatestRevocation && !previousRestorationPending);
  const previousSnapshot = asRecord(previousRevocationRead.data?.before_data);
  const snapshot: Record<string, unknown> =
    !canStartNewRevocationCycle && previousSnapshot
      ? previousSnapshot
      : currentSnapshot;

  // 재시도 중인 동일한 회수 작업은 최초 스냅샷을 재사용한다. 이미 완전히 복원된 뒤
  // 새로 탈락한 경우에만 새로운 스냅샷을 생성해 이전 상태가 덮어써지지 않게 한다.
  let snapshotError: { message: string } | null = null;
  if (canStartNewRevocationCycle) {
    const result = await admin.from('audit_logs').insert({
      actor_id: null,
      actor_name: '시스템 자동 처리',
      actor_role: profile.role,
      target_type: 'application',
      target_id: applicationId,
      action: 'PROMOTION_FAILURE_ACCOUNT_ACCESS_SNAPSHOT',
      summary: '진급 탈락 처리 전 계정 및 화이트리스트 권한 상태 스냅샷',
      before_data: snapshot,
      after_data: { snapshotRecorded: true },
    });
    snapshotError = result.error;
  }
  if (snapshotError) {
    console.error('[ACCOUNT-ACCESS] access snapshot write failed before revocation', {
      applicationId,
      profileId: profile.id,
      error: snapshotError.message,
    });
  }

  // 먼저 프로필 접근을 차단한다. 이후 화이트리스트·가입 신청 상태도 갱신한다.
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
    before_data: snapshot,
    after_data: { account_access_enabled: false, promotion_access_enabled: false, reason },
  });
  if (auditError) {
    console.error('[ACCOUNT-ACCESS] account disabled but audit log write failed', {
      applicationId,
      profileId: profile.id,
      error: auditError.message,
    });
  }
  return { auditLogPending: Boolean(snapshotError || auditError) };
}

/**
 * 진급 실패 기록의 점수 정정 또는 최종 결재 취소 시, 가장 최근의 회수 전
 * 스냅샷을 기준으로 접근 권한을 복원한다. 현재 상태가 여전히 시스템 회수
 * 상태인 항목만 갱신해, 이후 관리자가 별도로 바꾼 권한을 덮어쓰지 않는다.
 */
export async function restoreAccountAccessAfterPromotionFailure(
  discordId: string,
  applicationId: string,
  fallbackWhitelistId: string,
): Promise<{ accessRevocationPending: boolean; auditLogPending: boolean }> {
  const admin = createSupabaseAdminClient();
  if (!admin) return { accessRevocationPending: true, auditLogPending: false };

  const { data: profile, error: profileReadError } = await admin
    .from('profiles')
    .select('id, role, account_access_enabled, promotion_access_enabled')
    .eq('discord_id', discordId)
    .maybeSingle();

  if (profileReadError) {
    console.error('[ACCOUNT-ACCESS] profile lookup failed during restoration', profileReadError);
    return { accessRevocationPending: true, auditLogPending: false };
  }
  if (!profile) return { accessRevocationPending: false, auditLogPending: false };

  const { data: revocationEntry, error: snapshotReadError } = await admin
    .from('audit_logs')
    .select('before_data')
    .eq('target_type', 'application')
    .eq('target_id', applicationId)
    .in('action', ['PROMOTION_FAILURE_ACCOUNT_ACCESS_SNAPSHOT', 'PROMOTION_FAILURE_ACCOUNT_ACCESS_REVOKED'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (snapshotReadError) {
    console.error('[ACCOUNT-ACCESS] access snapshot lookup failed', snapshotReadError);
    return { accessRevocationPending: true, auditLogPending: false };
  }
  if (!revocationEntry) {
    // Without a recorded pre-revocation state, fail closed rather than granting access.
    const alreadyActive = profile.account_access_enabled !== false && profile.promotion_access_enabled !== false;
    return { accessRevocationPending: !alreadyActive, auditLogPending: false };
  }

  const before = asRecord(revocationEntry.before_data) ?? {};
  const targetAccountAccess = typeof before.account_access_enabled === 'boolean'
    ? before.account_access_enabled
    : true;
  const targetPromotionAccess = typeof before.promotion_access_enabled === 'boolean'
    ? before.promotion_access_enabled
    : targetAccountAccess;

  let accessRevocationPending = false;

  if (
    profile.account_access_enabled !== targetAccountAccess ||
    profile.promotion_access_enabled !== targetPromotionAccess
  ) {
    if (profile.account_access_enabled === false && profile.promotion_access_enabled === false) {
      const { data: restoredProfile, error: profileRestoreError } = await admin
        .from('profiles')
        .update({
          account_access_enabled: targetAccountAccess,
          promotion_access_enabled: targetPromotionAccess,
        })
        .eq('id', profile.id)
        .eq('account_access_enabled', false)
        .eq('promotion_access_enabled', false)
        .select('id')
        .maybeSingle();

      if (profileRestoreError || !restoredProfile) {
        accessRevocationPending = true;
        console.error('[ACCOUNT-ACCESS] profile access restoration failed or conflicted', {
          applicationId,
          profileId: profile.id,
          error: profileRestoreError?.message,
        });
      }
    } else {
      accessRevocationPending = true;
      console.warn('[ACCOUNT-ACCESS] profile access changed after revocation; preserving newer state', {
        applicationId,
        profileId: profile.id,
      });
    }
  }

  const whitelistSnapshots = Array.isArray(before.whitelists)
    ? before.whitelists
        .map((item) => asRecord(item))
        .filter((item): item is Record<string, unknown> => Boolean(
          item &&
          typeof item.id === 'string' &&
          typeof item.is_active === 'boolean' &&
          (typeof item.applicant_profile_id === 'string' || item.applicant_profile_id === null)
        ))
        .map((item) => ({
          id: item.id as string,
          is_active: item.is_active as boolean,
          applicant_profile_id: item.applicant_profile_id as string | null,
        }))
    : [{
        // Backward compatibility for older revocation log entries without snapshots.
        id: fallbackWhitelistId,
        is_active: true,
        applicant_profile_id: profile.id,
      }];

  for (const target of whitelistSnapshots) {
    const { data: current, error: currentReadError } = await admin
      .from('promotion_whitelists')
      .select('id, is_active, applicant_profile_id')
      .eq('id', target.id)
      .maybeSingle();

    if (currentReadError || !current) {
      accessRevocationPending = true;
      console.error('[ACCOUNT-ACCESS] whitelist state lookup failed during restoration', {
        applicationId,
        whitelistId: target.id,
        error: currentReadError?.message,
      });
      continue;
    }
    if (current.is_active === target.is_active && current.applicant_profile_id === target.applicant_profile_id) {
      continue;
    }
    if (current.is_active !== false || current.applicant_profile_id !== null) {
      accessRevocationPending = true;
      console.warn('[ACCOUNT-ACCESS] whitelist changed after revocation; preserving newer state', {
        applicationId,
        whitelistId: target.id,
      });
      continue;
    }

    const { data: restoredWhitelist, error: whitelistRestoreError } = await admin
      .from('promotion_whitelists')
      .update({
        is_active: target.is_active,
        applicant_profile_id: target.applicant_profile_id,
      })
      .eq('id', target.id)
      .eq('is_active', false)
      .is('applicant_profile_id', null)
      .select('id')
      .maybeSingle();

    if (whitelistRestoreError || !restoredWhitelist) {
      accessRevocationPending = true;
      console.error('[ACCOUNT-ACCESS] whitelist restoration failed or conflicted', {
        applicationId,
        whitelistId: target.id,
        error: whitelistRestoreError?.message,
      });
    }
  }

  const accountRequest = asRecord(before.account_request);
  if (accountRequest && typeof accountRequest.id === 'string') {
    const targetRequest = {
      status: typeof accountRequest.status === 'string' ? accountRequest.status : 'pending',
      reviewed_by: typeof accountRequest.reviewed_by === 'string' ? accountRequest.reviewed_by : null,
      reviewed_by_name: typeof accountRequest.reviewed_by_name === 'string' ? accountRequest.reviewed_by_name : null,
      reviewed_at: typeof accountRequest.reviewed_at === 'string' ? accountRequest.reviewed_at : null,
      rejection_reason: typeof accountRequest.rejection_reason === 'string' ? accountRequest.rejection_reason : null,
    };
    const { data: currentRequest, error: requestReadError } = await admin
      .from('account_requests')
      .select('id, status, reviewed_by, reviewed_by_name, reviewed_at, rejection_reason')
      .eq('id', accountRequest.id)
      .maybeSingle();

    if (requestReadError || !currentRequest) {
      accessRevocationPending = true;
      console.error('[ACCOUNT-ACCESS] account request state lookup failed during restoration', {
        applicationId,
        error: requestReadError?.message,
      });
    } else {
      const requestAlreadyRestored =
        currentRequest.status === targetRequest.status &&
        currentRequest.reviewed_by === targetRequest.reviewed_by &&
        currentRequest.reviewed_by_name === targetRequest.reviewed_by_name &&
        currentRequest.reviewed_at === targetRequest.reviewed_at &&
        currentRequest.rejection_reason === targetRequest.rejection_reason;

      if (!requestAlreadyRestored) {
        if (currentRequest.status === 'rejected' && currentRequest.reviewed_by_name === '진급 심사 자동 처리') {
          const { data: restoredRequest, error: requestRestoreError } = await admin
            .from('account_requests')
            .update(targetRequest)
            .eq('id', accountRequest.id)
            .eq('status', 'rejected')
            .eq('reviewed_by_name', '진급 심사 자동 처리')
            .select('id')
            .maybeSingle();

          if (requestRestoreError || !restoredRequest) {
            accessRevocationPending = true;
            console.error('[ACCOUNT-ACCESS] account request restoration failed or conflicted', {
              applicationId,
              error: requestRestoreError?.message,
            });
          }
        } else {
          accessRevocationPending = true;
          console.warn('[ACCOUNT-ACCESS] account request changed after revocation; preserving newer state', {
            applicationId,
            requestId: accountRequest.id,
          });
        }
      }
    }
  }

  const { error: auditError } = await admin.from('audit_logs').insert({
    actor_id: null,
    actor_name: '시스템 자동 처리',
    actor_role: profile.role,
    target_type: 'application',
    target_id: applicationId,
    action: 'PROMOTION_FAILURE_ACCOUNT_ACCESS_RESTORED',
    summary: '심의 정정 또는 최종 결재 취소에 따라 기존 계정 접근 상태 복원 시도',
    before_data: {
      account_access_enabled: profile.account_access_enabled,
      promotion_access_enabled: profile.promotion_access_enabled,
    },
    after_data: {
      account_access_enabled: targetAccountAccess,
      promotion_access_enabled: targetPromotionAccess,
      accessRevocationPending,
    },
  });
  if (auditError) {
    console.error('[ACCOUNT-ACCESS] restoration completed or partially completed but audit log write failed', {
      applicationId,
      error: auditError.message,
    });
  }

  return {
    accessRevocationPending,
    auditLogPending: Boolean(auditError),
  };
}
