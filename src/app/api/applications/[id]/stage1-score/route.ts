import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import {
  canReviewStage1Or2,
  ROLE_LABELS,
  STAGE1_PASS_CUTOFF,
} from '@/lib/constants';
import { scheduleDiscordPromotionWebhook } from '@/lib/discord/webhook';
import { getPromotionRepository } from '@/lib/repository';
import { stage1ScoreSchema } from '@/lib/validators';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  }

  if (!canReviewStage1Or2(user.role)) {
    return NextResponse.json(
      { error: '1차 심의 채점은 심의관·처장·부장만 수행할 수 있습니다.' },
      { status: 403 }
    );
  }

  const { id } = await context.params;

  try {
    const repo = getPromotionRepository();
    const existing = await repo.getApplicationById(id);

    if (!existing) {
      return NextResponse.json({ error: '심의 문서를 찾을 수 없습니다.' }, { status: 404 });
    }

    if (existing.status !== 'STAGE1_SUBMITTED' && existing.status !== 'STAGE1_REVIEWING') {
      return NextResponse.json(
        { error: '1차 심의 접수 또는 심의 진행 상태인 건만 채점할 수 있습니다.' },
        { status: 409 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = stage1ScoreSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? '채점 입력값을 확인하세요.' },
        { status: 400 }
      );
    }

    if (parsed.data.finalizeStage1 && existing.stage1AiDraft?.disciplineReviewHold) {
      return NextResponse.json(
        { error: 'AI 평가에서 징계 심의 보류가 표시되었습니다. 공식 징계 기록을 확인해 입력하고, 1차 점수를 임시 저장한 뒤 AI 가채점을 다시 실행하세요. 중대·반복 징계로 정상 직무 수행이 불가능하다고 판단되면 심의를 진행하지 마세요.' },
        { status: 409 }
      );
    }

    if (parsed.data.finalizeStage1 && parsed.data.disciplineRecordNotes.trim().length < 5) {
      return NextResponse.json(
        { error: '징계 기록을 확인한 결과를 5자 이상 입력해야 1차 평가를 확정할 수 있습니다. 무징계라면 공식 조회 결과를 기재하세요.' },
        { status: 409 }
      );
    }

    const { application, nextStatus } = await repo.saveStage1Score(user, id, parsed.data);

    const eventTitle =
      nextStatus === 'STAGE2_INTERVIEW_PENDING'
        ? '1차 서류 심의 통과 (2차 AI 구술 면접 전환)'
        : nextStatus === 'STAGE1_FAILED'
          ? '1차 서류 심의 탈락 확정'
          : '1차 심의 점수 임시 저장';

    const summaryNote =
      nextStatus === 'STAGE2_INTERVIEW_PENDING'
        ? `1차 평가 합계 ${application.stage1Total}/50점 (기준 ${STAGE1_PASS_CUTOFF}점 이상)으로 2차 웹 AI 구술 면접 응시 권한이 열렸습니다.`
        : nextStatus === 'STAGE1_FAILED'
          ? `1차 평가 합계 ${application.stage1Total}/50점 (기준 ${STAGE1_PASS_CUTOFF}점 미만)으로 1차 탈락 처리되었습니다.`
          : `1차 심의 중간 점수(${application.stage1Total}/50점)가 저장되었습니다.`;

    scheduleDiscordPromotionWebhook({
      eventTitle,
      applicationId: application.id,
      documentNumber: application.documentNumber,
      applicantRoblox: application.robloxNickname,
      applicantDiscord: application.discordUsername,
      unitName: application.unitName,
      currentRank: application.currentRank,
      targetRank: application.targetRank,
      status: application.status,
      actorSummary: `${user.displayName} (${ROLE_LABELS[user.role]})`,
      summaryNote,
      mentionReviewers: true,
    });

    return NextResponse.json({ application, notification: { pending: true } });
  } catch (error) {
    const message = error instanceof Error ? error.message : '1차 심의 점수 저장 중 알 수 없는 오류가 발생했습니다.';
    return NextResponse.json(
      { error: `1차 심의 처리 실패: ${message}`, code: 'STAGE1_SCORE_SAVE_FAILED' },
      { status: 500 }
    );
  }
}
