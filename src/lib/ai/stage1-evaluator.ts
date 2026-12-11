import type { PromotionApplication, Stage1AiDraft } from '@/types/domain';
import type { Stage1EvaluatorProvider } from '@/lib/ai/types';

export const STAGE1_PROMPT_VERSION = 'roka-stage1-rubric-v1.0';

/**
 * 추후 OpenAI / Gemini 등 LLM 실연동 시 그대로 전달할 표준 시스템·사용자 프롬프트 생성기
 */
export function buildStage1EvaluationPrompt(application: PromotionApplication): {
  systemPrompt: string;
  userPrompt: string;
} {
  const systemPrompt = [
    '당신은 대한민국 육군인사참모부 진급 심의관의 1차 서류 가채점을 보조하는 AI 분석관입니다.',
    '반드시 다음 50점 만점 기준표에 따라 항목별 가채점 초안과 근거를 JSON으로만 출력하세요.',
    '- 징계 기록 (0~5점): 심의관 입력 징계 메모 기반 (무징계 5점)',
    '- 진급 신청 사유 (0~10점): 지휘/참모 비전의 구체성, 사명감, 논리성',
    '- 직무 수행 이력 (0~10점): 보직 수행 연속성, 규정 준수, 책임감',
    '- 전입 후 업무 성과 (0~15점): 정량적 성과, 증빙 링크의 타당성과 검증 가능성',
    '- 지휘관 종합 의견 (0~10점): 부대장/참모장 입력 점수를 원칙적으로 존중',
    '최종 확정은 반드시 인간 심의관이 수행하므로 과장 없이 객관적으로 평가하세요.',
  ].join('\n');

  const userPrompt = JSON.stringify(
    {
      documentNumber: application.documentNumber,
      rankTransition: `${application.currentRank} -> ${application.targetRank}`,
      unitName: application.unitName,
      currentPosition: application.currentPosition,
      timeInGrade: application.timeInGrade,
      disciplineRecordNotes: application.disciplineRecordNotes || '특이 징계 기록 없음',
      promotionReason: application.promotionReason,
      dutyPerformanceHistory: application.dutyPerformanceHistory,
      postTransferAchievements: application.postTransferAchievements,
      evidenceLinkCount: application.evidenceLinks.length,
      commanderOpinionScore: application.commanderOpinionScore,
      commanderOpinionText: application.commanderOpinionText,
    },
    null,
    2
  );

  return { systemPrompt, userPrompt };
}

class HeuristicMockStage1Evaluator implements Stage1EvaluatorProvider {
  readonly providerName = 'mock-rubric-engine';
  readonly modelName = 'roka-heuristic-v1';

  async evaluateStage1(application: PromotionApplication): Promise<Stage1AiDraft> {
    const disciplineNotes = application.disciplineRecordNotes || '';
    const hasSevereDiscipline = /근신|정직|감봉|강등|중징계/.test(disciplineNotes);
    const hasMinorDiscipline = /경고|주의|경징계|견책/.test(disciplineNotes);

    const discipline =
      application.scoreDiscipline ?? (hasSevereDiscipline ? 1.5 : hasMinorDiscipline ? 3.5 : 5);

    const reasonLen = application.promotionReason.trim().length;
    const reason = Math.min(10, Math.max(4, Number((4.5 + Math.min(reasonLen / 65, 5.2)).toFixed(1))));

    const dutyLen = application.dutyPerformanceHistory.trim().length;
    const dutyHistory = Math.min(10, Math.max(4, Number((4.5 + Math.min(dutyLen / 60, 5.1)).toFixed(1))));

    const achLen = application.postTransferAchievements.trim().length;
    const evidenceBonus = Math.min(application.evidenceLinks.length * 1.4, 4);
    const achievements = Math.min(
      15,
      Math.max(5, Number((5.5 + Math.min(achLen / 55, 5.5) + evidenceBonus).toFixed(1)))
    );

    const commanderOpinion = application.commanderOpinionScore ?? 7.5;
    const suggestedTotal = Number(
      (discipline + reason + dutyHistory + achievements + commanderOpinion).toFixed(1)
    );

    return {
      provider: this.providerName,
      model: this.modelName,
      generatedAt: new Date().toISOString(),
      promptVersion: STAGE1_PROMPT_VERSION,
      suggestedScores: {
        discipline,
        reason,
        dutyHistory,
        achievements,
        commanderOpinion,
      },
      suggestedTotal,
      rationale: {
        discipline: hasSevereDiscipline
          ? '중징계 관련 키워드가 감지되어 감점 초안을 제시했습니다. 심의관 원문 확인 필수.'
          : hasMinorDiscipline
            ? '주의/경고 이력이 기재되어 경미 감점을 적용했습니다.'
            : '징계 특이사항 미확인으로 만점(5점) 초안을 제안합니다.',
        reason: `서술 분량(${reasonLen}자)과 ${application.targetRank} 진급 후 보직 비전 서술 충실도를 반영했습니다.`,
        dutyHistory: `현 보직(${application.currentPosition || '미기재'}) 수행 이력과 복무 연속성 기술을 검토했습니다.`,
        achievements: `성과 기술(${achLen}자) 및 첨부 증빙 링크 ${application.evidenceLinks.length}건의 검증 가능성을 반영했습니다.`,
        commanderOpinion:
          application.commanderOpinionScore !== null
            ? `소속 지휘관 평가 점수(${application.commanderOpinionScore}점)를 그대로 반영했습니다.`
            : '지휘관 종합 의견이 아직 미입력 상태이므로 임시 참조치(7.5점)를 산출했습니다.',
      },
      overallSummary:
        suggestedTotal >= 35
          ? `1차 가채점 합계 ${suggestedTotal}/50점으로 2차 진출 기준(35점)을 상회합니다. 심의관 검토 후 최종 점수를 확정하세요.`
          : `1차 가채점 합계 ${suggestedTotal}/50점으로 기준(35점) 미달 소견입니다. 증빙 자료 및 지휘관 의견을 재확인하세요.`,
    };
  }
}

class OpenAiStage1Evaluator implements Stage1EvaluatorProvider {
  readonly providerName = 'openai';
  readonly modelName: string;
  private readonly apiKey: string;

  constructor(apiKey: string, modelName: string) {
    this.apiKey = apiKey;
    this.modelName = modelName;
  }

  async evaluateStage1(application: PromotionApplication): Promise<Stage1AiDraft> {
    const { systemPrompt, userPrompt } = buildStage1EvaluationPrompt(application);
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.modelName,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: `${userPrompt}\n\n출력 JSON 스키마: {"suggestedScores":{"discipline":0-5,"reason":0-10,"dutyHistory":0-10,"achievements":0-15,"commanderOpinion":0-10},"rationale":{"discipline":"","reason":"","dutyHistory":"","achievements":"","commanderOpinion":""},"overallSummary":""}`,
          },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const data = await response.json();
    const rawText = data.choices?.[0]?.message?.content;
    const parsed = JSON.parse(rawText);
    const scores = parsed.suggestedScores;
    const suggestedTotal = Number(
      (
        Number(scores.discipline) +
        Number(scores.reason) +
        Number(scores.dutyHistory) +
        Number(scores.achievements) +
        Number(scores.commanderOpinion)
      ).toFixed(1)
    );

    return {
      provider: this.providerName,
      model: this.modelName,
      generatedAt: new Date().toISOString(),
      promptVersion: STAGE1_PROMPT_VERSION,
      suggestedScores: scores,
      suggestedTotal,
      rationale: parsed.rationale,
      overallSummary: parsed.overallSummary,
    };
  }
}

export function getStage1Evaluator(): Stage1EvaluatorProvider {
  const provider = process.env.AI_PROVIDER || 'mock';
  const apiKey = process.env.AI_API_KEY;
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  if (provider === 'openai' && apiKey) {
    return new OpenAiStage1Evaluator(apiKey, model);
  }

  return new HeuristicMockStage1Evaluator();
}
