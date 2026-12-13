import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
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

  // 현재 문항에 이미 꼬리질문이 출제되었는지 확인
  const hasFollowUpAlready = session.messages.some(
    (m) => m.questionIndex === qIndex && m.messageType === 'followup'
  );

  // 1. 응시자 답변 저장
  await repo.appendInterviewMessage({
    sessionId: session.id,
    questionIndex: qIndex,
    sender: 'applicant',
    messageType: 'answer',
    content: parsed.data.timedOut
      ? `${parsed.data.content} [시간 만료 자동 제출]`
      : parsed.data.content,
    elapsedSeconds: parsed.data.elapsedSeconds,
  });

  if (parsed.data.timedOut) {
    await repo.recordIntegrityEvent(applicationId, {
      type: 'TIME_EXPIRED',
      questionIndex: qIndex,
      timestamp: new Date().toISOString(),
      detail: `문항 ${qIndex + 1} 제한시간 만료로 자동 제출됨`,
    });
  }

  const engine = getInterviewEngine();

  // 2-A. 꼬리질문 미출제 상태 -> 꼬리질문 발송
  if (!hasFollowUpAlready) {
    const followUpText = await engine.generateFollowUpOrTransition({
      application,
      question: currentQ,
      applicantAnswer: parsed.data.content,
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
  const evaluation = await engine.evaluateInterviewTranscript({
    application,
    messages: latestSession?.messages ?? session.messages,
    questionsPlan: session.questionsPlan,
    pasteBlockCount: latestSession?.pasteBlockCount ?? session.pasteBlockCount,
    tabSwitchCount: latestSession?.tabSwitchCount ?? session.tabSwitchCount,
  });

  const { session: completedSession, application: updatedApp } =
    await repo.completeInterviewSession({
      user,
      applicationId,
      aiDraftScore: evaluation.score,
      aiDraftBreakdown: evaluation.breakdown,
      aiDraftSummary: evaluation.summary,
    });

  if (updatedApp.status === 'STAGE2_FAILED') {
    await revokeAccountAfterPromotionFailure(
      updatedApp.discordId,
      `2차 AI 구술 면접 미통과: ${evaluation.score}/50점`,
      updatedApp.id,
    );
  }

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

  return NextResponse.json({
    session: completedSession,
    application: updatedApp,
    completed: true,
  });
}
