import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { canWriteCommanderOpinion, ROLE_LABELS } from '@/lib/constants';
import { scheduleDiscordPromotionWebhook } from '@/lib/discord/webhook';
import { getPromotionRepository } from '@/lib/repository';
import { commanderOpinionSchema } from '@/lib/validators';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  }

  if (!canWriteCommanderOpinion(user.role)) {
    return NextResponse.json(
      { error: '지휘관 종합 의견은 부대장 또는 참모장만 작성할 수 있습니다.' },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const repo = getPromotionRepository();
  const existing = await repo.getApplicationById(id);

  if (!existing) {
    return NextResponse.json({ error: '심의 문서를 찾을 수 없습니다.' }, { status: 404 });
  }

  if (existing.unitName !== user.unitName) {
    return NextResponse.json(
      { error: `본인 소속 부대(${user.unitName}) 인원의 심의 건에 대해서만 의견을 작성할 수 있습니다.` },
      { status: 403 }
    );
  }

  if (existing.status !== 'STAGE1_SUBMITTED' && existing.status !== 'STAGE1_REVIEWING') {
    return NextResponse.json(
      { error: '1차 서류 접수 또는 심의 진행 중인 건에 대해서만 지휘관 종합 의견을 작성할 수 있습니다.' },
      { status: 409 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = commanderOpinionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? '입력값을 확인하세요.' },
      { status: 400 }
    );
  }

  const updated = await repo.saveCommanderOpinion(user, id, parsed.data);

  scheduleDiscordPromotionWebhook({
    eventTitle: '지휘관 종합 의견 등록 완료',
    applicationId: updated.id,
    documentNumber: updated.documentNumber,
    applicantRoblox: updated.robloxNickname,
    applicantDiscord: updated.discordUsername,
    unitName: updated.unitName,
    currentRank: updated.currentRank,
    targetRank: updated.targetRank,
    status: updated.status,
    actorSummary: `${user.displayName} (${ROLE_LABELS[user.role]})`,
    summaryNote: '소속 부대 지휘관 종합 의견이 입력되었습니다. 심의관 1차 평가가 가능합니다.',
  });

  return NextResponse.json({ application: updated, notification: { pending: true } });
}
