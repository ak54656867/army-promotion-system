import type {
  AuditLog,
  EvidenceLink,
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

export interface CreateWhitelistInput {
  robloxNickname: string;
  discordUsername: string;
  discordId: string;
  currentRank: string;
  targetRank: string;
  unitName: string;
  notes: string;
}

export interface SubmitApplicationInput {
  serviceNumber: string;
  enlistmentDate: string;
  disciplineRecordNotes: string;
  currentPosition: string;
  timeInGrade: string;
  serviceHistorySummary: string;
  commendationsSummary: string;
  promotionReason: string;
  dutyPerformanceHistory: string;
  postTransferAchievements: string;
  futureServicePlan: string;
  evidenceLinks: EvidenceLink[];
  applicationDurationSeconds: number;
  applicationSubmitAttempts: number;
  applicationPasteBlockCount: number;
  applicationTabSwitchCount: number;
  applicationIntegrityEvents: { type: 'PASTE_BLOCKED' | 'TAB_HIDDEN' | 'WINDOW_BLUR'; elapsedSeconds: number }[];
}

export interface CommanderOpinionInput {
  commanderOpinionText: string;
  commanderOpinionScore: number;
}

export interface Stage1ScoreInput {
  disciplineRecordNotes: string;
  scoreDiscipline: number;
  scoreReason: number;
  scoreDutyHistory: number;
  scoreAchievements: number;
  scoreCommanderOpinion: number;
  stage1ReviewerComment: string;
  finalizeStage1: boolean;
}

export interface PromotionRepository {
  readonly mode: 'supabase' | 'demo';

  listWhitelists(user: UserProfile): Promise<PromotionWhitelist[]>;
  createWhitelist(
    user: UserProfile,
    input: CreateWhitelistInput
  ): Promise<{ whitelist: PromotionWhitelist; application: PromotionApplication; auditLogPending?: boolean }>;

  listApplications(user: UserProfile): Promise<PromotionApplication[]>;
  getApplicationById(id: string): Promise<PromotionApplication | null>;

  submitApplication(
    user: UserProfile,
    applicationId: string,
    input: SubmitApplicationInput
  ): Promise<PromotionApplication>;

  saveCommanderOpinion(
    user: UserProfile,
    applicationId: string,
    input: CommanderOpinionInput
  ): Promise<PromotionApplication>;

  saveStage1AiDraft(
    user: UserProfile,
    applicationId: string,
    draft: Stage1AiDraft
  ): Promise<PromotionApplication>;
  approveStage1AiEvaluation(
    user: UserProfile,
    applicationId: string,
    authorize: boolean,
    comment: string
  ): Promise<PromotionApplication>;

  saveStage1Score(
    user: UserProfile,
    applicationId: string,
    input: Stage1ScoreInput
  ): Promise<{ application: PromotionApplication; nextStatus: PromotionStatus }>;

  getInterviewSessionByApplicationId(applicationId: string): Promise<InterviewSession | null>;
  startOrResumeInterviewSession(
    user: UserProfile,
    applicationId: string,
    questionsPlan: InterviewQuestionItem[]
  ): Promise<InterviewSession>;

  appendInterviewMessage(params: {
    sessionId: string;
    questionIndex: number;
    sender: 'ai' | 'applicant' | 'system';
    messageType: 'question' | 'followup' | 'answer' | 'system';
    content: string;
    elapsedSeconds: number | null;
    nextQuestionIndex?: number;
  }): Promise<InterviewMessage>;

  recordIntegrityEvent(
    applicationId: string,
    event: IntegrityEvent
  ): Promise<InterviewSession>;

  completeInterviewSession(params: {
    user: UserProfile;
    applicationId: string;
    aiDraftScore: number;
    aiDraftBreakdown: InterviewAiDraftBreakdown;
    aiDraftSummary: string;
  }): Promise<{ session: InterviewSession; application: PromotionApplication }>;

  finalizeStage2Score(
    user: UserProfile,
    applicationId: string,
    score: number,
    comment: string
  ): Promise<PromotionApplication>;

  saveFinalDecision(
    user: UserProfile,
    applicationId: string,
    decision: 'APPROVED' | 'REJECTED',
    comment: string
  ): Promise<PromotionApplication>;

  listAuditLogs(limit?: number): Promise<AuditLog[]>;
  appendAuditLog(entry: Omit<AuditLog, 'id' | 'createdAt'>): Promise<AuditLog>;
}
