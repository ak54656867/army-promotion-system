import type { InterviewSession, PromotionApplication } from '@/types/domain';
import { ROLE_LABELS, STATUS_LABELS } from '@/lib/constants';

export function generatePersonnelReportText(
  app: PromotionApplication,
  interview: InterviewSession | null
): string {
  const totalScore = Number(
    ((app.stage1Total || 0) + (app.stage2FinalScore || 0)).toFixed(1)
  );
  const decidedAt = app.finalDecidedAt
    ? new Date(app.finalDecidedAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })
    : '미확정';
  const decisionLabel =
    app.finalDecision === 'APPROVED'
      ? '최종 인가 (승인)'
      : app.finalDecision === 'REJECTED'
        ? '최종 반려'
        : STATUS_LABELS[app.status];

  const lines = [
    '====================================================================',
    '               대한민국 육군본부 인사참모부 진급심의 보고서',
    '====================================================================',
    `문서번호   : ${app.documentNumber}`,
    `인가번호   : ${app.approvalSerial ?? '발급 대기'}`,
    `심의차수   : ${app.cycleName}`,
    `최종판정   : ${decisionLabel}`,
    `결재일시   : ${decidedAt}`,
    `최종결재   : ${
      app.finalDecidedByName
        ? `${app.finalDecidedByName} (${app.finalDecidedByRole ? ROLE_LABELS[app.finalDecidedByRole] : '결재권자'})`
        : '미결재'
    }`,
    '--------------------------------------------------------------------',
    '[1. 대상자 인적 및 진급 신청 사항]',
    `- 소속 부대     : ${app.unitName}`,
    `- 진급 계급     : ${app.currentRank} -> ${app.targetRank}`,
    `- 현 보직       : ${app.currentPosition || '미기재'} (현 계급 복무: ${app.timeInGrade || '미기재'})`,
    `- 로블록스 닉네임 : ${app.robloxNickname}`,
    `- 디스코드 정보  : ${app.discordUsername} (ID: ${app.discordId})`,
    `- 군번/식별번호  : ${app.serviceNumber || '미기재'}`,
    '--------------------------------------------------------------------',
    '[2. 1차 서류 심의 결과 (50점 만점 / 35점 이상 2차 진출)]',
    `- 징계 기록 (5점)         : ${app.scoreDiscipline ?? '-'}점`,
    `- 진급 신청 사유 (10점)    : ${app.scoreReason ?? '-'}점`,
    `- 직무 수행 이력 (10점)    : ${app.scoreDutyHistory ?? '-'}점`,
    `- 전입 후 업무 성과 (15점) : ${app.scoreAchievements ?? '-'}점`,
    `- 향후 복무 계획 (참고)   : ${app.futureServicePlan || '미기재'}`,
    `- 지휘관 종합 의견 (10점)  : ${app.commanderOpinionScore ?? '-'}점 (${app.commanderActorName ?? '미입력'})`,
    `▶ 1차 합계                : ${app.stage1Total} / 50.0점`,
    `- 심의관 1차 소견         : ${app.stage1ReviewerComment || '없음'}`,
    '--------------------------------------------------------------------',
    '[3. 2차 웹 AI 구술 면접 심의 결과 (50점 만점)]',
    `- AI 채점 초안            : ${interview?.aiDraftScore ?? '-'} / 50.0점`,
    `- 심의관 최종 확정 점수    : ${app.stage2FinalScore ?? '-'} / 50.0점`,
    `- 부정행위 방지 로그       : 붙여넣기 차단 ${interview?.pasteBlockCount ?? 0}회 / 탭·창 이탈 ${interview?.tabSwitchCount ?? 0}회`,
    `- 2차 심의 확정 소견       : ${app.stage2ReviewerComment || '없음'}`,
    '--------------------------------------------------------------------',
    '[4. 종합 평정 및 최종 인가 의견]',
    `▶ 최종 합산 점수          : ${totalScore} / 100.0점`,
    `- 지휘관 종합 의견 요약    : ${app.commanderOpinionText || '미입력'}`,
    `- 최종 인가/반려 사유      : ${app.finalDecisionComment || '없음'}`,
    '====================================================================',
    '※ 본 문서는 육군인사참모부 진급 심의 통합 시스템에서 생성된 공식 인사보고서입니다.',
  ];

  return lines.join('\n');
}
