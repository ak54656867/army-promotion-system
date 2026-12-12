import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { scheduleDiscordPromotionWebhook } from '@/lib/discord/webhook';
import { canReviewStage1Or2 } from '@/lib/constants';
import { getStage1Evaluator } from '@/lib/ai/stage1-evaluator';
import { getPromotionRepository } from '@/lib/repository';

export const maxDuration = 60;

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  }

  if (!canReviewStage1Or2(user.role)) {
    return NextResponse.json(
      { error: '1차 AI 가채점 초안 생성은 심의관·처장·부장만 실행할 수 있습니다.' },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const repo = getPromotionRepository();
  const application = await repo.getApplicationById(id);

  if (!application) {
    return NextResponse.json({ error: '심의 문서를 찾을 수 없습니다.' }, { status: 404 });
  }

  if (!['STAGE1_SUBMITTED', 'STAGE1_REVIEWING'].includes(application.status)) {
    return NextResponse.json(
      { error: '1차 서류 접수 또는 심의 진행 상태인 건만 AI 가채점을 실행할 수 있습니다.' },
      { status: 409 }
    );
  }

  try {
    const evaluator = getStage1Evaluator();
    const draft = await evaluator.evaluateStage1(application);
    const updated = await repo.saveStage1AiDraft(user, id, draft);
    scheduleDiscordPromotionWebhook({ eventTitle: '1차 AI 서류평가 초안 생성 및 컨펌 요청', applicationId: updated.id, documentNumber: updated.documentNumber, applicantRoblox: updated.robloxNickname, applicantDiscord: updated.discordUsername, unitName: updated.unitName, currentRank: updated.currentRank, targetRank: updated.targetRank, status: updated.status, actorSummary: `${user.displayName} (${user.role})`, summaryNote: `AI 가채점 ${draft.suggestedTotal}/50점. 담당자 컨펌 전에는 확정되지 않습니다.`, aiDraft: draft, mentionReviewers: true });
    return NextResponse.json({ application: updated, draft });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'AI 서류 평가 중 알 수 없는 오류가 발생했습니다.';
    return NextResponse.json({ error: message, retryable: true }, { status: 502 });
  }
}
