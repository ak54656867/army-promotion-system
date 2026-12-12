import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const supabase = await createSupabaseServerClient();
  // Canonical production origin: never redirect authentication back to a legacy host.
  const origin = 'https://roka-personnel-command.kimroka.workers.dev';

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
