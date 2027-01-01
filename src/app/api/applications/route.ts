import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getPromotionRepository } from '@/lib/repository';
import { submitApplicationSchema } from '@/lib/validators';
import { consumeRateLimit } from '@/lib/security/rate-limit';

export const maxDuration = 60;

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  if (user.role === 'applicant' && user.promotionAccessEnabled === false) return NextResponse.json({ error: '진급 신청 권한이 회수된 계정입니다.' }, { status: 403 });
  const repo = getPromotionRepository();
  const applications = await repo.listApplications(user);
  return NextResponse.json({ applications, mode: repo.mode });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  if (user.role !== 'applicant' || user.promotionAccessEnabled === false) {
    return NextResponse.json({ error: '1차 진급 신청서는 화이트리스트에 등록된 진급신청자 본인만 제출할 수 있습니다.' }, { status: 403 });
  }

  const rate = await consumeRateLimit('AI_RATE_LIMITER', `app-submit:${user.id}`, 3);
  if (!rate.allowed) {
    const status = rate.reason === 'limited' ? 429 : 503;
    return NextResponse.json(
      { error: rate.reason === 'limited' ? '요청이 너무 많습니다. 잠시 후 다시 시도하세요.' : '보안 요청 제한 기능을 사용할 수 없습니다. 잠시 후 다시 시도하세요.' },
      { status, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = submitApplicationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? '신청서 항목을 확인하세요.' }, { status: 400 });
  }

  const repo = getPromotionRepository();
  const existing = await repo.getApplicationById(parsed.data.applicationId);
  if (!existing) return NextResponse.json({ error: '화이트리스트에 연결된 신청서를 찾을 수 없습니다.' }, { status: 404 });
  if (existing.discordId !== user.discordId) {
    return NextResponse.json({ error: '본인 계정에 부여된 진급 신청 권한이 아닙니다.' }, { status: 403 });
  }
  if (existing.status !== 'WHITELISTED') {
    return NextResponse.json({ error: '이미 1차 신청서가 제출되었거나 제출 가능한 상태가 아닙니다.' }, { status: 409 });
  }

  const { applicationId, ...submitData } = parsed.data;
  let application;
  let auditLogPending = false;
  try {
    application = await repo.submitApplication(user, applicationId, submitData);
  } catch (error) {
    // The application update may have committed before its audit-log insert failed.
    // Detect the saved submission and report its real state instead of a false submit failure.
    const latest = await repo.getApplicationById(applicationId).catch(() => null);
    const submissionWasCommitted = Boolean(
      latest &&
      latest.status !== 'WHITELISTED' &&
      latest.submittedAt &&
      latest.enlistmentDate === submitData.enlistmentDate &&
      latest.disciplineRecordNotes === submitData.disciplineRecordNotes &&
      latest.currentPosition === submitData.currentPosition &&
      latest.timeInGrade === submitData.timeInGrade &&
      latest.serviceHistorySummary === submitData.serviceHistorySummary &&
      latest.commendationsSummary === submitData.commendationsSummary &&
      latest.promotionReason === submitData.promotionReason &&
      latest.dutyPerformanceHistory === submitData.dutyPerformanceHistory &&
      latest.postTransferAchievements === submitData.postTransferAchievements &&
      latest.futureServicePlan === submitData.futureServicePlan &&
      JSON.stringify(latest.evidenceLinks) === JSON.stringify(submitData.evidenceLinks)
    );
    if (!submissionWasCommitted || !latest) {
      const message = error instanceof Error ? error.message : '신청서 제출에 실패했습니다.';
      return NextResponse.json({ error: message }, { status: 409 });
    }
    application = latest;
    auditLogPending = true;
    console.error('[APPLICATION] submission committed but audit log write failed', {
      applicationId,
      error: error instanceof Error ? error.message : String(error),
    });
  }

  // The detail page explicitly invokes the protected evaluation endpoint after navigation.
  // This avoids relying on a detached after() callback for critical scoring on Workers.
  return NextResponse.json({
    application,
    auditLogPending,
    aiEvaluation: { completed: false, pending: true, automatic: true },
  }, { status: 202, headers: { 'Cache-Control': 'no-store' } });
}
