'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Lock, Plus, Send, Trash2 } from 'lucide-react';
import type { EvidenceLink, PromotionApplication } from '@/types/domain';
import { StatusBadge } from '@/components/StatusBadge';

interface ApplicationFormClientProps {
  applications: PromotionApplication[];
}

export function ApplicationFormClient({ applications }: ApplicationFormClientProps) {
  const router = useRouter();
  const openApp = applications.find((a) => a.status === 'WHITELISTED');

  const [disciplineRecordNotes, setDisciplineRecordNotes] = useState('');
  const [enlistmentDate, setEnlistmentDate] = useState('');
  const [currentPosition, setCurrentPosition] = useState('');
  const [timeInGrade, setTimeInGrade] = useState('');
  const [serviceHistorySummary, setServiceHistorySummary] = useState('');
  const [commendationsSummary, setCommendationsSummary] = useState('');
  const [promotionReason, setPromotionReason] = useState('');
  const [dutyPerformanceHistory, setDutyPerformanceHistory] = useState('');
  const [postTransferAchievements, setPostTransferAchievements] = useState('');
  const [futureServicePlan, setFutureServicePlan] = useState('');
  const [evidenceLinks, setEvidenceLinks] = useState<EvidenceLink[]>([
    { label: '', url: '' },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const startedAtRef = useRef<number | null>(null);
  const attemptsRef = useRef(0);
  const [submitAttempts, setSubmitAttempts] = useState(0);
  const integrityRef = useRef<Array<{ type: 'PASTE_BLOCKED' | 'TAB_HIDDEN' | 'WINDOW_BLUR'; elapsedSeconds: number }>>([]);
  const [integrityCounts, setIntegrityCounts] = useState({ paste: 0, tab: 0 });
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  useEffect(() => {
    startedAtRef.current = Date.now();
    const timer = window.setInterval(() => setElapsedSeconds(Math.floor((Date.now() - (startedAtRef.current ?? Date.now())) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    const record = (type: 'TAB_HIDDEN' | 'WINDOW_BLUR') => {
      const elapsedSeconds = Math.max(0, Math.floor((Date.now() - (startedAtRef.current ?? Date.now())) / 1000));
      integrityRef.current.push({ type, elapsedSeconds });
      setIntegrityCounts((prev) => ({ ...prev, tab: prev.tab + 1 }));
    };
    const visibility = () => { if (document.hidden) record('TAB_HIDDEN'); };
    const blur = () => record('WINDOW_BLUR');
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('blur', blur);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('blur', blur);
    };
  }, []);
  function blockCopy(e: React.ClipboardEvent<HTMLFormElement>) {
    e.preventDefault();
    const elapsedSeconds = Math.max(0, Math.floor((Date.now() - (startedAtRef.current ?? Date.now())) / 1000));
    integrityRef.current.push({ type: 'PASTE_BLOCKED', elapsedSeconds });
    setIntegrityCounts((prev) => ({ ...prev, paste: prev.paste + 1 }));
  }
  function blockPaste(e: React.ClipboardEvent<HTMLFormElement>) {
    e.preventDefault();
    const elapsedSeconds = Math.max(0, Math.floor((Date.now() - (startedAtRef.current ?? Date.now())) / 1000));
    integrityRef.current.push({ type: 'PASTE_BLOCKED', elapsedSeconds });
    setIntegrityCounts((prev) => ({ ...prev, paste: prev.paste + 1 }));
  }
  const [error, setError] = useState<string | null>(null);

  if (!openApp) {
    return (
      <div className="space-y-6">
        <div className="border-b border-[#dce1da] pb-5">
          <h1 className="text-2xl font-bold tracking-tight text-[#17201c]">
            1차 진급 신청서 접수
          </h1>
        </div>
        <div className="rounded-lg border border-[#dce1da] bg-white p-8 text-center">
          <Lock className="mx-auto h-8 w-8 text-[#6c7a72]" />
          <h2 className="mt-3 text-base font-bold text-[#17201c]">
            현재 열려 있는 1차 제출 권한이 없습니다
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#54625a]">
            육군연락망이 본인의 로블록스/디스코드 계정을 진급 대상자 화이트리스트에 등록해야 1차 서류 제출 화면이 열립니다. 이미 제출한 신청서가 있다면 아래에서 진행 상태를 확인하세요.
          </p>

          {applications.length > 0 && (
            <div className="mx-auto mt-6 max-w-xl divide-y divide-[#eef1ec] rounded-md border border-[#dce1da] text-left">
              {applications.map((app) => (
                <div
                  key={app.id}
                  className="flex items-center justify-between gap-4 px-4 py-3"
                >
                  <div>
                    <p className="font-mono text-xs text-[#606e66]">{app.documentNumber}</p>
                    <p className="text-sm font-semibold text-[#17201c]">
                      {app.unitName} · {app.currentRank} → {app.targetRank}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={app.status} />
                    <Link
                      href={`/applications/${app.id}`}
                      className="rounded border border-[#cfd7ce] px-3 py-1.5 text-xs font-semibold text-[#1c3127] hover:bg-[#eef2ed]"
                    >
                      열람
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  function addLinkRow() {
    if (evidenceLinks.length >= 10) return;
    setEvidenceLinks((prev) => [...prev, { label: '', url: '' }]);
  }

  function removeLinkRow(index: number) {
    setEvidenceLinks((prev) => prev.filter((_, i) => i !== index));
  }

  function updateLinkRow(index: number, field: 'label' | 'url', value: string) {
    setEvidenceLinks((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!openApp) return;
    attemptsRef.current += 1;
    setSubmitAttempts(attemptsRef.current);
    setSubmitting(true);
    setError(null);

    const cleanedLinks = evidenceLinks.filter(
      (link) => link.label.trim().length > 0 && link.url.trim().length > 0
    );

    try {
      const res = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicationId: openApp.id,
          serviceNumber: '',
          enlistmentDate,
          disciplineRecordNotes,
          currentPosition,
          timeInGrade,
          serviceHistorySummary,
          commendationsSummary: commendationsSummary || '해당 없음',
          promotionReason,
          dutyPerformanceHistory,
          postTransferAchievements,
          futureServicePlan,
          evidenceLinks: cleanedLinks,
          applicationDurationSeconds: Math.max(0, Math.floor((Date.now() - (startedAtRef.current ?? Date.now())) / 1000)),
          applicationSubmitAttempts: attemptsRef.current,
          applicationPasteBlockCount: integrityRef.current.filter((event) => event.type === 'PASTE_BLOCKED').length,
          applicationTabSwitchCount: integrityRef.current.filter((event) => event.type !== 'PASTE_BLOCKED').length,
          applicationIntegrityEvents: integrityRef.current,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || '신청서 제출에 실패했습니다.');
        return;
      }

      router.push(`/applications/${openApp.id}`);
    } catch {
      setError('제출 요청 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="border-b border-[#dce1da] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-xs font-semibold text-[#606e66]">
              {openApp.documentNumber} · {openApp.cycleName}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#17201c]">
              1차 진급 심의 신청서 작성
            </h1>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900">
            <CheckCircle2 className="h-3.5 w-3.5" />
            화이트리스트 제출 권한 확인됨
          </span>
        </div>
      </div>

      {/* 고정 인적·신청사항 */}
      <section className="grid gap-4 rounded-lg border border-[#dce1da] bg-[#f8f9f7] p-5 sm:grid-cols-4">
        <div>
          <p className="text-[11px] font-semibold text-[#606e66]">로블록스 닉네임</p>
          <p className="mt-1 text-sm font-bold text-[#17201c]">{openApp.robloxNickname}</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold text-[#606e66]">디스코드 계정</p>
          <p className="mt-1 font-mono text-xs font-semibold text-[#17201c]">
            @{openApp.discordUsername}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold text-[#606e66]">소속 부대</p>
          <p className="mt-1 text-sm font-bold text-[#17201c]">{openApp.unitName}</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold text-[#606e66]">진급 신청 계급</p>
          <p className="mt-1 text-sm font-bold text-[#8f6f32]">
            {openApp.currentRank} → {openApp.targetRank}
          </p>
        </div>
      </section>

      <form onSubmit={handleSubmit} onPasteCapture={blockPaste} onCopyCapture={blockCopy} onCutCapture={blockCopy} className="space-y-6">
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <strong>작성 무결성 기록</strong> · 작성 시간 {elapsedSeconds}초 · 복사/붙여넣기 차단 차단 {integrityCounts.paste}회 · 탭/창 이탈 {integrityCounts.tab}회 · 제출 시도 {submitAttempts}회
          <p className="mt-1">브라우저 환경에서 기록되는 참고자료이며, 기록만으로 부정행위를 확정하지 않습니다.</p>
        </div>
        {error && (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
            {error}
          </div>
        )}

        {/* 1. 인적 및 복무 기본정보 */}
        <section className="space-y-4 rounded-lg border border-[#dce1da] bg-white p-6">
          <h2 className="border-b border-[#ebeee9] pb-2.5 text-sm font-bold text-[#17201c]">
            1. 인적사항 및 복무정보
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="app-enlist-date" className="block text-xs font-semibold text-[#314038]">
                입대일 *
              </label>
              <input
                id="app-enlist-date"
                type="date"
                required
                value={enlistmentDate}
                onChange={(e) => setEnlistmentDate(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#d4dbd2] px-3 py-2 text-sm outline-none focus:border-[#1c3127]"
              />
            </div>
            <div>
              <label htmlFor="app-position" className="block text-xs font-semibold text-[#314038]">
                현재 보직 *
              </label>
              <input
                id="app-position"
                type="text"
                required
                placeholder="예: 제1보병사단 작전과 계획장교"
                value={currentPosition}
                onChange={(e) => setCurrentPosition(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#d4dbd2] px-3 py-2 text-sm outline-none focus:border-[#1c3127]"
              />
            </div>
            <div>
              <label htmlFor="app-tig" className="block text-xs font-semibold text-[#314038]">
                현 계급 복무 기간 *
              </label>
              <input
                id="app-tig"
                type="text"
                required
                placeholder="예: 1년 2개월"
                value={timeInGrade}
                onChange={(e) => setTimeInGrade(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#d4dbd2] px-3 py-2 text-sm outline-none focus:border-[#1c3127]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="app-discipline-record" className="block text-xs font-semibold text-[#314038]">
              공식 징계·주의·경고 기록 (필수 확인)
            </label>
            <textarea
              id="app-discipline-record"
              rows={3}
              value={disciplineRecordNotes}
              onChange={(e) => setDisciplineRecordNotes(e.target.value)}
              placeholder="공식 기록을 확인한 결과를 기재하세요. 예: 공식 징계·주의·경고 기록 없음(조회 기준일: YYYY-MM-DD) / 처분명·일자·조치 내용. 확인하지 못했다면 미확인으로 기재하세요."
              className="mt-1 w-full rounded-md border border-[#d4dbd2] px-3 py-2 text-sm outline-none focus:border-[#1c3127]"
            />
            <p className="mt-1 text-[11px] text-[#68766e]">미입력은 무징계로 처리되지 않으며, AI가 징계 심의 확인 보류로 표시합니다.</p>
          </div>

          <div>
            <label htmlFor="app-history-summary" className="block text-xs font-semibold text-[#314038]">
              누적 복무 및 보직 이력 요약 * (10자 이상)
            </label>
            <textarea
              id="app-history-summary"
              required
              rows={2}
              value={serviceHistorySummary}
              onChange={(e) => setServiceHistorySummary(e.target.value)}
              placeholder="주요 경유 보직 및 기간을 시간순으로 요약하세요."
              className="mt-1 w-full rounded-md border border-[#d4dbd2] px-3 py-2 text-sm outline-none focus:border-[#1c3127]"
            />
          </div>

          <div>
            <label htmlFor="app-commendations" className="block text-xs font-semibold text-[#314038]">
              상훈 및 표창 이력
            </label>
            <input
              id="app-commendations"
              type="text"
              value={commendationsSummary}
              onChange={(e) => setCommendationsSummary(e.target.value)}
              placeholder="예: 사단장 표창 1회, 여단장 감사장 2회 (없으면 비워두세요)"
              className="mt-1 w-full rounded-md border border-[#d4dbd2] px-3 py-2 text-sm outline-none focus:border-[#1c3127]"
            />
          </div>
        </section>

        {/* 2. 평가 핵심 서술 항목 */}
        <section className="space-y-5 rounded-lg border border-[#dce1da] bg-white p-6">
          <h2 className="border-b border-[#ebeee9] pb-2.5 text-sm font-bold text-[#17201c]">
            2. 1차 심의 평가 서술 항목 (총 35점 배점 대상)
          </h2>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="app-reason" className="text-xs font-semibold text-[#314038]">
                진급 신청 사유 (배점 10점 · 최소 30자) *
              </label>
              <span className="font-mono text-[11px] text-[#6c7a72]">
                {promotionReason.length}자
              </span>
            </div>
            <textarea
              id="app-reason"
              required
              rows={4}
              value={promotionReason}
              onChange={(e) => setPromotionReason(e.target.value)}
              placeholder="진급 후 지휘·참모로서의 비전, 부대 기여 목표, 사명감을 구체적으로 서술하세요."
              className="mt-1 w-full rounded-md border border-[#d4dbd2] px-3 py-2 text-sm leading-relaxed outline-none focus:border-[#1c3127]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="app-duty" className="text-xs font-semibold text-[#314038]">
                직무 수행 이력 (배점 10점 · 최소 30자) *
              </label>
              <span className="font-mono text-[11px] text-[#6c7a72]">
                {dutyPerformanceHistory.length}자
              </span>
            </div>
            <textarea
              id="app-duty"
              required
              rows={4}
              value={dutyPerformanceHistory}
              onChange={(e) => setDutyPerformanceHistory(e.target.value)}
              placeholder="담당 보직에서 수행한 정규 훈련, 행정·작전 통제, 규정 준수 이력을 기술하세요."
              className="mt-1 w-full rounded-md border border-[#d4dbd2] px-3 py-2 text-sm leading-relaxed outline-none focus:border-[#1c3127]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="app-achievements" className="text-xs font-semibold text-[#314038]">
                전입 후 업무 성과 (배점 15점 · 최소 30자) *
              </label>
              <span className="font-mono text-[11px] text-[#6c7a72]">
                {postTransferAchievements.length}자
              </span>
            </div>
            <textarea
              id="app-achievements"
              required
              rows={4}
              value={postTransferAchievements}
              onChange={(e) => setPostTransferAchievements(e.target.value)}
              placeholder="현 부대 전입 이후 달성한 정량적·객관적 성과와 개선 사례를 작성하세요."
              className="mt-1 w-full rounded-md border border-[#d4dbd2] px-3 py-2 text-sm leading-relaxed outline-none focus:border-[#1c3127]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="app-future-plan" className="text-xs font-semibold text-[#314038]">향후 복무 계획 (최소 30자) *</label>
              <span className="font-mono text-[11px] text-[#6c7a72]">{futureServicePlan.length}자</span>
            </div>
            <textarea id="app-future-plan" required rows={4} minLength={30} maxLength={4000} value={futureServicePlan} onChange={(e) => setFutureServicePlan(e.target.value)} placeholder="진급 후 맡고자 하는 역할, 개선할 업무, 부대와 조직에 기여할 구체적인 계획을 작성하세요." className="mt-1 w-full rounded-md border border-[#d4dbd2] px-3 py-2 text-sm leading-relaxed outline-none focus:border-[#1c3127]" />
            <p className="mt-1 text-[11px] text-[#6c7a72]">참고 서술 항목이며 별도 배점은 없습니다. AI는 진급 사유와 함께 맥락을 검토합니다.</p>
          </div>

          {/* 증빙 링크 */}
          <div className="space-y-2.5 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#314038]">
                업무 성과 증빙 링크 (문서, 스크린샷, 공문 URL)
              </span>
              <button
                type="button"
                onClick={addLinkRow}
                className="inline-flex items-center gap-1 rounded border border-[#ced6cd] px-2.5 py-1 text-xs font-semibold text-[#1c3127] hover:bg-[#eef2ed]"
              >
                <Plus className="h-3.5 w-3.5" />
                링크 추가
              </button>
            </div>

            {evidenceLinks.map((link, idx) => (
              <div key={idx} className="grid gap-2 sm:grid-cols-12">
                <input
                  type="text"
                  placeholder="증빙 제목 (예: 훈련 결과보고서)"
                  value={link.label}
                  onChange={(e) => updateLinkRow(idx, 'label', e.target.value)}
                  className="rounded-md border border-[#d4dbd2] px-3 py-2 text-xs outline-none focus:border-[#1c3127] sm:col-span-4"
                />
                <input
                  type="url"
                  placeholder="https://..."
                  value={link.url}
                  onChange={(e) => updateLinkRow(idx, 'url', e.target.value)}
                  className="rounded-md border border-[#d4dbd2] px-3 py-2 font-mono text-xs outline-none focus:border-[#1c3127] sm:col-span-7"
                />
                <button
                  type="button"
                  onClick={() => removeLinkRow(idx)}
                  className="inline-flex items-center justify-center rounded-md border border-[#e3d8d8] text-rose-700 hover:bg-rose-50 sm:col-span-1"
                  aria-label="링크 삭제"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>

        <div className="flex items-center justify-between rounded-lg border border-[#dce1da] bg-[#f8f9f7] px-5 py-4">
          <p className="text-xs text-[#54625a]">
            제출 즉시 소속 부대 지휘관 및 심의관에게 디스코드 보안 요약 알림이 발송됩니다.
          </p>
          <button
            id="app-submit-btn"
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-md bg-[#1c3127] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#14241c] disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {submitting ? '접수 처리 중...' : '1차 진급 신청서 최종 제출'}
          </button>
        </div>
      </form>
    </div>
  );
}
