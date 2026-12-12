import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { canReviewStage1Or2 } from '@/lib/constants';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getPromotionRepository } from '@/lib/repository';

const COMMON_SCALE = [10, 8, 6, 4];
const PERSONAL_SCALE = [15, 12, 9, 6];

export async function GET(_request: Request, context: { params: Promise<{ applicationId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  if (!canReviewStage1Or2(user.role)) return NextResponse.json({ error: '심의관 전용 기능입니다.' }, { status: 403 });
  const { applicationId } = await context.params;
  const application = await getPromotionRepository().getApplicationById(applicationId);
  if (!application) return NextResponse.json({ error: '신청서를 찾을 수 없습니다.' }, { status: 404 });
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: '운영 DB 연결이 필요합니다.' }, { status: 503 });
  const { data, error } = await admin.from('stage2_reviewer_scores').select('reviewer_id, reviewer_name, reviewer_role, question_scores, total_score, comment, updated_at').eq('application_id', applicationId).order('created_at', { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ reviews: data ?? [], ownReview: (data ?? []).find((row) => row.reviewer_id === user.id) ?? null });
}

export async function POST(request: Request, context: { params: Promise<{ applicationId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  if (!canReviewStage1Or2(user.role)) return NextResponse.json({ error: '2차 독립 채점은 심의관·처장·부장만 할 수 있습니다.' }, { status: 403 });
  const { applicationId } = await context.params;
  const repo = getPromotionRepository();
  const application = await repo.getApplicationById(applicationId);
  const session = await repo.getInterviewSessionByApplicationId(applicationId);
  if (!application || !session) return NextResponse.json({ error: '면접 기록을 찾을 수 없습니다.' }, { status: 404 });
  if (application.status !== 'STAGE2_REVIEW_PENDING' || session.status !== 'COMPLETED') return NextResponse.json({ error: '완료된 2차 면접만 채점할 수 있습니다.' }, { status: 409 });
  const body = await request.json().catch(() => null);
  if (!body || !Array.isArray(body.questionScores) || body.questionScores.length !== 4 || typeof body.comment !== 'string' || !body.comment.trim()) {
    return NextResponse.json({ error: '4개 문항의 점수와 심의 의견을 모두 입력하세요.' }, { status: 400 });
  }
  const questionScores = body.questionScores.map((item: unknown, index: number) => {
    const scoreInput =
      item && typeof item === 'object'
        ? (item as Record<string, unknown>)
        : {};
    return {
      index,
      score: Number(scoreInput.score),
      rationale: String(scoreInput.rationale ?? '').trim().slice(0, 1200),
      maxScore: index < 2 ? 10 : 15,
    };
  });
  for (let i = 0; i < 4; i++) {
    if (!(indexScale(i).includes(questionScores[i].score))) return NextResponse.json({ error: `문항 ${i + 1}의 점수가 허용 척도와 일치하지 않습니다.` }, { status: 400 });
    if (questionScores[i].score < questionScores[i].maxScore && questionScores[i].rationale.length < 5) return NextResponse.json({ error: `문항 ${i + 1}은 만점 미만이므로 구체적인 감점 근거가 필요합니다.` }, { status: 400 });
  }
  const totalScore = questionScores.reduce((sum: number, item: { score: number }) => sum + item.score, 0);
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: '운영 DB 연결이 필요합니다.' }, { status: 503 });
  const { data, error } = await admin.from('stage2_reviewer_scores').upsert({
    application_id: applicationId,
    reviewer_id: user.id,
    reviewer_name: user.displayName,
    reviewer_role: user.role,
    question_scores: questionScores,
    total_score: totalScore,
    comment: body.comment.trim().slice(0, 3000),
  }, { onConflict: 'application_id,reviewer_id' }).select('*').single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await admin.from('audit_logs').insert({
    actor_id: user.id, actor_name: user.displayName, actor_role: user.role,
    target_type: 'interview', target_id: applicationId, action: 'STAGE2_INDEPENDENT_SCORE_SAVED',
    summary: `${application.documentNumber} 2차 독립 채점 저장 (${totalScore}/50점)`,
    after_data: { totalScore, questionScores },
  });
  const { data: all, error: listError } = await admin.from('stage2_reviewer_scores').select('reviewer_id, reviewer_name, total_score').eq('application_id', applicationId);
  if (listError) return NextResponse.json({ error: listError.message }, { status: 500 });
  const average = all?.length ? Number((all.reduce((sum, row) => sum + Number(row.total_score), 0) / all.length).toFixed(1)) : 0;
  return NextResponse.json({ review: data, reviewerCount: all?.length ?? 0, averageScore: average });
}

function indexScale(index: number) {
  return index < 2 ? COMMON_SCALE : PERSONAL_SCALE;
}
