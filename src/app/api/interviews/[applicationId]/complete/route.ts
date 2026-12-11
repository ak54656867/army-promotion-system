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

  if (session.status === 'COMPLETED') {
    return NextResponse.json({ session, application });
  }

  const engine = getInterviewEngine();
  const evaluation = await engine.evaluateInterviewTranscript({
    application,
    messages: session.messages,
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
