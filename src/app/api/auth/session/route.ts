import { NextResponse } from 'next/server';
import {
  DEMO_SESSION_COOKIE,
  DEMO_USERS,
  getCurrentUser,
  isDemoModeEnabled,
  signDemoUserId,
} from '@/lib/auth';
import { getPromotionRepository } from '@/lib/repository';

export async function GET() {
  const user = await getCurrentUser();
  const repo = getPromotionRepository();
  const demoMode = isDemoModeEnabled();

  return NextResponse.json({
    user,
    demoMode,
    repositoryMode: repo.mode,
    demoUsers: demoMode ? DEMO_USERS : [],
  });
}

export async function POST(request: Request) {
  if (!isDemoModeEnabled()) {
    return NextResponse.json(
      { error: '운영 모드에서는 데모 역할 전환을 사용할 수 없습니다.' },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const userId = typeof body?.userId === 'string' ? body.userId : '';
  const targetUser = DEMO_USERS.find((u) => u.id === userId);

  if (!targetUser) {
    return NextResponse.json({ error: '유효하지 않은 시연 계정입니다.' }, { status: 400 });
  }

  const response = NextResponse.json({ user: targetUser });
  response.cookies.set(DEMO_SESSION_COOKIE, signDemoUserId(targetUser.id), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });

  return response;
}
