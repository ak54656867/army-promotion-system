import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { canMakeFinalDecision, ROLE_LABELS } from '@/lib/constants';
import { sendDiscordPromotionWebhook } from '@/lib/discord/webhook';
import { getPromotionRepository } from '@/lib/repository';
import { finalDecisionSchema } from '@/lib/validators';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  }

  if (!canMakeFinalDecision(user.role)) {
    return NextResponse.json(
      { error: '최종 진급 인가 및 반려는 처장 또는 부장만 처리할 수 있습니다.' },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const repo = getPromotionRepository();
  const existing = await repo.getApplicationById(id);

  if (!existing) {
    return NextResponse.json({ error: '심의 문서를 찾을 수 없습니다.' }, { status: 404 });
  }

  if (existing.status !== 'FINAL_APPROVAL_PENDING' && existing.status !== 'STAGE2_REVIEW_PENDING') {
    return NextResponse.json(
      { error: '2차 면접 심의가 완료된 건에 한해 최종 인가/반려 결정을 진행할 수 있습니다.' },
      { status: 409 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = finalDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? '최종 판정 입력값을 확인하세요.' },
      { status: 400 }
    );
  }

  const updated = await repo.saveFinalDecision(
    user,
    id,
    parsed.data.decision,
    parsed.data.comment
  );

  const totalScore = Number(
    ((updated.stage1Total || 0) + (updated.stage2FinalScore || 0)).toFixed(1)
  );

  const webhookResult = await sendDiscordPromotionWebhook({
    eventTitle:
      parsed.data.decision === 'APPROVED'
        ? '최종 진급 인가 승인 완료'
        : '최종 진급 심의 반려 처리',
    applicationId: updated.id,
    documentNumber: updated.documentNumber,
    applicantRoblox: updated.robloxNickname,
    applicantDiscord: updated.discordUsername,
    unitName: updated.unitName,
    currentRank: updated.currentRank,
    targetRank: updated.targetRank,
    status: updated.status,
    actorSummary: `${user.displayName} (${ROLE_LABELS[user.role]})`,
    summaryNote:
      parsed.data.decision === 'APPROVED'
        ? `최종 합산 ${totalScore}/100점 · 인가번호 ${updated.approvalSerial} 발급 완료. 육본 인사보고서 출력이 가능합니다.`
        : `최종 합산 ${totalScore}/100점 · 최종 심의 반려 처리되었습니다.`,
    useFinalChannel: true,
  });

  return NextResponse.json({ application: updated, webhook: webhookResult });
}
