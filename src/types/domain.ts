export type UserRole =
  | 'liaison'          // 육군연락망
  | 'applicant'        // 진급신청자
  | 'commander'        // 부대장
  | 'chief_of_staff'   // 참모장
  | 'personnel_review_officer' // 인사심의담당관
  | 'personnel_review_chief'   // 인사심의처장
  | 'department_head'
  | 'reviewer' // legacy
  | 'director'; // legacy         // 인사참모부장
// Legacy values remain readable for existing profiles during migration.


export type PromotionStatus =
  | 'WHITELISTED'
  | 'STAGE1_SUBMITTED'
  | 'STAGE1_REVIEWING'
  | 'STAGE1_FAILED'
  | 'STAGE2_INTERVIEW_PENDING'
  | 'STAGE2_INTERVIEW_IN_PROGRESS'
  | 'STAGE2_REVIEW_PENDING'
  | 'STAGE2_FAILED'
  | 'FINAL_APPROVAL_PENDING'
  | 'APPROVED'
  | 'REJECTED';

export type InterviewStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'TERMINATED';

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  unitName: string;
  currentRank: string;
  robloxNickname?: string;
  discordUsername?: string;
  discordId?: string;
  promotionAccessEnabled?: boolean;
}

export interface EvidenceLink {
  label: string;
  url: string;
}

export interface Stage1AiDraft {
  provider: string;
  model: string;
  generatedAt: string;
  suggestedScores: {
    discipline: number;     // 0 ~ 5
    reason: number;         // 0 ~ 10
    dutyHistory: number;    // 0 ~ 10
    achievements: number;   // 0 ~ 15
    commanderOpinion: number; // 0 ~ 10
  };
  suggestedTotal: number;
  rationale: {
    discipline: string;
    reason: string;
    dutyHistory: string;
    achievements: string;
    commanderOpinion: string;
  };
  overallSummary: string;
  promptVersion: string;
  confidence?: number;
  disciplineReviewHold?: boolean;
  reviewFlags?: string[];
  evidenceGaps?: string[];
}

export interface PromotionWhitelist {
  id: string;
  cycleName: string;
  robloxNickname: string;
  discordUsername: string;
  discordId: string;
  currentRank: string;
  targetRank: string;
  unitName: string;
  isActive: boolean;
  registeredBy: string;
  registeredByName: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  applicationId?: string;
  applicationStatus?: PromotionStatus;
}

export interface PromotionApplication {
  id: string;
  documentNumber: string;
  whitelistId: string;
  cycleName: string;
  status: PromotionStatus;

  // 인적사항 및 신청사항
  robloxNickname: string;
  discordUsername: string;
  discordId: string;
  serviceNumber: string;
  enlistmentDate: string;
  currentRank: string;
  targetRank: string;
  unitName: string;
  currentPosition: string;

  // 복무정보 및 서술형
  timeInGrade: string;
  serviceHistorySummary: string;
  commendationsSummary: string;
  promotionReason: string;
  dutyPerformanceHistory: string;
  postTransferAchievements: string;
  futureServicePlan?: string;
  evidenceLinks: EvidenceLink[];
  submittedAt: string | null;
  applicationDurationSeconds?: number;
  applicationSubmitAttempts?: number;
  applicationPasteBlockCount?: number;
  applicationTabSwitchCount?: number;
  applicationIntegrityEvents?: { type: 'PASTE_BLOCKED' | 'TAB_HIDDEN' | 'WINDOW_BLUR'; elapsedSeconds: number }[];

  // 지휘관 종합 의견 (10점)
  commanderOpinionText: string;
  commanderOpinionScore: number | null;
  commanderActorName: string | null;
  commanderActorRole: UserRole | null;
  commanderUpdatedAt: string | null;

  // 1차 평가 (총 50점, 35점 이상 2차 진출)
  disciplineRecordNotes: string;
  scoreDiscipline: number | null;    // max 5
  scoreReason: number | null;        // max 10
  scoreDutyHistory: number | null;   // max 10
  scoreAchievements: number | null;  // max 15
  stage1Total: number;
  stage1ReviewerComment: string;
  stage1AiDraft: Stage1AiDraft | null;
  stage1EvaluatedByName: string | null;
  stage1EvaluatedAt: string | null;

  // 2차 구술 면접 최종 점수 (총 50점)
  stage2FinalScore: number | null;
  stage2ReviewerComment: string;
  stage2FinalizedByName: string | null;
  stage2FinalizedAt: string | null;

  // 최종 인가 (처장 / 부장)
  finalDecision: 'APPROVED' | 'REJECTED' | null;
  finalDecisionComment: string;
  finalDecidedByName: string | null;
  finalDecidedByRole: UserRole | null;
  finalDecidedAt: string | null;
  approvalSerial: string | null;

  createdAt: string;
  updatedAt: string;
}

export interface InterviewQuestionItem {
  index: number;
  category: string;
  manualRef: string;
  prompt: string;
  followUpPrompt: string;
  timeLimitSec: number;
  questionType?: 'COMMON' | 'PERSONAL';
  maxScore?: number;
  rubric?: string;
}

export interface IntegrityEvent {
  type: 'PASTE_BLOCKED' | 'TAB_HIDDEN' | 'WINDOW_BLUR' | 'TIME_EXPIRED';
  questionIndex: number;
  timestamp: string;
  detail: string;
}

export interface InterviewAiDraftBreakdown {
  questionScores: {
    index: number;
    score: number;
    maxScore: number;
    question: string;
    rationale: string;
    responseTimeComment: string;
  }[];
  strengths: string[];
  concerns: string[];
  integrityAssessment: string;
  evaluationStatus?: 'COMPLETED' | 'FAILED';
}

export interface InterviewMessage {
  id: string;
  sessionId: string;
  questionIndex: number;
  sender: 'ai' | 'applicant' | 'system';
  messageType: 'question' | 'followup' | 'answer' | 'system';
  content: string;
  elapsedSeconds: number | null;
  createdAt: string;
}

export interface InterviewSession {
  id: string;
  applicationId: string;
  status: InterviewStatus;
  currentQuestionIndex: number;
  totalQuestions: number;
  questionTimeLimitSec: number;
  questionsPlan: InterviewQuestionItem[];
  pasteBlockCount: number;
  tabSwitchCount: number;
  integrityEvents: IntegrityEvent[];
  aiDraftScore: number | null;
  aiDraftBreakdown: InterviewAiDraftBreakdown | null;
  aiDraftSummary: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  messages: InterviewMessage[];
}

export interface AuditLog {
  id: string;
  actorId: string | null;
  actorName: string;
  actorRole: UserRole;
  targetType: 'whitelist' | 'application' | 'interview' | 'final_decision';
  targetId: string;
  action: string;
  summary: string;
  beforeData: Record<string, unknown> | null;
  afterData: Record<string, unknown> | null;
  createdAt: string;
}
