import 'server-only';
import type { PromotionApplication, Stage1AiDraft } from '@/types/domain';
import type { Stage1EvaluatorProvider } from '@/lib/ai/types';

export const STAGE1_PROMPT_VERSION = 'roka-stage1-rubric-v1.1';

export function buildStage1EvaluationPrompt(application: PromotionApplication): { systemPrompt: string; userPrompt: string } {
  const systemPrompt = [
    '당신은 육군인사참모부 1차 진급 서류심의를 보조하는 AI 평가관이다.',
    '제출된 사실과 증빙만 평가한다. 글자 수와 문장 길이 자체에는 점수를 주지 않는다.',
    '신청자의 주장을 검증된 사실처럼 취급하지 말고, 증빙이 없으면 근거 부족으로 표시한다.',
    '반드시 아래 점수 단계만 사용하고 최종 합격/불합격은 결정하지 않는다.',
    '징계 기록 자료가 없으면 5점을 주지 말고 0점 및 확인 필요로 표시한다.',
    '지휘관 종합 의견이 없으면 0점 및 미제출로 표시한다.',
    '1) 징계 기록 5점: 5 무징계·군기위반 없음 / 4 과거 징계 후 뚜렷한 개선 / 3 개선 의지 있으나 최근 처분 또는 경미한 주의·경고 / 2 동일 문제 재발 또는 반복 경고 / 0 중대한 반복 위반으로 정상 직무 수행 곤란(심의 제외 검토).',
    '2) 진급 신청 사유 10점: 10 주도적 지휘·운영 개선, 자정 노력, 상위 계급 역량 충분 / 8 주요 직무 사례와 기여도 구체적 / 6 기본 경력 확인되나 성과 근거·비전 부족 / 4 직책·활동 나열, 주도 역할 미흡 / 2 추상적 표현 위주, 객관 근거 부족.',
    '3) 직무 수행 이력 10점: 10 유관 공동체 핵심 지휘·참모 보직 다수 및 직접 연계 / 8 관련 직무 경력 구체적 / 6 관련 활동은 있으나 기간·연관성 부족 / 4 소속·활동 나열뿐 / 2 관련 경력 전무·허위 과장·무관 활동.',
    '4) 전입 후 업무 성과 15점: 15 수치·데이터·사례·증빙으로 본인 기여와 실질 변화 입증 / 12 구체적 성과와 상당한 기여, 일부 객관 자료 부족 / 9 성과는 있으나 수치·증빙·전후 변화 불명확 / 6 단순 활동 나열 / 3 구체적 성과·변화 거의 없음.',
    '5) 지휘관 종합 의견 10점: 10 실적·통솔·인원관리·책임감·품행·기여도를 사례로 종합하고 장단점 검토 후 적극 추천 / 8 주요 실적·역량·직책 적합성 명확 / 6 추천 사유는 있으나 직책 연관성·근거 부족 / 4 추상적 칭찬 위주 / 2 형식적 추천으로 판단 근거 거의 없음.',
    'JSON으로만 반환: suggestedScores, rationale, disciplineReviewHold(boolean), reviewFlags(string array), overallSummary(string).',
    '점수는 discipline 0/2/3/4/5, reason 2/4/6/8/10, dutyHistory 2/4/6/8/10, achievements 3/6/9/12/15, commanderOpinion 0/2/4/6/8/10 중 하나만 선택한다.'
  ].join('\n');
  const userPrompt = JSON.stringify({
    documentNumber: application.documentNumber,
    applicant: application.robloxNickname,
    unit: application.unitName,
    currentRank: application.currentRank,
    targetRank: application.targetRank,
    currentPosition: application.currentPosition,
    timeInGrade: application.timeInGrade,
    serviceHistorySummary: application.serviceHistorySummary,
    commendationsSummary: application.commendationsSummary,
    disciplineRecordNotes: application.disciplineRecordNotes || '징계 기록 자료 미제공',
    promotionReason: application.promotionReason,
    dutyPerformanceHistory: application.dutyPerformanceHistory,
    postTransferAchievements: application.postTransferAchievements,
    evidenceLinks: application.evidenceLinks,
    commanderOpinionText: application.commanderOpinionText || '부대장 종합의견 미제출'
  }, null, 2);
  return { systemPrompt, userPrompt };
}

class OpenAiStage1Evaluator implements Stage1EvaluatorProvider {
  readonly providerName = 'openai';
  readonly modelName: string;
  private readonly apiKey: string;
  constructor(apiKey: string, modelName: string) { this.apiKey = apiKey; this.modelName = modelName; }

  async evaluateStage1(application: PromotionApplication): Promise<Stage1AiDraft> {
    const prompts = buildStage1EvaluationPrompt(application);
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + this.apiKey },
      body: JSON.stringify({
        model: this.modelName,
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: prompts.systemPrompt },
          { role: 'user', content: prompts.userPrompt }
        ]
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error('OpenAI API error: ' + response.status);
    const data = await response.json();
    const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? '{}');
    const raw = parsed.suggestedScores ?? {};
    const allowed = {
      discipline: [0, 2, 3, 4, 5],
      reason: [2, 4, 6, 8, 10],
      dutyHistory: [2, 4, 6, 8, 10],
      achievements: [3, 6, 9, 12, 15],
      commanderOpinion: [0, 2, 4, 6, 8, 10]
    };
    const pick = (key: keyof typeof allowed): number => {
      const n = Number(raw[key]);
      const choices = allowed[key];
      if (!Number.isFinite(n)) return 0;
      return choices.reduce((best, score) => Math.abs(score - n) < Math.abs(best - n) ? score : best, choices[0]);
    };
    const scores = {
      discipline: pick('discipline'),
      reason: pick('reason'),
      dutyHistory: pick('dutyHistory'),
      achievements: pick('achievements'),
      commanderOpinion: pick('commanderOpinion')
    };
    const suggestedTotal = Object.values(scores).reduce((a, b) => a + b, 0);
    const flags = Array.isArray(parsed.reviewFlags) ? parsed.reviewFlags.map(String) : [];
    if (parsed.disciplineReviewHold) flags.unshift('징계 기록 심의 제외 여부를 심의관이 확인해야 합니다.');
    return {
      provider: this.providerName,
      model: this.modelName,
      generatedAt: new Date().toISOString(),
      promptVersion: STAGE1_PROMPT_VERSION,
      suggestedScores: scores,
      suggestedTotal,
      rationale: {
        discipline: String(parsed.rationale?.discipline ?? '징계 기록 심의관 확인 필요'),
        reason: String(parsed.rationale?.reason ?? ''),
        dutyHistory: String(parsed.rationale?.dutyHistory ?? ''),
        achievements: String(parsed.rationale?.achievements ?? ''),
        commanderOpinion: String(parsed.rationale?.commanderOpinion ?? '')
      },
      overallSummary: [String(parsed.overallSummary ?? ''), ...flags].filter(Boolean).join('\n')
    };
  }
}

export function getStage1Evaluator(): Stage1EvaluatorProvider {
  const provider = process.env.AI_PROVIDER || 'mock';
  const apiKey = process.env.AI_API_KEY;
  const model = process.env.AI_MODEL || 'gpt-4o-mini';
  if (provider === 'openai' && apiKey) return new OpenAiStage1Evaluator(apiKey, model);
  throw new Error('AI_PROVIDER=openai 및 AI_API_KEY 설정이 필요합니다.');
}
