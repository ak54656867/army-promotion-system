import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { canReviewStage1Or2 } from '@/lib/constants';
import { getPromotionRepository } from '@/lib/repository';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  }

  const { id } = await context.params;
  const repo = getPromotionRepository();
  const application = await repo.getApplicationById(id);

  if (!application) {
    return NextResponse.json({ error: '진급 심의 건을 찾을 수 없습니다.' }, { status: 404 });
  }

  const isBoardOrLiaison =
    canReviewStage1Or2(user.role) || user.role === 'liaison';
  const isUnitCommander =
    (user.role === 'commander' || user.role === 'chief_of_staff') &&
    application.unitName === user.unitName;
  const isOwner =
    user.role === 'applicant' && application.discordId === user.discordId;

  if (!isBoardOrLiaison && !isUnitCommander && !isOwner) {
    return NextResponse.json(
      { error: '해당 진급 심의 문서를 열람할 권한이 없습니다.' },
      { status: 403 }
    );
  }

  const canSeeInterview = canReviewStage1Or2(user.role) || isOwner;
  const interview = canSeeInterview
    ? await repo.getInterviewSessionByApplicationId(application.id)
    : null;

  return NextResponse.json({ application, interview });
}
