import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { canViewAuditLogs } from '@/lib/constants';
import { getPromotionRepository } from '@/lib/repository';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  }

  if (!canViewAuditLogs(user.role)) {
    return NextResponse.json(
      { error: '감사 로그 열람 권한이 없습니다.' },
      { status: 403 }
    );
  }

  const repo = getPromotionRepository();
  const logs = await repo.listAuditLogs(150);
  return NextResponse.json({ logs });
}
