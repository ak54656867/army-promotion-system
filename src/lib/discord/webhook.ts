import { STATUS_LABELS } from '@/lib/constants';
import type { PromotionStatus } from '@/types/domain';

export interface DiscordNotificationPayload {
  eventTitle: string;
  applicationId: string;
  documentNumber: string;
  applicantRoblox: string;
  applicantDiscord: string;
  unitName: string;
  currentRank: string;
  targetRank: string;
  status: PromotionStatus;
  actorSummary: string;
  summaryNote?: string;
  useFinalChannel?: boolean;
}

const STATUS_EMBED_COLORS: Record<PromotionStatus, number> = {
  WHITELISTED: 0x4b5563,
  STAGE1_SUBMITTED: 0x1d4ed8,
  STAGE1_REVIEWING: 0x0f766e,
  STAGE1_FAILED: 0xb91c1c,
  STAGE2_INTERVIEW_PENDING: 0x15803d,
  STAGE2_INTERVIEW_IN_PROGRESS: 0xb45309,
  STAGE2_REVIEW_PENDING: 0x0369a1,
  FINAL_APPROVAL_PENDING: 0x9a7b3e,
  APPROVED: 0x166534,
  REJECTED: 0x991b1b,
};

/**
 * 서버 전용 디스코드 웹훅(Embed) 발송기.
 * 보안 원칙:
 * 1) 웹훅 URL은 오직 process.env 에서만 읽으며 클라이언트 번들에 절대 포함되지 않습니다.
 * 2) 진급 신청 사유/직무 이력/지휘관 의견 원문 등 민감 본문은 전송하지 않고
 *    식별자·계급·상태·시스템 이동 링크 위주로 안전하게 발송합니다.
 */
export async function sendDiscordPromotionWebhook(
  payload: DiscordNotificationPayload
): Promise<{ sent: boolean; reason?: string }> {
  const webhookUrl =
    (payload.useFinalChannel && process.env.DISCORD_FINAL_APPROVAL_WEBHOOK_URL) ||
    process.env.DISCORD_WEBHOOK_URL;

  if (!webhookUrl || webhookUrl.includes('your-webhook-id')) {
    return {
      sent: false,
      reason: 'DISCORD_WEBHOOK_URL 미설정 (로컬 시연 환경에서는 로그만 기록됨)',
    };
  }

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');
  const detailUrl = `${baseUrl}/applications/${payload.applicationId}`;

  const embed = {
    title: `[육군인사참모부] ${payload.eventTitle}`,
    description: payload.summaryNote
      ? `${payload.summaryNote}\n\n[심의 시스템에서 상세 열람하기](${detailUrl})`
      : `[심의 시스템에서 상세 열람하기](${detailUrl})`,
    url: detailUrl,
    color: STATUS_EMBED_COLORS[payload.status] ?? 0x23332c,
    fields: [
      {
        name: '문서번호',
        value: `\`${payload.documentNumber}\``,
        inline: true,
      },
      {
        name: '진행 상태',
        value: `**${STATUS_LABELS[payload.status]}**`,
        inline: true,
      },
      {
        name: '소속 부대',
        value: payload.unitName,
        inline: true,
      },
      {
        name: '대상자 (로블록스 / 디스코드)',
        value: `${payload.applicantRoblox} / \`${payload.applicantDiscord}\``,
        inline: true,
      },
      {
        name: '진급 계급',
        value: `${payload.currentRank} → **${payload.targetRank}**`,
        inline: true,
      },
      {
        name: '처리 담당',
        value: payload.actorSummary,
        inline: true,
      },
    ],
    footer: {
      text: '육군인사참모부 진급 심의 통합 시스템 · 민감 서류 본문은 보안상 시스템 내에서만 열람 가능합니다.',
    },
    timestamp: new Date().toISOString(),
  };

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: '육군인사참모부 진급심의 알림봇',
        embeds: [embed],
      }),
    });

    if (!response.ok) {
      return {
        sent: false,
        reason: `Discord Webhook HTTP ${response.status}`,
      };
    }

    return { sent: true };
  } catch (error) {
    return {
      sent: false,
      reason: error instanceof Error ? error.message : 'Webhook 요청 중 오류',
    };
  }
}
