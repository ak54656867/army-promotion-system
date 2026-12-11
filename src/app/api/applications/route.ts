import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ROLE_LABELS } from '@/lib/constants';
import { getStage1Evaluator } from '@/lib/ai/stage1-evaluator';
import type { Stage1AiDraft } from '@/types/domain';
import { sendDiscordPromotionWebhook } from '@/lib/discord/webhook';
import { getPromotionRepository } from '@/lib/repository';
import { submitApplicationSchema } from '@/lib/validators';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  const repo = getPromotionRepository();
  const applications = await repo.listApplications(user);
  return NextResponse.json({ applications, mode: repo.mode });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  if (user.role !== 'applicant') {
    return NextResponse.json({ error: '1차 진급 신청서는 화이트리스트에 등록된 진급신청자 본인만 제출할 수 있습니다.' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = submitApplicationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? '신청서 항목을 확인하세요.' }, { status: 400 });
  }

  const repo = getPromotionRepository();
  const existing = await repo.getApplicationById(parsed.data.applicationId);
  if (!existing) return NextResponse.json({ error: '화이트리스트에 연결된 신청서를 찾을 수 없습니다.' }, { status: 404 });
  if (existing.discordId !== user.discordId) {
    return NextResponse.json({ error: '본인 계정에 부여된 진급 신청 권한이 아닙니다.' }, { status: 403 });
  }
  if (existing.status !== 'WHITELISTED') {
    return NextResponse.json({ error: '이미 1차 신청서가 제출되었거나 제출 가능한 상태가 아닙니다.' }, { status: 409 });
  }

  const { applicationId, ...submitData } = parsed.data;
  let updated = await repo.submitApplication(user, applicationId, submitData);
  let aiDraft: Stage1AiDraft | null = null;
  let aiError: string | null = null;

  try {
    const evaluator = getStage1Evaluator();
    aiDraft = await evaluator.evaluateStage1(updated);
    updated = await repo.saveStage1AiDraft(user, applicationId, aiDraft);
  } catch (error) {
    aiError = error instanceof Error ? error.message : 'AI 평가 처리 중 오류';
  }

  const applicationDetails = [
    '군번/식별번호: ' + updated.serviceNumber,
    '임관/입대일: ' + updated.enlistmentDate,
    '현재 보직: ' + updated.currentPosition,
    '현 계급 복무 기간: ' + updated.timeInGrade,
    '누적 복무 및 보직 이력: ' + updated.serviceHistorySummary,
    '상훈 및 표창: ' + updated.commendationsSummary,
    '',
    '[진급 신청 사유 / 10점]',
    updated.promotionReason,
    '',
    '[직무 수행 이력 / 10점]',
    updated.dutyPerformanceHistory,
    '',
    '[전입 후 업무 성과 / 15점]',
    updated.postTransferAchievements,
    '',
    '[부대장 종합의견 / 10점]',
    updated.commanderOpinionText || '미제출',
    '',
    '[증빙 링크]',
    ...(updated.evidenceLinks.length ? updated.evidenceLinks.map((link) => link.label + ': ' + link.url) : ['없음']),
    '',
    aiError ? '[AI 평가 오류] ' + aiError : ''
  ].filter(Boolean).join('\n');

  const webhookResult = await sendDiscordPromotionWebhook({
    eventTitle: '1차 진급 신청서 신규 접수 및 AI 평가',
    applicationId: updated.id,
    documentNumber: updated.documentNumber,
    applicantRoblox: updated.robloxNickname,
    applicantDiscord: updated.discordUsername,
    unitName: updated.unitName,
    currentRank: updated.currentRank,
    targetRank: updated.targetRank,
    status: updated.status,
    actorSummary: user.displayName + ' (' + ROLE_LABELS[user.role] + ')',
    summaryNote: aiDraft
      ? '1차 서류 접수 및 AI 가채점이 완료되었습니다. AI 점수는 참고용이며 심의관이 검토·수정·확정해야 합니다.'
      : '1차 서류는 접수되었습니다. AI 자동평가는 설정 또는 API 오류로 실행되지 않아 관리자 확인이 필요합니다.',
    applicationDetails,
    aiDraft
  });

  return NextResponse.json({
    application: updated,
    aiEvaluation: aiDraft ? { completed: true, score: aiDraft.suggestedTotal } : { completed: false, error: aiError },
    webhook: webhookResult
  });
}
