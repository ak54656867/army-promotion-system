import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { canReviewStage1Or2 } from '@/lib/constants';
import { getStage1Evaluator } from '@/lib/ai/stage1-evaluator';
import { getPromotionRepository } from '@/lib/repository';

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

  if (application.status === 'WHITELISTED') {
    return NextResponse.json(
      { error: '1차 서류가 제출된 건에 대해서만 AI 가채점을 실행할 수 있습니다.' },
      { status: 409 }
    );
  }

  const evaluator = getStage1Evaluator();
  const draft = await evaluator.evaluateStage1(application);
  const updated = await repo.saveStage1AiDraft(user, id, draft);

  return NextResponse.json({ application: updated, draft });
}
