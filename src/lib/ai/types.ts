import type {
  InterviewAiDraftBreakdown,
  InterviewMessage,
  InterviewQuestionItem,
  PromotionApplication,
  Stage1AiDraft,
} from '@/types/domain';

export interface Stage1EvaluatorProvider {
  readonly providerName: string;
  readonly modelName: string;
  evaluateStage1(application: PromotionApplication): Promise<Stage1AiDraft>;
}

export interface InterviewEngineProvider {
  readonly providerName: string;
  buildQuestionsPlan(application: PromotionApplication): Promise<InterviewQuestionItem[]>;
  generateFollowUpOrTransition(params: {
    application: PromotionApplication;
    question: InterviewQuestionItem;
    applicantAnswer: string;
    isFollowUpPhase: boolean;
    conversation?: InterviewMessage[];
  }): Promise<string | null>;
  evaluateInterviewTranscript(params: {
    application: PromotionApplication;
    messages: InterviewMessage[];
    questionsPlan: InterviewQuestionItem[];
    pasteBlockCount: number;
    tabSwitchCount: number;
  }): Promise<{
    score: number;
    breakdown: InterviewAiDraftBreakdown;
    summary: string;
  }>;
}
