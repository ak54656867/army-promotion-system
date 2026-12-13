import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { canMakeFinalDecision } from '@/lib/constants';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getPromotionRepository } from '@/lib/repository';

const MAX_SCORES = [5, 10, 10, 15, 10];

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  if (!canMakeFinalDecision(user.role)) return NextResponse.json({ error: '인사심의처장 또는 인사참모부장만 AI 평가를 수정할 수 있습니다.' }, { status: 403 });
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  if (!body || !Array.isArray(body.scores) || body.scores.length !== 5 || !Array.isArray(body.rationales) || body.rationales.length !== 5) {
    return NextResponse.json({ error: '5개 항목의 점수와 평가 근거가 필요합니다.' }, { status: 400 });
  }
  const scores: number[] = (body.scores as unknown[]).map((value: unknown): number => Number(value));
  const rationales = body.rationales.map((value: unknown) => String(value ?? '').trim().slice(0, 2000));
  if (scores.some((score: number, index: number) => !Number.isFinite(score) || score < 0 || score > MAX_SCORES[index] || !Number.isInteger(score * 2)) || rationales.some((value: string) => value.length < 5)) {
    return NextResponse.json({ error: '점수는 항목별 배점 이내 0.5점 단위로 입력하고, 각 평가 근거는 5자 이상 작성하세요.' }, { status: 400 });
  }
  const supabase = createSupabaseAdminClient();
  if (!supabase) return NextResponse.json({ error: '운영 DB 연결을 확인할 수 없습니다.' }, { status: 503 });
  const { data: row, error: readError } = await supabase.from('promotion_applications')
    .select('id,status,stage1_ai_draft,score_discipline,score_reason,score_duty_history,score_achievements,commander_opinion_score,stage1_total')
    .eq('id', id).maybeSingle();
  if (readError) return NextResponse.json({ error: readError.message }, { status: 500 });
  if (!row || !['STAGE1_REVIEWING', 'STAGE1_SUBMITTED'].includes(row.status) || !row.stage1_ai_draft) return NextResponse.json({ error: '1차 AI 평가 최종 인가 대기 건만 수정할 수 있습니다.' }, { status: 409 });
  const draft = row.stage1_ai_draft as any;
  const before = { scores: draft.suggestedScores, rationale: draft.rationale, total: row.stage1_total };
  const total = Number(scores.reduce((sum: number, score: number) => sum + score, 0).toFixed(1));
  const updatedDraft = {
    ...draft,
    suggestedScores: { discipline: scores[0], reason: scores[1], dutyHistory: scores[2], achievements: scores[3], commanderOpinion: scores[4] },
    suggestedTotal: total,
    rationale: { discipline: rationales[0], reason: rationales[1], dutyHistory: rationales[2], achievements: rationales[3], commanderOpinion: rationales[4] },
    modifiedBy: user.displayName,
    modifiedAt: new Date().toISOString(),
  };
  const { data, error } = await supabase.from('promotion_applications').update({
    stage1_ai_draft: updatedDraft,
    stage1_total: total,
    score_discipline: scores[0], score_reason: scores[1], score_duty_history: scores[2],
    score_achievements: scores[3], commander_opinion_score: scores[4],
  }).eq('id', id).in('status', ['STAGE1_REVIEWING', 'STAGE1_SUBMITTED']).select('*').single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await getPromotionRepository().appendAuditLog({
    actorId: user.id.startsWith('demo-') ? null : user.id, actorName: user.displayName, actorRole: user.role,
    targetType: 'application', targetId: id, action: 'STAGE1_AI_EVALUATION_EDITED',
    summary: '처장·부장이 1차 AI 평가 점수 및 항목별 근거를 수정함',
    beforeData: before, afterData: { scores: updatedDraft.suggestedScores, rationale: updatedDraft.rationale, total },
  });
  return NextResponse.json({ application: data });
}