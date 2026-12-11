import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getCurrentUser } from '@/lib/auth';

function readDiscordIdentity(user: {
  identities?: Array<{ provider?: string; id?: string }> | null;
  user_metadata?: Record<string, unknown>;
}) {
  const identity = user.identities?.find((item) => item.provider === 'discord');
  const metadata = user.user_metadata ?? {};
  const discordId = identity?.id ??
    (typeof metadata.provider_id === 'string' ? metadata.provider_id : null) ??
    (typeof metadata.sub === 'string' ? metadata.sub : null);
  const discordUsername =
    (typeof metadata.full_name === 'string' && metadata.full_name) ||
    (typeof metadata.global_name === 'string' && metadata.global_name) ||
    (typeof metadata.user_name === 'string' && metadata.user_name) ||
    (typeof metadata.name === 'string' && metadata.name) || 'Discord 사용자';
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
  const robloxNickname = typeof body?.robloxNickname === 'string' ? body.robloxNickname.trim() : '';
  const currentRank = typeof body?.currentRank === 'string' ? body.currentRank.trim() : '';
  const unitName = typeof body?.unitName === 'string' ? body.unitName.trim() : '';
  if (robloxNickname.length < 2 || robloxNickname.length > 60 ||
      currentRank.length < 1 || currentRank.length > 20 ||
      unitName.length < 2 || unitName.length > 80) {
    return NextResponse.json({ error: '로블록스 닉네임, 계급, 소속 부대를 올바르게 입력하세요.' }, { status: 400 });
  }

  const { discordId, discordUsername } = readDiscordIdentity(user);
  if (!discordId || !/^\d{15,22}$/.test(discordId)) {
    return NextResponse.json({ error: 'Discord 고유 ID를 확인할 수 없습니다. 관리자에게 문의하세요.' }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: '서버의 Supabase Service Role 설정이 필요합니다.' }, { status: 503 });

  const { data: whitelist } = await admin.from('promotion_whitelists')
    .select('id').eq('discord_id', discordId).eq('is_active', true).limit(1).maybeSingle();
  if (whitelist) {
    return NextResponse.json({ error: '이미 진급 대상자 화이트리스트에 등록되어 있습니다. 다시 로그인해 주세요.' }, { status: 409 });
  }

  const displayName = typeof user.user_metadata?.global_name === 'string'
    ? user.user_metadata.global_name
    : discordUsername;
  const { error } = await admin.from('account_requests').upsert({
    auth_user_id: user.id,
    discord_id: discordId,
    discord_username: discordUsername,
    display_name: displayName,
    roblox_nickname: robloxNickname,
    current_rank: currentRank,
    unit_name: unitName,
    status: 'pending',
    reviewed_by: null,
    reviewed_by_name: null,
    reviewed_at: null,
    rejection_reason: null,
  }, { onConflict: 'auth_user_id' });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ success: true, message: '가입 신청이 접수되었습니다. 담당자의 승인 후 시스템을 이용할 수 있습니다.' }, { status: 201 });
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  if (!['liaison', 'director', 'department_head'].includes(user.role)) {
    return NextResponse.json({ error: '가입 신청 관리 권한이 없습니다.' }, { status: 403 });
  }
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: 'Supabase 관리 키가 설정되지 않았습니다.' }, { status: 503 });
  const { data, error } = await admin.from('account_requests').select('*').order('created_at', { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ requests: data ?? [] });
}
