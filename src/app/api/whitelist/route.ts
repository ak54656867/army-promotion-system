import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ARMY_RANKS, ARMY_UNITS, ROLE_LABELS } from '@/lib/constants';
import { scheduleDiscordPromotionWebhook } from '@/lib/discord/webhook';
import { getPromotionRepository } from '@/lib/repository';
import { createWhitelistSchema } from '@/lib/validators';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  }

  const repo = getPromotionRepository();
  const whitelists = await repo.listWhitelists(user);
  return NextResponse.json({ whitelists, mode: repo.mode });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  }
  if (user.role !== 'liaison' && user.role !== 'department_head') {
    return NextResponse.json(
      { error: '대상자 화이트리스트 등록 권한이 없습니다. (육군연락망 전용)' },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = createWhitelistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? '입력값을 확인하세요.' },
      { status: 400 }
    );
  }

  const currentRankIndex = ARMY_RANKS.indexOf(parsed.data.currentRank as (typeof ARMY_RANKS)[number]);
  const targetRankIndex = ARMY_RANKS.indexOf(parsed.data.targetRank as (typeof ARMY_RANKS)[number]);
  if (currentRankIndex < 0 || targetRankIndex < 0) {
    return NextResponse.json({ error: '현재 계급과 진급 계급을 목록에서 선택하세요.' }, { status: 400 });
  }
  if (targetRankIndex <= currentRankIndex) {
    return NextResponse.json({ error: '진급 계급은 현재 계급보다 높게 선택해야 합니다.' }, { status: 400 });
  }
  if (!ARMY_UNITS.includes(parsed.data.unitName as (typeof ARMY_UNITS)[number])) {
    return NextResponse.json({ error: '등록된 부대를 선택하세요.' }, { status: 400 });
  }

  try {
    const repo = getPromotionRepository();
    const { whitelist, application } = await repo.createWhitelist(user, parsed.data);

    scheduleDiscordPromotionWebhook({
      eventTitle: '진급 대상자 등록 및 1차 제출 권한 개방',
      applicationId: application.id,
      documentNumber: application.documentNumber,
      applicantRoblox: application.robloxNickname,
      applicantDiscord: application.discordUsername,
      unitName: application.unitName,
      currentRank: application.currentRank,
      targetRank: application.targetRank,
      status: application.status,
      actorSummary: `${user.displayName} (${ROLE_LABELS[user.role]})`,
      summaryNote: '화이트리스트 등록이 완료되어 대상자의 1차 진급 신청서 제출 권한이 열렸습니다.',
    });

    return NextResponse.json(
      { whitelist, application, webhook: { sent: false, reason: '백그라운드 전송 대기' } },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '화이트리스트 등록 실패' },
      { status: 400 }
    );
  }
}
