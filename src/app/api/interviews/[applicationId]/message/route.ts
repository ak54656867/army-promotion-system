import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { consumeRateLimit } from '@/lib/security/rate-limit';
import { ROLE_LABELS } from '@/lib/constants';
import { getInterviewEngine } from '@/lib/ai/interview-engine';
import { scheduleDiscordPromotionWebhook } from '@/lib/discord/webhook';
import { getPromotionRepository } from '@/lib/repository';
import { revokeAccountAfterPromotionFailure } from '@/lib/account-access';
import { interviewAnswerSchema } from '@/lib/validators';

export const maxDuration = 60;

export async function POST(
  request: Request,
  context: { params: Promise<{ applicationId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  }
  const rate = await consumeRateLimit('AI_RATE_LIMITER', `ai:${user.id}`, 1);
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
    return NextResponse.json({ error: '진행 중인 면접 세션을 찾을 수 없습니다.' }, { status: 404 });
  }

  const isOwner = user.role === 'applicant' && user.promotionAccessEnabled !== false && application.discordId === user.discordId;
  if (!isOwner) {
    return NextResponse.json({ error: '면접 답변은 배정된 신청자 본인만 제출할 수 있습니다.' }, { status: 403 });
  }
  if (session.status === 'COMPLETED') {
    if (session.aiDraftScore === null || !session.aiDraftBreakdown || !session.aiDraftSummary) {
      return NextResponse.json({
        error: '면접 세션은 종료됐지만 저장된 AI 평가 결과를 확인할 수 없습니다. 관리자 확인이 필요합니다.',
        completed: false,
      }, { status: 503 });
    }

    const committedStatuses = ['FINAL_APPROVAL_PENDING', 'STAGE2_FAILED', 'APPROVED', 'REJECTED'];
    let completedSession = session;
    let updatedApplication = application;
    let recoveredNow = false;

    if (committedStatuses.includes(application.status)) {
      if (application.stage2FinalScore !== session.aiDraftScore) {
        return NextResponse.json({
          error: '면접 세션 점수와 신청서 최종 점수가 일치하지 않습니다. 관리자 확인이 필요합니다.',
          persistenceState: { sessionStatus: session.status, applicationStatus: application.status },
        }, { status: 409 });
      }
    } else if (application.status === 'STAGE2_INTERVIEW_IN_PROGRESS') {
      try {
        const resumed = await repo.completeInterviewSession({
          user,
          applicationId,
          aiDraftScore: session.aiDraftScore,
          aiDraftBreakdown: session.aiDraftBreakdown,
          aiDraftSummary: session.aiDraftSummary,
        });
        completedSession = resumed.session;
        updatedApplication = resumed.application;
        recoveredNow = true;
      } catch (error) {
        const [latestSession, latestApplication] = await Promise.all([
          repo.getInterviewSessionByApplicationId(applicationId).catch(() => null),
          repo.getApplicationById(applicationId).catch(() => null),
        ]);
        const recovered = Boolean(
          latestSession?.status === 'COMPLETED' &&
          latestSession.aiDraftScore !== null &&
          latestApplication &&
          committedStatuses.includes(latestApplication.status) &&
          latestApplication.stage2FinalScore === latestSession.aiDraftScore
        );
        if (!recovered || !latestSession || !latestApplication) {
          return NextResponse.json({
            error: '저장된 AI 평가 결과는 보존되어 있습니다. 신청서 상태 복구가 아직 완료되지 않았습니다. 심의관에게 복구를 요청하세요.',
            evaluationPending: true,
            evaluationError: error instanceof Error ? error.message.slice(0, 400) : '알 수 없는 복구 오류',
            session: latestSession ?? session,
            application: latestApplication ?? application,
            persistenceState: {
              sessionStatus: latestSession?.status ?? 'UNKNOWN',
              applicationStatus: latestApplication?.status ?? 'UNKNOWN',
            },
          }, { status: 503 });
        }
        completedSession = latestSession;
        updatedApplication = latestApplication;
        recoveredNow = true;
      }
    } else {
      return NextResponse.json({
        error: '종료된 면접과 연결된 신청서가 복구 가능한 상태가 아닙니다.',
        persistenceState: { sessionStatus: session.status, applicationStatus: application.status },
      }, { status: 409 });
    }

    let accountAccessRevocationPending = false;
    let accountAccessAuditLogPending = false;
    if (updatedApplication.status === 'STAGE2_FAILED') {
      try {
        const revocation = await revokeAccountAfterPromotionFailure(
          updatedApplication.discordId,
          `2차 AI 구술 면접 미통과: ${completedSession.aiDraftScore}/50점`,
          updatedApplication.id,
        );
        accountAccessAuditLogPending = revocation.auditLogPending;
      } catch (error) {
        accountAccessRevocationPending = true;
        console.error('[INTERVIEW] recovered completion account access revocation failed', error);
      }
    }

    return NextResponse.json({
      session: completedSession,
      application: updatedApplication,
      completed: true,
      recovered: recoveredNow,
      accountAccessRevocationPending,
      accountAccessAuditLogPending,
    });
  }
  if (application.status !== 'STAGE2_INTERVIEW_IN_PROGRESS') {
    return NextResponse.json({ error: '2차 면접 진행 상태가 아닙니다.' }, { status: 409 });
  }

  if (session.status !== 'IN_PROGRESS') {
    return NextResponse.json({ error: '이미 종료된 면접 세션입니다.' }, { status: 409 });
  }

  const body = await request.json().catch(() => null);
  const parsed = interviewAnswerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? '답변을 확인하세요.' },
      { status: 400 }
    );
  }

  const qIndex = session.currentQuestionIndex;
  const currentQ = session.questionsPlan[qIndex];
  if (!currentQ) {
    return NextResponse.json({ error: '현재 문항 정보를 찾을 수 없습니다.' }, { status: 400 });
  }

  // 현재 문항의 마지막 AI 질문(최초 질문 또는 꼬리질문) 이후 답변이 이미 저장됐는지 확인한다.
  // HTTP 오류 후 재시도하더라도 동일 답변을 중복 저장하지 않고 중단된 처리를 이어간다.
  let lastPromptIndex = -1;
  let lastFollowUpIndex = -1;
  for (let index = 0; index < session.messages.length; index += 1) {
    const message = session.messages[index];
    if (message.questionIndex !== qIndex) continue;
    if (message.sender === 'ai' && (message.messageType === 'question' || message.messageType === 'followup')) {
      lastPromptIndex = index;
      if (message.messageType === 'followup') lastFollowUpIndex = index;
    }
  }
  let existingAnswerIndex = -1;
  for (let index = lastPromptIndex + 1; index < session.messages.length; index += 1) {
    const message = session.messages[index];
    if (message.questionIndex === qIndex && message.sender === 'applicant' && message.messageType === 'answer') {
      existingAnswerIndex = index;
    }
  }

  const hasFollowUpAlready = lastFollowUpIndex >= 0;
  const answerAlreadySaved = existingAnswerIndex >= 0;
  const lastPrompt = lastPromptIndex >= 0 ? session.messages[lastPromptIndex] : null;
  if (!lastPrompt) {
    return NextResponse.json({ error: '현재 문항의 서버 질문 기록을 확인할 수 없어 답변 시간을 검증하지 못했습니다.' }, { status: 409 });
  }
  const promptCreatedAt = Date.parse(lastPrompt.createdAt);
  if (!Number.isFinite(promptCreatedAt)) {
    return NextResponse.json({ error: '서버 질문 시작 시각을 확인할 수 없어 답변을 안전하게 저장하지 못했습니다.' }, { status: 503 });
  }
  const serverElapsedSeconds = Math.max(0, Math.floor((Date.now() - promptCreatedAt) / 1000));
  const serverTimedOut = serverElapsedSeconds >= currentQ.timeLimitSec;
  const effectiveAnswer = answerAlreadySaved
    ? session.messages[existingAnswerIndex].content.replace(' [시간 만료 자동 제출]', '')
    : parsed.data.content;

  // 1. 해당 질문의 답변 시간과 시간 초과 여부는 브라우저가 아니라 서버 질문 시각으로 계산한다.
  if (!answerAlreadySaved) {
    await repo.appendInterviewMessage({
      sessionId: session.id,
      questionIndex: qIndex,
      sender: 'applicant',
      messageType: 'answer',
      content: serverTimedOut
        ? `${parsed.data.content} [시간 만료 자동 제출]`
        : parsed.data.content,
      elapsedSeconds: serverElapsedSeconds,
    });
  }

  // The answer may have been committed before the timeout event write failed.
  // Retry from the saved timeout marker so the integrity event is not silently lost.
  const answerTimedOut = answerAlreadySaved
    ? session.messages[existingAnswerIndex].content.includes('[시간 만료 자동 제출]')
    : serverTimedOut;
  const timeoutEventAlreadySaved = session.integrityEvents.some(
    (event) => event.type === 'TIME_EXPIRED' && event.questionIndex === qIndex
  );
  if (answerTimedOut && !timeoutEventAlreadySaved) {
    await repo.recordIntegrityEvent(applicationId, {
      type: 'TIME_EXPIRED',
      questionIndex: qIndex,
      timestamp: new Date().toISOString(),
      detail: `문항 ${qIndex + 1} 제한시간 만료로 자동 제출됨`,
    });
  }

  const engine = getInterviewEngine();

  // 2-A. 꼬리질문 미출제 상태 -> 꼬리질문 발송.
  // 이전 요청이 답변 저장 직후 실패했더라도 기존 답변을 사용해 이어서 처리한다.
  if (!hasFollowUpAlready) {
    const followUpText = await engine.generateFollowUpOrTransition({
      application,
      question: currentQ,
      applicantAnswer: effectiveAnswer,
      isFollowUpPhase: false,
      conversation: session.messages.filter((message) => message.questionIndex === qIndex),
    });

    if (followUpText) {
      await repo.appendInterviewMessage({
        sessionId: session.id,
        questionIndex: qIndex,
        sender: 'ai',
        messageType: 'followup',
        content: followUpText,
        elapsedSeconds: null,
      });

      const refreshed = await repo.getInterviewSessionByApplicationId(applicationId);
      return NextResponse.json({ session: refreshed, completed: false });
    }
  }

  // 2-B. 추가 확인이 불필요하면 다음 본문 문항으로 이동
  const nextIndex = qIndex + 1;
  if (nextIndex < session.questionsPlan.length) {
    const nextQ = session.questionsPlan[nextIndex];
    await repo.appendInterviewMessage({
      sessionId: session.id,
      questionIndex: nextIndex,
      sender: 'ai',
      messageType: 'question',
      content: nextQ.prompt,
      elapsedSeconds: null,
      nextQuestionIndex: nextIndex,
    });

    const refreshed = await repo.getInterviewSessionByApplicationId(applicationId);
    return NextResponse.json({ session: refreshed, completed: false });
  }

  // 2-C. 마지막 문항 꼬리질문까지 완료 -> 면접 종료 및 AI 채점 초안 자동 생성
  const latestSession = await repo.getInterviewSessionByApplicationId(applicationId);
  if (!latestSession) {
    return NextResponse.json({ error: '면접 기록을 다시 불러오지 못했습니다. 재시도하면 저장된 답변부터 이어서 처리합니다.' }, { status: 503 });
  }

  let evaluation: Awaited<ReturnType<ReturnType<typeof getInterviewEngine>['evaluateInterviewTranscript']>>;
  try {
    evaluation = await engine.evaluateInterviewTranscript({
      application,
      messages: latestSession.messages,
      questionsPlan: latestSession.questionsPlan,
      pasteBlockCount: latestSession.pasteBlockCount,
      tabSwitchCount: latestSession.tabSwitchCount,
    });
  } catch (error) {
    console.error('[INTERVIEW] final AI evaluation threw unexpectedly', error);
    const recoverableSession = await repo.getInterviewSessionByApplicationId(applicationId).catch(() => null);
    return NextResponse.json({
      error: '마지막 답변은 저장되었습니다. AI 최종 평가 처리 중 오류가 발생했습니다. 저장된 답변으로 재시도할 수 있습니다.',
      evaluationPending: true,
      session: recoverableSession ?? latestSession,
    }, { status: 503 });
  }

  // AI 채점 실패는 탈락이나 0점으로 처리하지 않는다. 세션은 진행 상태로 두고 재평가할 수 있게 한다.
  if (evaluation.breakdown.evaluationStatus === 'FAILED') {
    return NextResponse.json({
      error: '모든 면접 답변은 저장되었습니다. AI 최종 채점에 실패하여 면접 기록을 보존한 채 평가 재시도를 기다리고 있습니다.',
      evaluationPending: true,
      session: latestSession,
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
    console.error('[INTERVIEW] finalization failed after AI evaluation', error);
    const [recoverableSession, recoverableApplication] = await Promise.all([
      repo.getInterviewSessionByApplicationId(applicationId).catch(() => null),
      repo.getApplicationById(applicationId).catch(() => null),
    ]);

    // The database may have committed the completion before a later audit/log step failed.
    const applicationFinalized = Boolean(
      recoverableApplication &&
      ['FINAL_APPROVAL_PENDING', 'STAGE2_FAILED'].includes(recoverableApplication.status) &&
      recoverableApplication.stage2FinalScore === evaluation.score
    );
    if (recoverableSession?.status === 'COMPLETED' && applicationFinalized && recoverableApplication) {
      // Continue through shared post-commit actions, including account revocation and notification.
      completion = { session: recoverableSession, application: recoverableApplication };
    } else {
      return NextResponse.json({
        error: '모든 답변과 AI 평가 결과는 보존되었습니다. 면접 종료 저장 단계에서 오류가 발생했습니다. 입력을 다시 하지 말고 저장된 답변으로 재시도하세요.',
        evaluationPending: true,
        session: recoverableSession ?? latestSession,
        application: recoverableApplication ?? application,
        persistenceState: {
          sessionStatus: recoverableSession?.status ?? 'UNKNOWN',
          applicationStatus: recoverableApplication?.status ?? 'UNKNOWN',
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
      // The interview result is already committed; expose the pending security action for recovery.
      console.error('[INTERVIEW] post-completion account access revocation failed', error);
    }
  }

  try {
    scheduleDiscordPromotionWebhook({
    eventTitle: '2차 웹 AI 구술 면접 응시 완료',
    applicationId: updatedApp.id,
    documentNumber: updatedApp.documentNumber,
    applicantRoblox: updatedApp.robloxNickname,
    applicantDiscord: updatedApp.discordUsername,
    unitName: updatedApp.unitName,
    currentRank: updatedApp.currentRank,
    targetRank: updatedApp.targetRank,
    status: updatedApp.status,
    actorSummary: `${user.displayName} (${ROLE_LABELS[user.role]})`,
    summaryNote: `2차 면접이 종료되었습니다. (AI 초안 ${evaluation.score}/50점 · 이탈 ${completedSession.tabSwitchCount}회 · 붙여넣기 차단 ${completedSession.pasteBlockCount}회) 심의관 검토 후 최종 점수를 확정하세요. 면접 전문과 문항별 AI 가채점은 첨부 파일을 확인하세요.`,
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
      '===== AI 문항별 가채점 =====',
      JSON.stringify(evaluation.breakdown, null, 2),
      '',
      `AI 가채점 합계: ${evaluation.score}/50점 (최종 확정 점수가 아님)`,
      evaluation.summary,
    ].join('\\n'),
    });
  } catch (error) {
    // Discord notification is a side effect; it must never undo or hide a completed interview.
    console.error('[INTERVIEW] post-completion Discord notification scheduling failed', error);
  }

  return NextResponse.json({
    session: completedSession,
    application: updatedApp,
    completed: true,
    accountAccessRevocationPending,
      accountAccessAuditLogPending,
  });
}
