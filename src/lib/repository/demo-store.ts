import { randomUUID } from 'node:crypto';
import type {
  AuditLog,
  IntegrityEvent,
  InterviewAiDraftBreakdown,
  InterviewMessage,
  InterviewQuestionItem,
  InterviewSession,
  PromotionApplication,
  PromotionStatus,
  PromotionWhitelist,
  Stage1AiDraft,
  UserProfile,
} from '@/types/domain';
import { CURRENT_PROMOTION_CYCLE, STAGE1_PASS_CUTOFF, STAGE2_PASS_CUTOFF, TOTAL_PASS_CUTOFF } from '@/lib/constants';
import type {
  CommanderOpinionInput,
  CreateWhitelistInput,
  PromotionRepository,
  Stage1ScoreInput,
  SubmitApplicationInput,
} from '@/lib/repository/types';

interface DemoDatabaseState {
  whitelists: PromotionWhitelist[];
  applications: PromotionApplication[];
  interviews: InterviewSession[];
  auditLogs: AuditLog[];
}

function buildInitialDemoState(): DemoDatabaseState {
  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400_000).toISOString();

  const whitelists: PromotionWhitelist[] = [
    {
      id: 'wl-001',
      cycleName: CURRENT_PROMOTION_CYCLE,
      robloxNickname: 'ROKA_ParkTH',
      discordUsername: 'park_th_maj',
      discordId: '112233445566778899',
      currentRank: '소령',
      targetRank: '중령',
      unitName: '제1보병사단',
      isActive: true,
      registeredBy: 'demo-liaison-01',
      registeredByName: '김연락 소령',
      notes: '2026 하반기 영관 진급 대상자 (1차 통과, 2차 AI 면접 응시 대상)',
      createdAt: daysAgo(7),
      updatedAt: daysAgo(2),
    },
    {
      id: 'wl-002',
      cycleName: CURRENT_PROMOTION_CYCLE,
      robloxNickname: 'ROKA_HanJH',
      discordUsername: 'han_jh_capt',
      discordId: '223344556677889900',
      currentRank: '대위',
      targetRank: '소령',
      unitName: '제1보병사단',
      isActive: true,
      registeredBy: 'demo-liaison-01',
      registeredByName: '김연락 소령',
      notes: '1차 서류 제출 권한 부여 완료 (미제출)',
      createdAt: daysAgo(3),
      updatedAt: daysAgo(3),
    },
    {
      id: 'wl-003',
      cycleName: CURRENT_PROMOTION_CYCLE,
      robloxNickname: 'ROKA_YoonSJ',
      discordUsername: 'yoon_sj_maj',
      discordId: '334455667788990011',
      currentRank: '소령',
      targetRank: '중령',
      unitName: '제1보병사단',
      isActive: true,
      registeredBy: 'demo-liaison-01',
      registeredByName: '김연락 소령',
      notes: '1차 서류 접수 완료 — 지휘관 의견 및 심의관 1차 평가 대기',
      createdAt: daysAgo(5),
      updatedAt: daysAgo(1),
    },
    {
      id: 'wl-004',
      cycleName: CURRENT_PROMOTION_CYCLE,
      robloxNickname: 'ROKA_KimDY',
      discordUsername: 'kim_dy_ltc',
      discordId: '445566778899001122',
      currentRank: '중령',
      targetRank: '대령',
      unitName: '수도기계화보병사단',
      isActive: true,
      registeredBy: 'demo-liaison-01',
      registeredByName: '김연락 소령',
      notes: '1·2차 심의 완료 — 처장/부장 최종 인가 대기',
      createdAt: daysAgo(10),
      updatedAt: daysAgo(1),
    },
  ];

  const applications: PromotionApplication[] = [
    {
      id: 'app-001',
      documentNumber: 'ROKA-HR-2026-001',
      whitelistId: 'wl-001',
      cycleName: CURRENT_PROMOTION_CYCLE,
      status: 'STAGE2_INTERVIEW_PENDING',
      robloxNickname: 'ROKA_ParkTH',
      discordUsername: 'park_th_maj',
      discordId: '112233445566778899',
      serviceNumber: '21-10482',
      enlistmentDate: '2023-03-01',
      currentRank: '소령',
      targetRank: '중령',
      unitName: '제1보병사단',
      currentPosition: '작전참모처 계획과장',
      timeInGrade: '1년 4개월',
      serviceHistorySummary:
        '제1보병사단 소대장·중대장 보직을 거쳐 사단 작전참모처 계획과장으로 14개월간 무사고 복무.',
      commendationsSummary: '사단장 표창 2회 (연합전술훈련 유공), 군단장 감사장 1회',
      promotionReason:
        '중령 계급으로 진급하여 대대 단위 지휘 통솔과 사단 작전 교리 표준화를 총괄하고자 합니다. 특히 신규 간부 실무 교육 체계와 야전 훈련 평가표를 정교화해 부대 전투 준비태세를 한 단계 격상시키겠습니다.',
      dutyPerformanceHistory:
        '정기 합동작전 훈련 12회 기획·통제, 비상소집 대응 시간 22% 단축, 예하 중대 훈련 보고 양식 단일화 완료.',
      postTransferAchievements:
        '제1보병사단 전입 이후 야간 기동훈련 안전 체크리스트를 도입하여 9개월 연속 훈련 무사고를 달성했고, 분기별 작전 교범 보수교육 참석률을 74%에서 96%로 끌어올렸습니다.',
      evidenceLinks: [
        { label: '제1보병사단 합동훈련 결과보고서', url: 'https://docs.example.com/roka/1div-training-report' },
        { label: '사단장 표창장 증빙 아카이브', url: 'https://docs.example.com/roka/commendation-2026' },
      ],
      submittedAt: daysAgo(5),
      commanderOpinionText:
        '작전 기획력과 현장 통제력이 모두 검증된 우수 영관 장교입니다. 부하 간부들과의 소통이 투명하고 규정 준수 의식이 투철하여 중령 진급 적격으로 강력 추천합니다.',
      commanderOpinionScore: 9,
      commanderActorName: '이진우 소장',
      commanderActorRole: 'commander',
      commanderUpdatedAt: daysAgo(4),
      disciplineRecordNotes: '징계 및 주의·경고 이력 전혀 없음 (청렴 복무 확인)',
      scoreDiscipline: 5,
      scoreReason: 8.5,
      scoreDutyHistory: 8.5,
      scoreAchievements: 12.5,
      stage1Total: 43.5,
      stage1ReviewerComment:
        '1차 총점 43.5/50점으로 기준(35점)을 크게 상회함. 증빙 자료 객관성 우수. 2차 웹 AI 구술 면접 대상자로 확정.',
      stage1AiDraft: null,
      stage1EvaluatedByName: '최현석 대령',
      stage1EvaluatedAt: daysAgo(2),
      stage2FinalScore: null,
      stage2ReviewerComment: '',
      stage2FinalizedByName: null,
      stage2FinalizedAt: null,
      finalDecision: null,
      finalDecisionComment: '',
      finalDecidedByName: null,
      finalDecidedByRole: null,
      finalDecidedAt: null,
      approvalSerial: null,
      createdAt: daysAgo(7),
      updatedAt: daysAgo(2),
    },
    {
      id: 'app-002',
      documentNumber: 'ROKA-HR-2026-002',
      whitelistId: 'wl-002',
      cycleName: CURRENT_PROMOTION_CYCLE,
      status: 'WHITELISTED',
      robloxNickname: 'ROKA_HanJH',
      discordUsername: 'han_jh_capt',
      discordId: '223344556677889900',
      serviceNumber: '',
      enlistmentDate: '',
      currentRank: '대위',
      targetRank: '소령',
      unitName: '제1보병사단',
      currentPosition: '',
      timeInGrade: '',
      serviceHistorySummary: '',
      commendationsSummary: '',
      promotionReason: '',
      dutyPerformanceHistory: '',
      postTransferAchievements: '',
      evidenceLinks: [],
      submittedAt: null,
      commanderOpinionText: '',
      commanderOpinionScore: null,
      commanderActorName: null,
      commanderActorRole: null,
      commanderUpdatedAt: null,
      disciplineRecordNotes: '',
      scoreDiscipline: null,
      scoreReason: null,
      scoreDutyHistory: null,
      scoreAchievements: null,
      stage1Total: 0,
      stage1ReviewerComment: '',
      stage1AiDraft: null,
      stage1EvaluatedByName: null,
      stage1EvaluatedAt: null,
      stage2FinalScore: null,
      stage2ReviewerComment: '',
      stage2FinalizedByName: null,
      stage2FinalizedAt: null,
      finalDecision: null,
      finalDecisionComment: '',
      finalDecidedByName: null,
      finalDecidedByRole: null,
      finalDecidedAt: null,
      approvalSerial: null,
      createdAt: daysAgo(3),
      updatedAt: daysAgo(3),
    },
    {
      id: 'app-003',
      documentNumber: 'ROKA-HR-2026-003',
      whitelistId: 'wl-003',
      cycleName: CURRENT_PROMOTION_CYCLE,
      status: 'STAGE1_SUBMITTED',
      robloxNickname: 'ROKA_YoonSJ',
      discordUsername: 'yoon_sj_maj',
      discordId: '334455667788990011',
      serviceNumber: '22-20914',
      enlistmentDate: '2023-08-15',
      currentRank: '소령',
      targetRank: '중령',
      unitName: '제1보병사단',
      currentPosition: '인사참모처 인력관리장교',
      timeInGrade: '1년 1개월',
      serviceHistorySummary:
        '제1보병사단 인사행정 보직을 중심으로 신병 전입 배치, 진급 심사 행정 지원, 부대 기강 점검 업무 수행.',
      commendationsSummary: '참모총장 격려장 1회, 사단장 표창 1회',
      promotionReason:
        '인사 행정의 투명성과 공정성을 시스템으로 정착시키고, 예하 대대 인사장교 교육과 경력 관리를 체계화하여 지속 가능한 간부 육성 기반을 구축하고자 진급을 신청합니다.',
      dutyPerformanceHistory:
        '분기별 인력 배치표 100% 기한 내 보고, 징계·상훈 기록 디지털 대장 정비, 신임 장교 멘토링 프로그램 운영.',
      postTransferAchievements:
        '전입 후 인사 보고 누락 건수를 분기 평균 11건에서 0건으로 감축하였으며, 사단 자체 인사 규정 Q&A 매뉴얼을 발간하여 행정 처리 리드타임을 40% 단축했습니다.',
      evidenceLinks: [
        { label: '사단 인사행정 매뉴얼 v2.1', url: 'https://docs.example.com/roka/hr-manual-v2' },
        { label: '분기 인력현황 보고서 증빙', url: 'https://docs.example.com/roka/hr-report-q3' },
      ],
      submittedAt: daysAgo(1),
      commanderOpinionText: '',
      commanderOpinionScore: null,
      commanderActorName: null,
      commanderActorRole: null,
      commanderUpdatedAt: null,
      disciplineRecordNotes: '',
      scoreDiscipline: null,
      scoreReason: null,
      scoreDutyHistory: null,
      scoreAchievements: null,
      stage1Total: 0,
      stage1ReviewerComment: '',
      stage1AiDraft: null,
      stage1EvaluatedByName: null,
      stage1EvaluatedAt: null,
      stage2FinalScore: null,
      stage2ReviewerComment: '',
      stage2FinalizedByName: null,
      stage2FinalizedAt: null,
      finalDecision: null,
      finalDecisionComment: '',
      finalDecidedByName: null,
      finalDecidedByRole: null,
      finalDecidedAt: null,
      approvalSerial: null,
      createdAt: daysAgo(5),
      updatedAt: daysAgo(1),
    },
    {
      id: 'app-004',
      documentNumber: 'ROKA-HR-2026-004',
      whitelistId: 'wl-004',
      cycleName: CURRENT_PROMOTION_CYCLE,
      status: 'FINAL_APPROVAL_PENDING',
      robloxNickname: 'ROKA_KimDY',
      discordUsername: 'kim_dy_ltc',
      discordId: '445566778899001122',
      serviceNumber: '19-08311',
      enlistmentDate: '2022-01-10',
      currentRank: '중령',
      targetRank: '대령',
      unitName: '수도기계화보병사단',
      currentPosition: '기계화보병대대장',
      timeInGrade: '1년 8개월',
      serviceHistorySummary:
        '수도기계화보병사단 작전과장 및 기보대대장 역임. 대규모 합동 기동훈련 4회 연속 최우수 대대 선정.',
      commendationsSummary: '육군참모총장 표창 1회, 군단장 표창 2회',
      promotionReason:
        '여단급 지휘 참모로서 기계화부대 통합 화력·기동 교리를 고도화하고, 예하 대대장들의 지휘 역량 표준화를 이끌기 위해 대령 진급을 신청합니다.',
      dutyPerformanceHistory:
        '대대장 재임 기간 전투력 측정 4분기 연속 특급 달성, 부대 내 보안·군기 사고 0건 유지.',
      postTransferAchievements:
        '기계화보병대대 야간 협동전술 매뉴얼 개정 및 합동훈련 시나리오 6종 구축. 육군본부 교리검토단 우수 사례 채택.',
      evidenceLinks: [
        { label: '육군본부 교리 우수사례 채택 공문', url: 'https://docs.example.com/roka/doctrine-award' },
      ],
      submittedAt: daysAgo(9),
      commanderOpinionText:
        '야전 지휘 역량과 참모 기획력을 모두 겸비한 최상위 자원입니다. 여단장/참모장 보직 수행에 손색이 없어 만점 추천합니다.',
      commanderOpinionScore: 9.5,
      commanderActorName: '박성철 소장',
      commanderActorRole: 'commander',
      commanderUpdatedAt: daysAgo(8),
      disciplineRecordNotes: '임관 이후 전 기간 무징계',
      scoreDiscipline: 5,
      scoreReason: 9,
      scoreDutyHistory: 9,
      scoreAchievements: 13.5,
      stage1Total: 46,
      stage1ReviewerComment: '1차 서류 전 영역 최우수(46.0/50). 2차 구술 면접 진출.',
      stage1AiDraft: null,
      stage1EvaluatedByName: '최현석 대령',
      stage1EvaluatedAt: daysAgo(6),
      stage2FinalScore: 40,
      stage2ReviewerComment:
        '2차 AI 구술 면접 대화 로그 및 부정행위 방지 지표(이탈 0회, 붙여넣기 0회) 확인 완료. 교리 이해도와 위기대응 논리가 매우 탁월하여 40/50점 확정.',
      stage2FinalizedByName: '최현석 대령',
      stage2FinalizedAt: daysAgo(1),
      finalDecision: null,
      finalDecisionComment: '',
      finalDecidedByName: null,
      finalDecidedByRole: null,
      finalDecidedAt: null,
      approvalSerial: null,
      createdAt: daysAgo(10),
      updatedAt: daysAgo(1),
    },
  ];

  const interviews: InterviewSession[] = [
    {
      id: 'int-004',
      applicationId: 'app-004',
      status: 'COMPLETED',
      currentQuestionIndex: 3,
      totalQuestions: 4,
      questionTimeLimitSec: 150,
      questionsPlan: [],
      pasteBlockCount: 0,
      tabSwitchCount: 0,
      integrityEvents: [],
      aiDraftScore: 45,
      aiDraftBreakdown: {
        questionScores: [
          { index: 0, score: 10, maxScore: 10, question: '지휘 가치관 및 지휘 소양', rationale: '규정과 지휘 원칙을 구체적 실행 사례와 연결함.', responseTimeComment: '응답 시간 정상 범위' },
          { index: 1, score: 8, maxScore: 10, question: '현장 조직관리 및 실무 판단', rationale: '우선순위는 타당하나 사후 점검 방안 보완 필요.', responseTimeComment: '응답 시간 정상 범위' },
          { index: 2, score: 15, maxScore: 15, question: '업무 성과 검증', rationale: '본인 역할과 정량 성과를 구체적으로 설명함.', responseTimeComment: '응답 시간 정상 범위' },
          { index: 3, score: 12, maxScore: 15, question: '직무 수행 및 상위 직책 역량', rationale: '개선 방향은 타당하나 실행 관리 기준이 일부 부족함.', responseTimeComment: '응답 시간 정상 범위' },
        ],
        strengths: [
          '업무 성과의 본인 기여도와 현장 적용 결과를 구체적으로 설명함.',
          '면접 전 과정에서 탭 이탈 및 붙여넣기 시도가 0회로 응시 무결성이 양호함.',
        ],
        concerns: ['상위 직책에서의 사후 점검 기준을 보완할 필요가 있음.'],
        integrityAssessment: '정상 (이탈·붙여넣기 시도 없음)',
      },
      aiDraftSummary:
        '공통 2문항과 1차 서류 기반 개별 맞춤 2문항을 평가한 예시 초안입니다. 실제 점수는 심의관이 확정해야 합니다.',
      startedAt: daysAgo(3),
      completedAt: daysAgo(3),
      createdAt: daysAgo(3),
      updatedAt: daysAgo(3),
      messages: [
        {
          id: 'msg-004-1',
          sessionId: 'int-004',
          questionIndex: 0,
          sender: 'ai',
          messageType: 'question',
          content:
            '수도기계화보병사단 소속으로서 중령에서 대령(으)로 진급 시 가장 우선적으로 개선하고자 하는 부대 기강 또는 작전 준비태세 과제는 무엇이며, 구체적인 실행 단계를 말씀하십시오.',
          elapsedSeconds: null,
          createdAt: daysAgo(3),
        },
        {
          id: 'msg-004-2',
          sessionId: 'int-004',
          questionIndex: 0,
          sender: 'applicant',
          messageType: 'answer',
          content:
            '여단 단위 합동 기동훈련에서 통신 두절 상황을 가정한 우발계획(Contingency Plan) 표준화가 최우선 과제입니다. 1단계로 예하 대대별 표준 교신 규약을 정비하고, 2단계로 월 1회 무예고 지휘소 검증을 실시하며, 3단계로 사후 강평 결과를 교범에 반영해 지속 개선하겠습니다.',
          elapsedSeconds: 68,
          createdAt: daysAgo(3),
        },
        {
          id: 'msg-004-3',
          sessionId: 'int-004',
          questionIndex: 0,
          sender: 'ai',
          messageType: 'followup',
          content:
            '[꼬리질문] 실행 방안 추진 과정에서 예하 부대원 또는 타 부서와의 이견이 발생할 경우, 규정에 근거하여 어떻게 조율하시겠습니까?',
          elapsedSeconds: null,
          createdAt: daysAgo(3),
        },
        {
          id: 'msg-004-4',
          sessionId: 'int-004',
          questionIndex: 0,
          sender: 'applicant',
          messageType: 'answer',
          content:
            '먼저 육군 표준 교범과 사단 작전 예규의 필수 기준을 명확히 공유한 뒤, 예하 대대의 현장 애로사항을 정량 데이터로 수렴해 시범 적용 기간을 두겠습니다. 안전·보안과 직결된 핵심 원칙은 타협 없이 관철하되 절차적 부담은 행정 자동화로 경감하겠습니다.',
          elapsedSeconds: 52,
          createdAt: daysAgo(3),
        },
      ],
    },
  ];

  const auditLogs: AuditLog[] = [
    {
      id: 'aud-001',
      actorId: 'demo-liaison-01',
      actorName: '김연락 소령',
      actorRole: 'liaison',
      targetType: 'whitelist',
      targetId: 'wl-001',
      action: 'WHITELIST_REGISTERED',
      summary: 'ROKA_ParkTH (소령→중령, 제1보병사단) 대상자 등록 및 1차 제출 권한 부여',
      beforeData: null,
      afterData: { robloxNickname: 'ROKA_ParkTH', currentRank: '소령', targetRank: '중령' },
      createdAt: daysAgo(7),
    },
    {
      id: 'aud-002',
      actorId: 'demo-reviewer-01',
      actorName: '최현석 대령',
      actorRole: 'reviewer',
      targetType: 'application',
      targetId: 'app-001',
      action: 'STAGE1_SCORED_PASSED',
      summary: 'ROKA-HR-2026-001 1차 평가 완료 (43.5/50점) → 2차 구술 면접 대기 전환',
      beforeData: { status: 'STAGE1_REVIEWING', stage1Total: 9 },
      afterData: { status: 'STAGE2_INTERVIEW_PENDING', stage1Total: 43.5 },
      createdAt: daysAgo(2),
    },
    {
      id: 'aud-003',
      actorId: 'demo-reviewer-01',
      actorName: '최현석 대령',
      actorRole: 'reviewer',
      targetType: 'interview',
      targetId: 'app-004',
      action: 'STAGE2_SCORE_FINALIZED',
      summary: 'ROKA-HR-2026-004 2차 구술 면접 점수 확정 (40/50점) → 최종 인가 대기 전환',
      beforeData: { status: 'STAGE2_REVIEW_PENDING', stage2FinalScore: null },
      afterData: { status: 'FINAL_APPROVAL_PENDING', stage2FinalScore: 45.5 },
      createdAt: daysAgo(1),
    },
  ];

  return { whitelists, applications, interviews, auditLogs };
}

const globalForDemo = globalThis as unknown as {
  __armyPromoDemoState?: DemoDatabaseState;
};

function getState(): DemoDatabaseState {
  if (!globalForDemo.__armyPromoDemoState) {
    globalForDemo.__armyPromoDemoState = buildInitialDemoState();
  }
  return globalForDemo.__armyPromoDemoState;
}

function calcStage1Total(app: PromotionApplication): number {
  return Number(
    (
      (app.scoreDiscipline ?? 0) +
      (app.scoreReason ?? 0) +
      (app.scoreDutyHistory ?? 0) +
      (app.scoreAchievements ?? 0) +
      (app.commanderOpinionScore ?? 0)
    ).toFixed(1)
  );
}

function filterByRole<T extends { unitName: string; discordId: string }>(
  user: UserProfile,
  items: T[]
): T[] {
  if (
    user.role === 'liaison' ||
    user.role === 'reviewer' ||
    user.role === 'director' ||
    user.role === 'department_head'
  ) {
    return items;
  }
  if (user.role === 'commander' || user.role === 'chief_of_staff') {
    return items.filter((item) => item.unitName === user.unitName);
  }
  return items.filter((item) => item.discordId === user.discordId);
}

export class DemoPromotionRepository implements PromotionRepository {
  readonly mode = 'demo' as const;

  async listWhitelists(user: UserProfile): Promise<PromotionWhitelist[]> {
    const state = getState();
    const scoped = filterByRole(user, state.whitelists);
    return scoped
      .map((wl) => {
        const app = state.applications.find((a) => a.whitelistId === wl.id);
        return {
          ...wl,
          applicationId: app?.id,
          applicationStatus: app?.status,
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async createWhitelist(
    user: UserProfile,
    input: CreateWhitelistInput
  ): Promise<{ whitelist: PromotionWhitelist; application: PromotionApplication }> {
    const state = getState();
    const now = new Date().toISOString();
    const lastUnitNumber = state.whitelists
      .filter((w) => w.unitName === input.unitName)
      .reduce((max, w) => Math.max(max, Number(w.cycleName.match(/-(\d+)$/)?.[1] ?? 0)), 0);
    const cycleName = `${input.unitName}-${String(lastUnitNumber + 1).padStart(4, '0')}`;
    const wlId = `wl-${randomUUID().slice(0, 8)}`;
    const appId = `app-${randomUUID().slice(0, 8)}`;
    const numberYear = new Date(now).getFullYear();
    const lastDocumentNumber = state.applications.reduce((max, app) => {
      const match = app.documentNumber.match(new RegExp(`^ROKA-HR-${numberYear}-(\\d+)import { randomUUID } from 'node:crypto';
import type {
  AuditLog,
  IntegrityEvent,
  InterviewAiDraftBreakdown,
  InterviewMessage,
  InterviewQuestionItem,
  InterviewSession,
  PromotionApplication,
  PromotionStatus,
  PromotionWhitelist,
  Stage1AiDraft,
  UserProfile,
} from '@/types/domain';
import { CURRENT_PROMOTION_CYCLE, STAGE1_PASS_CUTOFF, STAGE2_PASS_CUTOFF, TOTAL_PASS_CUTOFF } from '@/lib/constants';
import type {
  CommanderOpinionInput,
  CreateWhitelistInput,
  PromotionRepository,
  Stage1ScoreInput,
  SubmitApplicationInput,
} from '@/lib/repository/types';

interface DemoDatabaseState {
  whitelists: PromotionWhitelist[];
  applications: PromotionApplication[];
  interviews: InterviewSession[];
  auditLogs: AuditLog[];
}

function buildInitialDemoState(): DemoDatabaseState {
  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400_000).toISOString();

  const whitelists: PromotionWhitelist[] = [
    {
      id: 'wl-001',
      cycleName: CURRENT_PROMOTION_CYCLE,
      robloxNickname: 'ROKA_ParkTH',
      discordUsername: 'park_th_maj',
      discordId: '112233445566778899',
      currentRank: '소령',
      targetRank: '중령',
      unitName: '제1보병사단',
      isActive: true,
      registeredBy: 'demo-liaison-01',
      registeredByName: '김연락 소령',
      notes: '2026 하반기 영관 진급 대상자 (1차 통과, 2차 AI 면접 응시 대상)',
      createdAt: daysAgo(7),
      updatedAt: daysAgo(2),
    },
    {
      id: 'wl-002',
      cycleName: CURRENT_PROMOTION_CYCLE,
      robloxNickname: 'ROKA_HanJH',
      discordUsername: 'han_jh_capt',
      discordId: '223344556677889900',
      currentRank: '대위',
      targetRank: '소령',
      unitName: '제1보병사단',
      isActive: true,
      registeredBy: 'demo-liaison-01',
      registeredByName: '김연락 소령',
      notes: '1차 서류 제출 권한 부여 완료 (미제출)',
      createdAt: daysAgo(3),
      updatedAt: daysAgo(3),
    },
    {
      id: 'wl-003',
      cycleName: CURRENT_PROMOTION_CYCLE,
      robloxNickname: 'ROKA_YoonSJ',
      discordUsername: 'yoon_sj_maj',
      discordId: '334455667788990011',
      currentRank: '소령',
      targetRank: '중령',
      unitName: '제1보병사단',
      isActive: true,
      registeredBy: 'demo-liaison-01',
      registeredByName: '김연락 소령',
      notes: '1차 서류 접수 완료 — 지휘관 의견 및 심의관 1차 평가 대기',
      createdAt: daysAgo(5),
      updatedAt: daysAgo(1),
    },
    {
      id: 'wl-004',
      cycleName: CURRENT_PROMOTION_CYCLE,
      robloxNickname: 'ROKA_KimDY',
      discordUsername: 'kim_dy_ltc',
      discordId: '445566778899001122',
      currentRank: '중령',
      targetRank: '대령',
      unitName: '수도기계화보병사단',
      isActive: true,
      registeredBy: 'demo-liaison-01',
      registeredByName: '김연락 소령',
      notes: '1·2차 심의 완료 — 처장/부장 최종 인가 대기',
      createdAt: daysAgo(10),
      updatedAt: daysAgo(1),
    },
  ];

  const applications: PromotionApplication[] = [
    {
      id: 'app-001',
      documentNumber: 'ROKA-HR-2026-001',
      whitelistId: 'wl-001',
      cycleName: CURRENT_PROMOTION_CYCLE,
      status: 'STAGE2_INTERVIEW_PENDING',
      robloxNickname: 'ROKA_ParkTH',
      discordUsername: 'park_th_maj',
      discordId: '112233445566778899',
      serviceNumber: '21-10482',
      enlistmentDate: '2023-03-01',
      currentRank: '소령',
      targetRank: '중령',
      unitName: '제1보병사단',
      currentPosition: '작전참모처 계획과장',
      timeInGrade: '1년 4개월',
      serviceHistorySummary:
        '제1보병사단 소대장·중대장 보직을 거쳐 사단 작전참모처 계획과장으로 14개월간 무사고 복무.',
      commendationsSummary: '사단장 표창 2회 (연합전술훈련 유공), 군단장 감사장 1회',
      promotionReason:
        '중령 계급으로 진급하여 대대 단위 지휘 통솔과 사단 작전 교리 표준화를 총괄하고자 합니다. 특히 신규 간부 실무 교육 체계와 야전 훈련 평가표를 정교화해 부대 전투 준비태세를 한 단계 격상시키겠습니다.',
      dutyPerformanceHistory:
        '정기 합동작전 훈련 12회 기획·통제, 비상소집 대응 시간 22% 단축, 예하 중대 훈련 보고 양식 단일화 완료.',
      postTransferAchievements:
        '제1보병사단 전입 이후 야간 기동훈련 안전 체크리스트를 도입하여 9개월 연속 훈련 무사고를 달성했고, 분기별 작전 교범 보수교육 참석률을 74%에서 96%로 끌어올렸습니다.',
      evidenceLinks: [
        { label: '제1보병사단 합동훈련 결과보고서', url: 'https://docs.example.com/roka/1div-training-report' },
        { label: '사단장 표창장 증빙 아카이브', url: 'https://docs.example.com/roka/commendation-2026' },
      ],
      submittedAt: daysAgo(5),
      commanderOpinionText:
        '작전 기획력과 현장 통제력이 모두 검증된 우수 영관 장교입니다. 부하 간부들과의 소통이 투명하고 규정 준수 의식이 투철하여 중령 진급 적격으로 강력 추천합니다.',
      commanderOpinionScore: 9,
      commanderActorName: '이진우 소장',
      commanderActorRole: 'commander',
      commanderUpdatedAt: daysAgo(4),
      disciplineRecordNotes: '징계 및 주의·경고 이력 전혀 없음 (청렴 복무 확인)',
      scoreDiscipline: 5,
      scoreReason: 8.5,
      scoreDutyHistory: 8.5,
      scoreAchievements: 12.5,
      stage1Total: 43.5,
      stage1ReviewerComment:
        '1차 총점 43.5/50점으로 기준(35점)을 크게 상회함. 증빙 자료 객관성 우수. 2차 웹 AI 구술 면접 대상자로 확정.',
      stage1AiDraft: null,
      stage1EvaluatedByName: '최현석 대령',
      stage1EvaluatedAt: daysAgo(2),
      stage2FinalScore: null,
      stage2ReviewerComment: '',
      stage2FinalizedByName: null,
      stage2FinalizedAt: null,
      finalDecision: null,
      finalDecisionComment: '',
      finalDecidedByName: null,
      finalDecidedByRole: null,
      finalDecidedAt: null,
      approvalSerial: null,
      createdAt: daysAgo(7),
      updatedAt: daysAgo(2),
    },
    {
      id: 'app-002',
      documentNumber: 'ROKA-HR-2026-002',
      whitelistId: 'wl-002',
      cycleName: CURRENT_PROMOTION_CYCLE,
      status: 'WHITELISTED',
      robloxNickname: 'ROKA_HanJH',
      discordUsername: 'han_jh_capt',
      discordId: '223344556677889900',
      serviceNumber: '',
      enlistmentDate: '',
      currentRank: '대위',
      targetRank: '소령',
      unitName: '제1보병사단',
      currentPosition: '',
      timeInGrade: '',
      serviceHistorySummary: '',
      commendationsSummary: '',
      promotionReason: '',
      dutyPerformanceHistory: '',
      postTransferAchievements: '',
      evidenceLinks: [],
      submittedAt: null,
      commanderOpinionText: '',
      commanderOpinionScore: null,
      commanderActorName: null,
      commanderActorRole: null,
      commanderUpdatedAt: null,
      disciplineRecordNotes: '',
      scoreDiscipline: null,
      scoreReason: null,
      scoreDutyHistory: null,
      scoreAchievements: null,
      stage1Total: 0,
      stage1ReviewerComment: '',
      stage1AiDraft: null,
      stage1EvaluatedByName: null,
      stage1EvaluatedAt: null,
      stage2FinalScore: null,
      stage2ReviewerComment: '',
      stage2FinalizedByName: null,
      stage2FinalizedAt: null,
      finalDecision: null,
      finalDecisionComment: '',
      finalDecidedByName: null,
      finalDecidedByRole: null,
      finalDecidedAt: null,
      approvalSerial: null,
      createdAt: daysAgo(3),
      updatedAt: daysAgo(3),
    },
    {
      id: 'app-003',
      documentNumber: 'ROKA-HR-2026-003',
      whitelistId: 'wl-003',
      cycleName: CURRENT_PROMOTION_CYCLE,
      status: 'STAGE1_SUBMITTED',
      robloxNickname: 'ROKA_YoonSJ',
      discordUsername: 'yoon_sj_maj',
      discordId: '334455667788990011',
      serviceNumber: '22-20914',
      enlistmentDate: '2023-08-15',
      currentRank: '소령',
      targetRank: '중령',
      unitName: '제1보병사단',
      currentPosition: '인사참모처 인력관리장교',
      timeInGrade: '1년 1개월',
      serviceHistorySummary:
        '제1보병사단 인사행정 보직을 중심으로 신병 전입 배치, 진급 심사 행정 지원, 부대 기강 점검 업무 수행.',
      commendationsSummary: '참모총장 격려장 1회, 사단장 표창 1회',
      promotionReason:
        '인사 행정의 투명성과 공정성을 시스템으로 정착시키고, 예하 대대 인사장교 교육과 경력 관리를 체계화하여 지속 가능한 간부 육성 기반을 구축하고자 진급을 신청합니다.',
      dutyPerformanceHistory:
        '분기별 인력 배치표 100% 기한 내 보고, 징계·상훈 기록 디지털 대장 정비, 신임 장교 멘토링 프로그램 운영.',
      postTransferAchievements:
        '전입 후 인사 보고 누락 건수를 분기 평균 11건에서 0건으로 감축하였으며, 사단 자체 인사 규정 Q&A 매뉴얼을 발간하여 행정 처리 리드타임을 40% 단축했습니다.',
      evidenceLinks: [
        { label: '사단 인사행정 매뉴얼 v2.1', url: 'https://docs.example.com/roka/hr-manual-v2' },
        { label: '분기 인력현황 보고서 증빙', url: 'https://docs.example.com/roka/hr-report-q3' },
      ],
      submittedAt: daysAgo(1),
      commanderOpinionText: '',
      commanderOpinionScore: null,
      commanderActorName: null,
      commanderActorRole: null,
      commanderUpdatedAt: null,
      disciplineRecordNotes: '',
      scoreDiscipline: null,
      scoreReason: null,
      scoreDutyHistory: null,
      scoreAchievements: null,
      stage1Total: 0,
      stage1ReviewerComment: '',
      stage1AiDraft: null,
      stage1EvaluatedByName: null,
      stage1EvaluatedAt: null,
      stage2FinalScore: null,
      stage2ReviewerComment: '',
      stage2FinalizedByName: null,
      stage2FinalizedAt: null,
      finalDecision: null,
      finalDecisionComment: '',
      finalDecidedByName: null,
      finalDecidedByRole: null,
      finalDecidedAt: null,
      approvalSerial: null,
      createdAt: daysAgo(5),
      updatedAt: daysAgo(1),
    },
    {
      id: 'app-004',
      documentNumber: 'ROKA-HR-2026-004',
      whitelistId: 'wl-004',
      cycleName: CURRENT_PROMOTION_CYCLE,
      status: 'FINAL_APPROVAL_PENDING',
      robloxNickname: 'ROKA_KimDY',
      discordUsername: 'kim_dy_ltc',
      discordId: '445566778899001122',
      serviceNumber: '19-08311',
      enlistmentDate: '2022-01-10',
      currentRank: '중령',
      targetRank: '대령',
      unitName: '수도기계화보병사단',
      currentPosition: '기계화보병대대장',
      timeInGrade: '1년 8개월',
      serviceHistorySummary:
        '수도기계화보병사단 작전과장 및 기보대대장 역임. 대규모 합동 기동훈련 4회 연속 최우수 대대 선정.',
      commendationsSummary: '육군참모총장 표창 1회, 군단장 표창 2회',
      promotionReason:
        '여단급 지휘 참모로서 기계화부대 통합 화력·기동 교리를 고도화하고, 예하 대대장들의 지휘 역량 표준화를 이끌기 위해 대령 진급을 신청합니다.',
      dutyPerformanceHistory:
        '대대장 재임 기간 전투력 측정 4분기 연속 특급 달성, 부대 내 보안·군기 사고 0건 유지.',
      postTransferAchievements:
        '기계화보병대대 야간 협동전술 매뉴얼 개정 및 합동훈련 시나리오 6종 구축. 육군본부 교리검토단 우수 사례 채택.',
      evidenceLinks: [
        { label: '육군본부 교리 우수사례 채택 공문', url: 'https://docs.example.com/roka/doctrine-award' },
      ],
      submittedAt: daysAgo(9),
      commanderOpinionText:
        '야전 지휘 역량과 참모 기획력을 모두 겸비한 최상위 자원입니다. 여단장/참모장 보직 수행에 손색이 없어 만점 추천합니다.',
      commanderOpinionScore: 9.5,
      commanderActorName: '박성철 소장',
      commanderActorRole: 'commander',
      commanderUpdatedAt: daysAgo(8),
      disciplineRecordNotes: '임관 이후 전 기간 무징계',
      scoreDiscipline: 5,
      scoreReason: 9,
      scoreDutyHistory: 9,
      scoreAchievements: 13.5,
      stage1Total: 46,
      stage1ReviewerComment: '1차 서류 전 영역 최우수(46.0/50). 2차 구술 면접 진출.',
      stage1AiDraft: null,
      stage1EvaluatedByName: '최현석 대령',
      stage1EvaluatedAt: daysAgo(6),
      stage2FinalScore: 40,
      stage2ReviewerComment:
        '2차 AI 구술 면접 대화 로그 및 부정행위 방지 지표(이탈 0회, 붙여넣기 0회) 확인 완료. 교리 이해도와 위기대응 논리가 매우 탁월하여 40/50점 확정.',
      stage2FinalizedByName: '최현석 대령',
      stage2FinalizedAt: daysAgo(1),
      finalDecision: null,
      finalDecisionComment: '',
      finalDecidedByName: null,
      finalDecidedByRole: null,
      finalDecidedAt: null,
      approvalSerial: null,
      createdAt: daysAgo(10),
      updatedAt: daysAgo(1),
    },
  ];

  const interviews: InterviewSession[] = [
    {
      id: 'int-004',
      applicationId: 'app-004',
      status: 'COMPLETED',
      currentQuestionIndex: 3,
      totalQuestions: 4,
      questionTimeLimitSec: 150,
      questionsPlan: [],
      pasteBlockCount: 0,
      tabSwitchCount: 0,
      integrityEvents: [],
      aiDraftScore: 45,
      aiDraftBreakdown: {
        questionScores: [
          { index: 0, score: 10, maxScore: 10, question: '지휘 가치관 및 지휘 소양', rationale: '규정과 지휘 원칙을 구체적 실행 사례와 연결함.', responseTimeComment: '응답 시간 정상 범위' },
          { index: 1, score: 8, maxScore: 10, question: '현장 조직관리 및 실무 판단', rationale: '우선순위는 타당하나 사후 점검 방안 보완 필요.', responseTimeComment: '응답 시간 정상 범위' },
          { index: 2, score: 15, maxScore: 15, question: '업무 성과 검증', rationale: '본인 역할과 정량 성과를 구체적으로 설명함.', responseTimeComment: '응답 시간 정상 범위' },
          { index: 3, score: 12, maxScore: 15, question: '직무 수행 및 상위 직책 역량', rationale: '개선 방향은 타당하나 실행 관리 기준이 일부 부족함.', responseTimeComment: '응답 시간 정상 범위' },
        ],
        strengths: [
          '업무 성과의 본인 기여도와 현장 적용 결과를 구체적으로 설명함.',
          '면접 전 과정에서 탭 이탈 및 붙여넣기 시도가 0회로 응시 무결성이 양호함.',
        ],
        concerns: ['상위 직책에서의 사후 점검 기준을 보완할 필요가 있음.'],
        integrityAssessment: '정상 (이탈·붙여넣기 시도 없음)',
      },
      aiDraftSummary:
        '공통 2문항과 1차 서류 기반 개별 맞춤 2문항을 평가한 예시 초안입니다. 실제 점수는 심의관이 확정해야 합니다.',
      startedAt: daysAgo(3),
      completedAt: daysAgo(3),
      createdAt: daysAgo(3),
      updatedAt: daysAgo(3),
      messages: [
        {
          id: 'msg-004-1',
          sessionId: 'int-004',
          questionIndex: 0,
          sender: 'ai',
          messageType: 'question',
          content:
            '수도기계화보병사단 소속으로서 중령에서 대령(으)로 진급 시 가장 우선적으로 개선하고자 하는 부대 기강 또는 작전 준비태세 과제는 무엇이며, 구체적인 실행 단계를 말씀하십시오.',
          elapsedSeconds: null,
          createdAt: daysAgo(3),
        },
        {
          id: 'msg-004-2',
          sessionId: 'int-004',
          questionIndex: 0,
          sender: 'applicant',
          messageType: 'answer',
          content:
            '여단 단위 합동 기동훈련에서 통신 두절 상황을 가정한 우발계획(Contingency Plan) 표준화가 최우선 과제입니다. 1단계로 예하 대대별 표준 교신 규약을 정비하고, 2단계로 월 1회 무예고 지휘소 검증을 실시하며, 3단계로 사후 강평 결과를 교범에 반영해 지속 개선하겠습니다.',
          elapsedSeconds: 68,
          createdAt: daysAgo(3),
        },
        {
          id: 'msg-004-3',
          sessionId: 'int-004',
          questionIndex: 0,
          sender: 'ai',
          messageType: 'followup',
          content:
            '[꼬리질문] 실행 방안 추진 과정에서 예하 부대원 또는 타 부서와의 이견이 발생할 경우, 규정에 근거하여 어떻게 조율하시겠습니까?',
          elapsedSeconds: null,
          createdAt: daysAgo(3),
        },
        {
          id: 'msg-004-4',
          sessionId: 'int-004',
          questionIndex: 0,
          sender: 'applicant',
          messageType: 'answer',
          content:
            '먼저 육군 표준 교범과 사단 작전 예규의 필수 기준을 명확히 공유한 뒤, 예하 대대의 현장 애로사항을 정량 데이터로 수렴해 시범 적용 기간을 두겠습니다. 안전·보안과 직결된 핵심 원칙은 타협 없이 관철하되 절차적 부담은 행정 자동화로 경감하겠습니다.',
          elapsedSeconds: 52,
          createdAt: daysAgo(3),
        },
      ],
    },
  ];

  const auditLogs: AuditLog[] = [
    {
      id: 'aud-001',
      actorId: 'demo-liaison-01',
      actorName: '김연락 소령',
      actorRole: 'liaison',
      targetType: 'whitelist',
      targetId: 'wl-001',
      action: 'WHITELIST_REGISTERED',
      summary: 'ROKA_ParkTH (소령→중령, 제1보병사단) 대상자 등록 및 1차 제출 권한 부여',
      beforeData: null,
      afterData: { robloxNickname: 'ROKA_ParkTH', currentRank: '소령', targetRank: '중령' },
      createdAt: daysAgo(7),
    },
    {
      id: 'aud-002',
      actorId: 'demo-reviewer-01',
      actorName: '최현석 대령',
      actorRole: 'reviewer',
      targetType: 'application',
      targetId: 'app-001',
      action: 'STAGE1_SCORED_PASSED',
      summary: 'ROKA-HR-2026-001 1차 평가 완료 (43.5/50점) → 2차 구술 면접 대기 전환',
      beforeData: { status: 'STAGE1_REVIEWING', stage1Total: 9 },
      afterData: { status: 'STAGE2_INTERVIEW_PENDING', stage1Total: 43.5 },
      createdAt: daysAgo(2),
    },
    {
      id: 'aud-003',
      actorId: 'demo-reviewer-01',
      actorName: '최현석 대령',
      actorRole: 'reviewer',
      targetType: 'interview',
      targetId: 'app-004',
      action: 'STAGE2_SCORE_FINALIZED',
      summary: 'ROKA-HR-2026-004 2차 구술 면접 점수 확정 (40/50점) → 최종 인가 대기 전환',
      beforeData: { status: 'STAGE2_REVIEW_PENDING', stage2FinalScore: null },
      afterData: { status: 'FINAL_APPROVAL_PENDING', stage2FinalScore: 45.5 },
      createdAt: daysAgo(1),
    },
  ];

  return { whitelists, applications, interviews, auditLogs };
}

const globalForDemo = globalThis as unknown as {
  __armyPromoDemoState?: DemoDatabaseState;
};

function getState(): DemoDatabaseState {
  if (!globalForDemo.__armyPromoDemoState) {
    globalForDemo.__armyPromoDemoState = buildInitialDemoState();
  }
  return globalForDemo.__armyPromoDemoState;
}

function calcStage1Total(app: PromotionApplication): number {
  return Number(
    (
      (app.scoreDiscipline ?? 0) +
      (app.scoreReason ?? 0) +
      (app.scoreDutyHistory ?? 0) +
      (app.scoreAchievements ?? 0) +
      (app.commanderOpinionScore ?? 0)
    ).toFixed(1)
  );
}

function filterByRole<T extends { unitName: string; discordId: string }>(
  user: UserProfile,
  items: T[]
): T[] {
  if (
    user.role === 'liaison' ||
    user.role === 'reviewer' ||
    user.role === 'director' ||
    user.role === 'department_head'
  ) {
    return items;
  }
  if (user.role === 'commander' || user.role === 'chief_of_staff') {
    return items.filter((item) => item.unitName === user.unitName);
  }
  return items.filter((item) => item.discordId === user.discordId);
}

export class DemoPromotionRepository implements PromotionRepository {
  readonly mode = 'demo' as const;

  async listWhitelists(user: UserProfile): Promise<PromotionWhitelist[]> {
    const state = getState();
    const scoped = filterByRole(user, state.whitelists);
    return scoped
      .map((wl) => {
        const app = state.applications.find((a) => a.whitelistId === wl.id);
        return {
          ...wl,
          applicationId: app?.id,
          applicationStatus: app?.status,
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async createWhitelist(
    user: UserProfile,
    input: CreateWhitelistInput
  ): Promise<{ whitelist: PromotionWhitelist; application: PromotionApplication }> {
    const state = getState();
    const now = new Date().toISOString();
    const lastUnitNumber = state.whitelists
      .filter((w) => w.unitName === input.unitName)
      .reduce((max, w) => Math.max(max, Number(w.cycleName.match(/-(\d+)$/)?.[1] ?? 0)), 0);
    const cycleName = `${input.unitName}-${String(lastUnitNumber + 1).padStart(4, '0')}`;
    const wlId = `wl-${randomUUID().slice(0, 8)}`;
    const appId = `app-${randomUUID().slice(0, 8)}`;
));
      return Math.max(max, Number(match?.[1] ?? 0));
    }, 0);
    const docNum = `ROKA-HR-${numberYear}-${String(lastDocumentNumber + 1).padStart(3, '0')}`;

    const whitelist: PromotionWhitelist = {
      id: wlId,
      cycleName,
      robloxNickname: input.robloxNickname,
      discordUsername: input.discordUsername,
      discordId: input.discordId,
      currentRank: input.currentRank,
      targetRank: input.targetRank,
      unitName: input.unitName,
      isActive: true,
      registeredBy: user.id,
      registeredByName: user.displayName,
      notes: input.notes,
      createdAt: now,
      updatedAt: now,
      applicationId: appId,
      applicationStatus: 'WHITELISTED',
    };

    const application: PromotionApplication = {
      id: appId,
      documentNumber: docNum,
      whitelistId: wlId,
      cycleName,
      status: 'WHITELISTED',
      robloxNickname: input.robloxNickname,
      discordUsername: input.discordUsername,
      discordId: input.discordId,
      serviceNumber: '',
      enlistmentDate: '',
      currentRank: input.currentRank,
      targetRank: input.targetRank,
      unitName: input.unitName,
      currentPosition: '',
      timeInGrade: '',
      serviceHistorySummary: '',
      commendationsSummary: '',
      promotionReason: '',
      dutyPerformanceHistory: '',
      postTransferAchievements: '',
      evidenceLinks: [],
      submittedAt: null,
      commanderOpinionText: input.notes,
      commanderOpinionScore: null,
      commanderActorName: null,
      commanderActorRole: null,
      commanderUpdatedAt: null,
      disciplineRecordNotes: '',
      scoreDiscipline: null,
      scoreReason: null,
      scoreDutyHistory: null,
      scoreAchievements: null,
      stage1Total: 0,
      stage1ReviewerComment: '',
      stage1AiDraft: null,
      stage1EvaluatedByName: null,
      stage1EvaluatedAt: null,
      stage2FinalScore: null,
      stage2ReviewerComment: '',
      stage2FinalizedByName: null,
      stage2FinalizedAt: null,
      finalDecision: null,
      finalDecisionComment: '',
      finalDecidedByName: null,
      finalDecidedByRole: null,
      finalDecidedAt: null,
      approvalSerial: null,
      createdAt: now,
      updatedAt: now,
    };

    state.whitelists.unshift(whitelist);
    state.applications.unshift(application);

    await this.appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'whitelist',
      targetId: wlId,
      action: 'WHITELIST_REGISTERED',
      summary: `${input.robloxNickname} (${input.currentRank}→${input.targetRank}, ${input.unitName}) 화이트리스트 등록`,
      beforeData: null,
      afterData: {
        documentNumber: docNum,
        robloxNickname: input.robloxNickname,
        discordId: input.discordId,
        unitName: input.unitName,
      },
    });

    return { whitelist, application };
  }

  async listApplications(user: UserProfile): Promise<PromotionApplication[]> {
    if (user.role === 'liaison') return [];
    const state = getState();
    return filterByRole(user, state.applications).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
  }

  async getApplicationById(id: string): Promise<PromotionApplication | null> {
    const state = getState();
    return state.applications.find((a) => a.id === id) ?? null;
  }

  async submitApplication(
    user: UserProfile,
    applicationId: string,
    input: SubmitApplicationInput
  ): Promise<PromotionApplication> {
    const state = getState();
    const app = state.applications.find((a) => a.id === applicationId);
    if (!app) throw new Error('진급 신청 문서를 찾을 수 없습니다.');

    const before = { status: app.status, submittedAt: app.submittedAt };
    const now = new Date().toISOString();

    app.serviceNumber = '';
    app.enlistmentDate = input.enlistmentDate;
    app.disciplineRecordNotes = input.disciplineRecordNotes;
    app.currentPosition = input.currentPosition;
    app.timeInGrade = input.timeInGrade;
    app.serviceHistorySummary = input.serviceHistorySummary;
    app.commendationsSummary = input.commendationsSummary;
    app.promotionReason = input.promotionReason;
    app.dutyPerformanceHistory = input.dutyPerformanceHistory;
    app.postTransferAchievements = input.postTransferAchievements;
    app.futureServicePlan = input.futureServicePlan;
    app.evidenceLinks = input.evidenceLinks;
    app.status = 'STAGE1_SUBMITTED';
    app.submittedAt = now;
    app.updatedAt = now;

    await this.appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'application',
      targetId: app.id,
      action: 'STAGE1_SUBMITTED',
      summary: `${app.documentNumber} 1차 진급 신청서 제출 완료`,
      beforeData: before,
      afterData: { status: app.status, submittedAt: now, evidenceCount: input.evidenceLinks.length },
    });

    return { ...app };
  }

  async saveCommanderOpinion(
    user: UserProfile,
    applicationId: string,
    input: CommanderOpinionInput
  ): Promise<PromotionApplication> {
    const state = getState();
    const app = state.applications.find((a) => a.id === applicationId);
    if (!app) throw new Error('진급 신청 문서를 찾을 수 없습니다.');

    const before = {
      commanderOpinionScore: app.commanderOpinionScore,
      status: app.status,
    };
    const now = new Date().toISOString();

    app.commanderOpinionText = input.commanderOpinionText;
    app.commanderOpinionScore = input.commanderOpinionScore;
    app.commanderActorName = user.displayName;
    app.commanderActorRole = user.role;
    app.commanderUpdatedAt = now;
    if (app.status === 'STAGE1_SUBMITTED') {
      app.status = 'STAGE1_REVIEWING';
    }
    app.stage1Total = calcStage1Total(app);
    app.updatedAt = now;

    await this.appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'application',
      targetId: app.id,
      action: 'COMMANDER_OPINION_SAVED',
      summary: `${app.documentNumber} 지휘관 종합 의견 저장 (${input.commanderOpinionScore}/10점)`,
      beforeData: before,
      afterData: {
        commanderOpinionScore: app.commanderOpinionScore,
        stage1Total: app.stage1Total,
        status: app.status,
      },
    });

    return { ...app };
  }

  async saveStage1AiDraft(
    user: UserProfile,
    applicationId: string,
    draft: Stage1AiDraft
  ): Promise<PromotionApplication> {
    const state = getState();
    const app = state.applications.find((a) => a.id === applicationId);
    if (!app) throw new Error('진급 신청 문서를 찾을 수 없습니다.');

    app.stage1AiDraft = draft;
    app.scoreDiscipline = draft.suggestedScores.discipline;
    app.scoreReason = draft.suggestedScores.reason;
    app.scoreDutyHistory = draft.suggestedScores.dutyHistory;
    app.scoreAchievements = draft.suggestedScores.achievements;
    app.commanderOpinionScore = draft.suggestedScores.commanderOpinion;
    app.stage1Total = draft.suggestedTotal;
    app.stage1ReviewerComment = draft.overallSummary;
    app.stage1EvaluatedByName = 'AI 자동 심사관';
    app.stage1EvaluatedAt = draft.generatedAt;
    app.status = 'STAGE1_REVIEWING';
    app.updatedAt = new Date().toISOString();

    await this.appendAuditLog({
      actorId: null,
      actorName: 'AI 자동 심사관',
      actorRole: 'personnel_review_officer',
      targetType: 'application',
      targetId: app.id,
      action: 'STAGE1_AI_EVALUATION_COMPLETED',
      summary: `${app.documentNumber} AI 1차 정식 평가 완료 (${draft.suggestedTotal}/50점, 인가 대기)`,
      beforeData: null,
      afterData: { suggestedTotal: draft.suggestedTotal, provider: draft.provider, promptVersion: draft.promptVersion, confidence: draft.confidence },
    });

    return { ...app };
  }

  async approveStage1AiEvaluation(
    user: UserProfile,
    applicationId: string,
    authorize: boolean,
    comment: string
  ): Promise<PromotionApplication> {
    const state = getState();
    const app = state.applications.find((item) => item.id === applicationId);
    if (!app || app.status !== 'STAGE1_REVIEWING' || !app.stage1AiDraft) {
      throw new Error('AI 1차 평가가 완료되어 인가 대기 중인 신청서만 처리할 수 있습니다.');
    }
    const beforeStatus = app.status;
    // AI 불합격 권고는 처장·부장이 인가하기 전까지 확정하지 않습니다.
    // 판정 반려 시에는 재평가할 수 있도록 1차 심의 상태를 유지합니다.
    const hasReviewerCorrection = (app.stage1AiDraft.reviewFlags ?? []).some((flag) =>
      flag.startsWith('심의관 점수 정정 기록:')
    );
    const correctedTotal = Number((
      Number(app.scoreDiscipline ?? app.stage1AiDraft.suggestedScores.discipline ?? 0) +
      Number(app.scoreReason ?? app.stage1AiDraft.suggestedScores.reason ?? 0) +
      Number(app.scoreDutyHistory ?? app.stage1AiDraft.suggestedScores.dutyHistory ?? 0) +
      Number(app.scoreAchievements ?? app.stage1AiDraft.suggestedScores.achievements ?? 0) +
      Number(app.commanderOpinionScore ?? app.stage1AiDraft.suggestedScores.commanderOpinion ?? 0)
    ).toFixed(1));
    if (hasReviewerCorrection) {
      app.stage1AiDraft = { ...app.stage1AiDraft, suggestedTotal: correctedTotal };
      app.stage1Total = correctedTotal;
    }
    app.status = authorize
      ? (correctedTotal >= STAGE1_PASS_CUTOFF ? 'STAGE2_INTERVIEW_PENDING' : 'STAGE1_FAILED')
      : 'STAGE1_REVIEWING';
    app.updatedAt = new Date().toISOString();
    await this.appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'application',
      targetId: app.id,
      action: authorize ? 'STAGE1_AI_RESULT_AUTHORIZED' : 'STAGE1_AI_RESULT_REJECTED',
      summary: `${app.documentNumber} AI 1차 평가 ${authorize ? '인가' : '반려'} (${app.stage1Total}/50점): ${comment}`,
      beforeData: { status: beforeStatus },
      afterData: { status: app.status, aiScore: app.stage1Total, authorizationComment: comment },
    });
    return { ...app };
  }

  async saveStage1Score(
    user: UserProfile,
    applicationId: string,
    input: Stage1ScoreInput
  ): Promise<{ application: PromotionApplication; nextStatus: PromotionStatus }> {
    const state = getState();
    const app = state.applications.find((a) => a.id === applicationId);
    if (!app) throw new Error('진급 신청 문서를 찾을 수 없습니다.');

    const before = {
      status: app.status,
      disciplineRecordNotes: app.disciplineRecordNotes,
      scoreDiscipline: app.scoreDiscipline,
      scoreReason: app.scoreReason,
      scoreDutyHistory: app.scoreDutyHistory,
      scoreAchievements: app.scoreAchievements,
      commanderOpinionScore: app.commanderOpinionScore,
      stage1Total: app.stage1Total,
      stage1ReviewerComment: app.stage1ReviewerComment,
      stage1AiDraft: app.stage1AiDraft,
    };

    const postStage1Statuses: PromotionStatus[] = [
      'STAGE1_SUBMITTED',
      'STAGE1_REVIEWING',
      'STAGE1_FAILED',
      'STAGE2_FAILED',
      'STAGE2_INTERVIEW_PENDING',
      'STAGE2_INTERVIEW_IN_PROGRESS',
      'STAGE2_REVIEW_PENDING',
      'FINAL_APPROVAL_PENDING',
      'APPROVED',
      'REJECTED',
    ];
    const isCorrection = postStage1Statuses.includes(app.status);
    const now = new Date().toISOString();
    app.disciplineRecordNotes = input.disciplineRecordNotes;
    app.scoreDiscipline = input.scoreDiscipline;
    app.scoreReason = input.scoreReason;
    app.scoreDutyHistory = input.scoreDutyHistory;
    app.scoreAchievements = input.scoreAchievements;
    app.commanderOpinionScore = input.scoreCommanderOpinion;
    app.stage1ReviewerComment = input.stage1ReviewerComment;
    if (isCorrection && app.stage1AiDraft) {
      app.stage1AiDraft = {
        ...app.stage1AiDraft,
        suggestedScores: {
          ...app.stage1AiDraft.suggestedScores,
          discipline: input.scoreDiscipline,
          reason: input.scoreReason,
          dutyHistory: input.scoreDutyHistory,
          achievements: input.scoreAchievements,
          commanderOpinion: input.scoreCommanderOpinion,
        },
        suggestedTotal: Number((
          input.scoreDiscipline + input.scoreReason + input.scoreDutyHistory +
          input.scoreAchievements + input.scoreCommanderOpinion
        ).toFixed(1)),
        reviewFlags: [
          ...(app.stage1AiDraft.reviewFlags ?? []),
          `심의관 점수 정정 기록: ${input.stage1ReviewerComment}`,
        ],
      };
    }
    if (!isCorrection) {
      app.stage1EvaluatedByName = user.displayName;
      app.stage1EvaluatedAt = now;
    }
    app.stage1Total = calcStage1Total(app);

    const nextStatus: PromotionStatus = isCorrection
      ? app.status === 'STAGE1_FAILED'
        ? 'STAGE1_REVIEWING'
        : app.status
      : input.finalizeStage1
        ? app.stage1Total >= STAGE1_PASS_CUTOFF ? 'STAGE2_INTERVIEW_PENDING' : 'STAGE1_FAILED'
        : 'STAGE1_REVIEWING';
    app.status = nextStatus;
    app.updatedAt = now;

    await this.appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'application',
      targetId: app.id,
      action: isCorrection ? 'STAGE1_SCORE_CORRECTED' : input.finalizeStage1 ? 'STAGE1_EVALUATION_FINALIZED' : 'STAGE1_SCORE_SAVED',
      summary: `${app.documentNumber} ${isCorrection ? '1차 AI 평가 점수 정정' : '1차 평가 저장'} (${app.stage1Total}/50점 · 변경 후 상태: ${nextStatus})`,
      beforeData: before,
      afterData: {
        status: app.status,
        disciplineRecordNotes: app.disciplineRecordNotes,
        scoreDiscipline: app.scoreDiscipline,
        scoreReason: app.scoreReason,
        scoreDutyHistory: app.scoreDutyHistory,
        scoreAchievements: app.scoreAchievements,
        commanderOpinionScore: app.commanderOpinionScore,
        stage1Total: app.stage1Total,
        stage1ReviewerComment: app.stage1ReviewerComment,
        stage1AiDraft: app.stage1AiDraft,
      },
    });

    return { application: { ...app }, nextStatus };
  }

  async getInterviewSessionByApplicationId(
    applicationId: string
  ): Promise<InterviewSession | null> {
    const state = getState();
    const session = state.interviews.find((s) => s.applicationId === applicationId);
    return session ? { ...session, messages: [...session.messages] } : null;
  }

  async startOrResumeInterviewSession(
    user: UserProfile,
    applicationId: string,
    questionsPlan: InterviewQuestionItem[]
  ): Promise<InterviewSession> {
    const state = getState();
    const app = state.applications.find((a) => a.id === applicationId);
    if (!app) throw new Error('신청서를 찾을 수 없습니다.');

    let session = state.interviews.find((s) => s.applicationId === applicationId);
    const now = new Date().toISOString();

    if (!session) {
      const sessionId = `int-${randomUUID().slice(0, 8)}`;
      const firstQ = questionsPlan[0];
      session = {
        id: sessionId,
        applicationId,
        status: 'IN_PROGRESS',
        currentQuestionIndex: 0,
        totalQuestions: questionsPlan.length,
        questionTimeLimitSec: firstQ?.timeLimitSec ?? 150,
        questionsPlan,
        pasteBlockCount: 0,
        tabSwitchCount: 0,
        integrityEvents: [],
        aiDraftScore: null,
        aiDraftBreakdown: null,
        aiDraftSummary: null,
        startedAt: now,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
        messages: [
          {
            id: `msg-${randomUUID().slice(0, 8)}`,
            sessionId,
            questionIndex: 0,
            sender: 'system',
            messageType: 'system',
            content:
              '육군인사참모부 2차 웹 AI 구술 면접을 시작합니다. 붙여넣기(Ctrl+V) 및 탭/창 이탈은 실시간으로 기록되며 심의관에게 보고됩니다.',
            elapsedSeconds: null,
            createdAt: now,
          },
          {
            id: `msg-${randomUUID().slice(0, 8)}`,
            sessionId,
            questionIndex: 0,
            sender: 'ai',
            messageType: 'question',
            content: firstQ.prompt,
            elapsedSeconds: null,
            createdAt: now,
          },
        ],
      };
      state.interviews.push(session);
      app.status = 'STAGE2_INTERVIEW_IN_PROGRESS';
      app.updatedAt = now;

      await this.appendAuditLog({
        actorId: user.id,
        actorName: user.displayName,
        actorRole: user.role,
        targetType: 'interview',
        targetId: applicationId,
        action: 'STAGE2_INTERVIEW_STARTED',
        summary: `${app.documentNumber} 2차 웹 AI 구술 면접 세션 개시`,
        beforeData: { status: 'STAGE2_INTERVIEW_PENDING' },
        afterData: { status: 'STAGE2_INTERVIEW_IN_PROGRESS', sessionId },
      });
    }

    return { ...session, messages: [...session.messages] };
  }

  async appendInterviewMessage(params: {
    sessionId: string;
    questionIndex: number;
    sender: 'ai' | 'applicant' | 'system';
    messageType: 'question' | 'followup' | 'answer' | 'system';
    content: string;
    elapsedSeconds: number | null;
    nextQuestionIndex?: number;
  }): Promise<InterviewMessage> {
    const state = getState();
    const session = state.interviews.find((s) => s.id === params.sessionId);
    if (!session) throw new Error('면접 세션을 찾을 수 없습니다.');

    const now = new Date().toISOString();
    const message: InterviewMessage = {
      id: `msg-${randomUUID().slice(0, 8)}`,
      sessionId: params.sessionId,
      questionIndex: params.questionIndex,
      sender: params.sender,
      messageType: params.messageType,
      content: params.content,
      elapsedSeconds: params.elapsedSeconds,
      createdAt: now,
    };

    session.messages.push(message);
    if (typeof params.nextQuestionIndex === 'number') {
      session.currentQuestionIndex = params.nextQuestionIndex;
    }
    session.updatedAt = now;
    return message;
  }

  async recordIntegrityEvent(
    applicationId: string,
    event: IntegrityEvent
  ): Promise<InterviewSession> {
    const state = getState();
    const session = state.interviews.find((s) => s.applicationId === applicationId);
    if (!session) throw new Error('면접 세션을 찾을 수 없습니다.');

    if (session.integrityEvents.length >= 500) throw new Error('면접 무결성 이벤트 최대 보관 한도에 도달했습니다.');
    session.integrityEvents.push(event);
    if (event.type === 'PASTE_BLOCKED') {
      session.pasteBlockCount += 1;
    } else if (event.type === 'TAB_HIDDEN' || event.type === 'WINDOW_BLUR') {
      session.tabSwitchCount += 1;
    }
    session.updatedAt = new Date().toISOString();
    return { ...session, messages: [...session.messages] };
  }

  async completeInterviewSession(params: {
    user: UserProfile;
    applicationId: string;
    aiDraftScore: number;
    aiDraftBreakdown: InterviewAiDraftBreakdown;
    aiDraftSummary: string;
  }): Promise<{ session: InterviewSession; application: PromotionApplication }> {
    const state = getState();
    const session = state.interviews.find((s) => s.applicationId === params.applicationId);
    const app = state.applications.find((a) => a.id === params.applicationId);
    if (!session || !app) throw new Error('면접 세션 또는 신청서를 찾을 수 없습니다.');

    const now = new Date().toISOString();
    session.status = 'COMPLETED';
    session.aiDraftScore = params.aiDraftScore;
    session.aiDraftBreakdown = params.aiDraftBreakdown;
    session.aiDraftSummary = params.aiDraftSummary;
    session.completedAt = now;
    session.updatedAt = now;

    const beforeStatus = app.status;
    app.stage2FinalScore = params.aiDraftScore;
    app.stage2ReviewerComment = params.aiDraftSummary;
    app.stage2FinalizedByName = 'AI 자동 심사관';
    app.stage2FinalizedAt = now;
    app.status = params.aiDraftScore >= STAGE2_PASS_CUTOFF ? 'FINAL_APPROVAL_PENDING' : 'STAGE2_FAILED';
    app.updatedAt = now;

    await this.appendAuditLog({
      actorId: params.user.id,
      actorName: params.user.displayName,
      actorRole: params.user.role,
      targetType: 'interview',
      targetId: app.id,
      action: 'STAGE2_AI_EVALUATION_COMPLETED',
      summary: `${app.documentNumber} 2차 AI 정식 평가 완료 (${params.aiDraftScore}/50점, 이탈 ${session.tabSwitchCount}회, 붙여넣기 차단 ${session.pasteBlockCount}회)`,
      beforeData: { status: beforeStatus },
      afterData: {
        status: app.status,
        aiFinalScore: params.aiDraftScore,
        tabSwitchCount: session.tabSwitchCount,
        pasteBlockCount: session.pasteBlockCount,
      },
    });

    return {
      session: { ...session, messages: [...session.messages] },
      application: { ...app },
    };
  }

  async finalizeStage2Score(
    user: UserProfile,
    applicationId: string,
    score: number,
    comment: string
  ): Promise<PromotionApplication> {
    const state = getState();
    const app = state.applications.find((a) => a.id === applicationId);
    if (!app) throw new Error('신청서를 찾을 수 없습니다.');

    const before = {
      status: app.status,
      stage2FinalScore: app.stage2FinalScore,
    };
    const now = new Date().toISOString();
    app.stage2FinalScore = score;
    app.stage2ReviewerComment = comment;
    app.stage2FinalizedByName = user.displayName;
    app.stage2FinalizedAt = now;
    app.status = score >= STAGE2_PASS_CUTOFF ? 'FINAL_APPROVAL_PENDING' : 'STAGE2_FAILED';
    app.updatedAt = now;

    await this.appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'interview',
      targetId: app.id,
      action: 'STAGE2_SCORE_FINALIZED',
      summary: `${app.documentNumber} 2차 구술 면접 최종 점수 확정 (${score}/50점) → ${score >= STAGE2_PASS_CUTOFF ? '처장·부장 인가 대기' : '2차 미통과'}`,
      beforeData: before,
      afterData: { status: app.status, stage2FinalScore: score },
    });

    return { ...app };
  }

  async saveFinalDecision(
    user: UserProfile,
    applicationId: string,
    decision: 'APPROVED' | 'REJECTED',
    comment: string
  ): Promise<PromotionApplication> {
    const state = getState();
    const app = state.applications.find((a) => a.id === applicationId);
    if (!app) throw new Error('신청서를 찾을 수 없습니다.');

    const interview = await this.getInterviewSessionByApplicationId(applicationId);
    const stage1Score = Number(app.stage1Total || app.stage1AiDraft?.suggestedTotal || 0);
    const stage2Score = Number(app.stage2FinalScore ?? interview?.aiDraftScore ?? 0);
    const totalScore = Number((stage1Score + stage2Score).toFixed(1));
    if (decision === 'APPROVED' && (
      stage1Score < STAGE1_PASS_CUTOFF || stage2Score < STAGE2_PASS_CUTOFF || totalScore < TOTAL_PASS_CUTOFF
    )) {
      throw new Error(`진급 인가 기준 미달입니다. 1차 ${stage1Score}/50점, 2차 ${stage2Score}/50점, 총점 ${totalScore}/100점입니다. 기준은 1차 ${STAGE1_PASS_CUTOFF}점, 2차 ${STAGE2_PASS_CUTOFF}점, 총점 ${TOTAL_PASS_CUTOFF}점입니다.`);
    }

    const before = { status: app.status, finalDecision: app.finalDecision };
    const now = new Date().toISOString();
    app.finalDecision = decision;
    app.finalDecisionComment = comment;
    app.finalDecidedByName = user.displayName;
    app.finalDecidedByRole = user.role;
    app.finalDecidedAt = now;
    app.status = decision === 'APPROVED' ? 'APPROVED' : 'REJECTED';
    if (decision === 'APPROVED') {
      const numberYear = new Date(now).getFullYear();
      const lastApprovalNumber = state.applications.reduce((max, item) => {
        const match = item.approvalSerial?.match(new RegExp(`^육본인사-${numberYear}-(\\d+)import { randomUUID } from 'node:crypto';
import type {
  AuditLog,
  IntegrityEvent,
  InterviewAiDraftBreakdown,
  InterviewMessage,
  InterviewQuestionItem,
  InterviewSession,
  PromotionApplication,
  PromotionStatus,
  PromotionWhitelist,
  Stage1AiDraft,
  UserProfile,
} from '@/types/domain';
import { CURRENT_PROMOTION_CYCLE, STAGE1_PASS_CUTOFF, STAGE2_PASS_CUTOFF, TOTAL_PASS_CUTOFF } from '@/lib/constants';
import type {
  CommanderOpinionInput,
  CreateWhitelistInput,
  PromotionRepository,
  Stage1ScoreInput,
  SubmitApplicationInput,
} from '@/lib/repository/types';

interface DemoDatabaseState {
  whitelists: PromotionWhitelist[];
  applications: PromotionApplication[];
  interviews: InterviewSession[];
  auditLogs: AuditLog[];
}

function buildInitialDemoState(): DemoDatabaseState {
  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400_000).toISOString();

  const whitelists: PromotionWhitelist[] = [
    {
      id: 'wl-001',
      cycleName: CURRENT_PROMOTION_CYCLE,
      robloxNickname: 'ROKA_ParkTH',
      discordUsername: 'park_th_maj',
      discordId: '112233445566778899',
      currentRank: '소령',
      targetRank: '중령',
      unitName: '제1보병사단',
      isActive: true,
      registeredBy: 'demo-liaison-01',
      registeredByName: '김연락 소령',
      notes: '2026 하반기 영관 진급 대상자 (1차 통과, 2차 AI 면접 응시 대상)',
      createdAt: daysAgo(7),
      updatedAt: daysAgo(2),
    },
    {
      id: 'wl-002',
      cycleName: CURRENT_PROMOTION_CYCLE,
      robloxNickname: 'ROKA_HanJH',
      discordUsername: 'han_jh_capt',
      discordId: '223344556677889900',
      currentRank: '대위',
      targetRank: '소령',
      unitName: '제1보병사단',
      isActive: true,
      registeredBy: 'demo-liaison-01',
      registeredByName: '김연락 소령',
      notes: '1차 서류 제출 권한 부여 완료 (미제출)',
      createdAt: daysAgo(3),
      updatedAt: daysAgo(3),
    },
    {
      id: 'wl-003',
      cycleName: CURRENT_PROMOTION_CYCLE,
      robloxNickname: 'ROKA_YoonSJ',
      discordUsername: 'yoon_sj_maj',
      discordId: '334455667788990011',
      currentRank: '소령',
      targetRank: '중령',
      unitName: '제1보병사단',
      isActive: true,
      registeredBy: 'demo-liaison-01',
      registeredByName: '김연락 소령',
      notes: '1차 서류 접수 완료 — 지휘관 의견 및 심의관 1차 평가 대기',
      createdAt: daysAgo(5),
      updatedAt: daysAgo(1),
    },
    {
      id: 'wl-004',
      cycleName: CURRENT_PROMOTION_CYCLE,
      robloxNickname: 'ROKA_KimDY',
      discordUsername: 'kim_dy_ltc',
      discordId: '445566778899001122',
      currentRank: '중령',
      targetRank: '대령',
      unitName: '수도기계화보병사단',
      isActive: true,
      registeredBy: 'demo-liaison-01',
      registeredByName: '김연락 소령',
      notes: '1·2차 심의 완료 — 처장/부장 최종 인가 대기',
      createdAt: daysAgo(10),
      updatedAt: daysAgo(1),
    },
  ];

  const applications: PromotionApplication[] = [
    {
      id: 'app-001',
      documentNumber: 'ROKA-HR-2026-001',
      whitelistId: 'wl-001',
      cycleName: CURRENT_PROMOTION_CYCLE,
      status: 'STAGE2_INTERVIEW_PENDING',
      robloxNickname: 'ROKA_ParkTH',
      discordUsername: 'park_th_maj',
      discordId: '112233445566778899',
      serviceNumber: '21-10482',
      enlistmentDate: '2023-03-01',
      currentRank: '소령',
      targetRank: '중령',
      unitName: '제1보병사단',
      currentPosition: '작전참모처 계획과장',
      timeInGrade: '1년 4개월',
      serviceHistorySummary:
        '제1보병사단 소대장·중대장 보직을 거쳐 사단 작전참모처 계획과장으로 14개월간 무사고 복무.',
      commendationsSummary: '사단장 표창 2회 (연합전술훈련 유공), 군단장 감사장 1회',
      promotionReason:
        '중령 계급으로 진급하여 대대 단위 지휘 통솔과 사단 작전 교리 표준화를 총괄하고자 합니다. 특히 신규 간부 실무 교육 체계와 야전 훈련 평가표를 정교화해 부대 전투 준비태세를 한 단계 격상시키겠습니다.',
      dutyPerformanceHistory:
        '정기 합동작전 훈련 12회 기획·통제, 비상소집 대응 시간 22% 단축, 예하 중대 훈련 보고 양식 단일화 완료.',
      postTransferAchievements:
        '제1보병사단 전입 이후 야간 기동훈련 안전 체크리스트를 도입하여 9개월 연속 훈련 무사고를 달성했고, 분기별 작전 교범 보수교육 참석률을 74%에서 96%로 끌어올렸습니다.',
      evidenceLinks: [
        { label: '제1보병사단 합동훈련 결과보고서', url: 'https://docs.example.com/roka/1div-training-report' },
        { label: '사단장 표창장 증빙 아카이브', url: 'https://docs.example.com/roka/commendation-2026' },
      ],
      submittedAt: daysAgo(5),
      commanderOpinionText:
        '작전 기획력과 현장 통제력이 모두 검증된 우수 영관 장교입니다. 부하 간부들과의 소통이 투명하고 규정 준수 의식이 투철하여 중령 진급 적격으로 강력 추천합니다.',
      commanderOpinionScore: 9,
      commanderActorName: '이진우 소장',
      commanderActorRole: 'commander',
      commanderUpdatedAt: daysAgo(4),
      disciplineRecordNotes: '징계 및 주의·경고 이력 전혀 없음 (청렴 복무 확인)',
      scoreDiscipline: 5,
      scoreReason: 8.5,
      scoreDutyHistory: 8.5,
      scoreAchievements: 12.5,
      stage1Total: 43.5,
      stage1ReviewerComment:
        '1차 총점 43.5/50점으로 기준(35점)을 크게 상회함. 증빙 자료 객관성 우수. 2차 웹 AI 구술 면접 대상자로 확정.',
      stage1AiDraft: null,
      stage1EvaluatedByName: '최현석 대령',
      stage1EvaluatedAt: daysAgo(2),
      stage2FinalScore: null,
      stage2ReviewerComment: '',
      stage2FinalizedByName: null,
      stage2FinalizedAt: null,
      finalDecision: null,
      finalDecisionComment: '',
      finalDecidedByName: null,
      finalDecidedByRole: null,
      finalDecidedAt: null,
      approvalSerial: null,
      createdAt: daysAgo(7),
      updatedAt: daysAgo(2),
    },
    {
      id: 'app-002',
      documentNumber: 'ROKA-HR-2026-002',
      whitelistId: 'wl-002',
      cycleName: CURRENT_PROMOTION_CYCLE,
      status: 'WHITELISTED',
      robloxNickname: 'ROKA_HanJH',
      discordUsername: 'han_jh_capt',
      discordId: '223344556677889900',
      serviceNumber: '',
      enlistmentDate: '',
      currentRank: '대위',
      targetRank: '소령',
      unitName: '제1보병사단',
      currentPosition: '',
      timeInGrade: '',
      serviceHistorySummary: '',
      commendationsSummary: '',
      promotionReason: '',
      dutyPerformanceHistory: '',
      postTransferAchievements: '',
      evidenceLinks: [],
      submittedAt: null,
      commanderOpinionText: '',
      commanderOpinionScore: null,
      commanderActorName: null,
      commanderActorRole: null,
      commanderUpdatedAt: null,
      disciplineRecordNotes: '',
      scoreDiscipline: null,
      scoreReason: null,
      scoreDutyHistory: null,
      scoreAchievements: null,
      stage1Total: 0,
      stage1ReviewerComment: '',
      stage1AiDraft: null,
      stage1EvaluatedByName: null,
      stage1EvaluatedAt: null,
      stage2FinalScore: null,
      stage2ReviewerComment: '',
      stage2FinalizedByName: null,
      stage2FinalizedAt: null,
      finalDecision: null,
      finalDecisionComment: '',
      finalDecidedByName: null,
      finalDecidedByRole: null,
      finalDecidedAt: null,
      approvalSerial: null,
      createdAt: daysAgo(3),
      updatedAt: daysAgo(3),
    },
    {
      id: 'app-003',
      documentNumber: 'ROKA-HR-2026-003',
      whitelistId: 'wl-003',
      cycleName: CURRENT_PROMOTION_CYCLE,
      status: 'STAGE1_SUBMITTED',
      robloxNickname: 'ROKA_YoonSJ',
      discordUsername: 'yoon_sj_maj',
      discordId: '334455667788990011',
      serviceNumber: '22-20914',
      enlistmentDate: '2023-08-15',
      currentRank: '소령',
      targetRank: '중령',
      unitName: '제1보병사단',
      currentPosition: '인사참모처 인력관리장교',
      timeInGrade: '1년 1개월',
      serviceHistorySummary:
        '제1보병사단 인사행정 보직을 중심으로 신병 전입 배치, 진급 심사 행정 지원, 부대 기강 점검 업무 수행.',
      commendationsSummary: '참모총장 격려장 1회, 사단장 표창 1회',
      promotionReason:
        '인사 행정의 투명성과 공정성을 시스템으로 정착시키고, 예하 대대 인사장교 교육과 경력 관리를 체계화하여 지속 가능한 간부 육성 기반을 구축하고자 진급을 신청합니다.',
      dutyPerformanceHistory:
        '분기별 인력 배치표 100% 기한 내 보고, 징계·상훈 기록 디지털 대장 정비, 신임 장교 멘토링 프로그램 운영.',
      postTransferAchievements:
        '전입 후 인사 보고 누락 건수를 분기 평균 11건에서 0건으로 감축하였으며, 사단 자체 인사 규정 Q&A 매뉴얼을 발간하여 행정 처리 리드타임을 40% 단축했습니다.',
      evidenceLinks: [
        { label: '사단 인사행정 매뉴얼 v2.1', url: 'https://docs.example.com/roka/hr-manual-v2' },
        { label: '분기 인력현황 보고서 증빙', url: 'https://docs.example.com/roka/hr-report-q3' },
      ],
      submittedAt: daysAgo(1),
      commanderOpinionText: '',
      commanderOpinionScore: null,
      commanderActorName: null,
      commanderActorRole: null,
      commanderUpdatedAt: null,
      disciplineRecordNotes: '',
      scoreDiscipline: null,
      scoreReason: null,
      scoreDutyHistory: null,
      scoreAchievements: null,
      stage1Total: 0,
      stage1ReviewerComment: '',
      stage1AiDraft: null,
      stage1EvaluatedByName: null,
      stage1EvaluatedAt: null,
      stage2FinalScore: null,
      stage2ReviewerComment: '',
      stage2FinalizedByName: null,
      stage2FinalizedAt: null,
      finalDecision: null,
      finalDecisionComment: '',
      finalDecidedByName: null,
      finalDecidedByRole: null,
      finalDecidedAt: null,
      approvalSerial: null,
      createdAt: daysAgo(5),
      updatedAt: daysAgo(1),
    },
    {
      id: 'app-004',
      documentNumber: 'ROKA-HR-2026-004',
      whitelistId: 'wl-004',
      cycleName: CURRENT_PROMOTION_CYCLE,
      status: 'FINAL_APPROVAL_PENDING',
      robloxNickname: 'ROKA_KimDY',
      discordUsername: 'kim_dy_ltc',
      discordId: '445566778899001122',
      serviceNumber: '19-08311',
      enlistmentDate: '2022-01-10',
      currentRank: '중령',
      targetRank: '대령',
      unitName: '수도기계화보병사단',
      currentPosition: '기계화보병대대장',
      timeInGrade: '1년 8개월',
      serviceHistorySummary:
        '수도기계화보병사단 작전과장 및 기보대대장 역임. 대규모 합동 기동훈련 4회 연속 최우수 대대 선정.',
      commendationsSummary: '육군참모총장 표창 1회, 군단장 표창 2회',
      promotionReason:
        '여단급 지휘 참모로서 기계화부대 통합 화력·기동 교리를 고도화하고, 예하 대대장들의 지휘 역량 표준화를 이끌기 위해 대령 진급을 신청합니다.',
      dutyPerformanceHistory:
        '대대장 재임 기간 전투력 측정 4분기 연속 특급 달성, 부대 내 보안·군기 사고 0건 유지.',
      postTransferAchievements:
        '기계화보병대대 야간 협동전술 매뉴얼 개정 및 합동훈련 시나리오 6종 구축. 육군본부 교리검토단 우수 사례 채택.',
      evidenceLinks: [
        { label: '육군본부 교리 우수사례 채택 공문', url: 'https://docs.example.com/roka/doctrine-award' },
      ],
      submittedAt: daysAgo(9),
      commanderOpinionText:
        '야전 지휘 역량과 참모 기획력을 모두 겸비한 최상위 자원입니다. 여단장/참모장 보직 수행에 손색이 없어 만점 추천합니다.',
      commanderOpinionScore: 9.5,
      commanderActorName: '박성철 소장',
      commanderActorRole: 'commander',
      commanderUpdatedAt: daysAgo(8),
      disciplineRecordNotes: '임관 이후 전 기간 무징계',
      scoreDiscipline: 5,
      scoreReason: 9,
      scoreDutyHistory: 9,
      scoreAchievements: 13.5,
      stage1Total: 46,
      stage1ReviewerComment: '1차 서류 전 영역 최우수(46.0/50). 2차 구술 면접 진출.',
      stage1AiDraft: null,
      stage1EvaluatedByName: '최현석 대령',
      stage1EvaluatedAt: daysAgo(6),
      stage2FinalScore: 40,
      stage2ReviewerComment:
        '2차 AI 구술 면접 대화 로그 및 부정행위 방지 지표(이탈 0회, 붙여넣기 0회) 확인 완료. 교리 이해도와 위기대응 논리가 매우 탁월하여 40/50점 확정.',
      stage2FinalizedByName: '최현석 대령',
      stage2FinalizedAt: daysAgo(1),
      finalDecision: null,
      finalDecisionComment: '',
      finalDecidedByName: null,
      finalDecidedByRole: null,
      finalDecidedAt: null,
      approvalSerial: null,
      createdAt: daysAgo(10),
      updatedAt: daysAgo(1),
    },
  ];

  const interviews: InterviewSession[] = [
    {
      id: 'int-004',
      applicationId: 'app-004',
      status: 'COMPLETED',
      currentQuestionIndex: 3,
      totalQuestions: 4,
      questionTimeLimitSec: 150,
      questionsPlan: [],
      pasteBlockCount: 0,
      tabSwitchCount: 0,
      integrityEvents: [],
      aiDraftScore: 45,
      aiDraftBreakdown: {
        questionScores: [
          { index: 0, score: 10, maxScore: 10, question: '지휘 가치관 및 지휘 소양', rationale: '규정과 지휘 원칙을 구체적 실행 사례와 연결함.', responseTimeComment: '응답 시간 정상 범위' },
          { index: 1, score: 8, maxScore: 10, question: '현장 조직관리 및 실무 판단', rationale: '우선순위는 타당하나 사후 점검 방안 보완 필요.', responseTimeComment: '응답 시간 정상 범위' },
          { index: 2, score: 15, maxScore: 15, question: '업무 성과 검증', rationale: '본인 역할과 정량 성과를 구체적으로 설명함.', responseTimeComment: '응답 시간 정상 범위' },
          { index: 3, score: 12, maxScore: 15, question: '직무 수행 및 상위 직책 역량', rationale: '개선 방향은 타당하나 실행 관리 기준이 일부 부족함.', responseTimeComment: '응답 시간 정상 범위' },
        ],
        strengths: [
          '업무 성과의 본인 기여도와 현장 적용 결과를 구체적으로 설명함.',
          '면접 전 과정에서 탭 이탈 및 붙여넣기 시도가 0회로 응시 무결성이 양호함.',
        ],
        concerns: ['상위 직책에서의 사후 점검 기준을 보완할 필요가 있음.'],
        integrityAssessment: '정상 (이탈·붙여넣기 시도 없음)',
      },
      aiDraftSummary:
        '공통 2문항과 1차 서류 기반 개별 맞춤 2문항을 평가한 예시 초안입니다. 실제 점수는 심의관이 확정해야 합니다.',
      startedAt: daysAgo(3),
      completedAt: daysAgo(3),
      createdAt: daysAgo(3),
      updatedAt: daysAgo(3),
      messages: [
        {
          id: 'msg-004-1',
          sessionId: 'int-004',
          questionIndex: 0,
          sender: 'ai',
          messageType: 'question',
          content:
            '수도기계화보병사단 소속으로서 중령에서 대령(으)로 진급 시 가장 우선적으로 개선하고자 하는 부대 기강 또는 작전 준비태세 과제는 무엇이며, 구체적인 실행 단계를 말씀하십시오.',
          elapsedSeconds: null,
          createdAt: daysAgo(3),
        },
        {
          id: 'msg-004-2',
          sessionId: 'int-004',
          questionIndex: 0,
          sender: 'applicant',
          messageType: 'answer',
          content:
            '여단 단위 합동 기동훈련에서 통신 두절 상황을 가정한 우발계획(Contingency Plan) 표준화가 최우선 과제입니다. 1단계로 예하 대대별 표준 교신 규약을 정비하고, 2단계로 월 1회 무예고 지휘소 검증을 실시하며, 3단계로 사후 강평 결과를 교범에 반영해 지속 개선하겠습니다.',
          elapsedSeconds: 68,
          createdAt: daysAgo(3),
        },
        {
          id: 'msg-004-3',
          sessionId: 'int-004',
          questionIndex: 0,
          sender: 'ai',
          messageType: 'followup',
          content:
            '[꼬리질문] 실행 방안 추진 과정에서 예하 부대원 또는 타 부서와의 이견이 발생할 경우, 규정에 근거하여 어떻게 조율하시겠습니까?',
          elapsedSeconds: null,
          createdAt: daysAgo(3),
        },
        {
          id: 'msg-004-4',
          sessionId: 'int-004',
          questionIndex: 0,
          sender: 'applicant',
          messageType: 'answer',
          content:
            '먼저 육군 표준 교범과 사단 작전 예규의 필수 기준을 명확히 공유한 뒤, 예하 대대의 현장 애로사항을 정량 데이터로 수렴해 시범 적용 기간을 두겠습니다. 안전·보안과 직결된 핵심 원칙은 타협 없이 관철하되 절차적 부담은 행정 자동화로 경감하겠습니다.',
          elapsedSeconds: 52,
          createdAt: daysAgo(3),
        },
      ],
    },
  ];

  const auditLogs: AuditLog[] = [
    {
      id: 'aud-001',
      actorId: 'demo-liaison-01',
      actorName: '김연락 소령',
      actorRole: 'liaison',
      targetType: 'whitelist',
      targetId: 'wl-001',
      action: 'WHITELIST_REGISTERED',
      summary: 'ROKA_ParkTH (소령→중령, 제1보병사단) 대상자 등록 및 1차 제출 권한 부여',
      beforeData: null,
      afterData: { robloxNickname: 'ROKA_ParkTH', currentRank: '소령', targetRank: '중령' },
      createdAt: daysAgo(7),
    },
    {
      id: 'aud-002',
      actorId: 'demo-reviewer-01',
      actorName: '최현석 대령',
      actorRole: 'reviewer',
      targetType: 'application',
      targetId: 'app-001',
      action: 'STAGE1_SCORED_PASSED',
      summary: 'ROKA-HR-2026-001 1차 평가 완료 (43.5/50점) → 2차 구술 면접 대기 전환',
      beforeData: { status: 'STAGE1_REVIEWING', stage1Total: 9 },
      afterData: { status: 'STAGE2_INTERVIEW_PENDING', stage1Total: 43.5 },
      createdAt: daysAgo(2),
    },
    {
      id: 'aud-003',
      actorId: 'demo-reviewer-01',
      actorName: '최현석 대령',
      actorRole: 'reviewer',
      targetType: 'interview',
      targetId: 'app-004',
      action: 'STAGE2_SCORE_FINALIZED',
      summary: 'ROKA-HR-2026-004 2차 구술 면접 점수 확정 (40/50점) → 최종 인가 대기 전환',
      beforeData: { status: 'STAGE2_REVIEW_PENDING', stage2FinalScore: null },
      afterData: { status: 'FINAL_APPROVAL_PENDING', stage2FinalScore: 45.5 },
      createdAt: daysAgo(1),
    },
  ];

  return { whitelists, applications, interviews, auditLogs };
}

const globalForDemo = globalThis as unknown as {
  __armyPromoDemoState?: DemoDatabaseState;
};

function getState(): DemoDatabaseState {
  if (!globalForDemo.__armyPromoDemoState) {
    globalForDemo.__armyPromoDemoState = buildInitialDemoState();
  }
  return globalForDemo.__armyPromoDemoState;
}

function calcStage1Total(app: PromotionApplication): number {
  return Number(
    (
      (app.scoreDiscipline ?? 0) +
      (app.scoreReason ?? 0) +
      (app.scoreDutyHistory ?? 0) +
      (app.scoreAchievements ?? 0) +
      (app.commanderOpinionScore ?? 0)
    ).toFixed(1)
  );
}

function filterByRole<T extends { unitName: string; discordId: string }>(
  user: UserProfile,
  items: T[]
): T[] {
  if (
    user.role === 'liaison' ||
    user.role === 'reviewer' ||
    user.role === 'director' ||
    user.role === 'department_head'
  ) {
    return items;
  }
  if (user.role === 'commander' || user.role === 'chief_of_staff') {
    return items.filter((item) => item.unitName === user.unitName);
  }
  return items.filter((item) => item.discordId === user.discordId);
}

export class DemoPromotionRepository implements PromotionRepository {
  readonly mode = 'demo' as const;

  async listWhitelists(user: UserProfile): Promise<PromotionWhitelist[]> {
    const state = getState();
    const scoped = filterByRole(user, state.whitelists);
    return scoped
      .map((wl) => {
        const app = state.applications.find((a) => a.whitelistId === wl.id);
        return {
          ...wl,
          applicationId: app?.id,
          applicationStatus: app?.status,
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async createWhitelist(
    user: UserProfile,
    input: CreateWhitelistInput
  ): Promise<{ whitelist: PromotionWhitelist; application: PromotionApplication }> {
    const state = getState();
    const now = new Date().toISOString();
    const lastUnitNumber = state.whitelists
      .filter((w) => w.unitName === input.unitName)
      .reduce((max, w) => Math.max(max, Number(w.cycleName.match(/-(\d+)$/)?.[1] ?? 0)), 0);
    const cycleName = `${input.unitName}-${String(lastUnitNumber + 1).padStart(4, '0')}`;
    const wlId = `wl-${randomUUID().slice(0, 8)}`;
    const appId = `app-${randomUUID().slice(0, 8)}`;
    const numberYear = new Date(now).getFullYear();
    const lastDocumentNumber = state.applications.reduce((max, app) => {
      const match = app.documentNumber.match(new RegExp(`^ROKA-HR-${numberYear}-(\\d+)import { randomUUID } from 'node:crypto';
import type {
  AuditLog,
  IntegrityEvent,
  InterviewAiDraftBreakdown,
  InterviewMessage,
  InterviewQuestionItem,
  InterviewSession,
  PromotionApplication,
  PromotionStatus,
  PromotionWhitelist,
  Stage1AiDraft,
  UserProfile,
} from '@/types/domain';
import { CURRENT_PROMOTION_CYCLE, STAGE1_PASS_CUTOFF, STAGE2_PASS_CUTOFF, TOTAL_PASS_CUTOFF } from '@/lib/constants';
import type {
  CommanderOpinionInput,
  CreateWhitelistInput,
  PromotionRepository,
  Stage1ScoreInput,
  SubmitApplicationInput,
} from '@/lib/repository/types';

interface DemoDatabaseState {
  whitelists: PromotionWhitelist[];
  applications: PromotionApplication[];
  interviews: InterviewSession[];
  auditLogs: AuditLog[];
}

function buildInitialDemoState(): DemoDatabaseState {
  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400_000).toISOString();

  const whitelists: PromotionWhitelist[] = [
    {
      id: 'wl-001',
      cycleName: CURRENT_PROMOTION_CYCLE,
      robloxNickname: 'ROKA_ParkTH',
      discordUsername: 'park_th_maj',
      discordId: '112233445566778899',
      currentRank: '소령',
      targetRank: '중령',
      unitName: '제1보병사단',
      isActive: true,
      registeredBy: 'demo-liaison-01',
      registeredByName: '김연락 소령',
      notes: '2026 하반기 영관 진급 대상자 (1차 통과, 2차 AI 면접 응시 대상)',
      createdAt: daysAgo(7),
      updatedAt: daysAgo(2),
    },
    {
      id: 'wl-002',
      cycleName: CURRENT_PROMOTION_CYCLE,
      robloxNickname: 'ROKA_HanJH',
      discordUsername: 'han_jh_capt',
      discordId: '223344556677889900',
      currentRank: '대위',
      targetRank: '소령',
      unitName: '제1보병사단',
      isActive: true,
      registeredBy: 'demo-liaison-01',
      registeredByName: '김연락 소령',
      notes: '1차 서류 제출 권한 부여 완료 (미제출)',
      createdAt: daysAgo(3),
      updatedAt: daysAgo(3),
    },
    {
      id: 'wl-003',
      cycleName: CURRENT_PROMOTION_CYCLE,
      robloxNickname: 'ROKA_YoonSJ',
      discordUsername: 'yoon_sj_maj',
      discordId: '334455667788990011',
      currentRank: '소령',
      targetRank: '중령',
      unitName: '제1보병사단',
      isActive: true,
      registeredBy: 'demo-liaison-01',
      registeredByName: '김연락 소령',
      notes: '1차 서류 접수 완료 — 지휘관 의견 및 심의관 1차 평가 대기',
      createdAt: daysAgo(5),
      updatedAt: daysAgo(1),
    },
    {
      id: 'wl-004',
      cycleName: CURRENT_PROMOTION_CYCLE,
      robloxNickname: 'ROKA_KimDY',
      discordUsername: 'kim_dy_ltc',
      discordId: '445566778899001122',
      currentRank: '중령',
      targetRank: '대령',
      unitName: '수도기계화보병사단',
      isActive: true,
      registeredBy: 'demo-liaison-01',
      registeredByName: '김연락 소령',
      notes: '1·2차 심의 완료 — 처장/부장 최종 인가 대기',
      createdAt: daysAgo(10),
      updatedAt: daysAgo(1),
    },
  ];

  const applications: PromotionApplication[] = [
    {
      id: 'app-001',
      documentNumber: 'ROKA-HR-2026-001',
      whitelistId: 'wl-001',
      cycleName: CURRENT_PROMOTION_CYCLE,
      status: 'STAGE2_INTERVIEW_PENDING',
      robloxNickname: 'ROKA_ParkTH',
      discordUsername: 'park_th_maj',
      discordId: '112233445566778899',
      serviceNumber: '21-10482',
      enlistmentDate: '2023-03-01',
      currentRank: '소령',
      targetRank: '중령',
      unitName: '제1보병사단',
      currentPosition: '작전참모처 계획과장',
      timeInGrade: '1년 4개월',
      serviceHistorySummary:
        '제1보병사단 소대장·중대장 보직을 거쳐 사단 작전참모처 계획과장으로 14개월간 무사고 복무.',
      commendationsSummary: '사단장 표창 2회 (연합전술훈련 유공), 군단장 감사장 1회',
      promotionReason:
        '중령 계급으로 진급하여 대대 단위 지휘 통솔과 사단 작전 교리 표준화를 총괄하고자 합니다. 특히 신규 간부 실무 교육 체계와 야전 훈련 평가표를 정교화해 부대 전투 준비태세를 한 단계 격상시키겠습니다.',
      dutyPerformanceHistory:
        '정기 합동작전 훈련 12회 기획·통제, 비상소집 대응 시간 22% 단축, 예하 중대 훈련 보고 양식 단일화 완료.',
      postTransferAchievements:
        '제1보병사단 전입 이후 야간 기동훈련 안전 체크리스트를 도입하여 9개월 연속 훈련 무사고를 달성했고, 분기별 작전 교범 보수교육 참석률을 74%에서 96%로 끌어올렸습니다.',
      evidenceLinks: [
        { label: '제1보병사단 합동훈련 결과보고서', url: 'https://docs.example.com/roka/1div-training-report' },
        { label: '사단장 표창장 증빙 아카이브', url: 'https://docs.example.com/roka/commendation-2026' },
      ],
      submittedAt: daysAgo(5),
      commanderOpinionText:
        '작전 기획력과 현장 통제력이 모두 검증된 우수 영관 장교입니다. 부하 간부들과의 소통이 투명하고 규정 준수 의식이 투철하여 중령 진급 적격으로 강력 추천합니다.',
      commanderOpinionScore: 9,
      commanderActorName: '이진우 소장',
      commanderActorRole: 'commander',
      commanderUpdatedAt: daysAgo(4),
      disciplineRecordNotes: '징계 및 주의·경고 이력 전혀 없음 (청렴 복무 확인)',
      scoreDiscipline: 5,
      scoreReason: 8.5,
      scoreDutyHistory: 8.5,
      scoreAchievements: 12.5,
      stage1Total: 43.5,
      stage1ReviewerComment:
        '1차 총점 43.5/50점으로 기준(35점)을 크게 상회함. 증빙 자료 객관성 우수. 2차 웹 AI 구술 면접 대상자로 확정.',
      stage1AiDraft: null,
      stage1EvaluatedByName: '최현석 대령',
      stage1EvaluatedAt: daysAgo(2),
      stage2FinalScore: null,
      stage2ReviewerComment: '',
      stage2FinalizedByName: null,
      stage2FinalizedAt: null,
      finalDecision: null,
      finalDecisionComment: '',
      finalDecidedByName: null,
      finalDecidedByRole: null,
      finalDecidedAt: null,
      approvalSerial: null,
      createdAt: daysAgo(7),
      updatedAt: daysAgo(2),
    },
    {
      id: 'app-002',
      documentNumber: 'ROKA-HR-2026-002',
      whitelistId: 'wl-002',
      cycleName: CURRENT_PROMOTION_CYCLE,
      status: 'WHITELISTED',
      robloxNickname: 'ROKA_HanJH',
      discordUsername: 'han_jh_capt',
      discordId: '223344556677889900',
      serviceNumber: '',
      enlistmentDate: '',
      currentRank: '대위',
      targetRank: '소령',
      unitName: '제1보병사단',
      currentPosition: '',
      timeInGrade: '',
      serviceHistorySummary: '',
      commendationsSummary: '',
      promotionReason: '',
      dutyPerformanceHistory: '',
      postTransferAchievements: '',
      evidenceLinks: [],
      submittedAt: null,
      commanderOpinionText: '',
      commanderOpinionScore: null,
      commanderActorName: null,
      commanderActorRole: null,
      commanderUpdatedAt: null,
      disciplineRecordNotes: '',
      scoreDiscipline: null,
      scoreReason: null,
      scoreDutyHistory: null,
      scoreAchievements: null,
      stage1Total: 0,
      stage1ReviewerComment: '',
      stage1AiDraft: null,
      stage1EvaluatedByName: null,
      stage1EvaluatedAt: null,
      stage2FinalScore: null,
      stage2ReviewerComment: '',
      stage2FinalizedByName: null,
      stage2FinalizedAt: null,
      finalDecision: null,
      finalDecisionComment: '',
      finalDecidedByName: null,
      finalDecidedByRole: null,
      finalDecidedAt: null,
      approvalSerial: null,
      createdAt: daysAgo(3),
      updatedAt: daysAgo(3),
    },
    {
      id: 'app-003',
      documentNumber: 'ROKA-HR-2026-003',
      whitelistId: 'wl-003',
      cycleName: CURRENT_PROMOTION_CYCLE,
      status: 'STAGE1_SUBMITTED',
      robloxNickname: 'ROKA_YoonSJ',
      discordUsername: 'yoon_sj_maj',
      discordId: '334455667788990011',
      serviceNumber: '22-20914',
      enlistmentDate: '2023-08-15',
      currentRank: '소령',
      targetRank: '중령',
      unitName: '제1보병사단',
      currentPosition: '인사참모처 인력관리장교',
      timeInGrade: '1년 1개월',
      serviceHistorySummary:
        '제1보병사단 인사행정 보직을 중심으로 신병 전입 배치, 진급 심사 행정 지원, 부대 기강 점검 업무 수행.',
      commendationsSummary: '참모총장 격려장 1회, 사단장 표창 1회',
      promotionReason:
        '인사 행정의 투명성과 공정성을 시스템으로 정착시키고, 예하 대대 인사장교 교육과 경력 관리를 체계화하여 지속 가능한 간부 육성 기반을 구축하고자 진급을 신청합니다.',
      dutyPerformanceHistory:
        '분기별 인력 배치표 100% 기한 내 보고, 징계·상훈 기록 디지털 대장 정비, 신임 장교 멘토링 프로그램 운영.',
      postTransferAchievements:
        '전입 후 인사 보고 누락 건수를 분기 평균 11건에서 0건으로 감축하였으며, 사단 자체 인사 규정 Q&A 매뉴얼을 발간하여 행정 처리 리드타임을 40% 단축했습니다.',
      evidenceLinks: [
        { label: '사단 인사행정 매뉴얼 v2.1', url: 'https://docs.example.com/roka/hr-manual-v2' },
        { label: '분기 인력현황 보고서 증빙', url: 'https://docs.example.com/roka/hr-report-q3' },
      ],
      submittedAt: daysAgo(1),
      commanderOpinionText: '',
      commanderOpinionScore: null,
      commanderActorName: null,
      commanderActorRole: null,
      commanderUpdatedAt: null,
      disciplineRecordNotes: '',
      scoreDiscipline: null,
      scoreReason: null,
      scoreDutyHistory: null,
      scoreAchievements: null,
      stage1Total: 0,
      stage1ReviewerComment: '',
      stage1AiDraft: null,
      stage1EvaluatedByName: null,
      stage1EvaluatedAt: null,
      stage2FinalScore: null,
      stage2ReviewerComment: '',
      stage2FinalizedByName: null,
      stage2FinalizedAt: null,
      finalDecision: null,
      finalDecisionComment: '',
      finalDecidedByName: null,
      finalDecidedByRole: null,
      finalDecidedAt: null,
      approvalSerial: null,
      createdAt: daysAgo(5),
      updatedAt: daysAgo(1),
    },
    {
      id: 'app-004',
      documentNumber: 'ROKA-HR-2026-004',
      whitelistId: 'wl-004',
      cycleName: CURRENT_PROMOTION_CYCLE,
      status: 'FINAL_APPROVAL_PENDING',
      robloxNickname: 'ROKA_KimDY',
      discordUsername: 'kim_dy_ltc',
      discordId: '445566778899001122',
      serviceNumber: '19-08311',
      enlistmentDate: '2022-01-10',
      currentRank: '중령',
      targetRank: '대령',
      unitName: '수도기계화보병사단',
      currentPosition: '기계화보병대대장',
      timeInGrade: '1년 8개월',
      serviceHistorySummary:
        '수도기계화보병사단 작전과장 및 기보대대장 역임. 대규모 합동 기동훈련 4회 연속 최우수 대대 선정.',
      commendationsSummary: '육군참모총장 표창 1회, 군단장 표창 2회',
      promotionReason:
        '여단급 지휘 참모로서 기계화부대 통합 화력·기동 교리를 고도화하고, 예하 대대장들의 지휘 역량 표준화를 이끌기 위해 대령 진급을 신청합니다.',
      dutyPerformanceHistory:
        '대대장 재임 기간 전투력 측정 4분기 연속 특급 달성, 부대 내 보안·군기 사고 0건 유지.',
      postTransferAchievements:
        '기계화보병대대 야간 협동전술 매뉴얼 개정 및 합동훈련 시나리오 6종 구축. 육군본부 교리검토단 우수 사례 채택.',
      evidenceLinks: [
        { label: '육군본부 교리 우수사례 채택 공문', url: 'https://docs.example.com/roka/doctrine-award' },
      ],
      submittedAt: daysAgo(9),
      commanderOpinionText:
        '야전 지휘 역량과 참모 기획력을 모두 겸비한 최상위 자원입니다. 여단장/참모장 보직 수행에 손색이 없어 만점 추천합니다.',
      commanderOpinionScore: 9.5,
      commanderActorName: '박성철 소장',
      commanderActorRole: 'commander',
      commanderUpdatedAt: daysAgo(8),
      disciplineRecordNotes: '임관 이후 전 기간 무징계',
      scoreDiscipline: 5,
      scoreReason: 9,
      scoreDutyHistory: 9,
      scoreAchievements: 13.5,
      stage1Total: 46,
      stage1ReviewerComment: '1차 서류 전 영역 최우수(46.0/50). 2차 구술 면접 진출.',
      stage1AiDraft: null,
      stage1EvaluatedByName: '최현석 대령',
      stage1EvaluatedAt: daysAgo(6),
      stage2FinalScore: 40,
      stage2ReviewerComment:
        '2차 AI 구술 면접 대화 로그 및 부정행위 방지 지표(이탈 0회, 붙여넣기 0회) 확인 완료. 교리 이해도와 위기대응 논리가 매우 탁월하여 40/50점 확정.',
      stage2FinalizedByName: '최현석 대령',
      stage2FinalizedAt: daysAgo(1),
      finalDecision: null,
      finalDecisionComment: '',
      finalDecidedByName: null,
      finalDecidedByRole: null,
      finalDecidedAt: null,
      approvalSerial: null,
      createdAt: daysAgo(10),
      updatedAt: daysAgo(1),
    },
  ];

  const interviews: InterviewSession[] = [
    {
      id: 'int-004',
      applicationId: 'app-004',
      status: 'COMPLETED',
      currentQuestionIndex: 3,
      totalQuestions: 4,
      questionTimeLimitSec: 150,
      questionsPlan: [],
      pasteBlockCount: 0,
      tabSwitchCount: 0,
      integrityEvents: [],
      aiDraftScore: 45,
      aiDraftBreakdown: {
        questionScores: [
          { index: 0, score: 10, maxScore: 10, question: '지휘 가치관 및 지휘 소양', rationale: '규정과 지휘 원칙을 구체적 실행 사례와 연결함.', responseTimeComment: '응답 시간 정상 범위' },
          { index: 1, score: 8, maxScore: 10, question: '현장 조직관리 및 실무 판단', rationale: '우선순위는 타당하나 사후 점검 방안 보완 필요.', responseTimeComment: '응답 시간 정상 범위' },
          { index: 2, score: 15, maxScore: 15, question: '업무 성과 검증', rationale: '본인 역할과 정량 성과를 구체적으로 설명함.', responseTimeComment: '응답 시간 정상 범위' },
          { index: 3, score: 12, maxScore: 15, question: '직무 수행 및 상위 직책 역량', rationale: '개선 방향은 타당하나 실행 관리 기준이 일부 부족함.', responseTimeComment: '응답 시간 정상 범위' },
        ],
        strengths: [
          '업무 성과의 본인 기여도와 현장 적용 결과를 구체적으로 설명함.',
          '면접 전 과정에서 탭 이탈 및 붙여넣기 시도가 0회로 응시 무결성이 양호함.',
        ],
        concerns: ['상위 직책에서의 사후 점검 기준을 보완할 필요가 있음.'],
        integrityAssessment: '정상 (이탈·붙여넣기 시도 없음)',
      },
      aiDraftSummary:
        '공통 2문항과 1차 서류 기반 개별 맞춤 2문항을 평가한 예시 초안입니다. 실제 점수는 심의관이 확정해야 합니다.',
      startedAt: daysAgo(3),
      completedAt: daysAgo(3),
      createdAt: daysAgo(3),
      updatedAt: daysAgo(3),
      messages: [
        {
          id: 'msg-004-1',
          sessionId: 'int-004',
          questionIndex: 0,
          sender: 'ai',
          messageType: 'question',
          content:
            '수도기계화보병사단 소속으로서 중령에서 대령(으)로 진급 시 가장 우선적으로 개선하고자 하는 부대 기강 또는 작전 준비태세 과제는 무엇이며, 구체적인 실행 단계를 말씀하십시오.',
          elapsedSeconds: null,
          createdAt: daysAgo(3),
        },
        {
          id: 'msg-004-2',
          sessionId: 'int-004',
          questionIndex: 0,
          sender: 'applicant',
          messageType: 'answer',
          content:
            '여단 단위 합동 기동훈련에서 통신 두절 상황을 가정한 우발계획(Contingency Plan) 표준화가 최우선 과제입니다. 1단계로 예하 대대별 표준 교신 규약을 정비하고, 2단계로 월 1회 무예고 지휘소 검증을 실시하며, 3단계로 사후 강평 결과를 교범에 반영해 지속 개선하겠습니다.',
          elapsedSeconds: 68,
          createdAt: daysAgo(3),
        },
        {
          id: 'msg-004-3',
          sessionId: 'int-004',
          questionIndex: 0,
          sender: 'ai',
          messageType: 'followup',
          content:
            '[꼬리질문] 실행 방안 추진 과정에서 예하 부대원 또는 타 부서와의 이견이 발생할 경우, 규정에 근거하여 어떻게 조율하시겠습니까?',
          elapsedSeconds: null,
          createdAt: daysAgo(3),
        },
        {
          id: 'msg-004-4',
          sessionId: 'int-004',
          questionIndex: 0,
          sender: 'applicant',
          messageType: 'answer',
          content:
            '먼저 육군 표준 교범과 사단 작전 예규의 필수 기준을 명확히 공유한 뒤, 예하 대대의 현장 애로사항을 정량 데이터로 수렴해 시범 적용 기간을 두겠습니다. 안전·보안과 직결된 핵심 원칙은 타협 없이 관철하되 절차적 부담은 행정 자동화로 경감하겠습니다.',
          elapsedSeconds: 52,
          createdAt: daysAgo(3),
        },
      ],
    },
  ];

  const auditLogs: AuditLog[] = [
    {
      id: 'aud-001',
      actorId: 'demo-liaison-01',
      actorName: '김연락 소령',
      actorRole: 'liaison',
      targetType: 'whitelist',
      targetId: 'wl-001',
      action: 'WHITELIST_REGISTERED',
      summary: 'ROKA_ParkTH (소령→중령, 제1보병사단) 대상자 등록 및 1차 제출 권한 부여',
      beforeData: null,
      afterData: { robloxNickname: 'ROKA_ParkTH', currentRank: '소령', targetRank: '중령' },
      createdAt: daysAgo(7),
    },
    {
      id: 'aud-002',
      actorId: 'demo-reviewer-01',
      actorName: '최현석 대령',
      actorRole: 'reviewer',
      targetType: 'application',
      targetId: 'app-001',
      action: 'STAGE1_SCORED_PASSED',
      summary: 'ROKA-HR-2026-001 1차 평가 완료 (43.5/50점) → 2차 구술 면접 대기 전환',
      beforeData: { status: 'STAGE1_REVIEWING', stage1Total: 9 },
      afterData: { status: 'STAGE2_INTERVIEW_PENDING', stage1Total: 43.5 },
      createdAt: daysAgo(2),
    },
    {
      id: 'aud-003',
      actorId: 'demo-reviewer-01',
      actorName: '최현석 대령',
      actorRole: 'reviewer',
      targetType: 'interview',
      targetId: 'app-004',
      action: 'STAGE2_SCORE_FINALIZED',
      summary: 'ROKA-HR-2026-004 2차 구술 면접 점수 확정 (40/50점) → 최종 인가 대기 전환',
      beforeData: { status: 'STAGE2_REVIEW_PENDING', stage2FinalScore: null },
      afterData: { status: 'FINAL_APPROVAL_PENDING', stage2FinalScore: 45.5 },
      createdAt: daysAgo(1),
    },
  ];

  return { whitelists, applications, interviews, auditLogs };
}

const globalForDemo = globalThis as unknown as {
  __armyPromoDemoState?: DemoDatabaseState;
};

function getState(): DemoDatabaseState {
  if (!globalForDemo.__armyPromoDemoState) {
    globalForDemo.__armyPromoDemoState = buildInitialDemoState();
  }
  return globalForDemo.__armyPromoDemoState;
}

function calcStage1Total(app: PromotionApplication): number {
  return Number(
    (
      (app.scoreDiscipline ?? 0) +
      (app.scoreReason ?? 0) +
      (app.scoreDutyHistory ?? 0) +
      (app.scoreAchievements ?? 0) +
      (app.commanderOpinionScore ?? 0)
    ).toFixed(1)
  );
}

function filterByRole<T extends { unitName: string; discordId: string }>(
  user: UserProfile,
  items: T[]
): T[] {
  if (
    user.role === 'liaison' ||
    user.role === 'reviewer' ||
    user.role === 'director' ||
    user.role === 'department_head'
  ) {
    return items;
  }
  if (user.role === 'commander' || user.role === 'chief_of_staff') {
    return items.filter((item) => item.unitName === user.unitName);
  }
  return items.filter((item) => item.discordId === user.discordId);
}

export class DemoPromotionRepository implements PromotionRepository {
  readonly mode = 'demo' as const;

  async listWhitelists(user: UserProfile): Promise<PromotionWhitelist[]> {
    const state = getState();
    const scoped = filterByRole(user, state.whitelists);
    return scoped
      .map((wl) => {
        const app = state.applications.find((a) => a.whitelistId === wl.id);
        return {
          ...wl,
          applicationId: app?.id,
          applicationStatus: app?.status,
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async createWhitelist(
    user: UserProfile,
    input: CreateWhitelistInput
  ): Promise<{ whitelist: PromotionWhitelist; application: PromotionApplication }> {
    const state = getState();
    const now = new Date().toISOString();
    const lastUnitNumber = state.whitelists
      .filter((w) => w.unitName === input.unitName)
      .reduce((max, w) => Math.max(max, Number(w.cycleName.match(/-(\d+)$/)?.[1] ?? 0)), 0);
    const cycleName = `${input.unitName}-${String(lastUnitNumber + 1).padStart(4, '0')}`;
    const wlId = `wl-${randomUUID().slice(0, 8)}`;
    const appId = `app-${randomUUID().slice(0, 8)}`;
));
      return Math.max(max, Number(match?.[1] ?? 0));
    }, 0);
    const docNum = `ROKA-HR-${numberYear}-${String(lastDocumentNumber + 1).padStart(3, '0')}`;

    const whitelist: PromotionWhitelist = {
      id: wlId,
      cycleName,
      robloxNickname: input.robloxNickname,
      discordUsername: input.discordUsername,
      discordId: input.discordId,
      currentRank: input.currentRank,
      targetRank: input.targetRank,
      unitName: input.unitName,
      isActive: true,
      registeredBy: user.id,
      registeredByName: user.displayName,
      notes: input.notes,
      createdAt: now,
      updatedAt: now,
      applicationId: appId,
      applicationStatus: 'WHITELISTED',
    };

    const application: PromotionApplication = {
      id: appId,
      documentNumber: docNum,
      whitelistId: wlId,
      cycleName,
      status: 'WHITELISTED',
      robloxNickname: input.robloxNickname,
      discordUsername: input.discordUsername,
      discordId: input.discordId,
      serviceNumber: '',
      enlistmentDate: '',
      currentRank: input.currentRank,
      targetRank: input.targetRank,
      unitName: input.unitName,
      currentPosition: '',
      timeInGrade: '',
      serviceHistorySummary: '',
      commendationsSummary: '',
      promotionReason: '',
      dutyPerformanceHistory: '',
      postTransferAchievements: '',
      evidenceLinks: [],
      submittedAt: null,
      commanderOpinionText: input.notes,
      commanderOpinionScore: null,
      commanderActorName: null,
      commanderActorRole: null,
      commanderUpdatedAt: null,
      disciplineRecordNotes: '',
      scoreDiscipline: null,
      scoreReason: null,
      scoreDutyHistory: null,
      scoreAchievements: null,
      stage1Total: 0,
      stage1ReviewerComment: '',
      stage1AiDraft: null,
      stage1EvaluatedByName: null,
      stage1EvaluatedAt: null,
      stage2FinalScore: null,
      stage2ReviewerComment: '',
      stage2FinalizedByName: null,
      stage2FinalizedAt: null,
      finalDecision: null,
      finalDecisionComment: '',
      finalDecidedByName: null,
      finalDecidedByRole: null,
      finalDecidedAt: null,
      approvalSerial: null,
      createdAt: now,
      updatedAt: now,
    };

    state.whitelists.unshift(whitelist);
    state.applications.unshift(application);

    await this.appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'whitelist',
      targetId: wlId,
      action: 'WHITELIST_REGISTERED',
      summary: `${input.robloxNickname} (${input.currentRank}→${input.targetRank}, ${input.unitName}) 화이트리스트 등록`,
      beforeData: null,
      afterData: {
        documentNumber: docNum,
        robloxNickname: input.robloxNickname,
        discordId: input.discordId,
        unitName: input.unitName,
      },
    });

    return { whitelist, application };
  }

  async listApplications(user: UserProfile): Promise<PromotionApplication[]> {
    if (user.role === 'liaison') return [];
    const state = getState();
    return filterByRole(user, state.applications).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
  }

  async getApplicationById(id: string): Promise<PromotionApplication | null> {
    const state = getState();
    return state.applications.find((a) => a.id === id) ?? null;
  }

  async submitApplication(
    user: UserProfile,
    applicationId: string,
    input: SubmitApplicationInput
  ): Promise<PromotionApplication> {
    const state = getState();
    const app = state.applications.find((a) => a.id === applicationId);
    if (!app) throw new Error('진급 신청 문서를 찾을 수 없습니다.');

    const before = { status: app.status, submittedAt: app.submittedAt };
    const now = new Date().toISOString();

    app.serviceNumber = '';
    app.enlistmentDate = input.enlistmentDate;
    app.disciplineRecordNotes = input.disciplineRecordNotes;
    app.currentPosition = input.currentPosition;
    app.timeInGrade = input.timeInGrade;
    app.serviceHistorySummary = input.serviceHistorySummary;
    app.commendationsSummary = input.commendationsSummary;
    app.promotionReason = input.promotionReason;
    app.dutyPerformanceHistory = input.dutyPerformanceHistory;
    app.postTransferAchievements = input.postTransferAchievements;
    app.futureServicePlan = input.futureServicePlan;
    app.evidenceLinks = input.evidenceLinks;
    app.status = 'STAGE1_SUBMITTED';
    app.submittedAt = now;
    app.updatedAt = now;

    await this.appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'application',
      targetId: app.id,
      action: 'STAGE1_SUBMITTED',
      summary: `${app.documentNumber} 1차 진급 신청서 제출 완료`,
      beforeData: before,
      afterData: { status: app.status, submittedAt: now, evidenceCount: input.evidenceLinks.length },
    });

    return { ...app };
  }

  async saveCommanderOpinion(
    user: UserProfile,
    applicationId: string,
    input: CommanderOpinionInput
  ): Promise<PromotionApplication> {
    const state = getState();
    const app = state.applications.find((a) => a.id === applicationId);
    if (!app) throw new Error('진급 신청 문서를 찾을 수 없습니다.');

    const before = {
      commanderOpinionScore: app.commanderOpinionScore,
      status: app.status,
    };
    const now = new Date().toISOString();

    app.commanderOpinionText = input.commanderOpinionText;
    app.commanderOpinionScore = input.commanderOpinionScore;
    app.commanderActorName = user.displayName;
    app.commanderActorRole = user.role;
    app.commanderUpdatedAt = now;
    if (app.status === 'STAGE1_SUBMITTED') {
      app.status = 'STAGE1_REVIEWING';
    }
    app.stage1Total = calcStage1Total(app);
    app.updatedAt = now;

    await this.appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'application',
      targetId: app.id,
      action: 'COMMANDER_OPINION_SAVED',
      summary: `${app.documentNumber} 지휘관 종합 의견 저장 (${input.commanderOpinionScore}/10점)`,
      beforeData: before,
      afterData: {
        commanderOpinionScore: app.commanderOpinionScore,
        stage1Total: app.stage1Total,
        status: app.status,
      },
    });

    return { ...app };
  }

  async saveStage1AiDraft(
    user: UserProfile,
    applicationId: string,
    draft: Stage1AiDraft
  ): Promise<PromotionApplication> {
    const state = getState();
    const app = state.applications.find((a) => a.id === applicationId);
    if (!app) throw new Error('진급 신청 문서를 찾을 수 없습니다.');

    app.stage1AiDraft = draft;
    app.scoreDiscipline = draft.suggestedScores.discipline;
    app.scoreReason = draft.suggestedScores.reason;
    app.scoreDutyHistory = draft.suggestedScores.dutyHistory;
    app.scoreAchievements = draft.suggestedScores.achievements;
    app.commanderOpinionScore = draft.suggestedScores.commanderOpinion;
    app.stage1Total = draft.suggestedTotal;
    app.stage1ReviewerComment = draft.overallSummary;
    app.stage1EvaluatedByName = 'AI 자동 심사관';
    app.stage1EvaluatedAt = draft.generatedAt;
    app.status = 'STAGE1_REVIEWING';
    app.updatedAt = new Date().toISOString();

    await this.appendAuditLog({
      actorId: null,
      actorName: 'AI 자동 심사관',
      actorRole: 'personnel_review_officer',
      targetType: 'application',
      targetId: app.id,
      action: 'STAGE1_AI_EVALUATION_COMPLETED',
      summary: `${app.documentNumber} AI 1차 정식 평가 완료 (${draft.suggestedTotal}/50점, 인가 대기)`,
      beforeData: null,
      afterData: { suggestedTotal: draft.suggestedTotal, provider: draft.provider, promptVersion: draft.promptVersion, confidence: draft.confidence },
    });

    return { ...app };
  }

  async approveStage1AiEvaluation(
    user: UserProfile,
    applicationId: string,
    authorize: boolean,
    comment: string
  ): Promise<PromotionApplication> {
    const state = getState();
    const app = state.applications.find((item) => item.id === applicationId);
    if (!app || app.status !== 'STAGE1_REVIEWING' || !app.stage1AiDraft) {
      throw new Error('AI 1차 평가가 완료되어 인가 대기 중인 신청서만 처리할 수 있습니다.');
    }
    const beforeStatus = app.status;
    // AI 불합격 권고는 처장·부장이 인가하기 전까지 확정하지 않습니다.
    // 판정 반려 시에는 재평가할 수 있도록 1차 심의 상태를 유지합니다.
    const hasReviewerCorrection = (app.stage1AiDraft.reviewFlags ?? []).some((flag) =>
      flag.startsWith('심의관 점수 정정 기록:')
    );
    const correctedTotal = Number((
      Number(app.scoreDiscipline ?? app.stage1AiDraft.suggestedScores.discipline ?? 0) +
      Number(app.scoreReason ?? app.stage1AiDraft.suggestedScores.reason ?? 0) +
      Number(app.scoreDutyHistory ?? app.stage1AiDraft.suggestedScores.dutyHistory ?? 0) +
      Number(app.scoreAchievements ?? app.stage1AiDraft.suggestedScores.achievements ?? 0) +
      Number(app.commanderOpinionScore ?? app.stage1AiDraft.suggestedScores.commanderOpinion ?? 0)
    ).toFixed(1));
    if (hasReviewerCorrection) {
      app.stage1AiDraft = { ...app.stage1AiDraft, suggestedTotal: correctedTotal };
      app.stage1Total = correctedTotal;
    }
    app.status = authorize
      ? (correctedTotal >= STAGE1_PASS_CUTOFF ? 'STAGE2_INTERVIEW_PENDING' : 'STAGE1_FAILED')
      : 'STAGE1_REVIEWING';
    app.updatedAt = new Date().toISOString();
    await this.appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'application',
      targetId: app.id,
      action: authorize ? 'STAGE1_AI_RESULT_AUTHORIZED' : 'STAGE1_AI_RESULT_REJECTED',
      summary: `${app.documentNumber} AI 1차 평가 ${authorize ? '인가' : '반려'} (${app.stage1Total}/50점): ${comment}`,
      beforeData: { status: beforeStatus },
      afterData: { status: app.status, aiScore: app.stage1Total, authorizationComment: comment },
    });
    return { ...app };
  }

  async saveStage1Score(
    user: UserProfile,
    applicationId: string,
    input: Stage1ScoreInput
  ): Promise<{ application: PromotionApplication; nextStatus: PromotionStatus }> {
    const state = getState();
    const app = state.applications.find((a) => a.id === applicationId);
    if (!app) throw new Error('진급 신청 문서를 찾을 수 없습니다.');

    const before = {
      status: app.status,
      disciplineRecordNotes: app.disciplineRecordNotes,
      scoreDiscipline: app.scoreDiscipline,
      scoreReason: app.scoreReason,
      scoreDutyHistory: app.scoreDutyHistory,
      scoreAchievements: app.scoreAchievements,
      commanderOpinionScore: app.commanderOpinionScore,
      stage1Total: app.stage1Total,
      stage1ReviewerComment: app.stage1ReviewerComment,
      stage1AiDraft: app.stage1AiDraft,
    };

    const postStage1Statuses: PromotionStatus[] = [
      'STAGE1_SUBMITTED',
      'STAGE1_REVIEWING',
      'STAGE1_FAILED',
      'STAGE2_FAILED',
      'STAGE2_INTERVIEW_PENDING',
      'STAGE2_INTERVIEW_IN_PROGRESS',
      'STAGE2_REVIEW_PENDING',
      'FINAL_APPROVAL_PENDING',
      'APPROVED',
      'REJECTED',
    ];
    const isCorrection = postStage1Statuses.includes(app.status);
    const now = new Date().toISOString();
    app.disciplineRecordNotes = input.disciplineRecordNotes;
    app.scoreDiscipline = input.scoreDiscipline;
    app.scoreReason = input.scoreReason;
    app.scoreDutyHistory = input.scoreDutyHistory;
    app.scoreAchievements = input.scoreAchievements;
    app.commanderOpinionScore = input.scoreCommanderOpinion;
    app.stage1ReviewerComment = input.stage1ReviewerComment;
    if (isCorrection && app.stage1AiDraft) {
      app.stage1AiDraft = {
        ...app.stage1AiDraft,
        suggestedScores: {
          ...app.stage1AiDraft.suggestedScores,
          discipline: input.scoreDiscipline,
          reason: input.scoreReason,
          dutyHistory: input.scoreDutyHistory,
          achievements: input.scoreAchievements,
          commanderOpinion: input.scoreCommanderOpinion,
        },
        suggestedTotal: Number((
          input.scoreDiscipline + input.scoreReason + input.scoreDutyHistory +
          input.scoreAchievements + input.scoreCommanderOpinion
        ).toFixed(1)),
        reviewFlags: [
          ...(app.stage1AiDraft.reviewFlags ?? []),
          `심의관 점수 정정 기록: ${input.stage1ReviewerComment}`,
        ],
      };
    }
    if (!isCorrection) {
      app.stage1EvaluatedByName = user.displayName;
      app.stage1EvaluatedAt = now;
    }
    app.stage1Total = calcStage1Total(app);

    const nextStatus: PromotionStatus = isCorrection
      ? app.status === 'STAGE1_FAILED'
        ? 'STAGE1_REVIEWING'
        : app.status
      : input.finalizeStage1
        ? app.stage1Total >= STAGE1_PASS_CUTOFF ? 'STAGE2_INTERVIEW_PENDING' : 'STAGE1_FAILED'
        : 'STAGE1_REVIEWING';
    app.status = nextStatus;
    app.updatedAt = now;

    await this.appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'application',
      targetId: app.id,
      action: isCorrection ? 'STAGE1_SCORE_CORRECTED' : input.finalizeStage1 ? 'STAGE1_EVALUATION_FINALIZED' : 'STAGE1_SCORE_SAVED',
      summary: `${app.documentNumber} ${isCorrection ? '1차 AI 평가 점수 정정' : '1차 평가 저장'} (${app.stage1Total}/50점 · 변경 후 상태: ${nextStatus})`,
      beforeData: before,
      afterData: {
        status: app.status,
        disciplineRecordNotes: app.disciplineRecordNotes,
        scoreDiscipline: app.scoreDiscipline,
        scoreReason: app.scoreReason,
        scoreDutyHistory: app.scoreDutyHistory,
        scoreAchievements: app.scoreAchievements,
        commanderOpinionScore: app.commanderOpinionScore,
        stage1Total: app.stage1Total,
        stage1ReviewerComment: app.stage1ReviewerComment,
        stage1AiDraft: app.stage1AiDraft,
      },
    });

    return { application: { ...app }, nextStatus };
  }

  async getInterviewSessionByApplicationId(
    applicationId: string
  ): Promise<InterviewSession | null> {
    const state = getState();
    const session = state.interviews.find((s) => s.applicationId === applicationId);
    return session ? { ...session, messages: [...session.messages] } : null;
  }

  async startOrResumeInterviewSession(
    user: UserProfile,
    applicationId: string,
    questionsPlan: InterviewQuestionItem[]
  ): Promise<InterviewSession> {
    const state = getState();
    const app = state.applications.find((a) => a.id === applicationId);
    if (!app) throw new Error('신청서를 찾을 수 없습니다.');

    let session = state.interviews.find((s) => s.applicationId === applicationId);
    const now = new Date().toISOString();

    if (!session) {
      const sessionId = `int-${randomUUID().slice(0, 8)}`;
      const firstQ = questionsPlan[0];
      session = {
        id: sessionId,
        applicationId,
        status: 'IN_PROGRESS',
        currentQuestionIndex: 0,
        totalQuestions: questionsPlan.length,
        questionTimeLimitSec: firstQ?.timeLimitSec ?? 150,
        questionsPlan,
        pasteBlockCount: 0,
        tabSwitchCount: 0,
        integrityEvents: [],
        aiDraftScore: null,
        aiDraftBreakdown: null,
        aiDraftSummary: null,
        startedAt: now,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
        messages: [
          {
            id: `msg-${randomUUID().slice(0, 8)}`,
            sessionId,
            questionIndex: 0,
            sender: 'system',
            messageType: 'system',
            content:
              '육군인사참모부 2차 웹 AI 구술 면접을 시작합니다. 붙여넣기(Ctrl+V) 및 탭/창 이탈은 실시간으로 기록되며 심의관에게 보고됩니다.',
            elapsedSeconds: null,
            createdAt: now,
          },
          {
            id: `msg-${randomUUID().slice(0, 8)}`,
            sessionId,
            questionIndex: 0,
            sender: 'ai',
            messageType: 'question',
            content: firstQ.prompt,
            elapsedSeconds: null,
            createdAt: now,
          },
        ],
      };
      state.interviews.push(session);
      app.status = 'STAGE2_INTERVIEW_IN_PROGRESS';
      app.updatedAt = now;

      await this.appendAuditLog({
        actorId: user.id,
        actorName: user.displayName,
        actorRole: user.role,
        targetType: 'interview',
        targetId: applicationId,
        action: 'STAGE2_INTERVIEW_STARTED',
        summary: `${app.documentNumber} 2차 웹 AI 구술 면접 세션 개시`,
        beforeData: { status: 'STAGE2_INTERVIEW_PENDING' },
        afterData: { status: 'STAGE2_INTERVIEW_IN_PROGRESS', sessionId },
      });
    }

    return { ...session, messages: [...session.messages] };
  }

  async appendInterviewMessage(params: {
    sessionId: string;
    questionIndex: number;
    sender: 'ai' | 'applicant' | 'system';
    messageType: 'question' | 'followup' | 'answer' | 'system';
    content: string;
    elapsedSeconds: number | null;
    nextQuestionIndex?: number;
  }): Promise<InterviewMessage> {
    const state = getState();
    const session = state.interviews.find((s) => s.id === params.sessionId);
    if (!session) throw new Error('면접 세션을 찾을 수 없습니다.');

    const now = new Date().toISOString();
    const message: InterviewMessage = {
      id: `msg-${randomUUID().slice(0, 8)}`,
      sessionId: params.sessionId,
      questionIndex: params.questionIndex,
      sender: params.sender,
      messageType: params.messageType,
      content: params.content,
      elapsedSeconds: params.elapsedSeconds,
      createdAt: now,
    };

    session.messages.push(message);
    if (typeof params.nextQuestionIndex === 'number') {
      session.currentQuestionIndex = params.nextQuestionIndex;
    }
    session.updatedAt = now;
    return message;
  }

  async recordIntegrityEvent(
    applicationId: string,
    event: IntegrityEvent
  ): Promise<InterviewSession> {
    const state = getState();
    const session = state.interviews.find((s) => s.applicationId === applicationId);
    if (!session) throw new Error('면접 세션을 찾을 수 없습니다.');

    if (session.integrityEvents.length >= 500) throw new Error('면접 무결성 이벤트 최대 보관 한도에 도달했습니다.');
    session.integrityEvents.push(event);
    if (event.type === 'PASTE_BLOCKED') {
      session.pasteBlockCount += 1;
    } else if (event.type === 'TAB_HIDDEN' || event.type === 'WINDOW_BLUR') {
      session.tabSwitchCount += 1;
    }
    session.updatedAt = new Date().toISOString();
    return { ...session, messages: [...session.messages] };
  }

  async completeInterviewSession(params: {
    user: UserProfile;
    applicationId: string;
    aiDraftScore: number;
    aiDraftBreakdown: InterviewAiDraftBreakdown;
    aiDraftSummary: string;
  }): Promise<{ session: InterviewSession; application: PromotionApplication }> {
    const state = getState();
    const session = state.interviews.find((s) => s.applicationId === params.applicationId);
    const app = state.applications.find((a) => a.id === params.applicationId);
    if (!session || !app) throw new Error('면접 세션 또는 신청서를 찾을 수 없습니다.');

    const now = new Date().toISOString();
    session.status = 'COMPLETED';
    session.aiDraftScore = params.aiDraftScore;
    session.aiDraftBreakdown = params.aiDraftBreakdown;
    session.aiDraftSummary = params.aiDraftSummary;
    session.completedAt = now;
    session.updatedAt = now;

    const beforeStatus = app.status;
    app.stage2FinalScore = params.aiDraftScore;
    app.stage2ReviewerComment = params.aiDraftSummary;
    app.stage2FinalizedByName = 'AI 자동 심사관';
    app.stage2FinalizedAt = now;
    app.status = params.aiDraftScore >= STAGE2_PASS_CUTOFF ? 'FINAL_APPROVAL_PENDING' : 'STAGE2_FAILED';
    app.updatedAt = now;

    await this.appendAuditLog({
      actorId: params.user.id,
      actorName: params.user.displayName,
      actorRole: params.user.role,
      targetType: 'interview',
      targetId: app.id,
      action: 'STAGE2_AI_EVALUATION_COMPLETED',
      summary: `${app.documentNumber} 2차 AI 정식 평가 완료 (${params.aiDraftScore}/50점, 이탈 ${session.tabSwitchCount}회, 붙여넣기 차단 ${session.pasteBlockCount}회)`,
      beforeData: { status: beforeStatus },
      afterData: {
        status: app.status,
        aiFinalScore: params.aiDraftScore,
        tabSwitchCount: session.tabSwitchCount,
        pasteBlockCount: session.pasteBlockCount,
      },
    });

    return {
      session: { ...session, messages: [...session.messages] },
      application: { ...app },
    };
  }

  async finalizeStage2Score(
    user: UserProfile,
    applicationId: string,
    score: number,
    comment: string
  ): Promise<PromotionApplication> {
    const state = getState();
    const app = state.applications.find((a) => a.id === applicationId);
    if (!app) throw new Error('신청서를 찾을 수 없습니다.');

    const before = {
      status: app.status,
      stage2FinalScore: app.stage2FinalScore,
    };
    const now = new Date().toISOString();
    app.stage2FinalScore = score;
    app.stage2ReviewerComment = comment;
    app.stage2FinalizedByName = user.displayName;
    app.stage2FinalizedAt = now;
    app.status = score >= STAGE2_PASS_CUTOFF ? 'FINAL_APPROVAL_PENDING' : 'STAGE2_FAILED';
    app.updatedAt = now;

    await this.appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'interview',
      targetId: app.id,
      action: 'STAGE2_SCORE_FINALIZED',
      summary: `${app.documentNumber} 2차 구술 면접 최종 점수 확정 (${score}/50점) → ${score >= STAGE2_PASS_CUTOFF ? '처장·부장 인가 대기' : '2차 미통과'}`,
      beforeData: before,
      afterData: { status: app.status, stage2FinalScore: score },
    });

    return { ...app };
  }

  async saveFinalDecision(
    user: UserProfile,
    applicationId: string,
    decision: 'APPROVED' | 'REJECTED',
    comment: string
  ): Promise<PromotionApplication> {
    const state = getState();
    const app = state.applications.find((a) => a.id === applicationId);
    if (!app) throw new Error('신청서를 찾을 수 없습니다.');

    const interview = await this.getInterviewSessionByApplicationId(applicationId);
    const stage1Score = Number(app.stage1Total || app.stage1AiDraft?.suggestedTotal || 0);
    const stage2Score = Number(app.stage2FinalScore ?? interview?.aiDraftScore ?? 0);
    const totalScore = Number((stage1Score + stage2Score).toFixed(1));
    if (decision === 'APPROVED' && (
      stage1Score < STAGE1_PASS_CUTOFF || stage2Score < STAGE2_PASS_CUTOFF || totalScore < TOTAL_PASS_CUTOFF
    )) {
      throw new Error(`진급 인가 기준 미달입니다. 1차 ${stage1Score}/50점, 2차 ${stage2Score}/50점, 총점 ${totalScore}/100점입니다. 기준은 1차 ${STAGE1_PASS_CUTOFF}점, 2차 ${STAGE2_PASS_CUTOFF}점, 총점 ${TOTAL_PASS_CUTOFF}점입니다.`);
    }

    const before = { status: app.status, finalDecision: app.finalDecision };
    const now = new Date().toISOString();
    app.finalDecision = decision;
    app.finalDecisionComment = comment;
    app.finalDecidedByName = user.displayName;
    app.finalDecidedByRole = user.role;
    app.finalDecidedAt = now;
    app.status = decision === 'APPROVED' ? 'APPROVED' : 'REJECTED';
));
        return Math.max(max, Number(match?.[1] ?? 0));
      }, 0);
      app.approvalSerial = `육본인사-${numberYear}-${String(lastApprovalNumber + 1).padStart(4, '0')}`;
    }
    app.updatedAt = now;

    await this.appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'final_decision',
      targetId: app.id,
      action: decision === 'APPROVED' ? 'FINAL_APPROVED' : 'FINAL_REJECTED',
      summary: `${app.documentNumber} 최종 ${decision === 'APPROVED' ? '인가 승인' : '반려'} (${app.approvalSerial ?? '반려'})`,
      beforeData: before,
      afterData: {
        status: app.status,
        finalDecision: decision,
        approvalSerial: app.approvalSerial,
      },
    });

    return { ...app };
  }

  async listAuditLogs(limit = 100): Promise<AuditLog[]> {
    const state = getState();
    return [...state.auditLogs]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }

  async appendAuditLog(entry: Omit<AuditLog, 'id' | 'createdAt'>): Promise<AuditLog> {
    const state = getState();
    const log: AuditLog = {
      ...entry,
      id: `aud-${randomUUID().slice(0, 8)}`,
      createdAt: new Date().toISOString(),
    };
    state.auditLogs.unshift(log);
    return log;
  }
}
