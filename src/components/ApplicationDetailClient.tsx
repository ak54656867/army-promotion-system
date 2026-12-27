'use client';

import { useEffect, useState } from 'react';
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
  Sparkles,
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
  canWriteCommanderOpinion,
  ROLE_LABELS,
  STAGE1_PASS_CUTOFF,
  STAGE1_RUBRIC,
} from '@/lib/constants';
import { generatePersonnelReportText } from '@/lib/report/personnel-report';
import { StatusBadge } from '@/components/StatusBadge';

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
  const [interview] = useState<InterviewSession | null>(initialInterview);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  // 지휘관 의견 state
  const [cmdText, setCmdText] = useState(app.commanderOpinionText);
  const [cmdScore, setCmdScore] = useState<string>(
    app.commanderOpinionScore !== null ? String(app.commanderOpinionScore) : ''
  );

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

  // Stage 1 AI scoring is processed in the background after submission.
  // Refresh only this record while the draft is pending, without blocking navigation.
  useEffect(() => {
    if (
      app.stage1AiDraft ||
      !['STAGE1_SUBMITTED', 'STAGE1_REVIEWING'].includes(app.status)
    ) return;

    let active = true;
    let attempts = 0;
    let timer: number | undefined;

    const refreshApplication = async () => {
      attempts += 1;
      try {
        const response = await fetch(`/api/applications/${app.id}`, {
          cache: 'no-store',
        });
        if (response.ok) {
          const data = await response.json();
          if (active && data.application) setApp(data.application);
          if (data.application?.stage1AiDraft && timer !== undefined) {
            window.clearInterval(timer);
          }
        }
      } catch {
        // A later poll can recover from transient network errors.
      }
      if (attempts >= 12 && timer !== undefined) {
        window.clearInterval(timer);
      }
    };

    void refreshApplication();
    timer = window.setInterval(() => { void refreshApplication(); }, 2500);
    return () => {
      active = false;
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, [app.id, app.stage1AiDraft, app.status]);

  // 최종 인가 state
  const [finalComment, setFinalComment] = useState(app.finalDecisionComment);
  const [cancelReason, setCancelReason] = useState('');
  const [copiedReport, setCopiedReport] = useState(false);

  const isUnitCommander =
    canWriteCommanderOpinion(user.role) && user.unitName === app.unitName;
  const isBoardReviewer = canReviewStage1Or2(user.role);
  const isFinalDecider = canMakeFinalDecision(user.role);
  const isStage1Correction =
    isFinalDecider &&
    ['STAGE1_FAILED', 'STAGE2_INTERVIEW_PENDING', 'STAGE2_INTERVIEW_IN_PROGRESS', 'STAGE2_REVIEW_PENDING', 'FINAL_APPROVAL_PENDING', 'APPROVED', 'REJECTED'].includes(app.status);
  const isOwner = user.role === 'applicant' && user.discordId === app.discordId;
  const isStage1ScoreLocked =
    ['STAGE1_FAILED', 'STAGE2_INTERVIEW_PENDING', 'STAGE2_INTERVIEW_IN_PROGRESS', 'STAGE2_REVIEW_PENDING', 'FINAL_APPROVAL_PENDING', 'APPROVED', 'REJECTED'].includes(app.status) &&
    !isFinalDecider;

  const liveStage1Sum = Number(
    (
      (Number(scoreDiscipline) || 0) +
      (Number(scoreReason) || 0) +
      (Number(scoreDuty) || 0) +
      (Number(scoreAchievements) || 0) +
      (app.commanderOpinionScore ?? 0)
    ).toFixed(1)
  );

  const combinedTotal = Number(
    ((app.stage1Total || 0) + (app.stage2FinalScore || 0)).toFixed(1)
  );

  const reportText = generatePersonnelReportText(app, interview);

  async function handleCommanderSave(e: React.FormEvent) {
    e.preventDefault();
    if (!cmdScore.trim() || cmdText.trim().length < 15) {
      setFeedback({ type: 'err', text: '지휘관 종합 의견과 점수를 모두 입력하세요.' });
      return;
    }
    setBusy('commander');
    setFeedback(null);
    try {
      const res = await fetch(`/api/applications/${app.id}/commander-opinion`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          commanderOpinionText: cmdText,
          commanderOpinionScore: Number(cmdScore),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || '지휘관 의견 저장 실패' });
        return;
      }
      setApp(data.application);
      setFeedback({
        type: 'ok',
        text: '지휘관 종합 의견(10점)이 저장되었습니다. 디스코드 알림은 백그라운드에서 전송됩니다.',
      });
    } catch {
      setFeedback({ type: 'err', text: '지휘관 의견 저장 중 네트워크 오류가 발생했습니다.' });
    } finally {
      setBusy(null);
    }
  }

  async function handleAiPrescore() {
    setBusy('ai-prescore');
    setFeedback(null);
    try {
      const res = await fetch(`/api/applications/${app.id}/ai-prescore`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || 'AI 가채점 생성 실패' });
        return;
      }
      setApp(data.application);
      setFeedback({
        type: 'ok',
        text: `1차 AI 가채점 초안(${data.draft.suggestedTotal}/50점)이 생성되었습니다. 심의관 검토 후 반영하세요.`,
      });
    } catch {
      setFeedback({ type: 'err', text: 'AI 가채점 요청 중 네트워크 오류가 발생했습니다. 잠시 후 다시 시도하세요.' });
    } finally {
      setBusy(null);
    }
  }

  function applyAiDraftToInputs() {
    if (!app.stage1AiDraft) return;
    const s = app.stage1AiDraft.suggestedScores;
    setScoreDiscipline(String(s.discipline));
    setScoreReason(String(s.reason));
    setScoreDuty(String(s.dutyHistory));
    setScoreAchievements(String(s.achievements));
    if (!stage1Comment) {
      setStage1Comment(`[AI 초안 검토 후 컨펌] ${app.stage1AiDraft.overallSummary}`);
    }
  }

  async function handleStage1Save(finalizeStage1: boolean) {
    const scoreInputs = [scoreDiscipline, scoreReason, scoreDuty, scoreAchievements];
    if (scoreInputs.some((value) => value.trim() === '') || stage1Comment.trim().length < 5) {
      setFeedback({ type: 'err', text: '4개 항목의 점수와 심의관 종합 검토 의견을 모두 입력하세요.' });
      return;
    }
    setBusy('stage1');
    setFeedback(null);
    try {
      const res = await fetch(`/api/applications/${app.id}/stage1-score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          disciplineRecordNotes: disciplineNotes,
          scoreDiscipline: Number(scoreDiscipline),
          scoreReason: Number(scoreReason),
          scoreDutyHistory: Number(scoreDuty),
          scoreAchievements: Number(scoreAchievements),
          stage1ReviewerComment: stage1Comment,
          finalizeStage1,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || '1차 채점 저장 실패' });
        return;
      }
      setApp(data.application);
      setFeedback({
        type: 'ok',
        text: finalizeStage1
          ? `1차 심의 확정 완료 (${data.application.stage1Total}/50점). 상태가 갱신되었습니다.`
          : '1차 채점 임시 저장이 완료되었습니다.',
      });
    } catch {
      setFeedback({ type: 'err', text: '1차 채점 저장 중 네트워크 오류가 발생했습니다.' });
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
        text: `2차 구술 면접 최종 점수(${data.application.stage2FinalScore}/50점)가 확정되어 처장·부장 인가 대기로 전환되었습니다.`,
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
          decision === 'APPROVED'
            ? `최종 진급 인가 승인 완료 (${data.application.approvalSerial}). 육본 인사보고서를 출력할 수 있습니다.`
            : '최종 진급 심의 반려 처리가 완료되었습니다.',
      });
    } catch {
      setFeedback({ type: 'err', text: '최종 인가 처리 중 네트워크 오류가 발생했습니다.' });
    } finally {
      setBusy(null);
    }
  }

  async function handleCancelFinalDecision() {
    if (cancelReason.trim().length < 5) {
      setFeedback({ type: 'err', text: '결정 취소 사유를 5자 이상 입력하세요.' });
      return;
    }
    if (!window.confirm('기존 최종 인가/반려 결정을 취소하고 다시 최종 인가 대기로 되돌릴까요? 기존 결정은 감사기록에 보존됩니다.')) return;

    setBusy('final');
    setFeedback(null);
    try {
      const res = await fetch(`/api/applications/${app.id}/final-decision/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: cancelReason }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || '최종 결정 취소 실패' });
        return;
      }
      setApp(data.application);
      setFinalComment('');
      setCancelReason('');
      setFeedback({ type: 'ok', text: '기존 최종 결정이 취소되어 최종 인가 대기 상태로 복구되었습니다. 기존 결정과 취소 사유는 감사기록에 보존됩니다.' });
    } catch {
      setFeedback({ type: 'err', text: '최종 결정 취소 중 네트워크 오류가 발생했습니다.' });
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
            {app.commanderOpinionScore !== null ? `${app.commanderOpinionScore.toFixed(1)} / 10` : '미입력'}
          </p>
          <p className="mt-0.5 text-[11px] text-[#6c7a72]">
            {app.commanderActorName ?? '부대장/참모장 평가 대기'}
          </p>
        </div>

        <div className="rounded-lg border border-[#dce1da] bg-white p-4">
          <p className="text-xs font-medium text-[#5c6a62]">1차 서류 평가 (기준 35점)</p>
          <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-[#1c3127]">
            {app.stage1Total.toFixed(1)} / 50.0
          </p>
          <p className="mt-0.5 text-[11px] text-[#6c7a72]">
            {app.stage1EvaluatedByName
              ? `심의관: ${app.stage1EvaluatedByName}`
              : '심의관 1차 평가 대기'}
          </p>
        </div>

        <div className="rounded-lg border border-[#dce1da] bg-white p-4">
          <p className="text-xs font-medium text-[#5c6a62]">2차 웹 AI 구술 면접</p>
          <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-[#1c3127]">
            {app.stage2FinalScore !== null
              ? `${app.stage2FinalScore.toFixed(1)} / 50.0`
              : interview?.aiDraftScore !== null && interview?.aiDraftScore !== undefined
                ? `AI 초안 ${interview.aiDraftScore.toFixed(1)}`
                : '미응시'}
          </p>
          <p className="mt-0.5 text-[11px] text-[#6c7a72]">
            {app.stage2FinalizedByName
              ? `확정: ${app.stage2FinalizedByName}`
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
              <h3 className="text-xs font-bold text-[#314038]">
                증빙 링크 ({app.evidenceLinks.length}건)
              </h3>
              {app.evidenceLinks.length === 0 ? (
                <p className="mt-1 text-xs text-[#6c7a72]">첨부된 증빙 링크가 없습니다.</p>
              ) : (
                <ul className="mt-1.5 space-y-1.5">
                  {app.evidenceLinks.map((link, idx) => (
                    <li key={idx}>
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1b5e3b] underline underline-offset-2 hover:text-[#123d26]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        {link.label} ({link.url})
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 지휘관 종합 의견 (부대장 / 참모장 입력 또는 전체 열람) */}
      <section className="rounded-lg border border-[#dce1da] bg-white p-6">
        <div className="flex items-center justify-between border-b border-[#ebeee9] pb-3">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-[#8f6f32]" />
            <h2 className="text-sm font-bold text-[#17201c]">
              지휘관 종합 의견 (10점 만점 · 소속 부대장/참모장 전용)
            </h2>
          </div>
          {app.commanderActorName && (
            <span className="text-xs text-[#54625a]">
              작성자: {app.commanderActorName} (
              {app.commanderActorRole ? ROLE_LABELS[app.commanderActorRole] : '지휘관'})
            </span>
          )}
        </div>

        {isUnitCommander && (app.status === 'STAGE1_SUBMITTED' || app.status === 'STAGE1_REVIEWING') ? (
          <form onSubmit={handleCommanderSave} className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-4">
              <div>
                <label
                  htmlFor="cmd-score"
                  className="block text-xs font-semibold text-[#314038]"
                >
                  지휘관 평가 점수 (0 ~ 10점)
                </label>
                <input
                  id="cmd-score"
                  type="number"
                  step="0.5"
                  min={0}
                  max={10}
                  required
                  value={cmdScore}
                  onChange={(e) => setCmdScore(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#d4dbd2] px-3 py-2 font-mono text-sm outline-none focus:border-[#1c3127]"
                />
              </div>
              <div className="sm:col-span-3">
                <label
                  htmlFor="cmd-text"
                  className="block text-xs font-semibold text-[#314038]"
                >
                  지휘관 종합 의견서 (최소 15자)
                </label>
                <textarea
                  id="cmd-text"
                  rows={3}
                  required
                  value={cmdText}
                  onChange={(e) => setCmdText(e.target.value)}
                  placeholder="대상자의 평시 지휘 통솔력, 부대 기여도, 진급 적격성에 대한 종합 의견을 작성하세요."
                  className="mt-1 w-full rounded-md border border-[#d4dbd2] px-3 py-2 text-sm outline-none focus:border-[#1c3127]"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy === 'commander'}
                className="rounded-md bg-[#8f6f32] px-4 py-2 text-xs font-semibold text-white hover:bg-[#775b26] disabled:opacity-50"
              >
                {busy === 'commander' ? '저장 중...' : '지휘관 종합 의견 저장'}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-4 rounded-md border border-[#ebeee9] bg-[#f9faf8] p-4 text-sm">
            {app.commanderOpinionScore !== null ? (
              <div className="space-y-2">
                <p className="font-mono text-sm font-bold text-[#75561f]">
                  부여 점수: {app.commanderOpinionScore.toFixed(1)} / 10.0점
                </p>
                <p className="whitespace-pre-wrap leading-relaxed text-[#26332c]">
                  {app.commanderOpinionText}
                </p>
              </div>
            ) : (
              <p className="text-xs text-[#6c7a72]">
                아직 소속 부대장 또는 참모장의 종합 의견이 등록되지 않았습니다.
              </p>
            )}
          </div>
        )}
      </section>

      {/* 1차 심의관 채점 및 AI 가채점 초안 패널 */}
      {isBoardReviewer && app.status !== 'WHITELISTED' && (
        <section className="rounded-lg border border-[#dce1da] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ebeee9] pb-3">
            <div>
              <h2 className="text-sm font-bold text-[#17201c]">
                1차 서류 심의 채점표 (50점 만점 · {STAGE1_PASS_CUTOFF}점 이상 2차 진출)
              </h2>
              <p className="mt-0.5 text-xs text-[#54625a]">
                AI 1차 평가 결과를 확인하는 영역입니다. 처장·부장은 최종 인가 전에 점수를 정정할 수 있으며, 정정해도 현재 심의 단계는 유지됩니다.
              </p>
            </div>

            <button
              type="button"
              onClick={handleAiPrescore}
              disabled={busy === 'ai-prescore'}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#1c3127] bg-[#f4f7f5] px-3.5 py-2 text-xs font-semibold text-[#1c3127] hover:bg-[#e5ede8] disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {busy === 'ai-prescore' ? 'AI 가채점 분석 중...' : 'AI 가채점 초안 생성'}
            </button>
          </div>

          {/* AI 가채점 초안 카드 */}
          {app.stage1AiDraft && (
            <div className="mt-4 rounded-md border border-[#cbd9d1] bg-[#f3f8f5] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bot className="h-4 w-4 text-[#1c3127]" />
                  <span className="text-xs font-bold text-[#1c3127]">
                    AI 가채점 초안: {app.stage1AiDraft.suggestedTotal} / 50.0점
                  </span>
                  <span className="font-mono text-[11px] text-[#54625a]">
                    ({app.stage1AiDraft.provider} / {app.stage1AiDraft.model})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={applyAiDraftToInputs}
                  className="rounded bg-[#1c3127] px-3 py-1 text-xs font-semibold text-white hover:bg-[#14241c]"
                >
                  초안 점수 입력란에 반영
                </button>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#26382f]">
                {app.stage1AiDraft.overallSummary}
              </p>
              {app.stage1AiDraft.confidence !== undefined && (
                <p className="mt-2 text-[11px] font-semibold text-[#526258]">
                  AI 분석 신뢰도 참고치: {app.stage1AiDraft.confidence}/100 · 징계 확인 보류: {app.stage1AiDraft.disciplineReviewHold ? '필요' : '아님'}
                </p>
              )}
              {!!app.stage1AiDraft.reviewFlags?.length && (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-[11px] text-[#8a4b24]">
                  {app.stage1AiDraft.reviewFlags.map((flag, index) => <li key={index}>{flag}</li>)}
                </ul>
              )}
              <div className="mt-3 grid gap-2 text-[11px] text-[#3a4d43] sm:grid-cols-2">
                <p>• 징계 ({app.stage1AiDraft.suggestedScores.discipline}/5): {app.stage1AiDraft.rationale.discipline}</p>
                <p>• 사유 ({app.stage1AiDraft.suggestedScores.reason}/10): {app.stage1AiDraft.rationale.reason}</p>
                <p>• 이력 ({app.stage1AiDraft.suggestedScores.dutyHistory}/10): {app.stage1AiDraft.rationale.dutyHistory}</p>
                <p>• 성과 ({app.stage1AiDraft.suggestedScores.achievements}/15): {app.stage1AiDraft.rationale.achievements}</p>
                <p>• 지휘관 의견 ({app.stage1AiDraft.suggestedScores.commanderOpinion}/10): {app.stage1AiDraft.rationale.commanderOpinion}</p>
              </div>
            </div>
          )}

          {/* 기준표 및 점수 입력 */}
          <div className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="discipline-notes"
                className="block text-xs font-semibold text-[#314038]"
              >
                심의관 징계 기록 조회 메모
              </label>
              <input
                id="discipline-notes"
                type="text"
                value={disciplineNotes}
                disabled={isStage1ScoreLocked}
                onChange={(e) => setDisciplineNotes(e.target.value)}
                placeholder="예: 인사기록 조회 결과 무징계 (만점 5점 부여)"
                className="mt-1 w-full rounded-md border border-[#d4dbd2] px-3 py-2 text-sm outline-none focus:border-[#1c3127]"
              />
            </div>

            <div className="overflow-x-auto rounded-md border border-[#e3e7e0]">
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e3e7e0] bg-[#f8f9f7] text-[#54625a]">
                    <th className="px-4 py-2.5">평가 항목</th>
                    <th className="px-4 py-2.5">담당</th>
                    <th className="px-4 py-2.5">채점 기준</th>
                    <th className="px-4 py-2.5 text-right">배점</th>
                    <th className="px-4 py-2.5 text-right">입력 점수</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1ec]">
                  {STAGE1_RUBRIC.map((row) => (
                    <tr key={row.key}>
                      <td className="px-4 py-2.5 font-semibold text-[#17201c]">{row.label}</td>
                      <td className="px-4 py-2.5 text-[#54625a]">{row.owner}</td>
                      <td className="px-4 py-2.5 text-[#54625a]">{row.criteria}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{row.max}점</td>
                      <td className="px-4 py-2.5 text-right">
                        {row.key === 'commanderOpinion' ? (
                          <span className="font-mono font-bold text-[#75561f]">
                            {app.commanderOpinionScore !== null
                              ? app.commanderOpinionScore.toFixed(1)
                              : '미입력'}
                          </span>
                        ) : (
                          <input
                            type="number"
                            step="0.5"
                            min={0}
                            disabled={isStage1ScoreLocked}
                            max={row.max}
                            value={
                              row.key === 'discipline'
                                ? scoreDiscipline
                                : row.key === 'reason'
                                  ? scoreReason
                                  : row.key === 'dutyHistory'
                                    ? scoreDuty
                                    : scoreAchievements
                            }
                            onChange={(e) => {
                              if (row.key === 'discipline') setScoreDiscipline(e.target.value);
                              else if (row.key === 'reason') setScoreReason(e.target.value);
                              else if (row.key === 'dutyHistory') setScoreDuty(e.target.value);
                              else setScoreAchievements(e.target.value);
                            }}
                            className="w-20 rounded border border-[#cfd7ce] px-2 py-1 text-right font-mono text-xs outline-none focus:border-[#1c3127]"
                          />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <label
                htmlFor="stage1-comment"
                className="block text-xs font-semibold text-[#314038]"
              >
                심의관 1차 종합 검토 의견 *
              </label>
              <textarea
                id="stage1-comment"
                rows={2}
                value={stage1Comment}
                disabled={isStage1ScoreLocked}
                onChange={(e) => setStage1Comment(e.target.value)}
                placeholder="1차 채점 근거 및 2차 진출/탈락 소견을 입력하세요."
                className="mt-1 w-full rounded-md border border-[#d4dbd2] px-3 py-2 text-sm outline-none focus:border-[#1c3127]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-[#e3e7e0] bg-[#f8f9f7] px-4 py-3">
              <div className="text-sm">
                <span className="text-[#54625a]">예상 1차 합계: </span>
                <strong className="font-mono text-base text-[#17201c]">
                  {liveStage1Sum.toFixed(1)} / 50.0점
                </strong>
                <span
                  className={`ml-2 rounded px-2 py-0.5 text-xs font-semibold ${
                    liveStage1Sum >= STAGE1_PASS_CUTOFF
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {liveStage1Sum >= STAGE1_PASS_CUTOFF
                    ? '2차 구술 면접 진출 기준 충족'
                    : '35점 미만 (1차 탈락 기준)'}
                </span>
              </div>

              <div className="flex gap-2">
                {isStage1Correction ? (
                  <button
                    type="button"
                    disabled={busy === 'stage1'}
                    onClick={() => handleStage1Save(false)}
                    className="rounded-md bg-[#1c3127] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14241c] disabled:opacity-50"
                  >
                    {busy === 'stage1' ? '점수 정정 저장 중...' : '1차 점수 정정 저장'}
                  </button>
                ) : isStage1ScoreLocked ? (
                  <p className="text-xs font-semibold text-[#6c7a72]">기존 1차 평가 결과입니다. 점수 정정은 인사심의처장 또는 인사참모부장만 할 수 있습니다.</p>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={busy === 'stage1'}
                      onClick={() => handleStage1Save(false)}
                      className="rounded-md border border-[#cfd7ce] bg-white px-3.5 py-2 text-xs font-semibold text-[#1c3127] hover:bg-[#eef2ed]"
                    >
                      중간 임시 저장
                    </button>
                    <button
                      type="button"
                      disabled={busy === 'stage1'}
                      onClick={() => handleStage1Save(true)}
                      className="rounded-md bg-[#1c3127] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14241c]"
                    >
                      1차 평가 확정 및 상태 전환
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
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

          {/* AI 2차 채점 초안 */}
          {interview.aiDraftBreakdown && (
            <div className="mt-4 rounded-md border border-[#d6e0da] bg-[#f5f8f6] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#1c3127]">
                  {interview.aiDraftBreakdown.evaluationStatus === 'FAILED'
                    ? 'AI 채점 실패 · 점수 미평가 (심의관 직접 채점 필요)'
                    : `AI 2차 면접 채점 초안: ${interview.aiDraftScore?.toFixed(1)} / 50.0점`}
                </p>
                <span className="text-xs font-semibold text-[#5c4b27]">
                  무결성 판정: {interview.aiDraftBreakdown.integrityAssessment}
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

          {/* 심의관별 독립 채점 */}
          {isBoardReviewer && interview.status === 'COMPLETED' && (
            <form onSubmit={handlePanelScoreSave} className="mt-5 space-y-4 rounded-md border border-[#d6ded8] bg-[#f8f9f7] p-4">
              <div>
                <h3 className="text-sm font-bold text-[#17201c]">2차 면접 심의관별 독립 채점</h3>
                <p className="mt-1 text-xs text-[#59675f]">AI 점수는 참고 자료입니다. 각 심의관은 답변 전문을 확인하고 본인 판단으로 문항별 점수와 감점 근거를 제출합니다. 만점 미만은 감점 근거가 필수입니다.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {[0, 1, 2, 3].map((index) => {
                  const options = index < 2 ? [10, 8, 6, 4] : [15, 12, 9, 6];
                  return (
                    <div key={index} className="rounded border border-[#dce1da] bg-white p-3">
                      <label className="block text-xs font-bold text-[#26372e]">문항 {index + 1} · {index < 2 ? '공통 10점' : '개별 15점'}</label>
                      <select value={panelScores[index] || ''} onChange={(e) => setPanelScores((prev) => prev.map((v, i) => i === index ? Number(e.target.value) : v))} className="mt-2 w-full rounded border border-[#cfd7ce] bg-white px-3 py-2 text-sm">
                        <option value="" disabled>점수 선택</option>
                        {options.map((score) => <option key={score} value={score}>{score}점</option>)}
                      </select>
                      <textarea rows={2} value={panelReasons[index]} onChange={(e) => setPanelReasons((prev) => prev.map((v, i) => i === index ? e.target.value : v))} placeholder={panelScores[index] < (index < 2 ? 10 : 15) ? '감점 근거를 구체적으로 입력하세요. (필수)' : '평가 근거 (선택)'} className="mt-2 w-full rounded border border-[#cfd7ce] px-3 py-2 text-xs" />
                    </div>
                  );
                })}
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#314038]">종합 심의 의견 *</label>
                <textarea rows={2} required minLength={5} value={panelComment} onChange={(e) => setPanelComment(e.target.value)} placeholder="답변의 강점, 우려 사항 및 상위 계급 수행 가능성을 종합 평가하세요." className="mt-1 w-full rounded border border-[#cfd7ce] bg-white px-3 py-2 text-sm" />
              </div>
              {panelFeedback && <p className="text-xs font-semibold text-[#1c3127]">{panelFeedback}</p>}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#314038]">본인 합계: {panelScores.reduce((sum, score) => sum + score, 0)}/50점 · 제출 심의관: {panelReviews.length}명</span>
                <button type="submit" disabled={busy === 'panel-score' || panelScores.some((score, index) => score <= 0 || (score < (index < 2 ? 10 : 15) && panelReasons[index].trim().length < 5)) || panelComment.trim().length < 5} className="rounded-md bg-[#1c3127] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{busy === 'panel-score' ? '저장 중...' : '본인 독립 채점 제출 / 수정'}</button>
              </div>
              {panelReviews.length > 0 && (
                <div className="overflow-x-auto">
                  <p className="mb-2 text-xs font-bold text-[#314038]">제출된 심의관 점수</p>
                  <table className="w-full text-left text-xs">
                    <thead><tr className="border-b border-[#dce1da] text-[#59675f]"><th className="py-2">심의관</th><th className="py-2">점수</th><th className="py-2">문항별</th></tr></thead>
                    <tbody>{panelReviews.map((review) => <tr key={review.reviewer_id} className="border-b border-[#edf0eb]"><td className="py-2">{review.reviewer_name}</td><td className="py-2 font-mono">{review.total_score}/50</td><td className="py-2">{review.question_scores.map((q) => q.score).join(' / ')}</td></tr>)}</tbody>
                  </table>
                  <p className="mt-2 text-xs font-bold text-[#1c3127]">현재 독립 채점 평균: {(panelReviews.reduce((sum, review) => sum + Number(review.total_score), 0) / panelReviews.length).toFixed(1)}/50점</p>
                </div>
              )}
            </form>
          )}

          {/* 심의관 2차 최종 점수 확정 폼 */}
          {isBoardReviewer && interview.status === 'COMPLETED' && (
            <form
              onSubmit={handleFinalizeStage2}
              className="mt-5 space-y-3 rounded-md border border-[#d6ded8] bg-[#f8f9f7] p-4"
            >
              <h3 className="text-xs font-bold text-[#17201c]">
                심의관 2명 이상 독립 채점 평균 확정 (50점 만점)
              </h3>
              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <label htmlFor="s2-score" className="block text-xs font-semibold text-[#314038]">
                    독립 채점 평균 (자동 계산)
                  </label>
                  <input
                    id="s2-score"
                    type="number"
                    step="0.1"
                    min={0}
                    max={50}
                    readOnly
                    value={stage2Score}
                    onChange={(e) => setStage2Score(e.target.value)}
                    className="mt-1 w-full rounded border border-[#cfd7ce] bg-white px-3 py-2 font-mono text-sm outline-none focus:border-[#1c3127]"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="s2-comment" className="block text-xs font-semibold text-[#314038]">
                    2차 면접 심의 확정 의견 *
                  </label>
                  <input
                    id="s2-comment"
                    type="text"
                    required
                    value={stage2Comment}
                    onChange={(e) => setStage2Comment(e.target.value)}
                    placeholder="대화 로그 및 무결성 지표 검토 후 최종 점수 확정 사유를 입력하세요."
                    className="mt-1 w-full rounded border border-[#cfd7ce] bg-white px-3 py-2 text-sm outline-none focus:border-[#1c3127]"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busy === 'stage2' || panelReviews.length < 2}
                  className="rounded-md bg-[#1c3127] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14241c]"
                >
                  {busy === 'stage2' ? '확정 처리 중...' : panelReviews.length < 2 ? '심의관 2명 독립 채점 후 확정 가능' : '독립 채점 평균 확정 및 처장·부장 상신'}
                </button>
              </div>
            </form>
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

          {isFinalDecider && ['APPROVED', 'REJECTED'].includes(app.status) && (
            <div className="no-print mt-4 space-y-3 rounded-md border border-rose-200 bg-rose-50 p-4">
              <div>
                <p className="text-xs font-bold text-rose-900">최종 결정 취소</p>
                <p className="mt-1 text-xs leading-relaxed text-rose-800">
                  잘못 처리한 인가·반려 결정을 취소하고 최종 인가 대기로 복구합니다. 기존 결정은 삭제하지 않고 감사기록에 보존합니다. 인가번호가 발급된 경우 해당 번호도 무효 처리됩니다.
                </p>
              </div>
              <label htmlFor="final-decision-cancel-reason" className="block text-xs font-bold text-rose-900">
                결정 취소 사유 *
              </label>
              <textarea
                id="final-decision-cancel-reason"
                rows={2}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="예: 심의 대상자를 잘못 확인하여 기존 인가 결정을 취소함"
                className="w-full rounded-md border border-rose-200 bg-white px-3 py-2 text-sm outline-none focus:border-rose-500"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={busy === 'final' || cancelReason.trim().length < 5}
                  onClick={handleCancelFinalDecision}
                  className="rounded-md border border-rose-700 bg-white px-4 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy === 'final' ? '취소 처리 중...' : '최종 인가·반려 결정 취소'}
                </button>
              </div>
            </div>
          )}

          {isFinalDecider &&
            app.status === 'FINAL_APPROVAL_PENDING' && (
              <div className="no-print mt-4 space-y-3 rounded-md border border-[#dfd4bc] bg-[#faf7f0] p-4">
                <label
                  htmlFor="final-decision-comment"
                  className="block text-xs font-bold text-[#5c4820]"
                >
                  처장 / 부장 최종 인가·반려 결재 의견 *
                </label>
                <textarea
                  id="final-decision-comment"
                  rows={2}
                  value={finalComment}
                  onChange={(e) => setFinalComment(e.target.value)}
                  placeholder="최종 진급 인가 승인 또는 반려 사유를 기재하세요."
                  className="w-full rounded-md border border-[#d6c9ae] bg-white px-3 py-2 text-sm outline-none focus:border-[#8f6f32]"
                />
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={busy === 'final'}
                    onClick={() => handleFinalDecision('REJECTED')}
                    className="rounded-md border border-rose-700 bg-white px-4 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-50"
                  >
                    최종 반려 처리
                  </button>
                  <button
                    type="button"
                    disabled={busy === 'final'}
                    onClick={() => handleFinalDecision('APPROVED')}
                    className="rounded-md bg-[#1c3127] px-5 py-2 text-xs font-semibold text-white hover:bg-[#14241c]"
                  >
                    최종 진급 인가 승인 및 발령번호 발급
                  </button>
                </div>
              </div>
            )}

          <pre className="mt-4 overflow-x-auto rounded-md border border-[#dce1da] bg-[#fbfcfa] p-4 font-mono text-xs leading-relaxed text-[#17201c]">
            {reportText}
          </pre>
        </section>
      )}
    </div>
  );
}
