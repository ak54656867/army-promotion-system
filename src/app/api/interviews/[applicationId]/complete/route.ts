import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { canReviewStage1Or2, ROLE_LABELS } from '@/lib/constants';
import { getInterviewEngine } from '@/lib/ai/interview-engine';
import { sendDiscordPromotionWebhook } from '@/lib/discord/webhook';
import { getPromotionRepository } from '@/lib/repository';

export async function POST(
  _request: Request,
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
    return NextResponse.json({ error: '면접 세션을 찾을 수 없습니다.' }, { status: 404 });
  }

  const isOwner = user.role === 'applicant' && application.discordId === user.discordId;
  const isBoard = canReviewStage1Or2(user.role);
  if (!isOwner && !isBoard) {
    return NextResponse.json({ error: '면접 종료 권한이 없습니다.' }, { status: 403 });
  }
  if (session.status !== 'IN_PROGRESS' || application.status !== 'STAGE2_INTERVIEW_IN_PROGRESS') {
    return NextResponse.json({ error: '진행 중인 면접만 종료할 수 있습니다.' }, { status: 409 });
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
  const evaluation = await engine.evaluateInterviewTranscript({
    application,
    messages: session.messages,
    questionsPlan: session.questionsPlan,
    pasteBlockCount: session.pasteBlockCount,
    tabSwitchCount: session.tabSwitchCount,
  });

  const { session: completedSession, application: updatedApp } =
    await repo.completeInterviewSession({
      user,
      applicationId,
      aiDraftScore: evaluation.score,
      aiDraftBreakdown: evaluation.breakdown,
      aiDraftSummary: evaluation.summary,
    });

  await sendDiscordPromotionWebhook({
    eventTitle: '2차 웹 AI 구술 면접 조기 종료 및 채점 초안 생성',
    applicationId: updatedApp.id,
    documentNumber: updatedApp.documentNumber,
    applicantRoblox: updatedApp.robloxNickname,
    applicantDiscord: updatedApp.discordUsername,
    unitName: updatedApp.unitName,
    currentRank: updatedApp.currentRank,
    targetRank: updatedApp.targetRank,
    status: updatedApp.status,
    actorSummary: `${user.displayName} (${ROLE_LABELS[user.role]})`,
    summaryNote: `AI 채점 초안 ${evaluation.score}/50점 생성 완료. 심의관 검토 및 점수 확정이 필요합니다.`,
  });

  return NextResponse.json({ session: completedSession, application: updatedApp });
}
