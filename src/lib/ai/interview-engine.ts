import type {
  InterviewAiDraftBreakdown,
  InterviewMessage,
  InterviewQuestionItem,
  PromotionApplication,
} from '@/types/domain';
import type { InterviewEngineProvider } from '@/lib/ai/types';

/**
 * 계급·부대 맞춤형 2차 웹 AI 구술 면접 매뉴얼 문항 은행
 */
function buildManualQuestions(application: PromotionApplication): InterviewQuestionItem[] {
  const rankFlow = `${application.currentRank}에서 ${application.targetRank}`;
  return [
    {
      index: 0,
      category: '지휘 통솔 및 부대 관리',
      manualRef: '육군 지휘통솔 교범 제2장 (간부 리더십)',
      prompt: `${application.unitName} 소속으로서 ${rankFlow}(으)로 진급 시 가장 우선적으로 개선하고자 하는 부대 기강 또는 작전 준비태세 과제는 무엇이며, 구체적인 실행 단계를 말씀하십시오.`,
      followUpPrompt:
        '방금 제시한 실행 방안 추진 과정에서 예하 부대원 또는 타 부서와의 반발·이견이 발생할 경우, 규정에 근거하여 어떻게 조율하고 지휘 결심을 관철하시겠습니까?',
      timeLimitSec: 150,
    },
    {
      index: 1,
      category: '군사 규정 및 보고 체계',
      manualRef: '육군본부 인사행정·보안업무 매뉴얼 제4절',
      prompt: '작전 훈련 도중 보안 규정 위반 의심 정황과 인명 안전 경미 사고가 동시에 발생했습니다. 지휘계통 보고 우선순위와 초동 조치 절차를 단계별로 설명하십시오.',
      followUpPrompt:
        '상급 부대 보고 과정에서 사실관계가 일부 불명확한 항목이 남아 있을 때, 지연 보고와 선(先)상황 보고 중 어떤 기준을 적용하며 허위·축소 보고를 어떻게 차단하시겠습니까?',
      timeLimitSec: 150,
    },
    {
      index: 2,
      category: '인사 공정성 및 군기 확립',
      manualRef: '육군인사참모부 상벌·징계 심의 기준표',
      prompt: '평소 업무 성과가 매우 우수한 핵심 부하 간부가 경미한 규정 위반을 반복하고 있습니다. 신상필벌 원칙과 부대 사기 유지 사이에서 어떤 기준으로 조치하시겠습니까?',
      followUpPrompt:
        '해당 조치 이후 부대 내 편파 판정 의혹이 제기되지 않도록 기록 관리 및 사후 소통을 어떻게 설계하시겠습니까?',
      timeLimitSec: 150,
    },
    {
      index: 3,
      category: '전입 후 성과 검증 및 직무 전문성',
      manualRef: '1차 제출서류 기반 진위·역량 교차 검증',
      prompt: `1차 서류에 기재한 "${application.currentPosition || '현 보직'}" 수행 및 전입 후 주요 성과 중 가장 난관이 컸던 사례를 하나 선정해, 본인의 의사결정과 정량적 결과를 구체적으로 설명하십시오.`,
      followUpPrompt:
        '동일한 임무를 상위 계급자로서 다시 총괄하게 된다면, 당시 방식에서 어떤 지점을 시스템화·표준화하여 재발 리스크를 줄이시겠습니까?',
      timeLimitSec: 150,
    },
    {
      index: 4,
      category: '군인정신 및 최종 포부',
      manualRef: '육군 핵심가치 (충성·용기·책임·존중·창의)',
      prompt: `${application.targetRank} 계급장이 요구하는 책임의 무게를 한 문장으로 정의하고, 임관 이후 본인에게 가장 큰 기준이 된 군인정신 원칙을 말씀하십시오.`,
      followUpPrompt:
        '마지막으로 인사참모부 심의위원회에 전하고 싶은 최종 각오를 30초 내외로 간결히 마무리하십시오.',
      timeLimitSec: 120,
    },
  ];
}

class DefaultInterviewEngine implements InterviewEngineProvider {
  readonly providerName = process.env.AI_PROVIDER === 'openai' && process.env.AI_API_KEY
    ? 'openai-hybrid'
    : 'mock-manual-interviewer';

  buildQuestionsPlan(application: PromotionApplication): InterviewQuestionItem[] {
    return buildManualQuestions(application);
  }

  async generateFollowUpOrTransition(params: {
    application: PromotionApplication;
    question: InterviewQuestionItem;
    applicantAnswer: string;
    isFollowUpPhase: boolean;
  }): Promise<string> {
    const apiKey = process.env.AI_API_KEY;
    const provider = process.env.AI_PROVIDER || 'mock';

    if (provider === 'openai' && apiKey && !params.isFollowUpPhase) {
      try {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: process.env.AI_MODEL || 'gpt-4o-mini',
            temperature: 0.3,
            max_tokens: 220,
            messages: [
              {
                role: 'system',
                content:
                  '당신은 대한민국 육군인사참모부 2차 구술 면접관입니다. 지원자의 답변에서 논리적 빈틈이나 실행 세부사항을 검증하는 예리하지만 격식 있는 군대식 꼬리질문 1문장만 한국어로 작성하세요.',
              },
              {
                role: 'user',
                content: `문항 영역: ${params.question.category}\n기본 질문: ${params.question.prompt}\n지원자 답변: ${params.applicantAnswer}`,
              },
            ],
          }),
        });

        if (res.ok) {
          const data = await res.json();
          const generated = data.choices?.[0]?.message?.content?.trim();
          if (generated) return generated;
        }
      } catch {
        // Fallback to manual follow-up question
      }
    }

    if (!params.isFollowUpPhase) {
      return `[꼬리질문] ${params.question.followUpPrompt}`;
    }

    return '답변 확인했습니다. 다음 평가 영역 문항으로 이동합니다.';
  }

  async evaluateInterviewTranscript(params: {
    application: PromotionApplication;
    messages: InterviewMessage[];
    pasteBlockCount: number;
    tabSwitchCount: number;
  }): Promise<{
    score: number;
    breakdown: InterviewAiDraftBreakdown;
    summary: string;
  }> {
    const apiKey = process.env.AI_API_KEY;
    if (process.env.AI_PROVIDER === 'openai' && apiKey) {
      try {
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: process.env.AI_MODEL || 'gpt-4o-mini',
            temperature: 0.2,
            max_tokens: 900,
            response_format: { type: 'json_object' },
            messages: [
              {
                role: 'system',
                content: [
                  '당신은 육군인사참모부 2차 진급 구술면접의 보조 평가관입니다.',
                  '답변 내용과 질문 적합성을 근거로 객관적인 채점 초안을 작성하고, 답변 길이나 키워드 개수만으로 점수를 주지 마세요.',
                  '교리·규정 이해 15점, 지휘 판단 15점, 군인정신·청렴성 10점, 의사소통·보고 역량 10점으로 평가합니다.',
                  '무결성 이벤트는 답변 내용 점수와 구분해 integrityEthics 평가에 제한적으로 반영하고, 자동 탈락을 단정하지 마세요.',
                  '최종 결정은 인간 심의관이 하므로 반드시 가채점으로 표현하세요.',
                  'JSON 키: doctrineAccuracy, commandJudgment, integrityEthics, communicationClarity, strengths(문자열 배열), concerns(문자열 배열), integrityAssessment, summary.',
                ].join(' '),
              },
              {
                role: 'user',
                content: JSON.stringify({
                  applicant: {
                    robloxNickname: params.application.robloxNickname,
                    unitName: params.application.unitName,
                    currentRank: params.application.currentRank,
                    targetRank: params.application.targetRank,
                    currentPosition: params.application.currentPosition,
                    serviceHistorySummary: params.application.serviceHistorySummary,
                  },
                  transcript: params.messages.map((message) => ({
                    questionIndex: message.questionIndex,
                    sender: message.sender,
                    type: message.messageType,
                    content: message.content,
                  })),
                  integrity: {
                    pasteBlockCount: params.pasteBlockCount,
                    tabSwitchCount: params.tabSwitchCount,
                  },
                  outputRules: {
                    doctrineAccuracy: '0~15',
                    commandJudgment: '0~15',
                    integrityEthics: '0~10',
                    communicationClarity: '0~10',
                    strengths: '문자열 배열',
                    concerns: '문자열 배열',
                    integrityAssessment: '무결성 기록에 대한 설명',
                    summary: '심의관이 검토할 한국어 요약',
                  },
                }),
              },
            ],
          }),
        });
        if (response.ok) {
          const data = await response.json();
          const raw = data.choices?.[0]?.message?.content;
          if (typeof raw === 'string' && raw.trim()) {
            const parsed = JSON.parse(raw);
            const clamp = (value: unknown, max: number) =>
              Math.min(max, Math.max(0, Number.isFinite(Number(value)) ? Number(value) : 0));
            const breakdown: InterviewAiDraftBreakdown = {
              doctrineAccuracy: clamp(parsed.doctrineAccuracy, 15),
              commandJudgment: clamp(parsed.commandJudgment, 15),
              integrityEthics: clamp(parsed.integrityEthics, 10),
              communicationClarity: clamp(parsed.communicationClarity, 10),
              strengths: Array.isArray(parsed.strengths) ? parsed.strengths.filter((v: unknown): v is string => typeof v === 'string').slice(0, 8) : [],
              concerns: Array.isArray(parsed.concerns) ? parsed.concerns.filter((v: unknown): v is string => typeof v === 'string').slice(0, 8) : [],
              integrityAssessment: typeof parsed.integrityAssessment === 'string' ? parsed.integrityAssessment.slice(0, 1000) : '심의관 확인 필요',
            };
            const score = Number((
              breakdown.doctrineAccuracy +
              breakdown.commandJudgment +
              breakdown.integrityEthics +
              breakdown.communicationClarity
            ).toFixed(1));
            return {
              score,
              breakdown,
              summary: typeof parsed.summary === 'string'
                ? parsed.summary.slice(0, 3000)
                : `OpenAI가 면접 답변을 분석해 ${score}/50점의 가채점 초안을 생성했습니다. 최종 점수는 심의관이 확정해야 합니다.`,
            };
          }
        }
      } catch {
        // OpenAI 호출/응답 오류 시 아래의 로컬 평가 초안으로 안전하게 대체
      }
    }

    const applicantAnswers = params.messages.filter((m) => m.sender === 'applicant');
    const avgLength =
      applicantAnswers.length > 0
        ? applicantAnswers.reduce((acc, m) => acc + m.content.trim().length, 0) /
          applicantAnswers.length
        : 0;

    const keywordHits = applicantAnswers.reduce((acc, m) => {
      const matches = m.content.match(/규정|보고|지휘|책임|안전|보안|원칙|검증|표준|소통|신상필벌|기강/g);
      return acc + (matches ? matches.length : 0);
    }, 0);

    const integrityPenalty = Math.min(8, params.pasteBlockCount * 1.5 + params.tabSwitchCount * 2);

    const doctrineAccuracy = Math.min(
      15,
      Math.max(6, Number((8.5 + Math.min(keywordHits * 0.45, 5.8)).toFixed(1)))
    );
    const commandJudgment = Math.min(
      15,
      Math.max(6, Number((8.2 + Math.min(avgLength / 38, 6.2)).toFixed(1)))
    );
    const integrityEthics = Math.min(
      10,
      Math.max(2, Number((9.2 - integrityPenalty * 0.5).toFixed(1)))
    );
    const communicationClarity = Math.min(
      10,
      Math.max(4, Number((5.8 + Math.min(avgLength / 48, 3.8)).toFixed(1)))
    );

    const rawScore = doctrineAccuracy + commandJudgment + integrityEthics + communicationClarity;
    const score = Math.max(0, Math.min(50, Number((rawScore - integrityPenalty * 0.5).toFixed(1))));

    const strengths: string[] = [];
    const concerns: string[] = [];

    if (keywordHits >= 6) {
      strengths.push('군사 규정·지휘계통 보고 체계 및 핵심 원칙 키워드를 일관되게 반영함.');
    } else {
      concerns.push('교범·규정 근거의 명시적 인용 빈도가 다소 부족하여 심의관 추가 확인 필요.');
    }

    if (avgLength >= 90) {
      strengths.push('문항 및 꼬리질문에 대해 실행 단계 중심의 구체적 서술을 유지함.');
    } else {
      concerns.push('일부 문항의 답변 분량이 간략하여 현장 적용 구체성 검증 필요.');
    }

    if (params.pasteBlockCount === 0 && params.tabSwitchCount === 0) {
      strengths.push('면접 전 과정에서 붙여넣기 시도 및 화면 이탈이 0회로 응시 무결성이 양호함.');
    } else {
      concerns.push(
        `부정행위 방지 탐지 기록 존재 (붙여넣기 차단 ${params.pasteBlockCount}회, 탭/창 이탈 ${params.tabSwitchCount}회). 심의관 정밀 검토 권고.`
      );
    }

    const integrityAssessment =
      params.pasteBlockCount === 0 && params.tabSwitchCount === 0
        ? '정상 (이탈·붙여넣기 시도 없음)'
        : params.tabSwitchCount >= 3 || params.pasteBlockCount >= 3
          ? '주의 요망 (반복 이탈/붙여넣기 탐지 — 심의관 재검토 필수)'
          : '경미 경고 (일시적 화면 이탈 또는 붙여넣기 차단 기록 존재)';

    const summary = `총 ${applicantAnswers.length}건의 구술 답변(평균 ${Math.round(avgLength)}자)을 기준으로 AI 채점 초안 ${score}/50점을 산출했습니다. 응시 무결성 판정: ${integrityAssessment}. 최종 점수는 심의관·처장·부장이 대화 로그를 열람한 뒤 확정하세요.`;

    return {
      score,
      breakdown: {
        doctrineAccuracy,
        commandJudgment,
        integrityEthics,
        communicationClarity,
        strengths,
        concerns,
        integrityAssessment,
      },
      summary,
    };
  }
}

export function getInterviewEngine(): InterviewEngineProvider {
  return new DefaultInterviewEngine();
}
