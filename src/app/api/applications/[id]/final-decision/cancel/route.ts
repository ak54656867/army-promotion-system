import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { canMakeFinalDecision, ROLE_LABELS } from '@/lib/constants';
import { scheduleDiscordPromotionWebhook } from '@/lib/discord/webhook';
import { getPromotionRepository } from '@/lib/repository';
import { cancelFinalDecisionSchema } from '@/lib/validators';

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
      { error: '최종 결정 취소는 처장 또는 부장만 처리할 수 있습니다.' },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = cancelFinalDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? '결정 취소 사유를 확인하세요.' },
      { status: 400 }
    );
  }

  const { id } = await context.params;
  const repo = getPromotionRepository();
  const existing = await repo.getApplicationById(id);
  if (!existing) {
    return NextResponse.json({ error: '심의 문서를 찾을 수 없습니다.' }, { status: 404 });
  }
  if (!['APPROVED', 'REJECTED'].includes(existing.status)) {
    return NextResponse.json(
      { error: '최종 인가 또는 반려가 완료된 건만 취소할 수 있습니다.' },
      { status: 409 }
    );
  }

  try {
    const updated = await repo.cancelFinalDecision(user, id, parsed.data.reason);
    scheduleDiscordPromotionWebhook({
      eventTitle: '최종 진급 인가·반려 결정 취소',
      applicationId: updated.id,
      documentNumber: updated.documentNumber,
      applicantRoblox: updated.robloxNickname,
      applicantDiscord: updated.discordUsername,
      unitName: updated.unitName,
      currentRank: updated.currentRank,
      targetRank: updated.targetRank,
      status: updated.status,
      actorSummary: `${user.displayName} (${ROLE_LABELS[user.role]})`,
      summaryNote: `기존 최종 ${existing.finalDecision === 'APPROVED' ? '인가' : '반려'} 결정이 취소되어 최종 인가 대기로 복구되었습니다. ${existing.approvalSerial ? `기존 인가번호 ${existing.approvalSerial} 무효 처리. ` : ''}취소 사유: ${parsed.data.reason}`,
      useFinalChannel: true,
    });
    return NextResponse.json({ application: updated, notification: { pending: true } });
  } catch (error) {
    const message = error instanceof Error ? error.message : '최종 결정 취소 중 오류가 발생했습니다.';
    return NextResponse.json({ error: message }, { status: 409 });
  }
}
