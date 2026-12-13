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

export async function POST() {
  return NextResponse.json({ error: '2차 평가는 AI가 전담하므로 심의관의 수동 채점은 비활성화되었습니다.' }, { status: 410 });
}
