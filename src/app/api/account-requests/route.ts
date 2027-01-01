import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getCurrentUser } from '@/lib/auth';
import { consumeRateLimit } from '@/lib/security/rate-limit';
import { ARMY_RANKS, ARMY_UNITS } from '@/lib/constants';

const REQUEST_TYPES = ['personnel_staff', 'army_liaison', 'promotion_applicant'] as const;

function readDiscordIdentity(user: { identities?: Array<{ provider?: string; id?: string; identity_data?: Record<string, unknown> }> | null; user_metadata?: Record<string, unknown> }) {
  const identity = user.identities?.find(item => item.provider === 'discord');
  const identityData = identity?.identity_data ?? {};
  const metadata = user.user_metadata ?? {};
  // Supabase identity.id may be its internal UUID; Discord's snowflake is in provider identity metadata.
  // Never use user-editable user_metadata as an authentication identifier.
  const candidates = [identityData.provider_id, identityData.sub, identityData.id];
  const discordId = candidates.find((value): value is string => typeof value === 'string' && /^\d{15,22}$/.test(value)) ?? null;
  const discordUsername = (typeof metadata.user_name === 'string' && metadata.user_name) || (typeof metadata.username === 'string' && metadata.username) || (typeof metadata.full_name === 'string' && metadata.full_name) || (typeof metadata.global_name === 'string' && metadata.global_name) || (typeof metadata.name === 'string' && metadata.name) || 'Discord 사용자';
  return { discordId, discordUsername };
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Supabase 설정이 필요합니다.' }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Discord 로그인이 필요합니다.' }, { status: 401 });
  const rate = await consumeRateLimit('AUTH_RATE_LIMITER', `signup:${user.id}`);
  if (!rate.allowed) {
    const status = rate.reason === 'limited' ? 429 : 503;
    return NextResponse.json(
      { error: rate.reason === 'limited' ? '요청이 너무 많습니다. 잠시 후 다시 시도하세요.' : '보안 요청 제한 기능을 사용할 수 없습니다. 잠시 후 다시 시도하세요.' },
      { status, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } },
    );
  }



  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: '서버의 Supabase Service Role 설정이 필요합니다.' }, { status: 503 });
  const { data: profile, error: profileLookupError } = await admin
    .from('profiles')
    .select('id, account_access_enabled')
    .eq('id', user.id)
    .maybeSingle();
  if (profileLookupError) return NextResponse.json({ error: '기존 계정 상태를 확인하지 못했습니다. 잠시 후 다시 시도하세요.' }, { status: 503 });
  if (profile && profile.account_access_enabled !== false) return NextResponse.json({ error: '이미 승인된 계정입니다.' }, { status: 409 });

  const body = await request.json().catch(() => null);
  const requestType = typeof body?.requestType === 'string' ? body.requestType : '';
  const robloxNickname = typeof body?.robloxNickname === 'string' ? body.robloxNickname.trim() : '';
  const currentRank = typeof body?.currentRank === 'string' ? body.currentRank.trim() : '';
  const requestedUnit = typeof body?.unitName === 'string' ? body.unitName.trim() : '';
  if (!REQUEST_TYPES.includes(requestType as typeof REQUEST_TYPES[number])) return NextResponse.json({ error: '신청 유형을 선택하세요.' }, { status: 400 });
  const unitName = requestType === 'personnel_staff' ? '육군인사참모부' : requestedUnit;
  if (robloxNickname.length < 2 || robloxNickname.length > 60 || !ARMY_RANKS.includes(currentRank as typeof ARMY_RANKS[number]) || (requestType !== 'personnel_staff' && (unitName === '육군인사참모부' || !ARMY_UNITS.includes(unitName as typeof ARMY_UNITS[number])))) {
    return NextResponse.json({ error: '로블록스 닉네임, 계급 또는 소속 부대를 올바르게 입력하세요.' }, { status: 400 });
  }

  const { discordId, discordUsername } = readDiscordIdentity(user);
  if (!discordId || !/^\d{15,22}$/.test(discordId)) return NextResponse.json({ error: 'Discord 고유 ID를 확인할 수 없습니다. 관리자에게 문의하세요.' }, { status: 400 });
  const displayName = typeof user.user_metadata?.global_name === 'string' ? user.user_metadata.global_name : discordUsername;

  const { data: priorRequest, error: priorRequestError } = await admin
    .from('account_requests')
    .select('id, status, reviewed_at')
    .eq('auth_user_id', user.id)
    .maybeSingle();
  if (priorRequestError) return NextResponse.json({ error: '기존 가입 신청 상태를 확인하지 못했습니다. 잠시 후 다시 시도하세요.' }, { status: 503 });
  if (priorRequest?.status === 'pending') {
    return NextResponse.json({ error: '가입 신청이 이미 접수되어 있습니다. 승인 또는 반려 전까지 신청 정보를 변경할 수 없습니다.' }, { status: 409 });
  }
  if (profile?.account_access_enabled === false && priorRequest?.status !== 'rejected') {
    return NextResponse.json({ error: '비활성화된 계정입니다. 기존 반려 사유를 확인하고 담당 부서에 재가입 가능 여부를 문의하세요.' }, { status: 403 });
  }

  // 최초 관리자 계정은 Discord 고유 ID로 고정합니다. 사용자명만으로 관리자 권한을 부여하지 않습니다.
  const initialAdminDiscordId = '210385093628264448';
  if (discordId === initialAdminDiscordId && requestType === 'personnel_staff') {
    const { data: existingHead, error: existingHeadError } = await admin.from('profiles').select('id').eq('role', 'department_head').limit(1).maybeSingle();
    if (existingHeadError) return NextResponse.json({ error: '최초 관리자 상태를 확인하지 못했습니다. 다시 시도하세요.' }, { status: 503 });
    if (!existingHead) {
      const now = new Date().toISOString();
      const { error: profileError } = await admin.from('profiles').upsert({
        id: user.id, email: user.email ?? null, display_name: displayName, role: 'department_head', account_access_enabled: true, promotion_access_enabled: true,
        unit_name: '육군인사참모부', current_rank: currentRank, roblox_nickname: robloxNickname,
        discord_username: discordUsername, discord_id: discordId,
      }, { onConflict: 'id' });
      if (profileError) return NextResponse.json({ error: profileError.message }, { status: 400 });
      const { error: requestError } = await admin.from('account_requests').upsert({
        auth_user_id: user.id, discord_id: discordId, discord_username: discordUsername, display_name: displayName,
        request_type: requestType, roblox_nickname: robloxNickname, current_rank: currentRank,
        unit_name: '육군인사참모부', status: 'approved', reviewed_at: now,
        reviewed_by_name: '최초 관리자 자동 등록',
      }, { onConflict: 'auth_user_id' });
      if (requestError) return NextResponse.json({ error: requestError.message }, { status: 400 });
      return NextResponse.json({ success: true, redirect: '/', message: '최초 인사참모부장 계정이 등록되었습니다.' }, { status: 201 });
    }
  }

  // 화이트리스트의 Discord 고유 ID가 일치하면 신청자 권한을 자동 부여합니다.
  // 계급·부대·Roblox 닉네임은 사용자가 다시 입력한 값이 아니라 연락망이 등록한 원본을 사용합니다.
  if (requestType === 'promotion_applicant') {
    const { data: whitelist, error: whitelistError } = await admin
      .from('promotion_whitelists')
      .select('id, cycle_name, roblox_nickname, discord_username, discord_id, current_rank, target_rank, unit_name, applicant_profile_id, created_at')
      .eq('discord_id', discordId)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (whitelistError) return NextResponse.json({ error: whitelistError.message }, { status: 400 });
    const whitelistCreatedAfterRejection = Boolean(
      priorRequest?.status === 'rejected' &&
      priorRequest.reviewed_at &&
      new Date(whitelist?.created_at ?? 0).getTime() > new Date(priorRequest.reviewed_at).getTime()
    );
    const mayAutoApproveFromWhitelist = Boolean(
      whitelist && (!profile || profile.account_access_enabled !== false || whitelistCreatedAfterRejection)
    );
    if (whitelist && mayAutoApproveFromWhitelist) {
      if (whitelist.applicant_profile_id && whitelist.applicant_profile_id !== user.id) {
        return NextResponse.json({ error: '해당 화이트리스트는 이미 다른 계정에 연결되어 있습니다. 인사참모부에 문의하세요.' }, { status: 409 });
      }
      const { data: linkedProfile, error: linkedProfileError } = await admin
        .from('profiles').select('id').eq('discord_id', discordId).maybeSingle();
      if (linkedProfileError) return NextResponse.json({ error: linkedProfileError.message }, { status: 400 });
      if (linkedProfile && linkedProfile.id !== user.id) {
        return NextResponse.json({ error: '해당 Discord 계정은 이미 다른 프로필에 연결되어 있습니다.' }, { status: 409 });
      }

      const now = new Date().toISOString();
      const { error: profileError } = await admin.from('profiles').upsert({
        id: user.id,
        email: user.email ?? null,
        display_name: displayName,
        role: 'applicant',
        account_access_enabled: true,
        unit_name: whitelist.unit_name,
        current_rank: whitelist.current_rank,
        roblox_nickname: whitelist.roblox_nickname,
        discord_username: discordUsername || whitelist.discord_username,
        discord_id: discordId,
        promotion_access_enabled: true,
      }, { onConflict: 'id' });
      if (profileError) return NextResponse.json({ error: profileError.message }, { status: 400 });

      const { error: whitelistUpdateError } = await admin
        .from('promotion_whitelists').update({ applicant_profile_id: user.id }).eq('id', whitelist.id);
      if (whitelistUpdateError) return NextResponse.json({ error: whitelistUpdateError.message }, { status: 400 });
      const { error: applicationUpdateError } = await admin
        .from('promotion_applications').update({ applicant_profile_id: user.id }).eq('whitelist_id', whitelist.id);
      if (applicationUpdateError) return NextResponse.json({ error: applicationUpdateError.message }, { status: 400 });

      const { error: requestError } = await admin.from('account_requests').upsert({
        auth_user_id: user.id,
        discord_id: discordId,
        discord_username: discordUsername,
        display_name: displayName,
        request_type: 'promotion_applicant',
        roblox_nickname: whitelist.roblox_nickname,
        current_rank: whitelist.current_rank,
        unit_name: whitelist.unit_name,
        status: 'approved',
        reviewed_by: null,
        reviewed_by_name: '화이트리스트 자동 인증',
        reviewed_at: now,
        rejection_reason: null,
      }, { onConflict: 'auth_user_id' });
      if (requestError) return NextResponse.json({ error: requestError.message }, { status: 400 });

      await admin.from('audit_logs').insert({
        actor_id: user.id,
        actor_name: discordUsername,
        actor_role: 'applicant',
        target_type: 'account_request',
        target_id: user.id,
        action: 'WHITELIST_AUTO_AUTHENTICATED',
        summary: 'Discord 고유 ID 일치로 진급 신청자 권한 자동 부여',
        before_data: null,
        after_data: { whitelist_id: whitelist.id, cycle_name: whitelist.cycle_name, role: 'applicant' },
      });

      return NextResponse.json({
        success: true,
        redirect: '/',
        autoApproved: true,
        message: '화이트리스트의 Discord 계정이 확인되어 진급 신청자 권한이 자동 부여되었습니다.',
      }, { status: 201 });
    }
  }

  const { error } = await admin.from('account_requests').upsert({
    auth_user_id: user.id, discord_id: discordId, discord_username: discordUsername, display_name: displayName,
    request_type: requestType, roblox_nickname: robloxNickname, current_rank: currentRank, unit_name: unitName,
    status: 'pending', reviewed_by: null, reviewed_by_name: null, reviewed_at: null, rejection_reason: null,
  }, { onConflict: 'auth_user_id' });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ success: true, message: '가입 신청이 접수되었습니다. 담당자의 승인 후 시스템을 이용할 수 있습니다.' }, { status: 201 });
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  if (!['personnel_review_chief', 'department_head', 'director'].includes(user.role)) return NextResponse.json({ error: '가입 신청 관리 권한이 없습니다.' }, { status: 403 });
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: 'Supabase 관리 키가 설정되지 않았습니다.' }, { status: 503 });
  const { data, error } = await admin.from('account_requests').select('*').order('created_at', { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: error.message }, { status: 503 });

  const authUserIds = [...new Set((data ?? []).map((row) => row.auth_user_id).filter((id): id is string => typeof id === 'string'))];
  const profileById = new Map<string, { role: string; current_rank: string | null }>();
  if (authUserIds.length > 0) {
    const { data: profiles, error: profilesError } = await admin
      .from('profiles')
      .select('id, role, current_rank')
      .in('id', authUserIds);
    if (profilesError) {
      return NextResponse.json({ error: '가입 신청과 연결된 계정 권한을 확인하지 못했습니다.' }, { status: 503 });
    }
    for (const profile of profiles ?? []) {
      profileById.set(profile.id, { role: profile.role, current_rank: profile.current_rank });
    }
  }

  const requests = (data ?? []).map((row) => {
    const profile = profileById.get(row.auth_user_id);
    return {
      ...row,
      role: profile?.role ?? null,
      current_rank: profile?.current_rank ?? row.current_rank,
    };
  });
  return NextResponse.json({ requests });
}
