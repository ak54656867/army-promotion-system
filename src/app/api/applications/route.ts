import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ROLE_LABELS } from '@/lib/constants';
import { sendDiscordPromotionWebhook } from '@/lib/discord/webhook';
import { getPromotionRepository } from '@/lib/repository';
import { submitApplicationSchema } from '@/lib/validators';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  }

  const repo = getPromotionRepository();
  const applications = await repo.listApplications(user);
  return NextResponse.json({ applications, mode: repo.mode });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '인증이 필요합니다.' }, { status: 401 });
  }

  if (user.role !== 'applicant') {
    return NextResponse.json(
      { error: '1차 진급 신청서는 화이트리스트에 등록된 진급신청자 본인만 제출할 수 있습니다.' },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = submitApplicationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? '신청서 항목을 확인하세요.' },
      { status: 400 }
    );
  }

  const repo = getPromotionRepository();
  const existing = await repo.getApplicationById(parsed.data.applicationId);
  if (!existing) {
    return NextResponse.json({ error: '화이트리스트에 연결된 신청서를 찾을 수 없습니다.' }, { status: 404 });
  }

  if (existing.discordId !== user.discordId) {
    return NextResponse.json(
      { error: '본인 계정에 부여된 진급 신청 권한이 아닙니다.' },
      { status: 403 }
    );
  }

  if (existing.status !== 'WHITELISTED') {
    return NextResponse.json(
      { error: '이미 1차 신청서가 제출되었거나 제출 가능한 상태가 아닙니다.' },
      { status: 409 }
    );
  }

  const { applicationId, ...submitData } = parsed.data;
  const updated = await repo.submitApplication(user, applicationId, submitData);

  const webhookResult = await sendDiscordPromotionWebhook({
    eventTitle: '1차 진급 신청서 신규 접수',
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
      '1차 서류 접수가 완료되었습니다. 소속 부대장/참모장 지휘관 종합 의견 작성 및 심의관 검토를 진행하세요.',
  });

  return NextResponse.json({ application: updated, webhook: webhookResult });
}
