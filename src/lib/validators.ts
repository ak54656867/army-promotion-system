import { z } from 'zod';

export const createWhitelistSchema = z.object({
  robloxNickname: z.string().trim().min(2, '로블록스 닉네임을 입력하세요.').max(60),
  discordUsername: z.string().trim().min(2, '디스코드 닉네임을 입력하세요.').max(60),
  discordId: z
    .string()
    .trim()
    .regex(/^\d{15,22}$/, '디스코드 ID는 15~22자리 숫자로 입력하세요.'),
  currentRank: z.string().trim().min(1, '현 계급을 선택하세요.'),
  targetRank: z.string().trim().min(1, '진급 계급을 선택하세요.'),
  unitName: z.string().trim().min(1, '소속 부대를 선택하세요.'),
  notes: z.string().trim().max(500).optional().default(''),
});

export const submitApplicationSchema = z.object({
  applicationId: z.string().min(1),
  serviceNumber: z.string().trim().max(40).optional().default(''),
  enlistmentDate: z.string().trim().min(4, '입대일을 입력하세요.').max(30),
  disciplineRecordNotes: z.string().trim().max(1500).optional().default(''),
  currentPosition: z.string().trim().min(2, '현재 보직을 입력하세요.').max(80),
  timeInGrade: z.string().trim().min(1, '현 계급 복무 기간을 입력하세요.').max(50),
  serviceHistorySummary: z.string().trim().min(10, '복무 이력 요약을 10자 이상 입력하세요.').max(2000),
  commendationsSummary: z.string().trim().max(1000).optional().default('해당 없음'),
  promotionReason: z.string().trim().min(30, '진급 신청 사유를 30자 이상 충실히 작성하세요.').max(4000),
  dutyPerformanceHistory: z.string().trim().min(30, '직무 수행 이력을 30자 이상 작성하세요.').max(4000),
  postTransferAchievements: z
    .string()
    .trim()
    .min(30, '전입 후 업무 성과를 30자 이상 작성하세요.')
    .max(4000),
  futureServicePlan: z.string().trim().min(30, '향후 복무 계획을 30자 이상 작성하세요.').max(4000),
  applicationDurationSeconds: z.coerce.number().int().min(0).max(86400).optional().default(0),
  applicationSubmitAttempts: z.coerce.number().int().min(1).max(100).optional().default(1),
  applicationPasteBlockCount: z.coerce.number().int().min(0).max(1000).optional().default(0),
  applicationTabSwitchCount: z.coerce.number().int().min(0).max(1000).optional().default(0),
  applicationIntegrityEvents: z.array(z.object({ type: z.enum(['PASTE_BLOCKED','TAB_HIDDEN','WINDOW_BLUR']), elapsedSeconds: z.number().int().min(0).max(86400) })).max(1000).optional().default([]),
  evidenceLinks: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(100),
        url: z.string()
          .trim()
          .max(2048, '증빙 URL은 2,048자 이하여야 합니다.')
          .url('올바른 증빙 URL을 입력하세요.')
          .refine((value) => {
            try {
              const parsed = new URL(value);
              return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
            } catch {
              return false;
            }
          }, '증빙 링크는 사용자 정보가 포함되지 않은 HTTPS 주소만 허용합니다.'),
      })
    )
    .max(10)
    .optional()
    .default([]),
});

export const commanderOpinionSchema = z.object({
  commanderOpinionText: z.string().trim().min(15, '지휘관 종합 의견을 15자 이상 입력하세요.').max(3000),
  commanderOpinionScore: z.coerce.number().refine((value) => [2, 4, 6, 8, 10].includes(value), '지휘관 종합 의견은 2·4·6·8·10점 중 선택하세요.'),
});

export const stage1ScoreSchema = z.object({
  disciplineRecordNotes: z.string().trim().max(1500).optional().default(''),
  scoreDiscipline: z.coerce.number().refine((value) => [0, 2, 3, 4, 5].includes(value), '징계 기록은 2·3·4·5점 중 선택하세요. (0점은 기록 확인 보류)'),
  scoreReason: z.coerce.number().refine((value) => [2, 4, 6, 8, 10].includes(value), '진급 신청 사유는 2·4·6·8·10점 중 선택하세요.'),
  scoreDutyHistory: z.coerce.number().refine((value) => [2, 4, 6, 8, 10].includes(value), '직무 수행 이력은 2·4·6·8·10점 중 선택하세요.'),
  scoreAchievements: z.coerce.number().refine((value) => [3, 6, 9, 12, 15].includes(value), '전입 후 업무 성과는 3·6·9·12·15점 중 선택하세요.'),
  scoreCommanderOpinion: z.coerce.number().refine((value) => [2, 4, 6, 8, 10].includes(value), '지휘관 종합 의견은 2·4·6·8·10점 중 선택하세요.'),
  stage1ReviewerComment: z.string().trim().min(5, '심의관 종합 검토 의견을 입력하세요.').max(2000),
  finalizeStage1: z.boolean().optional().default(true),
});

export const interviewAnswerSchema = z.object({
  content: z.string().trim().min(5, '답변을 5자 이상 입력하세요.').max(3000),
  elapsedSeconds: z.coerce.number().int().min(0).max(600),
  timedOut: z.boolean().optional().default(false),
});

export const integrityEventSchema = z.object({
  type: z.enum(['PASTE_BLOCKED', 'TAB_HIDDEN', 'WINDOW_BLUR', 'TIME_EXPIRED']),
  questionIndex: z.coerce.number().int().min(0).max(20),
  detail: z.string().trim().max(300),
});

export const finalizeStage2ScoreSchema = z.object({
  stage2FinalScore: z.coerce.number().min(0).max(50),
  stage2ReviewerComment: z.string().trim().min(5, '2차 면접 확정 의견을 입력하세요.').max(2000),
});

export const finalDecisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  comment: z.string().trim().min(5, '최종 인가/반려 사유를 입력하세요.').max(2000),
});
