import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { STAGE2_PASS_CUTOFF, canReviewStage1Or2, ROLE_LABELS } from '@/lib/constants';
import { consumeRateLimit } from '@/lib/security/rate-limit';
import { getInterviewEngine } from '@/lib/ai/interview-engine';
import { scheduleDiscordPromotionWebhook } from '@/lib/discord/webhook';
import { getPromotionRepository } from '@/lib/repository';
import { revokeAccountAfterPromotionFailure } from '@/lib/account-access';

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

  const { applicationId } = await context.params;
  const repo = getPromotionRepository();
  const application = await repo.getApplicationById(applicationId);
  const session = await repo.getInterviewSessionByApplicationId(applicationId);

  if (!application || !session) {
    return NextResponse.json({ error: '면접 세션을 찾을 수 없습니다.' }, { status: 404 });
  }

  const isOwner = user.role === 'applicant' && user.promotionAccessEnabled !== false && application.discordId === user.discordId;
  const isBoard = canReviewStage1Or2(user.role);
  if (!isOwner && !isBoard) {
    return NextResponse.json({ error: '면접 종료 권한이 없습니다.' }, { status: 403 });
  }
  const committedStatuses = ['FINAL_APPROVAL_PENDING', 'STAGE2_FAILED', 'APPROVED', 'REJECTED'];
  const alreadyCommitted = Boolean(
    session.status === 'COMPLETED' &&
    session.aiDraftScore !== null &&
    committedStatuses.includes(application.status) &&
    application.stage2FinalScore === session.aiDraftScore
  );
  const canResumeSavedResult = Boolean(
    session.status === 'COMPLETED' &&
    application.status === 'STAGE2_INTERVIEW_IN_PROGRESS' &&
    session.aiDraftScore !== null &&
    session.aiDraftBreakdown &&
    session.aiDraftSummary
  );
  if (alreadyCommitted) {
    let accountAccessRevocationPending = false;
    let accountAccessAuditLogPending = false;
    if (application.status === 'STAGE2_FAILED') {
      try {
        const revocation = await revokeAccountAfterPromotionFailure(
          application.discordId,
          `2차 AI 구술 면접 미통과: ${session.aiDraftScore}/50점`,
          application.id,
        );
        accountAccessAuditLogPending = revocation.auditLogPending;
      } catch (error) {
        accountAccessRevocationPending = true;
        console.error('[INTERVIEW] repeat completion account access revocation failed', error);
      }
    }
    return NextResponse.json({ session, application, completed: true, alreadyCommitted: true, accountAccessRevocationPending,
      accountAccessAuditLogPending, accountAccessAuditLogPending });
  }
  if (!canResumeSavedResult && (session.status !== 'IN_PROGRESS' || application.status !== 'STAGE2_INTERVIEW_IN_PROGRESS')) {
    return NextResponse.json({ error: '진행 중이거나 복구 가능한 면접만 종료할 수 있습니다.' }, { status: 409 });
  }
  if (isOwner && !isBoard) {
    return NextResponse.json({ error: '응시자는 모든 면접 문항을 완료해야 종료할 수 있습니다.' }, { status: 403 });
  }
  const answeredIndexes = new Set(
    session.messages.filter((message) => message.sender === 'applicant' && message.messageType === 'answer')
      .map((message) => message.questionIndex)
  );
  if (session.questionsPlan.length !== 4 || [0, 1, 2, 3].some((index) => !answeredIndexes.has(index))) {
    return NextResponse.json({ error: '공통 질문 2개와 개별 맞춤 질문 2개, 총 4문항의 답변이 모두 기록된 후 면접을 종료할 수 있습니다.' }, { status: 409 });
  }

  const engine = getInterviewEngine();
  const evaluation = canResumeSavedResult
    ? {
        score: session.aiDraftScore as number,
        breakdown: session.aiDraftBreakdown as NonNullable<typeof session.aiDraftBreakdown>,
        summary: session.aiDraftSummary as string,
      }
    : await engine.evaluateInterviewTranscript({
        application,
        messages: session.messages,
        questionsPlan: session.questionsPlan,
        pasteBlockCount: session.pasteBlockCount,
        tabSwitchCount: session.tabSwitchCount,
      });
  if (evaluation.breakdown.evaluationStatus === 'FAILED') {
    return NextResponse.json({
      error: 'AI 2차 평가가 완료되지 않아 심사 결과를 확정하지 않았습니다. AI 연결 상태를 확인한 뒤 재시도하세요.',
      evaluationError: evaluation.breakdown.concerns?.[0] ?? evaluation.summary,
      model: process.env.AI_INTERVIEW_MODEL || 'gpt-5.6-luna',
    }, { status: 503 });
  }

  let completion: Awaited<ReturnType<typeof repo.completeInterviewSession>>;
  try {
    completion = await repo.completeInterviewSession({
      user,
      applicationId,
      aiDraftScore: evaluation.score,
      aiDraftBreakdown: evaluation.breakdown,
      aiDraftSummary: evaluation.summary,
    });
  } catch (error) {
    console.error('[INTERVIEW] reviewer recovery finalization failed', error);
    const [latestSession, latestApplication] = await Promise.all([
      repo.getInterviewSessionByApplicationId(applicationId).catch(() => null),
      repo.getApplicationById(applicationId).catch(() => null),
    ]);
    const applicationFinalized = Boolean(
      latestApplication &&
      ['FINAL_APPROVAL_PENDING', 'STAGE2_FAILED'].includes(latestApplication.status) &&
      latestApplication.stage2FinalScore === evaluation.score
    );
    if (latestSession?.status === 'COMPLETED' && applicationFinalized && latestApplication) {
      // Continue through shared post-commit actions, including account revocation and notification.
      completion = { session: latestSession, application: latestApplication };
    } else {
      const failureDetail = error instanceof Error
        ? error.message.slice(0, 700)
        : '오류 객체에서 상세 메시지를 확인할 수 없습니다.';
      return NextResponse.json({
        error: '저장된 답변은 보존되어 있습니다. AI 평가 결과의 종료 저장 단계에서 오류가 발생했습니다.',
        evaluationError: failureDetail,
        failurePhase: 'INTERVIEW_FINALIZATION',
        evaluationPending: true,
        session: latestSession ?? session,
        application: latestApplication ?? application,
        persistenceState: {
          sessionStatus: latestSession?.status ?? 'UNKNOWN',
          applicationStatus: latestApplication?.status ?? 'UNKNOWN',
          applicationScoreCommitted: applicationFinalized,
        },
      }, { status: 503 });
    }
  }

  const { session: completedSession, application: updatedApp } = completion;

  let accountAccessRevocationPending = false;
    let accountAccessAuditLogPending = false;
  if (updatedApp.status === 'STAGE2_FAILED') {
    try {
      const revocation = await revokeAccountAfterPromotionFailure(
        updatedApp.discordId,
        `2차 AI 구술 면접 미통과: ${evaluation.score}/50점`,
        updatedApp.id,
      );
      accountAccessAuditLogPending = revocation.auditLogPending;
    } catch (error) {
      accountAccessRevocationPending = true;
      console.error('[INTERVIEW] reviewer recovery account access revocation failed', error);
    }
  }

  try {
    scheduleDiscordPromotionWebhook({
    eventTitle: '2차 AI 평가 완료 · 처장·부장 최종 인가 대기',
    applicationId: updatedApp.id,
    documentNumber: updatedApp.documentNumber,
    applicantRoblox: updatedApp.robloxNickname,
    applicantDiscord: updatedApp.discordUsername,
    unitName: updatedApp.unitName,
    currentRank: updatedApp.currentRank,
    targetRank: updatedApp.targetRank,
    status: updatedApp.status,
    actorSummary: `${user.displayName} (${ROLE_LABELS[user.role]})`,
    summaryNote: `AI 2차 정식 평가 ${evaluation.score}/50점 완료. AI 권고: ${evaluation.score >= STAGE2_PASS_CUTOFF ? '통과 권고' : '미통과 권고'}. AI 점수와 관계없이 처장·부장의 최종 인가 또는 반려를 기다립니다. 면접 전문과 문항별 평가 근거를 확인하세요.`,
    mentionReviewers: true,
    interviewReport: [
      '육군인사참모부 2차 구술 면접 기록',
      `문서번호: ${updatedApp.documentNumber}`,
      `대상자: ${updatedApp.robloxNickname} / ${updatedApp.discordUsername}`,
      `소속 및 진급: ${updatedApp.unitName} · ${updatedApp.currentRank} → ${updatedApp.targetRank}`,
      `면접 일시: ${completedSession.completedAt ?? new Date().toISOString()}`,
      `무결성 참고: 탭/창 이탈 ${completedSession.tabSwitchCount}회, 붙여넣기 차단 ${completedSession.pasteBlockCount}회`,
      '',
      '===== 질문 및 답변 전문 =====',
      ...completedSession.messages.map((m) => [`[문항 ${m.questionIndex + 1}] [${m.sender === 'ai' ? '면접관' : m.sender === 'applicant' ? '응시자' : '시스템'}] [${m.messageType}]`, m.content, m.elapsedSeconds === null ? '' : `응답 소요: ${m.elapsedSeconds}초`].filter(Boolean).join('\\n')),
      '',
      '===== AI 문항별 정식 평가 =====',
      JSON.stringify(evaluation.breakdown, null, 2),
      '',
      `AI 최종 평가 합계: ${evaluation.score}/50점`,
      evaluation.summary,
    ].join('\\n'),
    });
  } catch (error) {
    console.error('[INTERVIEW] reviewer recovery Discord notification scheduling failed', error);
  }

  return NextResponse.json({ session: completedSession, application: updatedApp, completed: true, accountAccessRevocationPending,
      accountAccessAuditLogPending, accountAccessAuditLogPending });
}
