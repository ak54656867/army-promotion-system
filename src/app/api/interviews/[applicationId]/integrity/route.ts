import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { canReviewStage1Or2 } from '@/lib/constants';
import { getPromotionRepository } from '@/lib/repository';
import { integrityEventSchema } from '@/lib/validators';

export async function POST(
  request: Request,
  context: { params: Promise<{ applicationId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  }

  const { applicationId } = await context.params;
  const repo = getPromotionRepository();
  const application = await repo.getApplicationById(applicationId);

  if (!application) {
    return NextResponse.json({ error: '신청서를 찾을 수 없습니다.' }, { status: 404 });
  }

  const isOwner = user.role === 'applicant' && application.discordId === user.discordId;
  const isBoard = canReviewStage1Or2(user.role);
  if (!isOwner && !isBoard) {
    return NextResponse.json({ error: '권한이 없습니다.' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = integrityEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: '유효하지 않은 무결성 이벤트입니다.' }, { status: 400 });
  }

  const updated = await repo.recordIntegrityEvent(applicationId, {
    ...parsed.data,
    timestamp: new Date().toISOString(),
  });

  return NextResponse.json({
    pasteBlockCount: updated.pasteBlockCount,
    tabSwitchCount: updated.tabSwitchCount,
    integrityEvents: updated.integrityEvents,
  });
}
