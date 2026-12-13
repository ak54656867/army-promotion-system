import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { consumeRateLimit } from '@/lib/security/rate-limit';
import { consumeRateLimit } from '@/lib/security/rate-limit';
import { getInterviewEngine } from '@/lib/ai/interview-engine';
import { getPromotionRepository } from '@/lib/repository';

export const maxDuration = 60;

export async function POST(
  _request: Request,
  context: { params: Promise<{ applicationId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  }
  const rate = await consumeRateLimit('AI_RATE_LIMITER', `ai:${user.id}`, 3);
  if (!rate.allowed) {
    const status = rate.reason === 'limited' ? 429 : 503;
    return NextResponse.json(
      { error: rate.reason === 'limited' ? 'AI 요청이 너무 많습니다. 잠시 후 다시 시도하세요.' : '보안 요청 제한 기능을 사용할 수 없습니다. 관리자에게 문의하세요.' },
      { status, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } },
    );
  }

  const rate = await consumeRateLimit('AI_RATE_LIMITER', `ai:${user.id}`, 3);
  if (!rate.allowed) {
    const status = rate.reason === 'limited' ? 429 : 503;
    return NextResponse.json(
      { error: rate.reason === 'limited' ? '요청이 너무 많습니다. 잠시 후 다시 시도하세요.' : '보안 요청 제한 기능을 사용할 수 없습니다. 잠시 후 다시 시도하세요.' },
      { status, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } },
    );
  }
  const { applicationId } = await context.params;
  const repo = getPromotionRepository();
  const application = await repo.getApplicationById(applicationId);

  if (!application) {
    return NextResponse.json({ error: '진급 신청서를 찾을 수 없습니다.' }, { status: 404 });
  }

  const isOwner = user.role === 'applicant' && user.promotionAccessEnabled !== false && application.discordId === user.discordId;

  if (!isOwner) {
    return NextResponse.json(
      { error: '본인에게 배정된 2차 웹 AI 구술 면접만 응시할 수 있습니다.' },
      { status: 403 }
    );
  }

  if (
    application.status !== 'STAGE2_INTERVIEW_PENDING' &&
    application.status !== 'STAGE2_INTERVIEW_IN_PROGRESS'
  ) {
    const existingSession = await repo.getInterviewSessionByApplicationId(applicationId);
    if (existingSession) {
      return NextResponse.json({ session: existingSession, application });
    }
    return NextResponse.json(
      { error: '1차 심의를 통과(35점 이상)한 대상자만 2차 AI 구술 면접을 시작할 수 있습니다.' },
      { status: 409 }
    );
  }

  const existingSession = await repo.getInterviewSessionByApplicationId(applicationId);
  if (existingSession) {
    return NextResponse.json({ session: existingSession, application });
  }

  try {
    const engine = getInterviewEngine();
    const questionsPlan = await engine.buildQuestionsPlan(application);
    if (questionsPlan.length !== 4 || questionsPlan.some((question, index) => question.index !== index || question.prompt.length < 30)) {
      return NextResponse.json({ error: '면접 질문 생성 결과가 기준에 맞지 않습니다. 잠시 후 다시 시도하세요.' }, { status: 502 });
    }
    const session = await repo.startOrResumeInterviewSession(user, applicationId, questionsPlan);
    const refreshedApp = await repo.getApplicationById(applicationId);
    return NextResponse.json({ session, application: refreshedApp });
  } catch (error) {
    const message = error instanceof Error ? error.message : '면접 시작 중 오류가 발생했습니다.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
