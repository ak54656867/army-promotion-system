import type { SupabaseClient } from '@supabase/supabase-js';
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
import { STAGE1_PASS_CUTOFF, STAGE2_PASS_CUTOFF } from '@/lib/constants';
import type {
  CommanderOpinionInput,
  CreateWhitelistInput,
  PromotionRepository,
  Stage1ScoreInput,
  SubmitApplicationInput,
} from '@/lib/repository/types';

/* eslint-disable @typescript-eslint/no-explicit-any */
function mapWhitelist(row: any): PromotionWhitelist {
  return {
    id: row.id,
    cycleName: row.cycle_name,
    robloxNickname: row.roblox_nickname,
    discordUsername: row.discord_username,
    discordId: row.discord_id,
    currentRank: row.current_rank,
    targetRank: row.target_rank,
    unitName: row.unit_name,
    isActive: row.is_active,
    registeredBy: row.registered_by ?? '',
    registeredByName: row.registered_by_name,
    notes: row.notes ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    applicationId: row.promotion_applications?.[0]?.id,
    applicationStatus: row.promotion_applications?.[0]?.status,
  };
}

function mapApplication(row: any): PromotionApplication {
  const rawStage1Draft = row.stage1_ai_draft ?? null;
  const disciplineMissing = !(row.discipline_record_notes ?? '').trim();
  const previousDiscipline = Number(rawStage1Draft?.suggestedScores?.discipline ?? 0);
  const stage1AiDraft = rawStage1Draft && disciplineMissing && previousDiscipline < 5
    ? {
        ...rawStage1Draft,
        suggestedScores: { ...rawStage1Draft.suggestedScores, discipline: 5 },
        suggestedTotal: Number((Number(rawStage1Draft.suggestedTotal ?? 0) + 5 - previousDiscipline).toFixed(1)),
        disciplineReviewHold: false,
        rationale: {
          ...rawStage1Draft.rationale,
          discipline: '징계 사항이 기재되지 않아 별도 감점 없이 5점 만점을 부여했습니다. 미기재 자체를 징계 사실로 보지 않습니다.',
        },
        reviewFlags: (rawStage1Draft.reviewFlags ?? []).filter((flag: string) => !flag.includes('징계 기록 미입력')),
      }
    : rawStage1Draft;
  return {
    id: row.id,
    documentNumber: row.document_number,
    whitelistId: row.whitelist_id,
    cycleName: row.cycle_name,
    status: row.status,
    robloxNickname: row.roblox_nickname,
    discordUsername: row.discord_username,
    discordId: row.discord_id,
    serviceNumber: row.service_number ?? '',
    enlistmentDate: row.enlistment_date ?? '',
    currentRank: row.current_rank,
    targetRank: row.target_rank,
    unitName: row.unit_name,
    currentPosition: row.current_position ?? '',
    timeInGrade: row.time_in_grade ?? '',
    serviceHistorySummary: row.service_history_summary ?? '',
    commendationsSummary: row.commendations_summary ?? '',
    promotionReason: row.promotion_reason ?? '',
    dutyPerformanceHistory: row.duty_performance_history ?? '',
    postTransferAchievements: row.post_transfer_achievements ?? '',
    futureServicePlan: row.future_service_plan ?? '',
    evidenceLinks: Array.isArray(row.evidence_links) ? row.evidence_links : [],
    submittedAt: row.submitted_at,
    applicationDurationSeconds: Number(row.application_duration_seconds ?? 0),
    applicationSubmitAttempts: Number(row.application_submit_attempts ?? 0),
    applicationPasteBlockCount: Number(row.application_paste_block_count ?? 0),
    applicationTabSwitchCount: Number(row.application_tab_switch_count ?? 0),
    applicationIntegrityEvents: Array.isArray(row.application_integrity_events) ? row.application_integrity_events : [],
    commanderOpinionText: row.commander_opinion_text ?? '',
    commanderOpinionScore:
      row.commander_opinion_score !== null ? Number(row.commander_opinion_score) : null,
    commanderActorName: row.commander_actor_name,
    commanderActorRole: row.commander_actor_role,
    commanderUpdatedAt: row.commander_updated_at,
    disciplineRecordNotes: row.discipline_record_notes ?? '',
    scoreDiscipline: disciplineMissing && stage1AiDraft ? 5 : row.score_discipline !== null ? Number(row.score_discipline) : null,
    scoreReason: row.score_reason !== null ? Number(row.score_reason) : null,
    scoreDutyHistory: row.score_duty_history !== null ? Number(row.score_duty_history) : null,
    scoreAchievements: row.score_achievements !== null ? Number(row.score_achievements) : null,
    stage1Total: Number(disciplineMissing && stage1AiDraft ? stage1AiDraft.suggestedTotal : (row.stage1_total || stage1AiDraft?.suggestedTotal || 0)),
    stage1ReviewerComment: row.stage1_reviewer_comment ?? '',
    stage1AiDraft,
    stage1EvaluatedByName: row.stage1_evaluated_by_name,
    stage1EvaluatedAt: row.stage1_evaluated_at,
    stage2FinalScore: row.stage2_final_score !== null ? Number(row.stage2_final_score) : null,
    stage2ReviewerComment: row.stage2_reviewer_comment ?? '',
    stage2FinalizedByName: row.stage2_finalized_by_name,
    stage2FinalizedAt: row.stage2_finalized_at,
    finalDecision: row.final_decision,
    finalDecisionComment: row.final_decision_comment ?? '',
    finalDecidedByName: row.final_decided_by_name,
    finalDecidedByRole: row.final_decided_by_role,
    finalDecidedAt: row.final_decided_at,
    approvalSerial: row.approval_serial,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapMessage(row: any): InterviewMessage {
  return {
    id: row.id,
    sessionId: row.session_id,
    questionIndex: row.question_index,
    sender: row.sender,
    messageType: row.message_type,
    content: row.content,
    elapsedSeconds: row.elapsed_seconds,
    createdAt: row.created_at,
  };
}

function mapSession(row: any, messages: InterviewMessage[]): InterviewSession {
  return {
    id: row.id,
    applicationId: row.application_id,
    status: row.status,
    currentQuestionIndex: row.current_question_index,
    totalQuestions: row.total_questions,
    questionTimeLimitSec: row.question_time_limit_sec,
    questionsPlan: Array.isArray(row.questions_plan) ? row.questions_plan : [],
    pasteBlockCount: row.paste_block_count ?? 0,
    tabSwitchCount: row.tab_switch_count ?? 0,
    integrityEvents: Array.isArray(row.integrity_events) ? row.integrity_events : [],
    aiDraftScore: row.ai_draft_score !== null ? Number(row.ai_draft_score) : null,
    aiDraftBreakdown: row.ai_draft_breakdown ?? null,
    aiDraftSummary: row.ai_draft_summary ?? null,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    messages,
  };
}

function mapAuditLog(row: any): AuditLog {
  return {
    id: row.id,
    actorId: row.actor_id,
    actorName: row.actor_name,
    actorRole: row.actor_role,
    targetType: row.target_type,
    targetId: row.target_id,
    action: row.action,
    summary: row.summary,
    beforeData: row.before_data,
    afterData: row.after_data,
    createdAt: row.created_at,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export class SupabasePromotionRepository implements PromotionRepository {
  readonly mode = 'supabase' as const;
  private readonly supabase: SupabaseClient;

  constructor(supabase: SupabaseClient) {
    this.supabase = supabase;
  }

  async listWhitelists(user: UserProfile): Promise<PromotionWhitelist[]> {
    let query = this.supabase
      .from('promotion_whitelists')
      .select('*, promotion_applications(id, status)')
      .order('created_at', { ascending: false });

    if (user.role === 'commander' || user.role === 'chief_of_staff') {
      query = query.eq('unit_name', user.unitName);
    } else if (user.role === 'applicant') {
      query = query.eq('discord_id', user.discordId ?? '');
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []).map(mapWhitelist);
  }

  async createWhitelist(
    user: UserProfile,
    input: CreateWhitelistInput
  ): Promise<{ whitelist: PromotionWhitelist; application: PromotionApplication }> {
    const { data: generatedCycle, error: sequenceError } = await this.supabase.rpc('next_whitelist_cycle_name', {
      p_unit_name: input.unitName,
    });
    if (sequenceError || typeof generatedCycle !== 'string') {
      throw new Error(sequenceError?.message ?? '부대별 심의 관리번호 발급에 실패했습니다.');
    }
    const cycleName = generatedCycle;

    const { data: wlRow, error: wlErr } = await this.supabase
      .from('promotion_whitelists')
      .insert({
        cycle_name: cycleName,
        roblox_nickname: input.robloxNickname,
        discord_username: input.discordUsername,
        discord_id: input.discordId,
        current_rank: input.currentRank,
        target_rank: input.targetRank,
        unit_name: input.unitName,
        registered_by: user.id.startsWith('demo-') ? null : user.id,
        registered_by_name: user.displayName,
        notes: input.notes,
      })
      .select('*')
      .single();

    if (wlErr) throw new Error(wlErr.message);

    const docNum = `ROKA-HR-${new Date().getFullYear()}-${String(
      Math.floor(100 + Math.random() * 900)
    )}`;

    const { data: appRow, error: appErr } = await this.supabase
      .from('promotion_applications')
      .insert({
        document_number: docNum,
        whitelist_id: wlRow.id,
        cycle_name: cycleName,
        status: 'WHITELISTED',
        roblox_nickname: input.robloxNickname,
        discord_username: input.discordUsername,
        discord_id: input.discordId,
        current_rank: input.currentRank,
        target_rank: input.targetRank,
        unit_name: input.unitName,
        commander_opinion_text: input.notes,
      })
      .select('*')
      .single();

    if (appErr) throw new Error(appErr.message);

    await this.appendAuditLog({
      actorId: user.id.startsWith('demo-') ? null : user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'whitelist',
      targetId: wlRow.id,
      action: 'WHITELIST_REGISTERED',
      summary: `${input.robloxNickname} (${input.currentRank}→${input.targetRank}, ${input.unitName}) 화이트리스트 등록 · ${cycleName}`,
      beforeData: null,
      afterData: { documentNumber: docNum, discordId: input.discordId, cycleName },
    });

    const whitelist = mapWhitelist(wlRow);
    whitelist.applicationId = appRow.id;
    whitelist.applicationStatus = appRow.status;

    return { whitelist, application: mapApplication(appRow) };
  }

  async listApplications(user: UserProfile): Promise<PromotionApplication[]> {
    // 육군연락망은 화이트리스트 관리 역할이며 개인 진급 심의철 전체 열람 권한은 없습니다.
    if (user.role === 'liaison') return [];

    let query = this.supabase
      .from('promotion_applications')
      .select('*')
      .order('updated_at', { ascending: false })
      .limit(200);

    if (user.role === 'commander' || user.role === 'chief_of_staff') {
      query = query.eq('unit_name', user.unitName);
    } else if (user.role === 'applicant') {
      query = query.eq('discord_id', user.discordId ?? '');
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []).map(mapApplication);
  }

  async getApplicationById(id: string): Promise<PromotionApplication | null> {
    const { data, error } = await this.supabase
      .from('promotion_applications')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw new Error(error.message);
    return data ? mapApplication(data) : null;
  }

  async submitApplication(
    user: UserProfile,
    applicationId: string,
    input: SubmitApplicationInput
  ): Promise<PromotionApplication> {
    const existing = await this.getApplicationById(applicationId);
    if (!existing) throw new Error('신청서를 찾을 수 없습니다.');

    const now = new Date().toISOString();
    const { data, error } = await this.supabase
      .from('promotion_applications')
      .update({
        service_number: '',
        enlistment_date: input.enlistmentDate,
        discipline_record_notes: input.disciplineRecordNotes,
        current_position: input.currentPosition,
        time_in_grade: input.timeInGrade,
        service_history_summary: input.serviceHistorySummary,
        commendations_summary: input.commendationsSummary,
        promotion_reason: input.promotionReason,
        duty_performance_history: input.dutyPerformanceHistory,
        post_transfer_achievements: input.postTransferAchievements,
        future_service_plan: input.futureServicePlan,
        evidence_links: input.evidenceLinks,
        application_duration_seconds: input.applicationDurationSeconds,
        application_submit_attempts: input.applicationSubmitAttempts,
        application_paste_block_count: input.applicationPasteBlockCount,
        application_tab_switch_count: input.applicationTabSwitchCount,
        application_integrity_events: input.applicationIntegrityEvents,
        status: 'STAGE1_SUBMITTED',
        submitted_at: now,
      })
      .eq('id', applicationId)
      .eq('status', 'WHITELISTED')
      .select('*')
      .single();

    if (error) {
      if (error.code === 'PGRST116') throw new Error('이미 제출되었거나 신청 상태가 변경되었습니다. 새로고침하세요.');
      throw new Error(error.message);
    }

    await this.appendAuditLog({
      actorId: user.id.startsWith('demo-') ? null : user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'application',
      targetId: applicationId,
      action: 'STAGE1_SUBMITTED',
      summary: `${existing.documentNumber} 1차 진급 신청서 제출 완료`,
      beforeData: { status: existing.status },
      afterData: { status: 'STAGE1_SUBMITTED', submittedAt: now },
    });

    return mapApplication(data);
  }

  async saveCommanderOpinion(
    user: UserProfile,
    applicationId: string,
    input: CommanderOpinionInput
  ): Promise<PromotionApplication> {
    const existing = await this.getApplicationById(applicationId);
    if (!existing) throw new Error('신청서를 찾을 수 없습니다.');

    const nextStatus =
      existing.status === 'STAGE1_SUBMITTED' ? 'STAGE1_REVIEWING' : existing.status;

    const refreshedAiDraft = existing.stage1AiDraft
      ? {
          ...existing.stage1AiDraft,
          suggestedScores: {
            ...existing.stage1AiDraft.suggestedScores,
            commanderOpinion: input.commanderOpinionScore,
          },
          suggestedTotal:
            existing.stage1AiDraft.suggestedScores.discipline +
            existing.stage1AiDraft.suggestedScores.reason +
            existing.stage1AiDraft.suggestedScores.dutyHistory +
            existing.stage1AiDraft.suggestedScores.achievements +
            input.commanderOpinionScore,
          rationale: {
            ...existing.stage1AiDraft.rationale,
            commanderOpinion: `지휘관 ${user.displayName}이 입력한 ${input.commanderOpinionScore}/10점을 반영했습니다. AI가 독립 채점한 점수가 아닙니다.`,
          },
          reviewFlags: (existing.stage1AiDraft.reviewFlags ?? []).filter((flag) => !flag.includes('지휘관 종합 의견 점수')),
          overallSummary: existing.stage1AiDraft.overallSummary.replace(
            '지휘관 종합 의견 점수가 미입력 상태입니다.',
            `지휘관 종합 의견은 담당 지휘관이 입력한 ${input.commanderOpinionScore}/10점을 반영했습니다.`,
          ),
        }
      : null;

    const { data, error } = await this.supabase
      .from('promotion_applications')
      .update({
        commander_opinion_text: input.commanderOpinionText,
        commander_opinion_score: input.commanderOpinionScore,
        commander_actor_id: user.id.startsWith('demo-') ? null : user.id,
        commander_actor_name: user.displayName,
        commander_actor_role: user.role,
        commander_updated_at: new Date().toISOString(),
        status: nextStatus,
        ...(refreshedAiDraft ? { stage1_ai_draft: refreshedAiDraft } : {}),
      })
      .eq('id', applicationId)
      .eq('status', existing.status)
      .select('*')
      .single();

    if (error) {
      if (error.code === 'PGRST116') throw new Error('다른 심의관이 먼저 1차 평가를 저장했습니다. 최신 내용을 새로고침하세요.');
      throw new Error(error.message);
    }
    const updated = mapApplication(data);

    await this.appendAuditLog({
      actorId: user.id.startsWith('demo-') ? null : user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'application',
      targetId: applicationId,
      action: 'COMMANDER_OPINION_SAVED',
      summary: `${existing.documentNumber} 지휘관 종합 의견 저장 (${input.commanderOpinionScore}/10점)`,
      beforeData: { commanderOpinionScore: existing.commanderOpinionScore },
      afterData: {
        commanderOpinionScore: updated.commanderOpinionScore,
        stage1Total: updated.stage1Total,
      },
    });

    return updated;
  }

  async saveStage1AiDraft(
    user: UserProfile,
    applicationId: string,
    draft: Stage1AiDraft
  ): Promise<PromotionApplication> {
    const { data, error } = await this.supabase
      .from('promotion_applications')
      .update({
        stage1_ai_draft: draft,
        score_discipline: draft.suggestedScores.discipline,
        score_reason: draft.suggestedScores.reason,
        score_duty_history: draft.suggestedScores.dutyHistory,
        score_achievements: draft.suggestedScores.achievements,
        commander_opinion_score: draft.suggestedScores.commanderOpinion,
        stage1_reviewer_comment: draft.overallSummary,
        stage1_evaluated_by: null,
        stage1_evaluated_by_name: 'AI 자동 심사관',
        stage1_evaluated_at: draft.generatedAt,
        status: 'STAGE1_REVIEWING',
      })
      .eq('id', applicationId)
      .in('status', ['STAGE1_SUBMITTED', 'STAGE1_REVIEWING'])
      .select('*')
      .single();

    if (error) {
      if (error.code === 'PGRST116') throw new Error('1차 심사 상태가 변경되어 AI 평가 결과를 저장하지 못했습니다.');
      throw new Error(error.message);
    }

    await this.appendAuditLog({
      actorId: null,
      actorName: 'AI 자동 심사관',
      actorRole: 'personnel_review_officer',
      targetType: 'application',
      targetId: applicationId,
      action: 'STAGE1_AI_EVALUATION_COMPLETED',
      summary: `1차 AI 정식 평가 완료 (${draft.suggestedTotal}/50점, 인가 대기)`,
      beforeData: null,
      afterData: { suggestedTotal: draft.suggestedTotal, provider: draft.provider, promptVersion: draft.promptVersion, confidence: draft.confidence },
    });

    return mapApplication(data);
  }

  async approveStage1AiEvaluation(
    user: UserProfile,
    applicationId: string,
    authorize: boolean,
    comment: string
  ): Promise<PromotionApplication> {
    const existing = await this.getApplicationById(applicationId);
    if (!existing || !['STAGE1_REVIEWING', 'STAGE1_SUBMITTED'].includes(existing.status) || !existing.stage1AiDraft) {
      throw new Error('AI 1차 평가가 완료되어 인가 대기 중인 신청서만 처리할 수 있습니다.');
    }
    const disciplineMissing = !existing.disciplineRecordNotes.trim();
    const previousDiscipline = Number(existing.stage1AiDraft.suggestedScores.discipline ?? 0);
    const adjustedDraft = disciplineMissing
      ? {
          ...existing.stage1AiDraft,
          suggestedScores: { ...existing.stage1AiDraft.suggestedScores, discipline: 5 },
          suggestedTotal: Number((existing.stage1AiDraft.suggestedTotal + 5 - previousDiscipline).toFixed(1)),
          disciplineReviewHold: false,
          rationale: {
            ...existing.stage1AiDraft.rationale,
            discipline: '징계 사항이 기재되지 않아 별도 감점 없이 5점 만점을 부여했습니다. 미기재 자체를 징계 사실로 보지 않습니다.',
          },
          reviewFlags: (existing.stage1AiDraft.reviewFlags ?? []).filter((flag) => !flag.includes('징계 기록 미입력')),
        }
      : existing.stage1AiDraft;
    const finalStage1Total = Number((adjustedDraft.suggestedTotal ?? existing.stage1Total).toFixed(1));
    // AI 불합격 권고도 사람의 결재 전에는 탈락으로 확정하지 않습니다.
    // 판정 반려는 신청서를 심의 진행 상태에 남겨 재평가할 수 있게 합니다.
    const nextStatus = authorize
      ? (finalStage1Total >= STAGE1_PASS_CUTOFF ? 'STAGE2_INTERVIEW_PENDING' : 'STAGE1_FAILED')
      : 'STAGE1_REVIEWING';
    const { data, error } = await this.supabase
      .from('promotion_applications')
      .update({
        status: nextStatus,
        stage1_ai_draft: adjustedDraft,
        ...(disciplineMissing ? { score_discipline: 5 } : {}),
      })
      .eq('id', applicationId)
      .eq('status', existing.status)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    await this.appendAuditLog({
      actorId: user.id.startsWith('demo-') ? null : user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'application',
      targetId: applicationId,
      action: authorize ? 'STAGE1_AI_RESULT_AUTHORIZED' : 'STAGE1_AI_RESULT_REJECTED',
      summary: `${existing.documentNumber} AI 1차 평가 ${authorize ? '인가' : '반려'} (${finalStage1Total}/50점): ${comment}`,
      beforeData: { status: existing.status },
      afterData: { status: nextStatus, aiScore: existing.stage1Total, authorizationComment: comment },
    });
    return mapApplication(data);
  }

  async saveStage1Score(
    user: UserProfile,
    applicationId: string,
    input: Stage1ScoreInput
  ): Promise<{ application: PromotionApplication; nextStatus: PromotionStatus }> {
    const existing = await this.getApplicationById(applicationId);
    if (!existing) throw new Error('신청서를 찾을 수 없습니다.');

    const computedTotal = Number(
      (
        input.scoreDiscipline +
        input.scoreReason +
        input.scoreDutyHistory +
        input.scoreAchievements +
        input.scoreCommanderOpinion
      ).toFixed(1)
    );

    import type { SupabaseClient } from '@supabase/supabase-js';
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
import { STAGE1_PASS_CUTOFF, STAGE2_PASS_CUTOFF } from '@/lib/constants';
import type {
  CommanderOpinionInput,
  CreateWhitelistInput,
  PromotionRepository,
  Stage1ScoreInput,
  SubmitApplicationInput,
} from '@/lib/repository/types';

/* eslint-disable @typescript-eslint/no-explicit-any */
function mapWhitelist(row: any): PromotionWhitelist {
  return {
    id: row.id,
    cycleName: row.cycle_name,
    robloxNickname: row.roblox_nickname,
    discordUsername: row.discord_username,
    discordId: row.discord_id,
    currentRank: row.current_rank,
    targetRank: row.target_rank,
    unitName: row.unit_name,
    isActive: row.is_active,
    registeredBy: row.registered_by ?? '',
    registeredByName: row.registered_by_name,
    notes: row.notes ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    applicationId: row.promotion_applications?.[0]?.id,
    applicationStatus: row.promotion_applications?.[0]?.status,
  };
}

function mapApplication(row: any): PromotionApplication {
  const rawStage1Draft = row.stage1_ai_draft ?? null;
  const disciplineMissing = !(row.discipline_record_notes ?? '').trim();
  const previousDiscipline = Number(rawStage1Draft?.suggestedScores?.discipline ?? 0);
  const stage1AiDraft = rawStage1Draft && disciplineMissing && previousDiscipline < 5
    ? {
        ...rawStage1Draft,
        suggestedScores: { ...rawStage1Draft.suggestedScores, discipline: 5 },
        suggestedTotal: Number((Number(rawStage1Draft.suggestedTotal ?? 0) + 5 - previousDiscipline).toFixed(1)),
        disciplineReviewHold: false,
        rationale: {
          ...rawStage1Draft.rationale,
          discipline: '징계 사항이 기재되지 않아 별도 감점 없이 5점 만점을 부여했습니다. 미기재 자체를 징계 사실로 보지 않습니다.',
        },
        reviewFlags: (rawStage1Draft.reviewFlags ?? []).filter((flag: string) => !flag.includes('징계 기록 미입력')),
      }
    : rawStage1Draft;
  return {
    id: row.id,
    documentNumber: row.document_number,
    whitelistId: row.whitelist_id,
    cycleName: row.cycle_name,
    status: row.status,
    robloxNickname: row.roblox_nickname,
    discordUsername: row.discord_username,
    discordId: row.discord_id,
    serviceNumber: row.service_number ?? '',
    enlistmentDate: row.enlistment_date ?? '',
    currentRank: row.current_rank,
    targetRank: row.target_rank,
    unitName: row.unit_name,
    currentPosition: row.current_position ?? '',
    timeInGrade: row.time_in_grade ?? '',
    serviceHistorySummary: row.service_history_summary ?? '',
    commendationsSummary: row.commendations_summary ?? '',
    promotionReason: row.promotion_reason ?? '',
    dutyPerformanceHistory: row.duty_performance_history ?? '',
    postTransferAchievements: row.post_transfer_achievements ?? '',
    futureServicePlan: row.future_service_plan ?? '',
    evidenceLinks: Array.isArray(row.evidence_links) ? row.evidence_links : [],
    submittedAt: row.submitted_at,
    applicationDurationSeconds: Number(row.application_duration_seconds ?? 0),
    applicationSubmitAttempts: Number(row.application_submit_attempts ?? 0),
    applicationPasteBlockCount: Number(row.application_paste_block_count ?? 0),
    applicationTabSwitchCount: Number(row.application_tab_switch_count ?? 0),
    applicationIntegrityEvents: Array.isArray(row.application_integrity_events) ? row.application_integrity_events : [],
    commanderOpinionText: row.commander_opinion_text ?? '',
    commanderOpinionScore:
      row.commander_opinion_score !== null ? Number(row.commander_opinion_score) : null,
    commanderActorName: row.commander_actor_name,
    commanderActorRole: row.commander_actor_role,
    commanderUpdatedAt: row.commander_updated_at,
    disciplineRecordNotes: row.discipline_record_notes ?? '',
    scoreDiscipline: disciplineMissing && stage1AiDraft ? 5 : row.score_discipline !== null ? Number(row.score_discipline) : null,
    scoreReason: row.score_reason !== null ? Number(row.score_reason) : null,
    scoreDutyHistory: row.score_duty_history !== null ? Number(row.score_duty_history) : null,
    scoreAchievements: row.score_achievements !== null ? Number(row.score_achievements) : null,
    stage1Total: Number(disciplineMissing && stage1AiDraft ? stage1AiDraft.suggestedTotal : (row.stage1_total || stage1AiDraft?.suggestedTotal || 0)),
    stage1ReviewerComment: row.stage1_reviewer_comment ?? '',
    stage1AiDraft,
    stage1EvaluatedByName: row.stage1_evaluated_by_name,
    stage1EvaluatedAt: row.stage1_evaluated_at,
    stage2FinalScore: row.stage2_final_score !== null ? Number(row.stage2_final_score) : null,
    stage2ReviewerComment: row.stage2_reviewer_comment ?? '',
    stage2FinalizedByName: row.stage2_finalized_by_name,
    stage2FinalizedAt: row.stage2_finalized_at,
    finalDecision: row.final_decision,
    finalDecisionComment: row.final_decision_comment ?? '',
    finalDecidedByName: row.final_decided_by_name,
    finalDecidedByRole: row.final_decided_by_role,
    finalDecidedAt: row.final_decided_at,
    approvalSerial: row.approval_serial,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapMessage(row: any): InterviewMessage {
  return {
    id: row.id,
    sessionId: row.session_id,
    questionIndex: row.question_index,
    sender: row.sender,
    messageType: row.message_type,
    content: row.content,
    elapsedSeconds: row.elapsed_seconds,
    createdAt: row.created_at,
  };
}

function mapSession(row: any, messages: InterviewMessage[]): InterviewSession {
  return {
    id: row.id,
    applicationId: row.application_id,
    status: row.status,
    currentQuestionIndex: row.current_question_index,
    totalQuestions: row.total_questions,
    questionTimeLimitSec: row.question_time_limit_sec,
    questionsPlan: Array.isArray(row.questions_plan) ? row.questions_plan : [],
    pasteBlockCount: row.paste_block_count ?? 0,
    tabSwitchCount: row.tab_switch_count ?? 0,
    integrityEvents: Array.isArray(row.integrity_events) ? row.integrity_events : [],
    aiDraftScore: row.ai_draft_score !== null ? Number(row.ai_draft_score) : null,
    aiDraftBreakdown: row.ai_draft_breakdown ?? null,
    aiDraftSummary: row.ai_draft_summary ?? null,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    messages,
  };
}

function mapAuditLog(row: any): AuditLog {
  return {
    id: row.id,
    actorId: row.actor_id,
    actorName: row.actor_name,
    actorRole: row.actor_role,
    targetType: row.target_type,
    targetId: row.target_id,
    action: row.action,
    summary: row.summary,
    beforeData: row.before_data,
    afterData: row.after_data,
    createdAt: row.created_at,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export class SupabasePromotionRepository implements PromotionRepository {
  readonly mode = 'supabase' as const;
  private readonly supabase: SupabaseClient;

  constructor(supabase: SupabaseClient) {
    this.supabase = supabase;
  }

  async listWhitelists(user: UserProfile): Promise<PromotionWhitelist[]> {
    let query = this.supabase
      .from('promotion_whitelists')
      .select('*, promotion_applications(id, status)')
      .order('created_at', { ascending: false });

    if (user.role === 'commander' || user.role === 'chief_of_staff') {
      query = query.eq('unit_name', user.unitName);
    } else if (user.role === 'applicant') {
      query = query.eq('discord_id', user.discordId ?? '');
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []).map(mapWhitelist);
  }

  async createWhitelist(
    user: UserProfile,
    input: CreateWhitelistInput
  ): Promise<{ whitelist: PromotionWhitelist; application: PromotionApplication }> {
    const { data: generatedCycle, error: sequenceError } = await this.supabase.rpc('next_whitelist_cycle_name', {
      p_unit_name: input.unitName,
    });
    if (sequenceError || typeof generatedCycle !== 'string') {
      throw new Error(sequenceError?.message ?? '부대별 심의 관리번호 발급에 실패했습니다.');
    }
    const cycleName = generatedCycle;

    const { data: wlRow, error: wlErr } = await this.supabase
      .from('promotion_whitelists')
      .insert({
        cycle_name: cycleName,
        roblox_nickname: input.robloxNickname,
        discord_username: input.discordUsername,
        discord_id: input.discordId,
        current_rank: input.currentRank,
        target_rank: input.targetRank,
        unit_name: input.unitName,
        registered_by: user.id.startsWith('demo-') ? null : user.id,
        registered_by_name: user.displayName,
        notes: input.notes,
      })
      .select('*')
      .single();

    if (wlErr) throw new Error(wlErr.message);

    const docNum = `ROKA-HR-${new Date().getFullYear()}-${String(
      Math.floor(100 + Math.random() * 900)
    )}`;

    const { data: appRow, error: appErr } = await this.supabase
      .from('promotion_applications')
      .insert({
        document_number: docNum,
        whitelist_id: wlRow.id,
        cycle_name: cycleName,
        status: 'WHITELISTED',
        roblox_nickname: input.robloxNickname,
        discord_username: input.discordUsername,
        discord_id: input.discordId,
        current_rank: input.currentRank,
        target_rank: input.targetRank,
        unit_name: input.unitName,
        commander_opinion_text: input.notes,
      })
      .select('*')
      .single();

    if (appErr) throw new Error(appErr.message);

    await this.appendAuditLog({
      actorId: user.id.startsWith('demo-') ? null : user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'whitelist',
      targetId: wlRow.id,
      action: 'WHITELIST_REGISTERED',
      summary: `${input.robloxNickname} (${input.currentRank}→${input.targetRank}, ${input.unitName}) 화이트리스트 등록 · ${cycleName}`,
      beforeData: null,
      afterData: { documentNumber: docNum, discordId: input.discordId, cycleName },
    });

    const whitelist = mapWhitelist(wlRow);
    whitelist.applicationId = appRow.id;
    whitelist.applicationStatus = appRow.status;

    return { whitelist, application: mapApplication(appRow) };
  }

  async listApplications(user: UserProfile): Promise<PromotionApplication[]> {
    // 육군연락망은 화이트리스트 관리 역할이며 개인 진급 심의철 전체 열람 권한은 없습니다.
    if (user.role === 'liaison') return [];

    let query = this.supabase
      .from('promotion_applications')
      .select('*')
      .order('updated_at', { ascending: false })
      .limit(200);

    if (user.role === 'commander' || user.role === 'chief_of_staff') {
      query = query.eq('unit_name', user.unitName);
    } else if (user.role === 'applicant') {
      query = query.eq('discord_id', user.discordId ?? '');
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []).map(mapApplication);
  }

  async getApplicationById(id: string): Promise<PromotionApplication | null> {
    const { data, error } = await this.supabase
      .from('promotion_applications')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw new Error(error.message);
    return data ? mapApplication(data) : null;
  }

  async submitApplication(
    user: UserProfile,
    applicationId: string,
    input: SubmitApplicationInput
  ): Promise<PromotionApplication> {
    const existing = await this.getApplicationById(applicationId);
    if (!existing) throw new Error('신청서를 찾을 수 없습니다.');

    const now = new Date().toISOString();
    const { data, error } = await this.supabase
      .from('promotion_applications')
      .update({
        service_number: '',
        enlistment_date: input.enlistmentDate,
        discipline_record_notes: input.disciplineRecordNotes,
        current_position: input.currentPosition,
        time_in_grade: input.timeInGrade,
        service_history_summary: input.serviceHistorySummary,
        commendations_summary: input.commendationsSummary,
        promotion_reason: input.promotionReason,
        duty_performance_history: input.dutyPerformanceHistory,
        post_transfer_achievements: input.postTransferAchievements,
        future_service_plan: input.futureServicePlan,
        evidence_links: input.evidenceLinks,
        application_duration_seconds: input.applicationDurationSeconds,
        application_submit_attempts: input.applicationSubmitAttempts,
        application_paste_block_count: input.applicationPasteBlockCount,
        application_tab_switch_count: input.applicationTabSwitchCount,
        application_integrity_events: input.applicationIntegrityEvents,
        status: 'STAGE1_SUBMITTED',
        submitted_at: now,
      })
      .eq('id', applicationId)
      .eq('status', 'WHITELISTED')
      .select('*')
      .single();

    if (error) {
      if (error.code === 'PGRST116') throw new Error('이미 제출되었거나 신청 상태가 변경되었습니다. 새로고침하세요.');
      throw new Error(error.message);
    }

    await this.appendAuditLog({
      actorId: user.id.startsWith('demo-') ? null : user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'application',
      targetId: applicationId,
      action: 'STAGE1_SUBMITTED',
      summary: `${existing.documentNumber} 1차 진급 신청서 제출 완료`,
      beforeData: { status: existing.status },
      afterData: { status: 'STAGE1_SUBMITTED', submittedAt: now },
    });

    return mapApplication(data);
  }

  async saveCommanderOpinion(
    user: UserProfile,
    applicationId: string,
    input: CommanderOpinionInput
  ): Promise<PromotionApplication> {
    const existing = await this.getApplicationById(applicationId);
    if (!existing) throw new Error('신청서를 찾을 수 없습니다.');

    const nextStatus =
      existing.status === 'STAGE1_SUBMITTED' ? 'STAGE1_REVIEWING' : existing.status;

    const refreshedAiDraft = existing.stage1AiDraft
      ? {
          ...existing.stage1AiDraft,
          suggestedScores: {
            ...existing.stage1AiDraft.suggestedScores,
            commanderOpinion: input.commanderOpinionScore,
          },
          suggestedTotal:
            existing.stage1AiDraft.suggestedScores.discipline +
            existing.stage1AiDraft.suggestedScores.reason +
            existing.stage1AiDraft.suggestedScores.dutyHistory +
            existing.stage1AiDraft.suggestedScores.achievements +
            input.commanderOpinionScore,
          rationale: {
            ...existing.stage1AiDraft.rationale,
            commanderOpinion: `지휘관 ${user.displayName}이 입력한 ${input.commanderOpinionScore}/10점을 반영했습니다. AI가 독립 채점한 점수가 아닙니다.`,
          },
          reviewFlags: (existing.stage1AiDraft.reviewFlags ?? []).filter((flag) => !flag.includes('지휘관 종합 의견 점수')),
          overallSummary: existing.stage1AiDraft.overallSummary.replace(
            '지휘관 종합 의견 점수가 미입력 상태입니다.',
            `지휘관 종합 의견은 담당 지휘관이 입력한 ${input.commanderOpinionScore}/10점을 반영했습니다.`,
          ),
        }
      : null;

    const { data, error } = await this.supabase
      .from('promotion_applications')
      .update({
        commander_opinion_text: input.commanderOpinionText,
        commander_opinion_score: input.commanderOpinionScore,
        commander_actor_id: user.id.startsWith('demo-') ? null : user.id,
        commander_actor_name: user.displayName,
        commander_actor_role: user.role,
        commander_updated_at: new Date().toISOString(),
        status: nextStatus,
        ...(refreshedAiDraft ? { stage1_ai_draft: refreshedAiDraft } : {}),
      })
      .eq('id', applicationId)
      .eq('status', existing.status)
      .select('*')
      .single();

    if (error) {
      if (error.code === 'PGRST116') throw new Error('다른 심의관이 먼저 1차 평가를 저장했습니다. 최신 내용을 새로고침하세요.');
      throw new Error(error.message);
    }
    const updated = mapApplication(data);

    await this.appendAuditLog({
      actorId: user.id.startsWith('demo-') ? null : user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'application',
      targetId: applicationId,
      action: 'COMMANDER_OPINION_SAVED',
      summary: `${existing.documentNumber} 지휘관 종합 의견 저장 (${input.commanderOpinionScore}/10점)`,
      beforeData: { commanderOpinionScore: existing.commanderOpinionScore },
      afterData: {
        commanderOpinionScore: updated.commanderOpinionScore,
        stage1Total: updated.stage1Total,
      },
    });

    return updated;
  }

  async saveStage1AiDraft(
    user: UserProfile,
    applicationId: string,
    draft: Stage1AiDraft
  ): Promise<PromotionApplication> {
    const { data, error } = await this.supabase
      .from('promotion_applications')
      .update({
        stage1_ai_draft: draft,
        score_discipline: draft.suggestedScores.discipline,
        score_reason: draft.suggestedScores.reason,
        score_duty_history: draft.suggestedScores.dutyHistory,
        score_achievements: draft.suggestedScores.achievements,
        commander_opinion_score: draft.suggestedScores.commanderOpinion,
        stage1_reviewer_comment: draft.overallSummary,
        stage1_evaluated_by: null,
        stage1_evaluated_by_name: 'AI 자동 심사관',
        stage1_evaluated_at: draft.generatedAt,
        status: 'STAGE1_REVIEWING',
      })
      .eq('id', applicationId)
      .in('status', ['STAGE1_SUBMITTED', 'STAGE1_REVIEWING'])
      .select('*')
      .single();

    if (error) {
      if (error.code === 'PGRST116') throw new Error('1차 심사 상태가 변경되어 AI 평가 결과를 저장하지 못했습니다.');
      throw new Error(error.message);
    }

    await this.appendAuditLog({
      actorId: null,
      actorName: 'AI 자동 심사관',
      actorRole: 'personnel_review_officer',
      targetType: 'application',
      targetId: applicationId,
      action: 'STAGE1_AI_EVALUATION_COMPLETED',
      summary: `1차 AI 정식 평가 완료 (${draft.suggestedTotal}/50점, 인가 대기)`,
      beforeData: null,
      afterData: { suggestedTotal: draft.suggestedTotal, provider: draft.provider, promptVersion: draft.promptVersion, confidence: draft.confidence },
    });

    return mapApplication(data);
  }

  async approveStage1AiEvaluation(
    user: UserProfile,
    applicationId: string,
    authorize: boolean,
    comment: string
  ): Promise<PromotionApplication> {
    const existing = await this.getApplicationById(applicationId);
    if (!existing || !['STAGE1_REVIEWING', 'STAGE1_SUBMITTED'].includes(existing.status) || !existing.stage1AiDraft) {
      throw new Error('AI 1차 평가가 완료되어 인가 대기 중인 신청서만 처리할 수 있습니다.');
    }
    const disciplineMissing = !existing.disciplineRecordNotes.trim();
    const previousDiscipline = Number(existing.stage1AiDraft.suggestedScores.discipline ?? 0);
    const adjustedDraft = disciplineMissing
      ? {
          ...existing.stage1AiDraft,
          suggestedScores: { ...existing.stage1AiDraft.suggestedScores, discipline: 5 },
          suggestedTotal: Number((existing.stage1AiDraft.suggestedTotal + 5 - previousDiscipline).toFixed(1)),
          disciplineReviewHold: false,
          rationale: {
            ...existing.stage1AiDraft.rationale,
            discipline: '징계 사항이 기재되지 않아 별도 감점 없이 5점 만점을 부여했습니다. 미기재 자체를 징계 사실로 보지 않습니다.',
          },
          reviewFlags: (existing.stage1AiDraft.reviewFlags ?? []).filter((flag) => !flag.includes('징계 기록 미입력')),
        }
      : existing.stage1AiDraft;
    const finalStage1Total = Number((adjustedDraft.suggestedTotal ?? existing.stage1Total).toFixed(1));
    // AI 불합격 권고도 사람의 결재 전에는 탈락으로 확정하지 않습니다.
    // 판정 반려는 신청서를 심의 진행 상태에 남겨 재평가할 수 있게 합니다.
    const nextStatus = authorize
      ? (finalStage1Total >= STAGE1_PASS_CUTOFF ? 'STAGE2_INTERVIEW_PENDING' : 'STAGE1_FAILED')
      : 'STAGE1_REVIEWING';
    const { data, error } = await this.supabase
      .from('promotion_applications')
      .update({
        status: nextStatus,
        stage1_ai_draft: adjustedDraft,
        ...(disciplineMissing ? { score_discipline: 5 } : {}),
      })
      .eq('id', applicationId)
      .eq('status', existing.status)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    await this.appendAuditLog({
      actorId: user.id.startsWith('demo-') ? null : user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'application',
      targetId: applicationId,
      action: authorize ? 'STAGE1_AI_RESULT_AUTHORIZED' : 'STAGE1_AI_RESULT_REJECTED',
      summary: `${existing.documentNumber} AI 1차 평가 ${authorize ? '인가' : '반려'} (${finalStage1Total}/50점): ${comment}`,
      beforeData: { status: existing.status },
      afterData: { status: nextStatus, aiScore: existing.stage1Total, authorizationComment: comment },
    });
    return mapApplication(data);
  }

  async saveStage1Score(
    user: UserProfile,
    applicationId: string,
    input: Stage1ScoreInput
  ): Promise<{ application: PromotionApplication; nextStatus: PromotionStatus }> {
    const existing = await this.getApplicationById(applicationId);
    if (!existing) throw new Error('신청서를 찾을 수 없습니다.');

    const computedTotal = Number(
      (
        input.scoreDiscipline +
        input.scoreReason +
        input.scoreDutyHistory +
        input.scoreAchievements +
        input.scoreCommanderOpinion
      ).toFixed(1)
    );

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
    const isCorrection = postStage1Statuses.includes(existing.status);
    const nextStatus: PromotionStatus = isCorrection
      ? existing.status === 'STAGE1_FAILED' && computedTotal >= STAGE1_PASS_CUTOFF
        ? 'STAGE2_INTERVIEW_PENDING'
        : existing.status
      : input.finalizeStage1
        ? computedTotal >= STAGE1_PASS_CUTOFF
          ? 'STAGE2_INTERVIEW_PENDING'
          : 'STAGE1_FAILED'
        : 'STAGE1_REVIEWING';
    const now = new Date().toISOString();
    const correctedAiDraft = existing.stage1AiDraft
      ? {
          ...existing.stage1AiDraft,
          suggestedScores: {
            ...existing.stage1AiDraft.suggestedScores,
            discipline: input.scoreDiscipline,
            reason: input.scoreReason,
            dutyHistory: input.scoreDutyHistory,
            achievements: input.scoreAchievements,
            commanderOpinion: input.scoreCommanderOpinion,
          },
          suggestedTotal: computedTotal,
          reviewFlags: [
            ...(existing.stage1AiDraft.reviewFlags ?? []),
            `심의관 점수 정정 기록: ${input.stage1ReviewerComment}`,
          ],
        }
      : null;

    const { data, error } = await this.supabase
      .from('promotion_applications')
      .update({
        discipline_record_notes: input.disciplineRecordNotes,
        score_discipline: input.scoreDiscipline,
        score_reason: input.scoreReason,
        score_duty_history: input.scoreDutyHistory,
        score_achievements: input.scoreAchievements,
        commander_opinion_score: input.scoreCommanderOpinion,
        ...(isCorrection && correctedAiDraft ? { stage1_ai_draft: correctedAiDraft } : {}),
        stage1_reviewer_comment: input.stage1ReviewerComment,
        ...(isCorrection ? {} : {
          stage1_evaluated_by: user.id.startsWith('demo-') ? null : user.id,
          stage1_evaluated_by_name: user.displayName,
          stage1_evaluated_at: now,
        }),
        status: nextStatus,
      })
      .eq('id', applicationId)
      .eq('status', existing.status)
      .select('*')
      .single();

    if (error) {
      if (error.code === 'PGRST116') throw new Error('신청 상태가 변경되었습니다. 새로고침 후 다시 시도하세요.');
      throw new Error(error.message);
    }
    const updated = mapApplication(data);

    await this.appendAuditLog({
      actorId: user.id.startsWith('demo-') ? null : user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'application',
      targetId: applicationId,
      action: isCorrection ? 'STAGE1_SCORE_CORRECTED' : input.finalizeStage1 ? 'STAGE1_EVALUATION_FINALIZED' : 'STAGE1_SCORE_SAVED',
      summary: `${existing.documentNumber} ${isCorrection ? '1차 AI 평가 점수 정정' : '1차 평가 저장'} (${updated.stage1Total}/50점 · 변경 후 상태: ${nextStatus})`,
      beforeData: {
        status: existing.status,
        disciplineRecordNotes: existing.disciplineRecordNotes,
        scoreDiscipline: existing.scoreDiscipline,
        scoreReason: existing.scoreReason,
        scoreDutyHistory: existing.scoreDutyHistory,
        scoreAchievements: existing.scoreAchievements,
        commanderOpinionScore: existing.commanderOpinionScore,
        stage1Total: existing.stage1Total,
        stage1ReviewerComment: existing.stage1ReviewerComment,
        stage1AiDraft: existing.stage1AiDraft,
      },
      afterData: {
        status: updated.status,
        disciplineRecordNotes: updated.disciplineRecordNotes,
        scoreDiscipline: updated.scoreDiscipline,
        scoreReason: updated.scoreReason,
        scoreDutyHistory: updated.scoreDutyHistory,
        scoreAchievements: updated.scoreAchievements,
        commanderOpinionScore: updated.commanderOpinionScore,
        stage1Total: updated.stage1Total,
        stage1ReviewerComment: updated.stage1ReviewerComment,
        stage1AiDraft: correctedAiDraft,
      },
    });

    return { application: updated, nextStatus };
  }

  async getInterviewSessionByApplicationId(
    applicationId: string
  ): Promise<InterviewSession | null> {
    const { data: sessionRow, error } = await this.supabase
      .from('interview_sessions')
      .select('*')
      .eq('application_id', applicationId)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!sessionRow) return null;

    const { data: msgRows } = await this.supabase
      .from('interview_messages')
      .select('*')
      .eq('session_id', sessionRow.id)
      .order('created_at', { ascending: true });

    return mapSession(sessionRow, (msgRows ?? []).map(mapMessage));
  }

  async startOrResumeInterviewSession(
    user: UserProfile,
    applicationId: string,
    questionsPlan: InterviewQuestionItem[]
  ): Promise<InterviewSession> {
    const existing = await this.getInterviewSessionByApplicationId(applicationId);
    if (existing) return existing;

    const now = new Date().toISOString();
    const { data: sessionRow, error } = await this.supabase
      .from('interview_sessions')
      .insert({
        application_id: applicationId,
        status: 'IN_PROGRESS',
        current_question_index: 0,
        total_questions: questionsPlan.length,
        question_time_limit_sec: questionsPlan[0]?.timeLimitSec ?? 150,
        questions_plan: questionsPlan,
        started_at: now,
      })
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') {
        const racedSession = await this.getInterviewSessionByApplicationId(applicationId);
        if (racedSession) return racedSession;
      }
      throw new Error(error.message);
    }

    const { data: appUpdated, error: appUpdateError } = await this.supabase
      .from('promotion_applications')
      .update({ status: 'STAGE2_INTERVIEW_IN_PROGRESS' })
      .eq('id', applicationId)
      .eq('status', 'STAGE2_INTERVIEW_PENDING')
      .select('id')
      .maybeSingle();

    if (appUpdateError || !appUpdated) {
      await this.supabase.from('interview_sessions').delete().eq('id', sessionRow.id);
      throw new Error(appUpdateError?.message ?? '신청서 상태가 변경되어 면접을 시작하지 못했습니다. 새로고침하세요.');
    }

    const { error: messageError } = await this.supabase.from('interview_messages').insert([
      {
        session_id: sessionRow.id,
        question_index: 0,
        sender: 'system',
        message_type: 'system',
        content: '육군인사참모부 2차 웹 AI 구술 면접을 시작합니다. 붙여넣기(Ctrl+V) 및 탭/창 이탈은 참고 기록으로 남으며, 해당 기록만으로 자동 감점하지 않습니다.',
      },
      {
        session_id: sessionRow.id,
        question_index: 0,
        sender: 'ai',
        message_type: 'question',
        content: questionsPlan[0].prompt,
      },
    ]);

    if (messageError) {
      await this.supabase.from('interview_sessions').delete().eq('id', sessionRow.id);
      await this.supabase.from('promotion_applications')
        .update({ status: 'STAGE2_INTERVIEW_PENDING' })
        .eq('id', applicationId)
        .eq('status', 'STAGE2_INTERVIEW_IN_PROGRESS');
      throw new Error(messageError.message);
    }

    await this.appendAuditLog({
      actorId: user.id.startsWith('demo-') ? null : user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'interview',
      targetId: applicationId,
      action: 'STAGE2_INTERVIEW_STARTED',
      summary: '2차 웹 AI 구술 면접 세션 개시',
      beforeData: { status: 'STAGE2_INTERVIEW_PENDING' },
      afterData: { status: 'STAGE2_INTERVIEW_IN_PROGRESS', sessionId: sessionRow.id },
    });

    const created = await this.getInterviewSessionByApplicationId(applicationId);
    if (!created) throw new Error('면접 세션 조회에 실패했습니다.');
    return created;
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
    const { data, error } = await this.supabase
      .from('interview_messages')
      .insert({
        session_id: params.sessionId,
        question_index: params.questionIndex,
        sender: params.sender,
        message_type: params.messageType,
        content: params.content,
        elapsed_seconds: params.elapsedSeconds,
      })
      .select('*')
      .single();

    if (error) throw new Error(error.message);

    if (typeof params.nextQuestionIndex === 'number') {
      const { data: sessionUpdated, error: sessionUpdateError } = await this.supabase
        .from('interview_sessions')
        .update({ current_question_index: params.nextQuestionIndex })
        .eq('id', params.sessionId)
        .eq('status', 'IN_PROGRESS')
        .select('id')
        .maybeSingle();
      if (sessionUpdateError || !sessionUpdated) {
        await this.supabase.from('interview_messages').delete().eq('id', data.id);
        throw new Error(sessionUpdateError?.message ?? '면접 진행 상태가 변경되어 다음 문항을 열지 못했습니다.');
      }
    }

    return mapMessage(data);
  }

  async recordIntegrityEvent(
    applicationId: string,
    event: IntegrityEvent
  ): Promise<InterviewSession> {
    const current = await this.getInterviewSessionByApplicationId(applicationId);
    if (!current) throw new Error('면접 세션을 찾을 수 없습니다.');

    if (current.integrityEvents.length >= 500) throw new Error('면접 무결성 이벤트 최대 보관 한도에 도달했습니다.');
    const updatedEvents = [...current.integrityEvents, event];
    const pasteBlockCount =
      current.pasteBlockCount + (event.type === 'PASTE_BLOCKED' ? 1 : 0);
    const tabSwitchCount =
      current.tabSwitchCount +
      (event.type === 'TAB_HIDDEN' || event.type === 'WINDOW_BLUR' ? 1 : 0);

    const { error } = await this.supabase
      .from('interview_sessions')
      .update({
        integrity_events: updatedEvents,
        paste_block_count: pasteBlockCount,
        tab_switch_count: tabSwitchCount,
      })
      .eq('id', current.id);

    if (error) throw new Error(error.message);

    return {
      ...current,
      integrityEvents: updatedEvents,
      pasteBlockCount,
      tabSwitchCount,
    };
  }

  async completeInterviewSession(params: {
    user: UserProfile;
    applicationId: string;
    aiDraftScore: number;
    aiDraftBreakdown: InterviewAiDraftBreakdown;
    aiDraftSummary: string;
  }): Promise<{ session: InterviewSession; application: PromotionApplication }> {
    const now = new Date().toISOString();
    const { data: sessionUpdated, error: sessErr } = await this.supabase
      .from('interview_sessions')
      .update({
        status: 'COMPLETED',
        ai_draft_score: params.aiDraftScore,
        ai_draft_breakdown: params.aiDraftBreakdown,
        ai_draft_summary: params.aiDraftSummary,
        completed_at: now,
      })
      .eq('application_id', params.applicationId)
      .eq('status', 'IN_PROGRESS')
      .select('id')
      .maybeSingle();

    if (sessErr || !sessionUpdated) {
      throw new Error(sessErr?.message ?? '이미 종료되었거나 진행 중이 아닌 면접입니다.');
    }

    const { data: appRow, error: appErr } = await this.supabase
      .from('promotion_applications')
      .update({
        stage2_final_score: params.aiDraftScore,
        stage2_reviewer_comment: params.aiDraftSummary,
        stage2_finalized_by: null,
        stage2_finalized_by_name: 'AI 자동 심사관',
        stage2_finalized_at: now,
        status: 'FINAL_APPROVAL_PENDING',
      })
      .eq('id', params.applicationId)
      .eq('status', 'STAGE2_INTERVIEW_IN_PROGRESS')
      .select('*')
      .maybeSingle();

    if (appErr || !appRow) {
      // Compensate the first write so the interview is not left half-completed.
      await this.supabase.from('interview_sessions')
        .update({ status: 'IN_PROGRESS', ai_draft_score: null, ai_draft_breakdown: null, ai_draft_summary: null, completed_at: null })
        .eq('id', sessionUpdated.id)
        .eq('status', 'COMPLETED');
      throw new Error(appErr?.message ?? '신청서 상태가 변경되어 면접 종료를 완료하지 못했습니다. 다시 시도하세요.');
    }

    const session = await this.getInterviewSessionByApplicationId(params.applicationId);
    if (!session) throw new Error('세션 조회 실패');

    await this.appendAuditLog({
      actorId: params.user.id.startsWith('demo-') ? null : params.user.id,
      actorName: params.user.displayName,
      actorRole: params.user.role,
      targetType: 'interview',
      targetId: params.applicationId,
      action: 'STAGE2_AI_EVALUATION_COMPLETED',
      summary: `2차 AI 정식 평가 완료 (${params.aiDraftScore}/50점 → 처장·부장 최종 인가 대기)`,
      beforeData: { status: 'STAGE2_INTERVIEW_IN_PROGRESS' },
      afterData: { status: 'FINAL_APPROVAL_PENDING', aiFinalScore: params.aiDraftScore, aiRecommendation: params.aiDraftScore >= 40 ? 'PASS_RECOMMENDED' : 'FAIL_RECOMMENDED' },
    });

    return { session, application: mapApplication(appRow) };
  }

  async finalizeStage2Score(
    user: UserProfile,
    applicationId: string,
    score: number,
    comment: string
  ): Promise<PromotionApplication> {
    const existing = await this.getApplicationById(applicationId);
    if (!existing) throw new Error('신청서를 찾을 수 없습니다.');

    const { data, error } = await this.supabase
      .from('promotion_applications')
      .update({
        stage2_final_score: score,
        stage2_reviewer_comment: comment,
        stage2_finalized_by: user.id.startsWith('demo-') ? null : user.id,
        stage2_finalized_by_name: user.displayName,
        stage2_finalized_at: new Date().toISOString(),
        status: score >= 40 ? 'FINAL_APPROVAL_PENDING' : 'STAGE2_FAILED',
      })
      .eq('id', applicationId)
      .eq('status', 'STAGE2_REVIEW_PENDING')
      .select('*')
      .single();

    if (error) {
      if (error.code === 'PGRST116') throw new Error('이미 다른 심의관이 2차 점수를 확정했거나 심의 대기 상태가 아닙니다.');
      throw new Error(error.message);
    }

    if (score >= 40) {
      const { data: ownerRow, error: ownerError } = await this.supabase
        .from('promotion_applications')
        .select('applicant_profile_id')
        .eq('id', applicationId)
        .maybeSingle();
      if (ownerError) throw new Error(ownerError.message);
      if (ownerRow?.applicant_profile_id) {
        const { error: accessError } = await this.supabase
          .from('profiles')
          .update({ promotion_access_enabled: false })
          .eq('id', ownerRow.applicant_profile_id);
        if (accessError) throw new Error('2차 통과 후 진급신청자 권한 회수 실패: ' + accessError.message);
      }
    }

    await this.appendAuditLog({
      actorId: user.id.startsWith('demo-') ? null : user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'interview',
      targetId: applicationId,
      action: 'STAGE2_SCORE_FINALIZED',
      summary: `${existing.documentNumber} 2차 면접 최종 점수 확정 (${score}/50점, ${score >= 40 ? '통과 및 진급신청 권한 회수' : '미통과'})`,
      beforeData: { status: existing.status, stage2FinalScore: existing.stage2FinalScore },
      afterData: { status: score >= 40 ? 'FINAL_APPROVAL_PENDING' : 'STAGE2_FAILED', stage2FinalScore: score },
    });

    return mapApplication(data);
  }

  async saveFinalDecision(
    user: UserProfile,
    applicationId: string,
    decision: 'APPROVED' | 'REJECTED',
    comment: string
  ): Promise<PromotionApplication> {
    const existing = await this.getApplicationById(applicationId);
    if (!existing) throw new Error('신청서를 찾을 수 없습니다.');

    const interview = await this.getInterviewSessionByApplicationId(applicationId);
    const stage1Score = Number(existing.stage1Total || existing.stage1AiDraft?.suggestedTotal || 0);
    const stage2Score = Number(existing.stage2FinalScore ?? interview?.aiDraftScore ?? 0);
    const totalScore = Number((stage1Score + stage2Score).toFixed(1));
    if (decision === 'APPROVED' && (
      stage1Score < STAGE1_PASS_CUTOFF ||
      stage2Score < STAGE2_PASS_CUTOFF ||
      totalScore < 70
    )) {
      throw new Error(`진급 인가 기준 미달입니다. 1차 ${stage1Score}/50점, 2차 ${stage2Score}/50점, 총점 ${totalScore}/100점입니다. 기준은 1차 ${STAGE1_PASS_CUTOFF}점, 2차 ${STAGE2_PASS_CUTOFF}점, 총점 70점입니다.`);
    }

    const approvalSerial =
      decision === 'APPROVED'
        ? `육본인사-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`
        : null;

    const { data, error } = await this.supabase
      .from('promotion_applications')
      .update({
        final_decision: decision,
        final_decision_comment: comment,
        final_decided_by: user.id.startsWith('demo-') ? null : user.id,
        final_decided_by_name: user.displayName,
        final_decided_by_role: user.role,
        final_decided_at: new Date().toISOString(),
        approval_serial: approvalSerial,
        status: decision === 'APPROVED' ? 'APPROVED' : 'REJECTED',
      })
      .eq('id', applicationId)
      .in('status', decision === 'REJECTED'
        ? ['FINAL_APPROVAL_PENDING', 'STAGE2_FAILED', 'APPROVED']
        : ['FINAL_APPROVAL_PENDING', 'STAGE2_FAILED'])
      .select('*')
      .single();

    if (error) {
      if (error.code === 'PGRST116') throw new Error('이미 다른 결재자가 처리했거나 최종 결재 대기 상태가 아닙니다.');
      throw new Error(error.message);
    }

    await this.appendAuditLog({
      actorId: user.id.startsWith('demo-') ? null : user.id,
      actorName: user.displayName,
      actorRole: user.role,
      targetType: 'final_decision',
      targetId: applicationId,
      action: decision === 'APPROVED' ? 'FINAL_APPROVED' : 'FINAL_REJECTED',
      summary: `${existing.documentNumber} 최종 ${decision === 'APPROVED' ? '인가 승인' : '반려'}`,
      beforeData: { status: existing.status },
      afterData: { status: decision, approvalSerial },
    });

    return mapApplication(data);
  }

  async listAuditLogs(limit = 100): Promise<AuditLog[]> {
    const { data, error } = await this.supabase
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw new Error(error.message);
    return (data ?? []).map(mapAuditLog);
  }

  async appendAuditLog(entry: Omit<AuditLog, 'id' | 'createdAt'>): Promise<AuditLog> {
    const { data, error } = await this.supabase
      .from('audit_logs')
      .insert({
        actor_id: entry.actorId,
        actor_name: entry.actorName,
        actor_role: entry.actorRole,
        target_type: entry.targetType,
        target_id: entry.targetId,
        action: entry.action,
        summary: entry.summary,
        before_data: entry.beforeData,
        after_data: entry.afterData,
      })
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    return mapAuditLog(data);
  }
}
