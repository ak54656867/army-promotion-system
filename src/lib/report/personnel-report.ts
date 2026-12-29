import type { InterviewSession, PromotionApplication } from '@/types/domain';
import { ROLE_LABELS, STATUS_LABELS, STAGE1_PASS_CUTOFF, STAGE2_PASS_CUTOFF, TOTAL_PASS_CUTOFF } from '@/lib/constants';

export function generatePersonnelReportText(
  app: PromotionApplication,
  interview: InterviewSession | null
): string {
  const stage1Scores = app.stage1AiDraft?.suggestedScores;
  const stage1Rationale = app.stage1AiDraft?.rationale;
  const stage1Total = Number(app.stage1Total || app.stage1AiDraft?.suggestedTotal || 0);
  const stage2Score = app.stage2FinalScore ?? interview?.aiDraftScore ?? null;
  const totalScore = Number((stage1Total + (stage2Score || 0)).toFixed(1));
  const meetsPromotionCutoff = stage1Total >= STAGE1_PASS_CUTOFF && Number(stage2Score ?? 0) >= STAGE2_PASS_CUTOFF && totalScore >= TOTAL_PASS_CUTOFF;
  const decidedAt = app.finalDecidedAt
    ? new Date(app.finalDecidedAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })
    : '미확정';
  const decisionLabel =
    app.finalDecision === 'APPROVED' && !meetsPromotionCutoff
      ? '인가 오류 (진급 기준 미달 · 재심 필요)'
      : app.finalDecision === 'APPROVED'
        ? '최종 인가 (승인)'
        : app.finalDecision === 'REJECTED'
          ? '최종 반려'
          : STATUS_LABELS[app.status];

  const lines = [
    '====================================================================',
    '               대한민국 육군본부 인사참모부 진급심의 보고서',
    '====================================================================',
    `문서번호   : ${app.documentNumber}`,
    `인가번호   : ${app.finalDecision === 'APPROVED' && !meetsPromotionCutoff ? `무효 정정 대기 (${app.approvalSerial ?? '기존 번호 없음'})` : app.approvalSerial ?? '발급 대기'}`,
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
    `- 징계 기록 (5점)         : ${app.scoreDiscipline ?? stage1Scores?.discipline ?? '-'}점`,
    `  AI 평가 근거             : ${stage1Rationale?.discipline || '미기재'}`,
    `- 진급 신청 사유 (10점)    : ${app.scoreReason ?? stage1Scores?.reason ?? '-'}점`,
    `  AI 평가 근거             : ${stage1Rationale?.reason || '미기재'}`,
    `- 직무 수행 이력 (10점)    : ${app.scoreDutyHistory ?? stage1Scores?.dutyHistory ?? '-'}점`,
    `  AI 평가 근거             : ${stage1Rationale?.dutyHistory || '미기재'}`,
    `- 전입 후 업무 성과 (15점) : ${app.scoreAchievements ?? stage1Scores?.achievements ?? '-'}점`,
    `  AI 평가 근거             : ${stage1Rationale?.achievements || '미기재'}`,
    `- 향후 복무 계획 (참고)   : ${app.futureServicePlan || '미기재'}`,
    `- 지휘관 종합 의견 (10점)  : ${app.commanderOpinionScore ?? stage1Scores?.commanderOpinion ?? '-'}점 (${app.commanderActorName ?? 'AI 평가 참고'})`,
    `  AI 평가 근거             : ${stage1Rationale?.commanderOpinion || '미기재'}`,
    `▶ 1차 합계                : ${stage1Total} / 50.0점`,
    `- AI 1차 종합 평가         : ${app.stage1AiDraft?.overallSummary || '미기재'}`,
    `- AI 확인 필요 사항        : ${[...(app.stage1AiDraft?.reviewFlags ?? []), ...(app.stage1AiDraft?.evidenceGaps ?? [])].join(' / ') || '없음'}`,
    `- 심의관 1차 소견         : ${app.stage1ReviewerComment || '없음'}`,
    '--------------------------------------------------------------------',
    '[3. 2차 웹 AI 구술 면접 심의 결과 (50점 만점)]',
    `- AI 채점 초안            : ${interview?.aiDraftScore ?? '-'} / 50.0점`,
    `- 심의관 최종 확정 점수    : ${app.stage2FinalScore ?? interview?.aiDraftScore ?? '-'} / 50.0점`,
    `- AI 2차 종합 평가         : ${interview?.aiDraftSummary || '미기재'}`,
    `- 부정행위 방지 로그       : 붙여넣기 차단 ${interview?.pasteBlockCount ?? 0}회 / 탭·창 이탈 ${interview?.tabSwitchCount ?? 0}회`,
    `- 2차 심의 확정 소견       : ${app.stage2ReviewerComment || '없음'}`,
    ...(interview?.aiDraftBreakdown?.questionScores ?? []).flatMap((item) => [
      `  문항 ${item.index + 1} (${item.score}/${item.maxScore}점): ${item.question}`,
      `    평가 근거: ${item.rationale}`,
      `    응답 시간 검토: ${item.responseTimeComment}`,
    ]),
    '--------------------------------------------------------------------',
    '[4. 종합 평정 및 최종 인가 의견]',
    `▶ 최종 합산 점수          : ${totalScore} / 100.0점 (인가 기준: ${TOTAL_PASS_CUTOFF}점 이상)`,
    `- 점수 기준 충족 여부      : ${meetsPromotionCutoff ? '충족' : '미충족'} (1차 ${STAGE1_PASS_CUTOFF}점 이상 / 2차 ${STAGE2_PASS_CUTOFF}점 이상 / 총점 ${TOTAL_PASS_CUTOFF}점 이상)`,
    `- 지휘관 종합 의견 요약    : ${app.commanderOpinionText || '미입력'}`,
    `- 최종 인가/반려 사유      : ${app.finalDecisionComment || '없음'}`,
    ...(app.finalDecision === 'APPROVED' && !meetsPromotionCutoff ? ['- 시스템 검증 경고          : 기존 기록상 인가 처리되었으나 점수 기준 미달입니다. 해당 인가 건은 무효 확인 및 재심이 필요합니다.'] : []),
    '====================================================================',
    '※ 본 문서는 육군인사참모부 진급 심의 통합 시스템에서 생성된 공식 인사보고서입니다.',
  ];

  return lines.join('\n');
}
