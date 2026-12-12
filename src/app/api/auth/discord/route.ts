import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const supabase = await createSupabaseServerClient();
  // Always send OAuth callbacks to the Cloudflare production origin. Do not derive
  // this from the incoming host, which could be an old/unused deployment URL.
  const configuredOrigin = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const origin = configuredOrigin ? new URL(configuredOrigin).origin : new URL(request.url).origin;

  if (!supabase) {
    return NextResponse.redirect(new URL('/login?error=supabase_not_configured', origin));
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'discord',
    options: {
      redirectTo: new URL('/auth/callback', origin).toString(),
      scopes: 'identify email',
    },
  });

  if (error || !data.url) {
    return NextResponse.redirect(new URL('/login?error=oauth_exchange_failed', origin));
  }

  return NextResponse.redirect(data.url);
}
