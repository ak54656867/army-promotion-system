import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { consumeRateLimit } from '@/lib/security/rate-limit';
import { consumeRateLimit } from '@/lib/security/rate-limit';

export async function GET(request: Request) {
  const clientIp = request.headers.get('cf-connecting-ip') ?? 'unknown';
  const rate = await consumeRateLimit('AUTH_RATE_LIMITER', `oauth:${clientIp}`);
  if (!rate.allowed) {
    const status = rate.reason === 'limited' ? 429 : 503;
    return NextResponse.json(
      { error: rate.reason === 'limited' ? '요청이 너무 많습니다. 잠시 후 다시 시도하세요.' : '보안 요청 제한 기능을 사용할 수 없습니다. 잠시 후 다시 시도하세요.' },
      { status, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } },
    );
  }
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
