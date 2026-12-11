import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getCurrentUser } from '@/lib/auth';
import { ARMY_RANKS, ARMY_UNITS } from '@/lib/constants';

const REQUEST_TYPES = ['personnel_staff', 'army_liaison', 'promotion_applicant'] as const;

function readDiscordIdentity(user: { identities?: Array<{ provider?: string; id?: string; identity_data?: Record<string, unknown> }> | null; user_metadata?: Record<string, unknown> }) {
  const identity = user.identities?.find(item => item.provider === 'discord');
  const identityData = identity?.identity_data ?? {};
  const metadata = user.user_metadata ?? {};
  // Supabase identity.id can be its internal UUID; Discord's snowflake ID is in identity_data.sub/provider_id.
  const candidates = [identityData.sub, identityData.provider_id, metadata.provider_id, metadata.sub];
  const discordId = candidates.find((value): value is string => typeof value === 'string' && /^\d{15,22}$/.test(value)) ?? null;
  const discordUsername = (typeof metadata.user_name === 'string' && metadata.user_name) || (typeof metadata.username === 'string' && metadata.username) || (typeof metadata.full_name === 'string' && metadata.full_name) || (typeof metadata.global_name === 'string' && metadata.global_name) || (typeof metadata.name === 'string' && metadata.name) || 'Discord 사용자';
  return { discordId, discordUsername };
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Supabase 설정이 필요합니다.' }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Discord 로그인이 필요합니다.' }, { status: 401 });
  const { data: profile } = await supabase.from('profiles').select('id').eq('id', user.id).maybeSingle();
  if (profile) return NextResponse.json({ error: '이미 승인된 계정입니다.' }, { status: 409 });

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
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: '서버의 Supabase Service Role 설정이 필요합니다.' }, { status: 503 });

  const displayName = typeof user.user_metadata?.global_name === 'string' ? user.user_metadata.global_name : discordUsername;

  const { data: priorRequest, error: priorRequestError } = await admin
    .from('account_requests')
    .select('id, status')
    .eq('auth_user_id', user.id)
    .maybeSingle();
  if (priorRequestError) return NextResponse.json({ error: priorRequestError.message }, { status: 400 });
  if (priorRequest?.status === 'pending') {
    return NextResponse.json({ error: '가입 신청이 이미 접수되어 있습니다. 승인 또는 반려 전까지 신청 정보를 변경할 수 없습니다.' }, { status: 409 });
  }

  // 최초 관리자 계정은 Discord 고유 ID로 고정합니다. 사용자명만으로 관리자 권한을 부여하지 않습니다.
  const initialAdminDiscordId = '210385093628264448';
  if (initialAdminDiscordId && discordId === initialAdminDiscordId && requestType === 'personnel_staff') {
    const { data: existingHead } = await admin.from('profiles').select('id').eq('role', 'department_head').limit(1).maybeSingle();
    if (!existingHead) {
      const { error: profileError } = await admin.from('profiles').upsert({
        id: user.id, email: user.email ?? null, display_name: displayName, role: 'department_head',
        unit_name: '육군인사참모부', current_rank: currentRank, roblox_nickname: robloxNickname,
        discord_username: discordUsername, discord_id: discordId,
      }, { onConflict: 'id' });
      if (profileError) return NextResponse.json({ error: profileError.message }, { status: 400 });
      const { error: requestError } = await admin.from('account_requests').upsert({
        auth_user_id: user.id, discord_id: discordId, discord_username: discordUsername, display_name: displayName,
        request_type: requestType, roblox_nickname: robloxNickname, current_rank: currentRank,
        unit_name: '육군인사참모부', status: 'approved', reviewed_at: new Date().toISOString(),
        reviewed_by_name: '최초 관리자 자동 등록',
      }, { onConflict: 'auth_user_id' });
      if (requestError) return NextResponse.json({ error: requestError.message }, { status: 400 });
      return NextResponse.json({ success: true, redirect: '/', message: '최초 인사참모부장 계정이 등록되었습니다.' }, { status: 201 });
    }
  }

  const { data: whitelist } = await admin.from('promotion_whitelists').select('id').eq('discord_id', discordId).eq('is_active', true).limit(1).maybeSingle();
  if (whitelist) return NextResponse.json({ error: '이미 진급 대상자 화이트리스트에 등록되어 있습니다. 다시 로그인해 주세요.' }, { status: 409 });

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
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ requests: data ?? [] });
}
