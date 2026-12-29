import { after } from 'next/server';
import { STATUS_LABELS } from '@/lib/constants';
import type { PromotionStatus, Stage1AiDraft } from '@/types/domain';

export interface DiscordNotificationPayload {
  eventTitle: string;
  applicationId: string;
  documentNumber: string;
  approvalSerial?: string | null;
  applicantRoblox: string;
  applicantDiscord: string;
  unitName: string;
  currentRank: string;
  targetRank: string;
  status: PromotionStatus;
  actorSummary: string;
  summaryNote?: string;
  useFinalChannel?: boolean;
  applicationDetails?: string;
  aiDraft?: Stage1AiDraft | null;
  interviewReport?: string;
  mentionReviewers?: boolean;
}

const STATUS_EMBED_COLORS: Record<PromotionStatus, number> = {
  WHITELISTED: 0x4b5563, STAGE1_SUBMITTED: 0x1d4ed8, STAGE1_REVIEWING: 0x0f766e,
  STAGE1_FAILED: 0xb91c1c, STAGE2_INTERVIEW_PENDING: 0x15803d,
  STAGE2_INTERVIEW_IN_PROGRESS: 0xb45309, STAGE2_REVIEW_PENDING: 0x0369a1, STAGE2_FAILED: 0xb91c1c,
  FINAL_APPROVAL_PENDING: 0x9a7b3e, APPROVED: 0x166534, REJECTED: 0x991b1b
};

export function scheduleDiscordPromotionWebhook(payload: DiscordNotificationPayload): void {
  after(async () => {
    await sendDiscordPromotionWebhook(payload);
  });
}

export async function sendDiscordPromotionWebhook(payload: DiscordNotificationPayload): Promise<{ sent: boolean; reason?: string }> {
  const webhookUrl = (payload.useFinalChannel && process.env.DISCORD_FINAL_APPROVAL_WEBHOOK_URL) || process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl || webhookUrl.includes('your-webhook-id')) return { sent: false, reason: 'DISCORD_WEBHOOK_URL 미설정' };
  let parsedWebhookUrl: URL;
  try {
    parsedWebhookUrl = new URL(webhookUrl);
  } catch {
    return { sent: false, reason: 'Discord Webhook URL 형식이 올바르지 않습니다.' };
  }
  if (
    parsedWebhookUrl.protocol !== 'https:' ||
    parsedWebhookUrl.hostname.toLowerCase() !== 'discord.com' ||
    parsedWebhookUrl.username ||
    parsedWebhookUrl.password ||
    parsedWebhookUrl.search ||
    parsedWebhookUrl.hash ||
    !/^\/api\/webhooks\/\d{15,22}\/[A-Za-z0-9._-]+$/.test(parsedWebhookUrl.pathname)
  ) {
    return { sent: false, reason: 'Discord 공식 Webhook 주소만 사용할 수 있습니다.' };
  }

  // Discord 알림의 이동 링크는 운영 중인 Cloudflare Workers 서비스 주소로 고정합니다.
  // NEXT_PUBLIC_APP_URL 환경변수에 예전 netlify/preview 주소가 남아 있어도 잘못된 링크가 발송되지 않습니다.
  const baseUrl = 'https://roka-personnel-command.kimroka.workers.dev';
  const detailUrl = baseUrl + '/applications/' + payload.applicationId;
  const fields = [
    { name: '문서번호', value: payload.documentNumber, inline: true },
    { name: '진행 상태', value: STATUS_LABELS[payload.status], inline: true },
    { name: '소속 부대', value: payload.unitName, inline: true },
    { name: '대상자', value: payload.applicantRoblox + ' / ' + payload.applicantDiscord, inline: true },
    { name: '진급 계급', value: payload.currentRank + ' → ' + payload.targetRank, inline: true },
    { name: '처리 담당', value: payload.actorSummary, inline: true }
  ];
  if (payload.approvalSerial) fields.push({ name: '인가번호', value: payload.approvalSerial, inline: true });
  if (payload.aiDraft) fields.push({
    name: 'AI 1차 가채점',
    value: payload.aiDraft.suggestedTotal + '/50점 (최종 결정 아님)',
    inline: true
  });

  const embed = {
    title: '[육군인사참모부] ' + payload.eventTitle,
    description: (payload.summaryNote || '') + '\n\n[심의 시스템에서 상세 열람하기](' + detailUrl + ')',
    url: detailUrl,
    color: STATUS_EMBED_COLORS[payload.status] ?? 0x23332c,
    fields,
    footer: { text: '육군인사참모부 진급 심의 시스템 · AI 점수는 가채점이며 최종 확정은 심의관이 수행합니다.' },
    timestamp: new Date().toISOString()
  };

  try {
    const form = new FormData();
    const shouldMentionReviewers = payload.mentionReviewers !== false;
    form.set('payload_json', JSON.stringify({
      username: '육군인사참모부 진급심의 알림봇',
      content: shouldMentionReviewers ? '<@210385093628264448> <@&1571380395478491247>' : undefined,
      allowed_mentions: shouldMentionReviewers ? { users: ['210385093628264448'], roles: ['1571380395478491247'] } : { parse: [] },
      embeds: [embed],
    }));
    let fileIndex = 0;
    if (payload.applicationDetails) {
      const report = [
        '육군인사참모부 1차 진급 신청서 및 AI 평가 보고',
        '문서번호: ' + payload.documentNumber,
        '대상자: ' + payload.applicantRoblox + ' / ' + payload.applicantDiscord,
        '소속: ' + payload.unitName,
        '계급: ' + payload.currentRank + ' → ' + payload.targetRank,
        '',
        payload.applicationDetails,
        '',
        '===== AI 1차 평가 =====',
        payload.aiDraft ? JSON.stringify(payload.aiDraft, null, 2) : 'AI 평가 미실행 또는 실패. 시스템에서 재평가 필요.'
      ].join('\n');
      form.append(`files[${fileIndex++}]`, new Blob([report], { type: 'text/plain;charset=utf-8' }), payload.documentNumber + '_1차심의.txt');
    }
    if (payload.interviewReport) {
      form.append(`files[${fileIndex++}]`, new Blob([payload.interviewReport], { type: 'text/plain;charset=utf-8' }), payload.documentNumber + '_2차면접_전문.txt');
    }
    const response = await fetch(webhookUrl, { method: 'POST', body: form, signal: AbortSignal.timeout(8000) });
    if (!response.ok) return { sent: false, reason: 'Discord Webhook HTTP ' + response.status };
    return { sent: true };
  } catch (error) {
    return { sent: false, reason: error instanceof Error ? error.message : 'Webhook 요청 중 오류' };
  }
}
