import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

function getDiscordIdentity(user: {
  identities?: Array<{ provider?: string; id?: string; identity_data?: Record<string, unknown> }> | null;
  user_metadata?: Record<string, unknown>;
}) {
  const identity = user.identities?.find((item) => item.provider === 'discord');
  const identityData = identity?.identity_data ?? {};
  const metadata = user.user_metadata ?? {};
  // Supabase identity.id may be an internal UUID, not Discord's numeric snowflake ID.
  // Authentication identity must come only from Supabase's provider identity payload.
  // user_metadata is user-editable and must never be trusted as a Discord account identifier.
  const candidates = [identityData.provider_id, identityData.sub, identityData.id];
  const discordId = candidates.find((value): value is string => typeof value === 'string' && /^\d{15,22}$/.test(value)) ?? null;
  const discordUsername =
    (typeof metadata.full_name === 'string' && metadata.full_name) ||
    (typeof metadata.global_name === 'string' && metadata.global_name) ||
    (typeof metadata.user_name === 'string' && metadata.user_name) ||
    (typeof metadata.name === 'string' && metadata.name) ||
    'Discord 사용자';
  return { discordId, discordUsername };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = 'https://roka-personnel-command.kimroka.workers.dev';
  const code = url.searchParams.get('code');
  if (!code) return NextResponse.redirect(new URL('/login?error=oauth_code_missing', origin));

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.redirect(new URL('/login?error=supabase_not_configured', origin));

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    return NextResponse.redirect(new URL('/login?error=oauth_exchange_failed', origin));
  }

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) {
    return NextResponse.redirect(new URL('/login?error=oauth_user_missing', origin));
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.redirect(new URL('/login?error=server_configuration_missing', origin));
  }

  const { data: existingProfile, error: existingProfileError } = await admin
    .from('profiles')
    .select('id, account_access_enabled')
    .eq('id', user.id)
    .maybeSingle();
  if (existingProfileError) {
    return NextResponse.redirect(new URL('/login?error=profile_lookup_failed', origin));
  }
  if (existingProfile) {
    // Disabled applicants must reach the reapplication page, not loop through the protected dashboard.
    return NextResponse.redirect(new URL(existingProfile.account_access_enabled === false ? '/register' : '/', origin));
  }

  const { discordId, discordUsername } = getDiscordIdentity(user);
  if (!discordId || !/^\d{15,22}$/.test(discordId)) {
    return NextResponse.redirect(new URL('/register?error=discord_identity_missing', origin));
  }

  const { data: existingDiscordProfile, error: existingDiscordProfileError } = await admin
    .from('profiles')
    .select('id')
    .eq('discord_id', discordId)
    .maybeSingle();
  if (existingDiscordProfileError) {
    return NextResponse.redirect(new URL('/login?error=discord_lookup_failed', origin));
  }
  if (existingDiscordProfile && existingDiscordProfile.id !== user.id) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL('/login?error=discord_already_linked', origin));
  }

  const { data: whitelist, error: whitelistLookupError } = await admin
    .from('promotion_whitelists')
    .select('*')
    .eq('discord_id', discordId)
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (whitelistLookupError) {
    return NextResponse.redirect(new URL('/login?error=whitelist_lookup_failed', origin));
  }
  if (!whitelist) return NextResponse.redirect(new URL('/register', origin));

  const metadata = user.user_metadata ?? {};
  const displayName =
    (typeof metadata.full_name === 'string' && metadata.full_name) ||
    (typeof metadata.global_name === 'string' && metadata.global_name) ||
    discordUsername;

  const { error: profileError } = await admin.from('profiles').upsert({
    id: user.id,
    email: user.email ?? null,
    display_name: displayName,
    role: 'applicant',
    unit_name: whitelist.unit_name,
    current_rank: whitelist.current_rank,
    roblox_nickname: whitelist.roblox_nickname,
    discord_username: discordUsername,
    discord_id: discordId,
  }, { onConflict: 'id' });

  if (profileError) {
    return NextResponse.redirect(new URL('/login?error=profile_provision_failed', origin));
  }

  await admin.from('promotion_whitelists')
    .update({ applicant_profile_id: user.id })
    .eq('id', whitelist.id);
  await admin.from('promotion_applications')
    .update({ applicant_profile_id: user.id })
    .eq('whitelist_id', whitelist.id);

  // A newly provisioned whitelist applicant should land directly on the first-stage application form.
  return NextResponse.redirect(new URL('/apply', origin));
}
