import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getPromotionRepository } from '@/lib/repository';
import { integrityEventSchema } from '@/lib/validators';
import { consumeRateLimit } from '@/lib/security/rate-limit';

export async function POST(
  request: Request,
  context: { params: Promise<{ applicationId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  }
  const rate = await consumeRateLimit('AUTH_RATE_LIMITER', `integrity:${user.id}`);
  if (!rate.allowed) {
    const status = rate.reason === 'limited' ? 429 : 503;
    return NextResponse.json(
      { error: rate.reason === 'limited' ? '요청이 너무 많습니다. 잠시 후 다시 시도하세요.' : '보안 요청 제한 기능을 사용할 수 없습니다. 관리자에게 문의하세요.' },
      { status, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } },
    );
  }

  const { applicationId } = await context.params;
  const repo = getPromotionRepository();
  const application = await repo.getApplicationById(applicationId);

  if (!application) {
    return NextResponse.json({ error: '신청서를 찾을 수 없습니다.' }, { status: 404 });
  }

  const isOwner = user.role === 'applicant' && user.promotionAccessEnabled !== false && application.discordId === user.discordId;
  if (!isOwner) {
    return NextResponse.json({ error: '응시자 본인의 면접 무결성 기록만 접수할 수 있습니다.' }, { status: 403 });
  }
  const session = await repo.getInterviewSessionByApplicationId(applicationId);
  if (!session || session.status !== 'IN_PROGRESS' || application.status !== 'STAGE2_INTERVIEW_IN_PROGRESS') {
    return NextResponse.json({ error: '진행 중인 면접 세션이 아닙니다.' }, { status: 409 });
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
