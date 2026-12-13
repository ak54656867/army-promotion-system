import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { consumeRateLimit } from '@/lib/security/rate-limit';

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  if (user.role !== 'liaison' && user.role !== 'department_head') {
    return NextResponse.json({ error: '화이트리스트 권한 회수는 육군연락망 또는 인사참모부장만 할 수 있습니다.' }, { status: 403 });
  }
  const rate = await consumeRateLimit('AUTH_RATE_LIMITER', `whitelist:${user.id}`);
  if (!rate.allowed) {
    const status = rate.reason === 'limited' ? 429 : 503;
    return NextResponse.json(
      { error: rate.reason === 'limited' ? '요청이 너무 많습니다. 잠시 후 다시 시도하세요.' : '보안 요청 제한 기능을 사용할 수 없습니다. 관리자에게 문의하세요.' },
      { status, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } },
    );
  }

  const { id } = await context.params;
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: 'Supabase 관리 키가 설정되지 않았습니다.' }, { status: 503 });

  const { data: whitelist, error: readError } = await admin
    .from('promotion_whitelists')
    .select('id, roblox_nickname, discord_id, applicant_profile_id, is_active, cycle_name')
    .eq('id', id)
    .maybeSingle();
  if (readError) return NextResponse.json({ error: readError.message }, { status: 400 });
  if (!whitelist) return NextResponse.json({ error: '화이트리스트 항목을 찾을 수 없습니다.' }, { status: 404 });
  if (!whitelist.is_active) return NextResponse.json({ error: '이미 비활성화된 화이트리스트입니다.' }, { status: 409 });

  const { error: whitelistUpdateError } = await admin
    .from('promotion_whitelists')
    .update({ is_active: false })
    .eq('id', id)
    .eq('is_active', true);
  if (whitelistUpdateError) return NextResponse.json({ error: whitelistUpdateError.message }, { status: 400 });

  if (whitelist.applicant_profile_id) {
    const { error: profileUpdateError } = await admin
      .from('profiles')
      .update({ promotion_access_enabled: false })
      .eq('id', whitelist.applicant_profile_id)
      .eq('role', 'applicant');
    if (profileUpdateError) {
      return NextResponse.json({ error: '화이트리스트는 비활성화됐지만 신청자 권한 회수에 실패했습니다. 관리자에게 문의하세요.' }, { status: 500 });
    }
  }

  await admin.from('audit_logs').insert({
    actor_id: user.id,
    actor_name: user.displayName,
    actor_role: user.role,
    target_type: 'whitelist',
    target_id: id,
    action: 'WHITELIST_DEACTIVATED',
    summary: `${whitelist.roblox_nickname} (${whitelist.discord_id}) 화이트리스트 비활성화 및 진급 신청 권한 회수`,
    before_data: { is_active: true },
    after_data: { is_active: false, promotion_access_enabled: false, cycle_name: whitelist.cycle_name },
  });

  return NextResponse.json({ success: true, isActive: false, historyPreserved: true });
}
