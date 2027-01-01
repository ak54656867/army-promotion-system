'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Gavel,
  Mic,
  Printer,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import type {
  InterviewSession,
  PromotionApplication,
  UserProfile,
} from '@/types/domain';
import {
  canMakeFinalDecision,
  canReviewStage1Or2,
  ROLE_LABELS,
  STAGE1_PASS_CUTOFF,
  STAGE1_RUBRIC,
  STAGE2_PASS_CUTOFF,
} from '@/lib/constants';
import { generatePersonnelReportText } from '@/lib/report/personnel-report';
import { StatusBadge } from '@/components/StatusBadge';
import { Stage1ScoreCorrection } from '@/components/Stage1ScoreCorrection';

function isSafeEvidenceUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

interface ApplicationDetailClientProps {
  user: UserProfile;
  initialApplication: PromotionApplication;
  initialInterview: InterviewSession | null;
}

export function ApplicationDetailClient({
  user,
  initialApplication,
  initialInterview,
}: ApplicationDetailClientProps) {
  const [app, setApp] = useState<PromotionApplication>(initialApplication);
  const [interview, setInterview] = useState<InterviewSession | null>(initialInterview);

  // Dynamic application routes can reuse this client component; reset the record when the applicant changes.
  useEffect(() => {
    setApp(initialApplication);
    setInterview(initialInterview);
  }, [initialApplication.id, initialInterview]);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  // 화이트리스트 부대장 종합의견의 AI 점수를 심의관이 확인·확정한다.
  const [scoreCommanderOpinion, setScoreCommanderOpinion] = useState<string>(
    app.commanderOpinionScore !== null ? String(app.commanderOpinionScore) : ''
  );

  useEffect(() => {
    setScoreCommanderOpinion(app.commanderOpinionScore !== null ? String(app.commanderOpinionScore) : '');
  }, [app.commanderOpinionScore]);

  // 1차 심의 채점 state
  const [disciplineNotes, setDisciplineNotes] = useState(app.disciplineRecordNotes);
  const [scoreDiscipline, setScoreDiscipline] = useState<string>(
    app.scoreDiscipline !== null ? String(app.scoreDiscipline) : ''
  );
  const [scoreReason, setScoreReason] = useState<string>(
    app.scoreReason !== null ? String(app.scoreReason) : ''
  );
  const [scoreDuty, setScoreDuty] = useState<string>(
    app.scoreDutyHistory !== null ? String(app.scoreDutyHistory) : ''
  );
  const [scoreAchievements, setScoreAchievements] = useState<string>(
    app.scoreAchievements !== null ? String(app.scoreAchievements) : ''
  );
  const [stage1Comment, setStage1Comment] = useState(app.stage1ReviewerComment);
  const [stage1AuthorizationComment, setStage1AuthorizationComment] = useState('');

  // AI 평가가 비동기로 도착하면 심의관 점수 입력란에 자동 반영한다.
  // 이미 저장된 심의관 점수는 덮어쓰지 않는다.
  useEffect(() => {
    const draft = app.stage1AiDraft;
    if (!draft) return;

    if (app.scoreDiscipline === null) setScoreDiscipline(String(draft.suggestedScores.discipline));
    if (app.scoreReason === null) setScoreReason(String(draft.suggestedScores.reason));
    if (app.scoreDutyHistory === null) setScoreDuty(String(draft.suggestedScores.dutyHistory));
    if (app.scoreAchievements === null) setScoreAchievements(String(draft.suggestedScores.achievements));
    if (app.commanderOpinionScore === null) setScoreCommanderOpinion(String(draft.suggestedScores.commanderOpinion));
    if (!app.stage1ReviewerComment?.trim()) setStage1Comment(draft.overallSummary.slice(0, 1800));
  }, [app.stage1AiDraft?.generatedAt]);

  // 2차 최종 점수 확정 state
  const [stage2Score, setStage2Score] = useState<string>(
    app.stage2FinalScore !== null
      ? String(app.stage2FinalScore)
      : interview?.aiDraftScore !== null && interview?.aiDraftScore !== undefined
        ? String(interview.aiDraftScore)
        : ''
  );
  const [stage2Comment, setStage2Comment] = useState(app.stage2ReviewerComment);
  const [panelScores, setPanelScores] = useState<number[]>([0, 0, 0, 0]);
  const [panelReasons, setPanelReasons] = useState<string[]>(['', '', '', '']);
  const [panelComment, setPanelComment] = useState('');
  const [panelReviews, setPanelReviews] = useState<Array<{ reviewer_id: string; reviewer_name: string; total_score: number; question_scores: Array<{ index: number; score: number; rationale: string }> }>>([]);
  const [panelFeedback, setPanelFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!interview || interview.status !== 'COMPLETED' || !canReviewStage1Or2(user.role)) return;
    let active = true;
    fetch(`/api/interviews/${app.id}/reviewer-score`)
      .then((res) => res.ok ? res.json() : null)
      .then((data) => {
        if (!active || !data) return;
        setPanelReviews(data.reviews ?? []);
        if ((data.reviews ?? []).length) {
          const average = (data.reviews as Array<{ total_score: number }>).reduce((sum, row) => sum + Number(row.total_score), 0) / data.reviews.length;
          setStage2Score(average.toFixed(1));
        }
        if (data.ownReview) {
          setPanelScores(data.ownReview.question_scores.map((item: { score: number }) => item.score));
          setPanelReasons(data.ownReview.question_scores.map((item: { rationale: string }) => item.rationale ?? ''));
          setPanelComment(data.ownReview.comment ?? '');
        }
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [app.id, interview, user.role]);

  // Start the official evaluation from the authenticated application page.
  // This is an explicit request, not a detached after() callback; transient failures are retried.
  const autoStage1Started = useRef<string | null>(null);
  useEffect(() => {
    if (
      user.role !== 'applicant' ||
      app.stage1AiDraft ||
      !['STAGE1_SUBMITTED', 'STAGE1_REVIEWING'].includes(app.status) ||
      autoStage1Started.current === app.id
    ) return;

    let active = true;
    let attempts = 0;
    let timer: number | undefined;
    autoStage1Started.current = app.id;

    const refreshApplication = async () => {
      try {
        const response = await fetch(`/api/applications/${app.id}`, { cache: 'no-store' });
        if (response.ok) {
          const data = await response.json();
          if (active && data.application) setApp(data.application);
          if (data.application?.stage1AiDraft) {
            if (timer) window.clearInterval(timer);
            return true;
          }
        }
      } catch {
        // The next poll retries the read without changing the submitted application.
      }
      return false;
    };

    const runAutomaticEvaluation = async () => {
      for (let attempt = 0; attempt < 3 && active; attempt += 1) {
        try {
          const response = await fetch(`/api/applications/${app.id}/ai-prescore`, {
            method: 'POST',
            cache: 'no-store',
          });
          const data = await response.json().catch(() => ({}));
          if (response.ok && data.application) {
            if (active) setApp(data.application);
            return;
          }
          if (response.status === 401 || response.status === 403 || response.status === 404 || response.status === 409) {
            if (active) setFeedback({ type: 'err', text: data.error || '자동 평가 요청 권한 또는 신청 상태를 확인할 수 없습니다.' });
            return;
          }
          if (attempt === 2 && active) {
            setFeedback({ type: 'err', text: [data.error || 'AI 자동 평가에 실패했습니다.', '신청서와 제출 기록은 보존되어 있습니다. 잠시 후 새로고침하면 다시 시도할 수 있습니다.'].join(' ') });
          }
        } catch {
          if (attempt === 2 && active) {
            setFeedback({ type: 'err', text: 'AI 평가 연결이 끊겼습니다. 신청서는 보존되어 있으며 새로고침 후 다시 시도할 수 있습니다.' });
          }
        }
        await new Promise((resolve) => window.setTimeout(resolve, 3500 * (attempt + 1)));
      }
    };

    void runAutomaticEvaluation();
    timer = window.setInterval(() => {
      attempts += 1;
      void refreshApplication().then((completed) => {
        if (completed && timer) window.clearInterval(timer);
      });
      if (attempts >= 60 && timer) window.clearInterval(timer);
    }, 2500);
    return () => {
      active = false;
      if (timer) window.clearInterval(timer);
    };
  }, [app.id, app.stage1AiDraft, app.status, user.role]);

  // 최종 인가 state
  const [finalComment, setFinalComment] = useState(app.finalDecisionComment);
  const [copiedReport, setCopiedReport] = useState(false);

  const isBoardReviewer = canReviewStage1Or2(user.role);
  const isFinalDecider = canMakeFinalDecision(user.role);
  const canRecoverInterview = Boolean(
    isBoardReviewer &&
    interview?.status === 'IN_PROGRESS' &&
    interview.questionsPlan.length === 4 &&
    [0, 1, 2, 3].every((index) =>
      interview.messages.some((message) =>
        message.questionIndex === index &&
        message.sender === 'applicant' &&
        message.messageType === 'answer'
      )
    )
  );
  const isOwner = user.role === 'applicant' && user.discordId === app.discordId;

  const liveStage1Sum = Number(
    (
      (Number(scoreDiscipline) || 0) +
      (Number(scoreReason) || 0) +
      (Number(scoreDuty) || 0) +
      (Number(scoreAchievements) || 0) +
      (Number(scoreCommanderOpinion) || 0)
    ).toFixed(1)
  );

  const combinedTotal = Number(
    ((app.stage1Total || 0) + (app.stage2FinalScore || 0)).toFixed(1)
  );

  const reportText = generatePersonnelReportText(app, interview);

  async function handleManualStage1AiEvaluation() {
    if (!isBoardReviewer || app.stage1AiDraft || !['STAGE1_SUBMITTED', 'STAGE1_REVIEWING'].includes(app.status)) return;
    setBusy('stage1-ai-manual');
    setFeedback(null);
    try {
      const res = await fetch(`/api/applications/${app.id}/ai-prescore`, {
        method: 'POST',
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'err', text: [data.error || '수동 AI 평가 호출에 실패했습니다.', data.code ? `오류 코드: ${data.code}` : null].filter(Boolean).join(' · ') });
        return;
      }
      if (data.application) setApp(data.application);
      setFeedback({ type: 'ok', text: data.alreadyCompleted ? '이미 저장된 AI 평가 결과를 불러왔습니다. 중복 채점은 실행하지 않았습니다.' : '수동 AI 평가 호출이 완료되어 결과를 저장했습니다.' });
    } catch {
      setFeedback({ type: 'err', text: '수동 AI 평가 요청 중 네트워크 오류가 발생했습니다. 신청서 원본은 보존되어 있습니다.' });
    } finally {
      setBusy(null);
    }
  }

  async function handleStage1Authorization(authorize: boolean) {
    setBusy('stage1');
    setFeedback(null);
    try {
      const res = await fetch(`/api/applications/${app.id}/stage1-score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ authorize, comment: stage1AuthorizationComment }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || '1차 AI 평가 인가 처리 실패' });
        return;
      }
      setApp(data.application);
      const decisionMessage = authorize
        ? (data.application.status === 'STAGE2_INTERVIEW_PENDING' ? '1차 AI 평가 인가 완료. 2차 면접이 개방되었습니다.' : 'AI 평가 기준 미달로 1차 미통과 처리되었습니다.')
        : '1차 AI 평가 반려가 완료되었습니다.';
      setFeedback({
        type: 'ok',
        text: decisionMessage + (data.accountAccessRevocationPending ? ' 단, 계정 권한 회수 후속 처리가 완료되지 않아 관리자 확인이 필요합니다.' : ''),
      });
    } catch {
      setFeedback({ type: 'err', text: '1차 AI 평가 인가 중 네트워크 오류가 발생했습니다.' });
    } finally {
      setBusy(null);
    }
  }

  async function handlePanelScoreSave(e: React.FormEvent) {
    e.preventDefault();
    if (panelScores.some((score, index) => score <= 0 || (score < (index < 2 ? 10 : 15) && panelReasons[index].trim().length < 5)) || panelComment.trim().length < 5) {
      setPanelFeedback('각 문항 점수를 선택하고, 만점 미만 문항에는 감점 근거를 5자 이상 입력하세요.');
      return;
    }
    setBusy('panel-score');
    setPanelFeedback(null);
    try {
      const res = await fetch(`/api/interviews/${app.id}/reviewer-score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionScores: panelScores.map((score, index) => ({ score, rationale: panelReasons[index] })),
          comment: panelComment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPanelFeedback(data.error || '독립 채점 저장에 실패했습니다.');
        return;
      }
      setPanelFeedback(`본인 채점 ${data.review.total_score}/50점 저장 완료 · 현재 ${data.reviewerCount}명 평균 ${data.averageScore}/50점`);
      const refreshed = await fetch(`/api/interviews/${app.id}/reviewer-score`);
      if (refreshed.ok) {
        const latest = await refreshed.json();
        setPanelReviews(latest.reviews ?? []);
      }
      setStage2Score(String(data.averageScore));
    } catch {
      setPanelFeedback('독립 채점 저장 중 네트워크 오류가 발생했습니다.');
    } finally {
      setBusy(null);
    }
  }

  async function handleRecoverInterview() {
    if (!canRecoverInterview) return;
    setBusy('interview-recovery');
    setFeedback(null);
    try {
      const res = await fetch(`/api/interviews/${app.id}/complete`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (data.session) setInterview(data.session);
      if (data.application) setApp(data.application);
      if (!res.ok) {
        const diagnostic = [data.evaluationError ? `상세 원인: ${data.evaluationError}` : null, data.model ? `모델: ${data.model}` : null].filter(Boolean).join(' · ');
        setFeedback({ type: 'err', text: [data.error || '저장된 면접 기록의 AI 평가·종료 복구에 실패했습니다.', diagnostic].filter(Boolean).join(' | ') });
        return;
      }
      setFeedback({
        type: data.accountAccessRevocationPending ? 'err' : 'ok',
        text: `저장된 면접 기록으로 AI 평가를 완료했습니다. AI 평가 ${data.session?.aiDraftScore ?? data.application?.stage2FinalScore ?? '확인 필요'}/50점 · 심의 상세를 새로고침해 결과를 확인하세요.${data.accountAccessRevocationPending ? ' 단, 계정 권한 회수 후속 처리가 완료되지 않아 관리자 확인이 필요합니다.' : ''}`,
      });
    } catch {
      setFeedback({ type: 'err', text: '면접 복구 요청 중 네트워크 오류가 발생했습니다. 기존 답변은 그대로 보존되며 재시도할 수 있습니다.' });
    } finally {
      setBusy(null);
    }
  }

  async function handleFinalizeStage2(e: React.FormEvent) {
    e.preventDefault();
    setBusy('stage2');
    setFeedback(null);
    try {
      const res = await fetch(`/api/interviews/${app.id}/finalize-score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stage2FinalScore: Number(stage2Score),
          stage2ReviewerComment: stage2Comment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || '2차 점수 확정 실패' });
        return;
      }
      setApp(data.application);
      setFeedback({
        type: 'ok',
        text: data.application.status === 'FINAL_APPROVAL_PENDING' ? `2차 구술 면접 최종 점수(${data.application.stage2FinalScore}/50점)가 확정되어 처장·부장 인가 대기로 전환되었습니다.` : `2차 구술 면접 ${data.application.stage2FinalScore}/50점으로 미통과 처리되었습니다.`,
      });
    } catch {
      setFeedback({ type: 'err', text: '2차 점수 확정 중 네트워크 오류가 발생했습니다.' });
    } finally {
      setBusy(null);
    }
  }

  async function handleFinalDecision(decision: 'APPROVED' | 'REJECTED') {
    setBusy('final');
    setFeedback(null);
    try {
      const res = await fetch(`/api/applications/${app.id}/final-decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision,
          comment: finalComment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || '최종 인가 처리 실패' });
        return;
      }
      setApp(data.application);
      setFeedback({
        type: 'ok',
        text:
          (decision === 'APPROVED'
            ? `최종 진급 인가 승인 완료 (${data.application.approvalSerial}). 육본 인사보고서를 출력할 수 있습니다.`
            : '최종 진급 심의 반려 처리가 완료되었습니다.') +
          (data.accountAccessRevocationPending ? ' 단, 계정 권한 회수 후속 처리가 완료되지 않아 관리자 확인이 필요합니다.' : ''),
      });
    } catch {
      setFeedback({ type: 'err', text: '최종 인가 처리 중 네트워크 오류가 발생했습니다.' });
    } finally {
      setBusy(null);
    }
  }

  async function copyReport() {
    await navigator.clipboard.writeText(reportText);
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 2000);
  }

  function downloadReport() {
    const blob = new Blob([reportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${app.documentNumber}_${app.robloxNickname}_육본인사보고.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* 상단 문서 헤더 */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#dce1da] pb-5 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-[#5c6a62]">
              {app.documentNumber}
            </span>
            <StatusBadge status={app.status} />
            {app.approvalSerial && (
              <span className="rounded border border-[#8f6f32] bg-[#f7f2e7] px-2 py-0.5 font-mono text-xs font-bold text-[#6e521d]">
                인가번호: {app.approvalSerial}
              </span>
            )}
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#17201c]">
            {app.robloxNickname} · {app.currentRank} → {app.targetRank} 진급 심의철
          </h1>
          <p className="mt-1 text-sm text-[#4a5750]">
            {app.unitName} · @{app.discordUsername} (Discord ID: {app.discordId}) · {app.cycleName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(app.status === 'STAGE2_INTERVIEW_PENDING' ||
            app.status === 'STAGE2_INTERVIEW_IN_PROGRESS') &&
            (isOwner || isBoardReviewer) && (
              <Link
                href={`/interview/${app.id}`}
                className="inline-flex items-center gap-2 rounded-md bg-[#8f6f32] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#775b26]"
              >
                <Mic className="h-4 w-4" />
                2차 웹 AI 구술 면접실 입장
              </Link>
            )}
          <Link
            href="/"
            className="rounded-md border border-[#cfd7ce] bg-white px-3.5 py-2 text-sm font-semibold text-[#1c3127] hover:bg-[#eef2ed]"
          >
            목록으로
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-md border px-4 py-3 text-sm font-medium ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* 종합 점수 요약 바 */}
      <section className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-[#dce1da] bg-white p-4">
          <p className="text-xs font-medium text-[#5c6a62]">지휘관 종합 의견</p>
          <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-[#17201c]">
            {app.commanderOpinionText ? '화이트리스트 등록 의견' : '미등록'}
          </p>
          <p className="mt-0.5 text-[11px] text-[#6c7a72]">
            {app.commanderActorName ?? '육군연락망 화이트리스트 의견'}
          </p>
        </div>

        <div className="rounded-lg border border-[#dce1da] bg-white p-4">
          <p className="text-xs font-medium text-[#5c6a62]">1차 AI 서류 평가 (통과 기준 35점)</p>
          <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-[#1c3127]">
            {app.stage1Total.toFixed(1)} / 50.0
          </p>
          <p className="mt-0.5 text-[11px] text-[#6c7a72]">
            {app.stage1EvaluatedByName
              ? `평가: ${app.stage1EvaluatedByName}`
              : 'AI 1차 평가 대기'}
          </p>
        </div>

        <div className="rounded-lg border border-[#dce1da] bg-white p-4">
          <p className="text-xs font-medium text-[#5c6a62]">2차 웹 AI 구술 면접</p>
          <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-[#1c3127]">
            {app.stage2FinalScore !== null
              ? `${app.stage2FinalScore.toFixed(1)} / 50.0`
              : interview?.aiDraftScore !== null && interview?.aiDraftScore !== undefined
                ? `AI 평가 ${interview.aiDraftScore.toFixed(1)}`
                : '미응시'}
          </p>
          <p className="mt-0.5 text-[11px] text-[#6c7a72]">
            {app.stage2FinalizedByName
              ? `평가: ${app.stage2FinalizedByName}`
              : interview?.status === 'COMPLETED'
                ? '심의관 최종 확정 대기'
                : '1차 통과 시 면접 개방'}
          </p>
        </div>

        <div className="rounded-lg border border-[#dce1da] bg-[#1c3127] p-4 text-white">
          <p className="text-xs font-medium text-[#b9c9bf]">최종 합산 총점</p>
          <p className="mt-1.5 font-mono text-xl font-bold tabular-nums">
            {combinedTotal.toFixed(1)} / 100.0
          </p>
          <p className="mt-0.5 text-[11px] text-[#d9c391]">
            {app.finalDecidedByName
              ? `결재: ${app.finalDecidedByName}`
              : '처장·부장 최종 인가 대기'}
          </p>
        </div>
      </section>

      {/* 1차 제출 서류 원문 */}
      <section className="rounded-lg border border-[#dce1da] bg-white p-6">
        <div className="flex items-center gap-2 border-b border-[#ebeee9] pb-3">
          <FileText className="h-4 w-4 text-[#1c3127]" />
          <h2 className="text-sm font-bold text-[#17201c]">1차 진급 신청 서류 원문</h2>
        </div>

        {app.status === 'WHITELISTED' ? (
          <p className="py-6 text-sm text-[#606e66]">
            대상자 화이트리스트 등록 완료 상태이며, 아직 1차 신청서가 제출되지 않았습니다.
          </p>
        ) : (
          <div className="mt-4 space-y-5 text-sm">
            <div className="grid gap-3 rounded-md border border-[#ebeee9] bg-[#f9faf8] p-4 sm:grid-cols-4">
              <div>
                <p className="text-[11px] font-semibold text-[#606e66]">군번 / 식별번호</p>
                <p className="mt-0.5 font-mono font-medium">{app.serviceNumber || '-'}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-[#606e66]">임관 / 입대일</p>
                <p className="mt-0.5 font-mono font-medium">{app.enlistmentDate || '-'}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-[#606e66]">현재 보직</p>
                <p className="mt-0.5 font-medium">{app.currentPosition || '-'}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-[#606e66]">현 계급 복무기간</p>
                <p className="mt-0.5 font-medium">{app.timeInGrade || '-'}</p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <h3 className="text-xs font-bold text-[#314038]">복무 이력 요약</h3>
                <p className="mt-1 whitespace-pre-wrap rounded border border-[#ecefe9] bg-[#fcfdfb] p-3 text-sm leading-relaxed text-[#26332c]">
                  {app.serviceHistorySummary || '-'}
                </p>
              </div>
              <div>
                <h3 className="text-xs font-bold text-[#314038]">상훈 / 표창</h3>
                <p className="mt-1 whitespace-pre-wrap rounded border border-[#ecefe9] bg-[#fcfdfb] p-3 text-sm leading-relaxed text-[#26332c]">
                  {app.commendationsSummary || '해당 없음'}
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold text-[#314038]">진급 신청 사유 (10점 배점)</h3>
              <p className="mt-1 whitespace-pre-wrap rounded border border-[#ecefe9] bg-[#fcfdfb] p-3.5 leading-relaxed text-[#1f2b25]">
                {app.promotionReason}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-bold text-[#314038]">직무 수행 이력 (10점 배점)</h3>
              <p className="mt-1 whitespace-pre-wrap rounded border border-[#ecefe9] bg-[#fcfdfb] p-3.5 leading-relaxed text-[#1f2b25]">
                {app.dutyPerformanceHistory}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-bold text-[#314038]">전입 후 업무 성과 (15점 배점)</h3>
              <p className="mt-1 whitespace-pre-wrap rounded border border-[#ecefe9] bg-[#fcfdfb] p-3.5 leading-relaxed text-[#1f2b25]">
                {app.postTransferAchievements}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-bold text-[#314038]">향후 복무 계획 (별도 배점 없음)</h3>
              <p className="mt-1 whitespace-pre-wrap rounded border border-[#ecefe9] bg-[#fcfdfb] p-3.5 leading-relaxed text-[#1f2b25]">
                {app.futureServicePlan || '미기재'}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-bold text-[#314038]">
                증빙 링크 ({app.evidenceLinks.length}건)
              </h3>
              {app.evidenceLinks.length === 0 ? (
                <p className="mt-1 text-xs text-[#6c7a72]">첨부된 증빙 링크가 없습니다.</p>
              ) : (
                <ul className="mt-1.5 space-y-1.5">
                  {app.evidenceLinks.map((link, idx) => {
                    const safeUrl = isSafeEvidenceUrl(link.url) ? link.url : null;
                    return (
                      <li key={idx}>
                        {safeUrl ? (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1b5e3b] underline underline-offset-2 hover:text-[#123d26]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            {link.label} ({safeUrl})
                          </a>
                        ) : (
                          <span className="text-xs text-[#8a3d32]">
                            {link.label} · 안전하지 않은 주소로 차단됨: {link.url}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 화이트리스트 부대장 종합의견 */}
      <section className="rounded-lg border border-[#dce1da] bg-white p-6">
        <div className="flex items-center justify-between border-b border-[#ebeee9] pb-3">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-[#8f6f32]" />
            <h2 className="text-sm font-bold text-[#17201c]">부대장 종합의견 · AI 평가 대상</h2>
          </div>
          <span className="text-xs text-[#54625a]">화이트리스트 등록 단계에서 작성</span>
        </div>
        <div className="mt-4 rounded-md border border-[#ebeee9] bg-[#f9faf8] p-4 text-sm">
          {app.commanderOpinionText ? (
            <p className="whitespace-pre-wrap leading-relaxed text-[#26332c]">{app.commanderOpinionText}</p>
          ) : (
            <p className="text-xs text-[#8a4b24]">부대장 종합의견이 등록되지 않았습니다. AI는 자료 부족으로 낮은 참고 점수를 제안할 수 있습니다.</p>
          )}
          {app.commanderOpinionScore !== null && (
            <p className="mt-3 border-t border-[#e3e7e0] pt-3 font-mono text-xs font-bold text-[#75561f]">
              AI 평가 점수: {app.commanderOpinionScore.toFixed(1)} / 10점
            </p>
          )}
        </div>
      </section>

      {/* 1차 AI 정식 평가 및 사람 최종 인가 */}
      {isBoardReviewer && app.status !== 'WHITELISTED' && (
        <section className="rounded-lg border border-[#dce1da] bg-white p-6">
          <div className="border-b border-[#ebeee9] pb-3">
            <h2 className="text-sm font-bold text-[#17201c]">1차 AI 서류 정식 평가 · 최종 인가</h2>
            <p className="mt-1 text-xs text-[#54625a]">평가·채점·근거 작성·통과 판정은 AI가 수행합니다. 사람은 AI 평가 결과를 확인한 뒤 인가 또는 반려만 할 수 있습니다.</p>
          </div>
          {!app.stage1AiDraft && ['STAGE1_SUBMITTED', 'STAGE1_REVIEWING'].includes(app.status) && (
            <div className="mt-4 rounded-md border border-[#d8e2da] bg-[#f6f9f6] p-4">
              <p className="text-sm font-bold text-[#1c3127]"><Bot className="mr-2 inline h-4 w-4 animate-pulse" />AI가 1차 서류를 정식 평가하고 있습니다.</p>
              <p className="mt-1 text-xs text-[#54625a]">평가가 완료되면 점수와 항목별 근거가 자동 저장됩니다. 수동 채점은 진행하지 않습니다.</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#dce7de] pt-3">
                <p className="text-[11px] leading-5 text-[#65736a]">자동 평가가 멈췄거나 오류가 발생한 경우 심의관이 AI 호출을 다시 실행할 수 있습니다.</p>
                <button
                  type="button"
                  disabled={busy === 'stage1-ai-manual'}
                  onClick={handleManualStage1AiEvaluation}
                  className="inline-flex items-center gap-2 rounded-md bg-[#1c3127] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14241c] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Bot className="h-3.5 w-3.5" />
                  {busy === 'stage1-ai-manual' ? 'AI 재호출 및 채점 중...' : '수동 AI 평가 호출'}
                </button>
              </div>
            </div>
          )}
          {app.stage1AiDraft && (
            <div className="mt-4 space-y-4">
              <div className="rounded-md border border-[#cbd9d1] bg-[#f3f8f5] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#1c3127]">AI 정식 평가 결과</h3>
                  <span className="font-mono text-sm font-bold">{app.stage1AiDraft.suggestedTotal}/50점</span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[#26382f]">{app.stage1AiDraft.overallSummary}</p>
                <p className="mt-2 text-[11px] text-[#526258]">모델: {app.stage1AiDraft.model} · 평가 신뢰도 참고치: {app.stage1AiDraft.confidence ?? '미산출'}/100</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  ['징계 사항', app.stage1AiDraft.suggestedScores.discipline, 5, app.stage1AiDraft.rationale.discipline],
                  ['진급 신청 사유', app.stage1AiDraft.suggestedScores.reason, 10, app.stage1AiDraft.rationale.reason],
                  ['직무 수행 이력', app.stage1AiDraft.suggestedScores.dutyHistory, 10, app.stage1AiDraft.rationale.dutyHistory],
                  ['전입 후 업무 성과', app.stage1AiDraft.suggestedScores.achievements, 15, app.stage1AiDraft.rationale.achievements],
                  ['부대장 종합의견', app.stage1AiDraft.suggestedScores.commanderOpinion, 10, app.stage1AiDraft.rationale.commanderOpinion],
                ].map(([label, score, max, rationale]) => (
                  <div key={String(label)} className="rounded-md border border-[#e3e7e0] p-3">
                    <div className="flex justify-between gap-2 text-xs font-bold text-[#26372e]"><span>{label}</span><span className="font-mono">{score}/{max}</span></div>
                    <p className="mt-2 text-xs leading-relaxed text-[#59675f]">{rationale}</p>
                  </div>
                ))}
              </div>
              {!!app.stage1AiDraft.reviewFlags?.length && (
                <div className="rounded-md border border-[#ead9c5] bg-[#fcf8f1] p-3">
                  <p className="text-xs font-bold text-[#75561f]">AI 확인 필요 사항</p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#75561f]">{app.stage1AiDraft.reviewFlags.map((flag, index) => <li key={index}>{flag}</li>)}</ul>
                </div>
              )}
              <p className="text-xs font-semibold text-[#1c3127]">AI 판정: {app.stage1Total >= STAGE1_PASS_CUTOFF ? '1차 통과 권고' : '1차 미통과 권고'} · 현재 상태: {app.status}</p>
              {isFinalDecider && app.status === 'STAGE1_REVIEWING' && (
                <div className="space-y-3 rounded-md border border-[#d6ded8] bg-[#f8f9f7] p-4">
                  <label className="block text-xs font-semibold text-[#314038]">최종 인가·반려 의견 *</label>
                  <textarea rows={2} value={stage1AuthorizationComment} onChange={(e) => setStage1AuthorizationComment(e.target.value)} placeholder="AI 평가 결과에 대한 최종 인가 또는 반려 사유를 입력하세요." className="w-full rounded border border-[#cfd7ce] bg-white px-3 py-2 text-sm" />
                  <div className="flex flex-wrap justify-end gap-2">
                    <button type="button" disabled={busy === 'stage1' || stage1AuthorizationComment.trim().length < 5} onClick={() => handleStage1Authorization(false)} className="rounded-md border border-rose-700 bg-white px-4 py-2 text-xs font-semibold text-rose-800 disabled:opacity-50">1차 평가 반려</button>
                    <button type="button" disabled={busy === 'stage1' || stage1AuthorizationComment.trim().length < 5} onClick={() => handleStage1Authorization(true)} className="rounded-md bg-[#1c3127] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">AI 1차 평가 최종 인가</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {isBoardReviewer && app.stage1AiDraft && !['APPROVED', 'REJECTED'].includes(app.status) && (
        <Stage1ScoreCorrection key={app.id} application={app} />
      )}

      {/* 2차 웹 AI 구술 면접 로그 & 심의관 점수 확정 */}
      {interview && (isBoardReviewer || isOwner) && (
        <section className="rounded-lg border border-[#dce1da] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ebeee9] pb-3">
            <div className="flex items-center gap-2">
              <Mic className="h-4 w-4 text-[#1c3127]" />
              <h2 className="text-sm font-bold text-[#17201c]">
                2차 웹 AI 구술 면접 기록 및 무결성 보고
              </h2>
            </div>
            {canRecoverInterview && (
              <button
                type="button"
                disabled={busy === 'interview-recovery'}
                onClick={handleRecoverInterview}
                className="rounded-md bg-[#8f6f32] px-3 py-2 text-xs font-semibold text-white hover:bg-[#775b26] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy === 'interview-recovery' ? '저장된 답변 AI 평가 중...' : '저장된 답변으로 면접 복구 및 AI 평가'}
              </button>
            )}
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
              <span
                className={`rounded border px-2 py-0.5 ${
                  interview.pasteBlockCount > 0
                    ? 'border-rose-200 bg-rose-50 text-rose-800'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                }`}
              >
                붙여넣기 차단: {interview.pasteBlockCount}회
              </span>
              <span
                className={`rounded border px-2 py-0.5 ${
                  interview.tabSwitchCount > 0
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                }`}
              >
                탭/창 이탈: {interview.tabSwitchCount}회
              </span>
            </div>
          </div>

          {/* AI 2차 정식 평가 */}
          {interview.aiDraftBreakdown && (
            <div className="mt-4 rounded-md border border-[#d6e0da] bg-[#f5f8f6] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#1c3127]">
                  {interview.aiDraftBreakdown.evaluationStatus === 'FAILED'
                    ? 'AI 채점 실패 · 점수 미평가 (AI 재평가 필요)'
                    : `AI 2차 정식 평가: ${interview.aiDraftScore?.toFixed(1)} / 50.0점`}
                </p>
                <span className="text-xs font-semibold text-[#5c4b27]">
                  무결성 참고: {interview.aiDraftBreakdown.integrityAssessment}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#314038]">{interview.aiDraftSummary}</p>
              <div className="mt-3 space-y-2">
                {interview.aiDraftBreakdown.questionScores?.map((item) => (
                  <div key={item.index} className="rounded border border-[#e3e7e0] bg-white px-3 py-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-[#24352c]">문항 {item.index + 1}. {item.question}</p>
                      <span className="shrink-0 font-mono text-xs font-bold text-[#1c3127]">{item.score}/{item.maxScore}점</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#4a5750]">평가 근거: {item.rationale}</p>
                    <p className="mt-1 text-[11px] text-[#80652f]">응답 시간 검토: {item.responseTimeComment}</p>
                  </div>
                ))}
              </div>
              {interview.aiDraftBreakdown.strengths.length > 0 && (
                <p className="mt-2 text-xs text-[#314038]">강점: {interview.aiDraftBreakdown.strengths.join(' · ')}</p>
              )}
              {interview.aiDraftBreakdown.concerns.length > 0 && (
                <p className="mt-1 text-xs text-[#8a4b24]">검토 사항: {interview.aiDraftBreakdown.concerns.join(' · ')}</p>
              )}
            </div>
          )}

          {interview.aiDraftBreakdown?.evaluationStatus === 'FAILED' && (
            <div className="mt-4 rounded-md border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
              <p className="font-bold">AI 평가 실패 상세</p>
              <p className="mt-1 whitespace-pre-wrap">{interview.aiDraftBreakdown.concerns?.[0] || '실패 원인이 저장되지 않았습니다. 서버 로그에서 [AI] interview transcript evaluation failed 항목을 확인해야 합니다.'}</p>
              <p className="mt-1 text-rose-800">이 상태는 0점 또는 불합격이 아닙니다. 원본 면접 기록은 유지됩니다.</p>
            </div>
          )}

          {/* 부정행위 탐지 상세 로그 */}
          {interview.integrityEvents.length > 0 && (
            <div className="mt-4 rounded-md border border-amber-200 bg-amber-50/70 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                <ShieldAlert className="h-4 w-4" />
                탐지된 응시 무결성 이벤트 ({interview.integrityEvents.length}건)
              </p>
              <ul className="mt-2 space-y-1 font-mono text-[11px] text-amber-950">
                {interview.integrityEvents.map((ev, i) => (
                  <li key={i}>
                    [{new Date(ev.timestamp).toLocaleTimeString('ko-KR')}] {ev.type} — {ev.detail}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* 대화 로그 */}
          <div className="mt-4 max-h-96 space-y-2.5 overflow-y-auto rounded-md border border-[#e5e9e3] bg-[#fafbf9] p-4">
            {interview.messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-md border p-3 text-xs leading-relaxed ${
                  msg.sender === 'ai'
                    ? 'border-[#d6e0da] bg-white text-[#17201c]'
                    : msg.sender === 'applicant'
                      ? 'ml-6 border-[#d9ceb5] bg-[#fcf9f2] text-[#2c2516]'
                      : 'border-[#e5e9e3] bg-[#f1f3ef] text-[#54625a]'
                }`}
              >
                <div className="mb-1 flex items-center justify-between font-mono text-[11px] text-[#64726a]">
                  <span className="font-semibold">
                    {msg.sender === 'ai'
                      ? msg.messageType === 'followup'
                        ? `AI 면접관 (문항 ${msg.questionIndex + 1} 꼬리질문)`
                        : `AI 면접관 (문항 ${msg.questionIndex + 1})`
                      : msg.sender === 'applicant'
                        ? '응시자 답변'
                        : '시스템 안내'}
                  </span>
                  {msg.elapsedSeconds !== null && <span>소요 {msg.elapsedSeconds}초</span>}
                </div>
                <p className="whitespace-pre-wrap">{msg.content}</p>
              </div>
            ))}
          </div>

          {/* 2차 AI 정식 평가 결과 · 사람 최종 인가 */}
          {interview.status === 'COMPLETED' && (
            <div className="mt-5 space-y-3 rounded-md border border-[#cbd9d1] bg-[#f3f8f5] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#1c3127]">2차 AI 정식 평가 결과</h3>
                <span className="font-mono text-sm font-bold">{app.stage2FinalScore !== null ? app.stage2FinalScore : interview.aiDraftScore ?? '평가 대기'}/50점</span>
              </div>
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#26382f]">{interview.aiDraftSummary || app.stage2ReviewerComment || 'AI 종합 평가 의견이 없습니다.'}</p>
              {interview.aiDraftBreakdown?.questionScores?.map((item) => (
                <div key={item.index} className="rounded border border-[#dce1da] bg-white p-3">
                  <div className="flex justify-between gap-2 text-xs font-bold"><span>문항 {item.index + 1} · {item.question}</span><span className="font-mono">{item.score}/{item.maxScore}</span></div>
                  <p className="mt-2 text-xs text-[#59675f]">{item.rationale}</p>
                  <p className="mt-1 text-[11px] text-[#77837b]">{item.responseTimeComment}</p>
                </div>
              ))}
              {!!interview.aiDraftBreakdown?.concerns?.length && <ul className="list-disc pl-5 text-xs text-[#75561f]">{interview.aiDraftBreakdown.concerns.map((item, index) => <li key={index}>{item}</li>)}</ul>}
              <p className="text-xs font-semibold text-[#1c3127]">AI 판정: {(app.stage2FinalScore ?? interview.aiDraftScore ?? 0) >= STAGE2_PASS_CUTOFF ? '2차 통과 권고' : '2차 미통과 권고'}</p>

              {isFinalDecider && ['FINAL_APPROVAL_PENDING', 'STAGE2_FAILED'].includes(app.status) && (
                <div className="no-print mt-4 space-y-3 rounded-md border border-[#dfd4bc] bg-[#faf7f0] p-4">
                  <div>
                    <h4 className="text-sm font-bold text-[#5c4820]">2차 AI 평가 최종 인가 및 반려</h4>
                    <p className="mt-1 text-xs leading-5 text-[#76633e]">
                      AI의 2차 평가 결과를 확인한 뒤 최종 인가 또는 반려를 결정하세요. 인가하면 진급 승인 및 발령번호가 발급됩니다.
                    </p>
                  </div>
                  <label htmlFor="final-decision-comment" className="block text-xs font-bold text-[#5c4820]">
                    처장 / 부장 결재 의견 *
                  </label>
                  <textarea
                    id="final-decision-comment"
                    rows={2}
                    value={finalComment}
                    onChange={(e) => setFinalComment(e.target.value)}
                    placeholder="2차 평가 결과에 대한 최종 인가 또는 반려 사유를 입력하세요."
                    className="w-full rounded-md border border-[#d6c9ae] bg-white px-3 py-2 text-sm outline-none focus:border-[#8f6f32]"
                  />
                  <div className="flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      disabled={busy === 'final' || finalComment.trim().length < 5}
                      onClick={() => handleFinalDecision('REJECTED')}
                      className="rounded-md border border-rose-700 bg-white px-4 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-50"
                    >
                      2차 평가 반려
                    </button>
                    <button
                      type="button"
                      disabled={busy === 'final' || finalComment.trim().length < 5}
                      onClick={() => handleFinalDecision('APPROVED')}
                      className="rounded-md bg-[#1c3127] px-5 py-2 text-xs font-semibold text-white hover:bg-[#14241c] disabled:opacity-50"
                    >
                      2차 평가 최종 인가 및 발령번호 발급
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* 최종 인가 결재 (처장 / 부장) 및 육본 인사보고 출력 */}
      {(isFinalDecider || app.finalDecision) && (
        <section className="rounded-lg border border-[#dce1da] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ebeee9] pb-3">
            <div className="flex items-center gap-2">
              <Gavel className="h-4 w-4 text-[#8f6f32]" />
              <h2 className="text-sm font-bold text-[#17201c]">
                최종 진급 인가 및 육군본부 인사보고서
              </h2>
            </div>

            <div className="no-print flex flex-wrap gap-2">
              <button
                type="button"
                onClick={copyReport}
                className="inline-flex items-center gap-1.5 rounded border border-[#cfd7ce] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c3127] hover:bg-[#eef2ed]"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedReport ? '복사됨!' : '인사보고서 복사'}
              </button>
              <button
                type="button"
                onClick={downloadReport}
                className="inline-flex items-center gap-1.5 rounded border border-[#cfd7ce] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c3127] hover:bg-[#eef2ed]"
              >
                <Download className="h-3.5 w-3.5" />
                TXT 다운로드
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded border border-[#cfd7ce] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c3127] hover:bg-[#eef2ed]"
              >
                <Printer className="h-3.5 w-3.5" />
                인쇄 / PDF
              </button>
            </div>
          </div>



          <pre className="mt-4 overflow-x-auto rounded-md border border-[#dce1da] bg-[#fbfcfa] p-4 font-mono text-xs leading-relaxed text-[#17201c]">
            {reportText}
          </pre>
        </section>
      )}
    </div>
  );
}
