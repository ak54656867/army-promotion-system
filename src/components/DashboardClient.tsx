'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  FilePenLine,
  Mic,
  Search,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import type { PromotionApplication, PromotionStatus, UserProfile } from '@/types/domain';
import {
  canMakeFinalDecision,
  canManageWhitelist,
  canReviewStage1Or2,
  canWriteCommanderOpinion,
  CURRENT_PROMOTION_CYCLE,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  STAGE1_PASS_CUTOFF,
  STATUS_LABELS,
} from '@/lib/constants';
import { StatusBadge } from '@/components/StatusBadge';

interface DashboardClientProps {
  user: UserProfile;
  applications: PromotionApplication[];
}

export function DashboardClient({ user, applications }: DashboardClientProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const stats = useMemo(() => {
    const total = applications.length;
    const stage1Waiting = applications.filter(
      (a) => a.status === 'STAGE1_SUBMITTED' || a.status === 'STAGE1_REVIEWING'
    ).length;
    const stage2Ready = applications.filter(
      (a) =>
        a.status === 'STAGE2_INTERVIEW_PENDING' ||
        a.status === 'STAGE2_INTERVIEW_IN_PROGRESS' ||
        a.status === 'STAGE2_REVIEW_PENDING'
    ).length;
    const finalWaiting = applications.filter(
      (a) => a.status === 'FINAL_APPROVAL_PENDING'
    ).length;
    const approved = applications.filter((a) => a.status === 'APPROVED').length;
    return { total, stage1Waiting, stage2Ready, finalWaiting, approved };
  }, [applications]);

  const filteredApps = useMemo(() => {
    return applications
      .filter((app) => {
        const matchesStatus = statusFilter === 'ALL' || app.status === statusFilter;
        const q = searchQuery.trim().toLowerCase();
        if (!q) return matchesStatus;
        return (
          matchesStatus &&
          (app.documentNumber.toLowerCase().includes(q) ||
            app.robloxNickname.toLowerCase().includes(q) ||
            app.discordUsername.toLowerCase().includes(q) ||
            app.unitName.toLowerCase().includes(q) ||
            app.targetRank.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        // 문서번호의 연도와 일련번호를 기준으로 최신 번호가 위에 오도록 정렬합니다.
        const parseDocumentNumber = (value: string) => {
          const match = value.match(/ROKA-HR-(\\d+)-(\\d+)$/i);
          return match ? Number(match[1]) * 1_000_000 + Number(match[2]) : -1;
        };
        return parseDocumentNumber(b.documentNumber) - parseDocumentNumber(a.documentNumber);
      });
  }, [applications, searchQuery, statusFilter]);

  // 신청자 본인에게 열린 즉시 수행 작업 계산
  const myPendingApply = applications.find(
    (a) => a.discordId === user.discordId && a.status === 'WHITELISTED'
  );
  const myPendingInterview = applications.find(
    (a) =>
      a.discordId === user.discordId &&
      (a.status === 'STAGE2_INTERVIEW_PENDING' ||
        a.status === 'STAGE2_INTERVIEW_IN_PROGRESS')
  );

  return (
    <div className="space-y-6">
      {/* 페이지 타이틀 및 역할 요약 */}
      <section className="flex flex-col justify-between gap-4 border-b border-[#dce1da] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#627068]">
            {CURRENT_PROMOTION_CYCLE}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#17201c]">
            진급 심의 통합 상황판
          </h1>
          <p className="mt-1 text-sm text-[#4a5750]">
            [{ROLE_LABELS[user.role]}] {ROLE_DESCRIPTIONS[user.role]}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canManageWhitelist(user.role) && (
            <Link
              href="/whitelist"
              className="inline-flex items-center gap-2 rounded-md bg-[#1c3127] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#14241c]"
            >
              <UserPlus className="h-4 w-4" />
              대상자 화이트리스트 등록
            </Link>
          )}
          {myPendingApply && (
            <Link
              href="/apply"
              className="inline-flex items-center gap-2 rounded-md bg-[#1c3127] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#14241c]"
            >
              <FilePenLine className="h-4 w-4" />
              1차 진급 신청서 작성
            </Link>
          )}
          {myPendingInterview && (
            <Link
              href={`/interview/${myPendingInterview.id}`}
              className="inline-flex items-center gap-2 rounded-md bg-[#8f6f32] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#775b26]"
            >
              <Mic className="h-4 w-4" />
              2차 웹 AI 구술 면접 응시
            </Link>
          )}
          {canMakeFinalDecision(user.role) && (
            <Link
              href="/reports"
              className="inline-flex items-center gap-2 rounded-md border border-[#1c3127] bg-white px-4 py-2.5 text-sm font-semibold text-[#1c3127] transition hover:bg-[#eef2ed]"
            >
              <CheckCircle2 className="h-4 w-4" />
              최종 인가 · 보고서 센터
            </Link>
          )}
        </div>
      </section>

      {/* 역할별 우선 조치 배너 */}
      {user.role === 'applicant' && user.promotionAccessEnabled !== false && myPendingInterview && (
        <div className="flex flex-col items-start justify-between gap-4 rounded-lg border border-[#c6dbc9] bg-[#edf6ef] p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-bold text-[#19462d]">
              1차 서류 심의 통과 ({myPendingInterview.stage1Total}/50점) — 2차 웹 AI 구술 면접 대상자
            </p>
            <p className="mt-1 text-xs text-[#2d5a40]">
              디스코드 음성 일정 조율 없이 웹 면접실에서 즉시 AI 구술 면접을 응시할 수 있습니다. (제한시간 타이머·붙여넣기 차단·이탈 감지 적용)
            </p>
          </div>
          <Link
            href={`/interview/${myPendingInterview.id}`}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[#1c3127] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14241c]"
          >
            면접실 입장
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {canWriteCommanderOpinion(user.role) && (
        <div className="flex items-start gap-3 rounded-lg border border-[#e3d7be] bg-[#faf6ec] p-4">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#8f6f32]" />
          <div className="text-xs leading-relaxed text-[#5c4820]">
            <p className="font-semibold text-[#6e531d]">
              소속 부대 범위 통제 적용 중 ({user.unitName})
            </p>
            <p className="mt-0.5">
              부대장·참모장 계정은 보안 정책(RLS 및 서버 API 검증)에 따라{' '}
              <strong>{user.unitName}</strong> 소속 대상자 건만 열람되며, 1차 평가 항목 중{' '}
              <strong>지휘관 종합 의견(10점)</strong>을 직접 입력할 수 있습니다.
            </p>
          </div>
        </div>
      )}

      {/* 핵심 지표 바 */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-lg border border-[#dce1da] bg-white p-4">
          <p className="text-xs font-medium text-[#5c6a62]">열람 대상 총계</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#17201c]">
            {stats.total}
            <span className="ml-1 font-sans text-xs font-normal text-[#6c7a72]">건</span>
          </p>
        </div>
        <div className="rounded-lg border border-[#dce1da] bg-white p-4">
          <p className="text-xs font-medium text-[#5c6a62]">1차 서류 심의</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#0f5b78]">
            {stats.stage1Waiting}
            <span className="ml-1 font-sans text-xs font-normal text-[#6c7a72]">건</span>
          </p>
        </div>
        <div className="rounded-lg border border-[#dce1da] bg-white p-4">
          <p className="text-xs font-medium text-[#5c6a62]">2차 AI 면접 단계</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#1d6342]">
            {stats.stage2Ready}
            <span className="ml-1 font-sans text-xs font-normal text-[#6c7a72]">건</span>
          </p>
        </div>
        <div className="rounded-lg border border-[#dce1da] bg-white p-4">
          <p className="text-xs font-medium text-[#5c6a62]">최종 인가 대기</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#8f6f32]">
            {stats.finalWaiting}
            <span className="ml-1 font-sans text-xs font-normal text-[#6c7a72]">건</span>
          </p>
        </div>
        <div className="rounded-lg border border-[#dce1da] bg-white p-4">
          <p className="text-xs font-medium text-[#5c6a62]">최종 인가 완료</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#1c3127]">
            {stats.approved}
            <span className="ml-1 font-sans text-xs font-normal text-[#6c7a72]">건</span>
          </p>
        </div>
      </section>

      {/* 필터 및 심의 목록 테이블 */}
      <section className="rounded-lg border border-[#dce1da] bg-white">
        <div className="flex flex-col justify-between gap-3 border-b border-[#e5e9e3] px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-[#1c3127]" />
            <h2 className="text-sm font-bold text-[#17201c]">진급 심의 진행 대장</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#6c7a72]" />
              <input
                id="dashboard-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="문서번호·닉네임·부대 검색"
                className="w-52 rounded-md border border-[#d4dbd2] bg-[#fafbf9] py-1.5 pl-8 pr-3 text-xs outline-none focus:border-[#1c3127] focus:bg-white"
              />
            </div>

            <select
              id="dashboard-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-md border border-[#d4dbd2] bg-[#fafbf9] px-2.5 py-1.5 text-xs outline-none focus:border-[#1c3127]"
            >
              <option value="ALL">전체 상태</option>
              {(Object.keys(STATUS_LABELS) as PromotionStatus[]).map((st) => (
                <option key={st} value={st}>
                  {STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e5e9e3] bg-[#f8f9f7] text-xs font-semibold text-[#54625a]">
                <th className="px-5 py-3">문서번호</th>
                <th className="px-4 py-3">대상자 (로블록스 / 디스코드)</th>
                <th className="px-4 py-3">소속 부대</th>
                <th className="px-4 py-3">계급 변동</th>
                <th className="px-4 py-3 text-right">1차 (50)</th>
                <th className="px-4 py-3 text-right">2차 (50)</th>
                <th className="px-4 py-3">진행 상태</th>
                <th className="px-5 py-3 text-right">조치</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1ec]">
              {filteredApps.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-sm text-[#6c7a72]">
                    표시할 진급 심의 건이 없습니다.
                  </td>
                </tr>
              ) : (
                filteredApps.map((app) => {
                  const stage1Passed = app.stage1Total >= STAGE1_PASS_CUTOFF;
                  return (
                    <tr key={app.id} className="transition-colors hover:bg-[#f9faf8]">
                      <td className="px-5 py-3.5 font-mono text-xs font-medium text-[#37463e]">
                        {app.documentNumber}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#17201c]">{app.robloxNickname}</p>
                        <p className="font-mono text-xs text-[#64726a]">
                          @{app.discordUsername}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-[#314038]">
                        {app.unitName}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-[#17201c]">
                        {app.currentRank} →{' '}
                        <span className="text-[#8f6f32]">{app.targetRank}</span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">
                        {app.stage1Total > 0 ? (
                          <span
                            className={
                              stage1Passed
                                ? 'font-semibold text-[#1b5e3b]'
                                : 'font-semibold text-rose-700'
                            }
                          >
                            {app.stage1Total.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-[#9aa69f]">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">
                        {app.stage2FinalScore !== null ? (
                          <span className="font-semibold text-[#1c3127]">
                            {app.stage2FinalScore.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-[#9aa69f]">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={app.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          {app.status === 'WHITELISTED' &&
                            user.role === 'applicant' &&
                            app.discordId === user.discordId && (
                              <Link
                                href="/apply"
                                className="rounded bg-[#1c3127] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#14241c]"
                              >
                                서류 작성
                              </Link>
                            )}
                          {(app.status === 'STAGE2_INTERVIEW_PENDING' ||
                            app.status === 'STAGE2_INTERVIEW_IN_PROGRESS') &&
                            (app.discordId === user.discordId ||
                              canReviewStage1Or2(user.role)) && (
                              <Link
                                href={`/interview/${app.id}`}
                                className="rounded bg-[#8f6f32] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#775b26]"
                              >
                                AI 면접실
                              </Link>
                            )}
                          <Link
                            href={`/applications/${app.id}`}
                            className="inline-flex items-center gap-1 rounded border border-[#ced6cd] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1c3127] hover:bg-[#eef2ed]"
                          >
                            상세 열람
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
