import type {
  InterviewAiDraftBreakdown,
  InterviewMessage,
  InterviewQuestionItem,
  PromotionApplication,
} from '@/types/domain';
import type { InterviewEngineProvider } from '@/lib/ai/types';

const COMMON_QUESTIONS = [
  {
    category: '지휘 가치관 및 지휘 소양',
    prompt: "부대원들과 소통하고 분위기를 끌어올리는 것도 중요하지만, 지휘관으로서 반드시 지켜야 할 '선'과 원칙이 있다고 봅니다. 본인이 지휘관으로서 절대 타협하지 않는 단 하나의 원칙은 무엇이며, 이를 부대원들에게 어떻게 전달하고 있습니까?",
    rubric: '10점: 원칙이 명확하고 규정·기강에 부합하며 친근함과 엄격함의 균형 및 구체적 실천 사례 제시. 8점: 타당한 원칙과 전달 방식이나 갈등 시 관철 방법이 부족. 6점: 예의·규정 준수 등 원론적이고 실행 방안 추상적. 4점: 원칙이 모호하거나 온정·권위주의에 치우치고 질문 이해 부족.',
  },
  {
    category: '현장 조직관리 및 실무 판단',
    prompt: '예하 인원의 활동률이 떨어지거나 근무상태 관리가 지연되어 부대 운영에 차질이 생기고 있습니다. 인원 공백과 행정 누락이 겹친 상황에서, 한정된 시간 안에 부대 기강과 실무 정합성을 동시에 바로잡기 위해 어떤 순서로 조치하시겠습니까?',
    rubric: '10점: 현황 파악, 우선순위, 대상자 면담, 재발 방지까지 현장 적용 가능한 수습 순서 제시. 8점: 핵심 방향은 타당하나 우선순위나 사후 점검이 모호. 6점: 독려·직접 행동 등 단편적 해결책만 나열. 4점: 기록·인원 파악 경시, 상급자 지시만 대기, 무리한 통제 등 비현실적 답변.',
  },
  {
    category: '전략적 통찰 및 딜레마 결단',
    prompt: '부대 발전에 크게 기여해 왔고 신임도 두터운 핵심 간부가 규정을 어겼거나 편법으로 실적을 부풀린 정황이 드러났습니다. 조직의 당장 전력과 분위기를 생각하면 덮고 넘어가는 편이 편할 수 있는데, 지휘관으로서 어떤 결정을 내리겠으며 그 결정으로 생길 조직 내 반발과 후폭풍은 어떻게 감당하시겠습니까?',
    rubric: '10점: 공과를 분리하고 정실·온정주의 없이 원칙적 조치, 전력 공백 및 신뢰 회복까지 구체 제시. 8점: 공정한 처리와 안정화 방향은 타당하나 공백·반발 관리 부족. 6점: 원론적 원칙만 말하고 현실적 수습책 추상적. 4점: 규정 위반 묵인·축소 또는 조직 후폭풍을 무시.',
  },
  {
    category: '부대 내 갈등 중재 및 조직 융화',
    prompt: '부대 내 핵심 간부 두 명이 업무 방식이나 규정 해석을 두고 갈등을 빚으면서, 그 여파로 예하 부대원들까지 파벌이 나뉘거나 분위기가 어수선해지고 있습니다. 지휘관으로서 양측의 입장을 어떻게 조율하고, 흔들린 부대 분위기를 수습하시겠습니까?',
    rubric: '10점: 개별 면담, 감정 분리, 규정·임무 기준 정리, 전체 소통으로 파벌 차단 및 사후 수습. 8점: 조율 방향은 좋으나 조직 분위기 사후관리 부족. 6점: 대화·화합만 강조하고 기준 정리가 약함. 4점: 편들기, 책임 회피, 감정적 질책으로 갈등 악화 우려.',
  },
  {
    category: '현장 지침 반발 및 변수 수습',
    prompt: '상급 부대 지침에 따라 새로운 운영 기준이나 업무 방식을 현장에 도입했는데, 정작 실무를 맡은 인원들 사이에서 반발이 터져 나오고 당장 일정에도 차질이 생기고 있습니다. 지침을 밀어붙이기만 할 수도, 그렇다고 바로 접을 수도 없는 상황에서 어떻게 대응하시겠습니까?',
    rubric: '10점: 반발 원인과 일정 차질 파악, 핵심 기준 유지, 현장 부담 조정, 상급 보고와 설득을 함께 제시. 8점: 균형은 있으나 설득이나 일정 보완 대안 부족. 6점: 밀어붙이기 또는 조정만 주장하고 구체 흐름 부족. 4점: 감정적 대응, 지침 무시, 책임 전가.',
  },
] as const;

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function fallbackPersonalQuestions(application: PromotionApplication) {
  const achievement = application.postTransferAchievements || application.dutyPerformanceHistory || '전입 후 주요 업무';
  const history = application.serviceHistorySummary || application.currentPosition || '현재 보직 수행';
  return [
    {
      category: '개별 맞춤 질의 1 · 업무 성과 검증',
      prompt: `1차 신청서에서 "${achievement}"을(를) 주요 성과로 제시하셨습니다. 해당 성과에서 본인이 직접 결정하고 실행한 부분은 무엇이며, 성과가 실제 부대 운영에 미친 영향을 어떤 자료나 수치로 확인할 수 있습니까?`,
      rubric: '15점: 본인 역할·실행 과정·객관적 근거·실제 효과와 한계를 구체적으로 설명. 12점: 기여와 결과는 설명하나 근거 또는 본인 역할이 일부 모호. 9점: 성과를 반복 설명하나 실행 과정과 검증 근거가 부족. 6점: 본인 기여가 불명확하거나 성과를 과장·회피.',
    },
    {
      category: '개별 맞춤 질의 2 · 직무 수행 및 특이사항 검증',
      prompt: `신청서에는 "${history}"라고 기재되어 있습니다. 해당 경험 중 진급 후 상위 직책에서 그대로 적용하기 어려운 한계나 보완점은 무엇이며, 이를 개선하기 위해 어떤 절차와 관리 기준을 마련하시겠습니까?`,
      rubric: '15점: 직무 경험의 한계를 정확히 인식하고 상위 직책 관점의 개선 절차·관리 기준·성과 확인 방법 제시. 12점: 개선 방향은 타당하나 실행·점검 기준 일부 부족. 9점: 일반적인 개선 의지만 제시. 6점: 경험을 설명하지 못하거나 책임 회피·과장.',
    },
  ];
}

async function generatePersonalQuestions(application: PromotionApplication) {
  const apiKey = process.env.AI_API_KEY;
  if (process.env.AI_PROVIDER !== 'openai' || !apiKey) return fallbackPersonalQuestions(application);
  const source = {
    rank: `${application.currentRank} → ${application.targetRank}`,
    unit: application.unitName,
    position: application.currentPosition,
    promotionReason: application.promotionReason,
    dutyHistory: application.dutyPerformanceHistory,
    transferAchievements: application.postTransferAchievements,
    serviceHistory: application.serviceHistorySummary,
    commendations: application.commendationsSummary,
    discipline: application.disciplineRecordNotes,
    commanderOpinion: application.commanderOpinionText,
    stage1ReviewerComment: application.stage1ReviewerComment,
    stage1AiRationale: application.stage1AiDraft?.rationale ?? null,
  };
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: process.env.AI_MODEL || 'gpt-4o-mini',
        temperature: 0.7,
        max_tokens: 900,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: [
              '당신은 육군 진급 2차 면접의 개별 질문 설계관입니다.',
              '제공된 신청서만 근거로 서로 다른 검증 목적의 맞춤 질문을 정확히 2개 작성합니다.',
              '첫 질문은 전입 후 업무 성과의 본인 기여도·실행 과정·객관적 근거를 검증합니다.',
              '두 번째 질문은 신청서의 직무 이력, 진급 사유, 징계·보완 사항 또는 지휘관 의견 중 실제로 확인할 가치가 큰 특이사항을 검증합니다.',
              '신청서에 없는 사실이나 징계가 있다고 지어내지 마세요. 자료가 없으면 직무 수행의 한계와 상위 직책 개선 계획을 묻습니다.',
              '질문은 구체적이고 답변자가 실제 경험을 설명하도록 구성합니다. 서로 중복되지 않게 합니다.',
              'JSON 형식: {"questions":[{"category":"...","prompt":"...","rubric":"15점 기준: ..."} , ...]}',
            ].join(' '),
          },
          { role: 'user', content: JSON.stringify(source) },
        ],
      }),
    });
    if (!response.ok) return fallbackPersonalQuestions(application);
    const data = await response.json();
    const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? '{}');
    const questions = Array.isArray(parsed.questions) ? parsed.questions : [];
    if (questions.length !== 2 || questions.some((q: any) => typeof q.prompt !== 'string' || q.prompt.length < 25)) {
      return fallbackPersonalQuestions(application);
    }
    return questions.slice(0, 2).map((q: any, i: number) => ({
      category: `개별 맞춤 질의 ${i + 1} · ${String(q.category || '서류 기반 검증').slice(0, 60)}`,
      prompt: String(q.prompt).slice(0, 1200),
      rubric: String(q.rubric || '15점: 본인 기여, 실행 과정, 객관적 근거 및 상위 직책 수행 역량을 종합 평가.').slice(0, 1200),
    }));
  } catch {
    return fallbackPersonalQuestions(application);
  }
}

class DefaultInterviewEngine implements InterviewEngineProvider {
  readonly providerName = process.env.AI_PROVIDER === 'openai' && process.env.AI_API_KEY
    ? 'openai-personalized'
    : 'fallback-personalized';

  async buildQuestionsPlan(application: PromotionApplication): Promise<InterviewQuestionItem[]> {
    const common = shuffle([...COMMON_QUESTIONS]).slice(0, 2);
    const personal = await generatePersonalQuestions(application);
    return [...common, ...personal].map((q, index) => ({
      index,
      category: q.category,
      manualRef: index < 2 ? '2차 구술 면접 공통 질의 문항풀' : '지원자 1차 신청서 기반 AI 맞춤 질의',
      prompt: q.prompt,
      followUpPrompt: '답변이 추상적이거나 사실관계가 불명확합니다. 구체적으로 어떤 기준이나 절차로 실행하셨는지, 본인이 직접 수행한 역할을 중심으로 설명하십시오.',
      timeLimitSec: 150,
      questionType: index < 2 ? 'COMMON' : 'PERSONAL',
      maxScore: index < 2 ? 10 : 15,
      rubric: q.rubric,
    }));
  }

  async generateFollowUpOrTransition(params: {
    application: PromotionApplication;
    question: InterviewQuestionItem;
    applicantAnswer: string;
    isFollowUpPhase: boolean;
  }): Promise<string | null> {
    if (params.isFollowUpPhase) return null;
    const answer = params.applicantAnswer.trim();
    const apiKey = process.env.AI_API_KEY;
    if (process.env.AI_PROVIDER === 'openai' && apiKey) {
      try {
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model: process.env.AI_MODEL || 'gpt-4o-mini',
            temperature: 0.1,
            max_tokens: 180,
            response_format: { type: 'json_object' },
            messages: [
              {
                role: 'system',
                content: '답변이 추상적이거나 본인 역할·실행 절차·사실 근거가 불명확한 경우에만 추가 확인 질문을 1개 작성하세요. 답변이 충분히 구체적이면 ask=false로 응답하세요. 이미 구체적 답변을 반복 요구하지 마세요. JSON: {"ask":true,"question":"짧은 추가 확인 질문"}',
              },
              {
                role: 'user',
                content: JSON.stringify({
                  question: params.question.prompt,
                  applicantAnswer: answer,
                  followUpGuidance: params.question.followUpPrompt,
                }),
              },
            ],
          }),
        });
        if (response.ok) {
          const data = await response.json();
          const result = JSON.parse(data.choices?.[0]?.message?.content ?? '{}');
          if (result.ask === true && typeof result.question === 'string' && result.question.trim()) {
            return `[추가 확인 질문] ${result.question.trim().slice(0, 500)}`;
          }
          if (result.ask === false) return null;
        }
      } catch {
        // Use conservative local fallback below.
      }
    }
    const generic = answer.length < 100 || /열심히|최선을|성실히|노력하겠|잘하겠|소통하겠|관리하겠/.test(answer);
    return generic ? `[추가 확인 질문] ${params.question.followUpPrompt}` : null;
  }

  async evaluateInterviewTranscript(params: {
    application: PromotionApplication;
    messages: InterviewMessage[];
    questionsPlan: InterviewQuestionItem[];
    pasteBlockCount: number;
    tabSwitchCount: number;
  }): Promise<{ score: number; breakdown: InterviewAiDraftBreakdown; summary: string }> {
    const answerByIndex = params.messages
      .filter((m) => m.sender === 'applicant' && m.messageType === 'answer')
      .reduce<Record<number, string[]>>((acc, m) => {
        (acc[m.questionIndex] ||= []).push(m.content);
        return acc;
      }, {});
    const apiKey = process.env.AI_API_KEY;
    if (process.env.AI_PROVIDER === 'openai' && apiKey) {
      try {
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model: process.env.AI_MODEL || 'gpt-4o-mini',
            temperature: 0.1,
            max_tokens: 1400,
            response_format: { type: 'json_object' },
            messages: [
              {
                role: 'system',
                content: [
                  '당신은 육군 진급 2차 구술 면접의 보조 채점관입니다. 반드시 문항별 답변 내용을 기준표에 따라 평가하세요.',
                  '1·2번 공통 문항 배점은 각각 10점이며 허용 점수는 10, 8, 6, 4점입니다.',
                  '3·4번 개별 문항 배점은 각각 15점이며 허용 점수는 15, 12, 9, 6점입니다.',
                  '각 문항은 제공된 rubric을 따르고, 답변 길이나 특정 키워드 개수만으로 점수를 주지 마세요.',
                  '답변이 없으면 해당 문항 최저점. 답변시간은 보조지표일 뿐 빠르다는 이유만으로 가산하지 말고, 비정상적으로 지연된 경우에도 답변 내용과 함께 검토 의견만 남기세요.',
                  '붙여넣기·탭 이탈 기록은 답변 점수와 분리하여 무결성 참고사항으로 표시하며 자동 감점 또는 자동 탈락시키지 마세요.',
                  '각 문항마다 구체적 근거를 작성하고, 점수는 반드시 허용 척도 중 하나를 선택하세요.',
                  '최종 결정은 인간 심의관이 하므로 가채점으로 표현하세요.',
                  'JSON: {"questionScores":[{"index":0,"score":10,"rationale":"...","responseTimeComment":"..."},...],"strengths":[],"concerns":[],"integrityAssessment":"...","summary":"..."}',
                ].join(' '),
              },
              {
                role: 'user',
                content: JSON.stringify({
                  applicant: { rank: `${params.application.currentRank} → ${params.application.targetRank}`, unit: params.application.unitName },
                  questions: params.questionsPlan.map((q) => ({
                    index: q.index,
                    type: q.questionType,
                    question: q.prompt,
                    rubric: q.rubric,
                    maxScore: q.maxScore,
                  })),
                  transcript: params.messages.filter((m) => m.messageType !== 'system').map((m) => ({
                    questionIndex: m.questionIndex, sender: m.sender, type: m.messageType,
                    content: m.content, elapsedSeconds: m.elapsedSeconds,
                  })),
                  integrity: { pasteBlockCount: params.pasteBlockCount, tabSwitchCount: params.tabSwitchCount },
                  expected: '정확히 4개 questionScores, score scale [10,8,6,4] for index 0-1 and [15,12,9,6] for index 2-3',
                }),
              },
            ],
          }),
        });
        if (response.ok) {
          const data = await response.json();
          const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? '{}');
          const scales = [[10, 8, 6, 4], [10, 8, 6, 4], [15, 12, 9, 6], [15, 12, 9, 6]];
          const generated = Array.isArray(parsed.questionScores) ? parsed.questionScores : [];
          const questionScores = [0, 1, 2, 3].map((index) => {
            const item = generated.find((x: any) => Number(x.index) === index);
            const scale = scales[index];
            const raw = Number(item?.score);
            const score = scale.includes(raw) ? raw : scale[scale.length - 1];
            const question = params.messages.find((m) => m.questionIndex === index && m.sender === 'ai' && m.messageType === 'question');
            const answer = answerByIndex[index]?.join(' ') ?? '';
            return {
              index, score, maxScore: index < 2 ? 10 : 15,
              question: question?.content ?? `문항 ${index + 1}`,
              rationale: String(item?.rationale || (answer ? '심의관 근거 확인 필요' : '답변 미제출')).slice(0, 1200),
              responseTimeComment: String(item?.responseTimeComment || '응답 시간 기록 확인').slice(0, 400),
            };
          });
          const score = questionScores.reduce((sum, item) => sum + item.score, 0);
          const breakdown: InterviewAiDraftBreakdown = {
            questionScores,
            strengths: Array.isArray(parsed.strengths) ? parsed.strengths.filter((x: unknown): x is string => typeof x === 'string').slice(0, 8) : [],
            concerns: Array.isArray(parsed.concerns) ? parsed.concerns.filter((x: unknown): x is string => typeof x === 'string').slice(0, 8) : [],
            integrityAssessment: String(parsed.integrityAssessment || '심의관 확인 필요').slice(0, 1000),
          };
          return {
            score,
            breakdown,
            summary: String(parsed.summary || `4문항 AI 가채점 ${score}/50점. 최종 점수는 심의관이 확정해야 합니다.`).slice(0, 3000),
          };
        }
      } catch {
        // AI 평가 실패 시 자동 점수 조작 대신 심의관 수동 채점이 필요하다는 0점 초안 반환
      }
    }
    const questionScores = [0, 1, 2, 3].map((index) => ({
      index,
      score: 0,
      maxScore: index < 2 ? 10 : 15,
      question: params.messages.find((m) => m.questionIndex === index && m.sender === 'ai' && m.messageType === 'question')?.content ?? `문항 ${index + 1}`,
      rationale: 'AI 평가 API를 사용할 수 없어 자동 채점하지 않았습니다. 심의관이 답변 원문과 평가 기준표를 확인해 직접 채점해야 합니다.',
      responseTimeComment: (answerByIndex[index] ?? []).length ? '응답 시간은 대화 기록에서 확인하십시오.' : '답변 미제출',
    }));
    return {
      score: 0,
      breakdown: {
        questionScores,
        strengths: [],
        concerns: ['AI 평가 API 오류 또는 미설정: 자동 점수를 확정하지 말고 심의관이 직접 채점해야 합니다.'],
        integrityAssessment: `붙여넣기 차단 ${params.pasteBlockCount}회, 탭/창 이탈 ${params.tabSwitchCount}회. 별도 사실 확인 필요.`,
      },
      summary: 'AI 채점이 실행되지 않았습니다. 0점은 실제 평가 점수가 아니며 심의관의 수동 채점이 필요합니다.',
    };
  }
}

export function getInterviewEngine(): InterviewEngineProvider {
  return new DefaultInterviewEngine();
}
