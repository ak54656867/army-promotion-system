import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { DEMO_SESSION_COOKIE } from '@/lib/auth';

export async function POST() {
  const supabase = await createSupabaseServerClient();

  if (supabase) {
    const { error } = await supabase.auth.signOut();
    if (error) {
      return NextResponse.json(
        { error: '로그아웃 처리에 실패했습니다.' },
        { status: 500 }
      );
    }
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(DEMO_SESSION_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });

  return response;
}
