'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, ShieldCheck, UserPlus } from 'lucide-react';
import type { PromotionWhitelist } from '@/types/domain';
import { ARMY_RANKS, ARMY_UNITS } from '@/lib/constants';
import { StatusBadge } from '@/components/StatusBadge';

interface WhitelistManagerProps {
  initialWhitelists: PromotionWhitelist[];
}

export function WhitelistManager({ initialWhitelists }: WhitelistManagerProps) {
  const [whitelists, setWhitelists] = useState<PromotionWhitelist[]>(initialWhitelists);
  const [robloxNickname, setRobloxNickname] = useState('');
  const [discordUsername, setDiscordUsername] = useState('');
  const [discordId, setDiscordId] = useState('');
  const [currentRank, setCurrentRank] = useState<string>('소령');
  const [targetRank, setTargetRank] = useState<string>('중령');
  const [unitName, setUnitName] = useState<string>('제3보병사단');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [pendingRevocationIds, setPendingRevocationIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleRevoke(wl: PromotionWhitelist) {
    const retrying = pendingRevocationIds.includes(wl.id);
    if (!window.confirm(retrying ? `${wl.robloxNickname} 대상자의 남은 진급 신청 권한 회수 작업을 재시도할까요?` : `${wl.robloxNickname} 대상자의 화이트리스트를 비활성화하고 진급 신청 권한을 회수할까요? 기존 신청서와 심사 이력은 보존됩니다.`)) return;
    setRevokingId(wl.id);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/whitelist/${wl.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || '권한 회수에 실패했습니다.');
        return;
      }
      setWhitelists((items) => items.map((item) => item.id === wl.id ? { ...item, isActive: false } : item));
      if (data.accessRevocationPending || data.auditLogPending) {
        setPendingRevocationIds((ids) => ids.includes(wl.id) ? ids : [...ids, wl.id]);
        setSuccessMsg(data.accessRevocationPending
          ? wl.robloxNickname + ' 화이트리스트는 비활성화됐지만 계정 진급 권한 회수 후속 작업이 남았습니다. 아래 재시도 버튼으로 마무리하세요.'
          : wl.robloxNickname + ' 권한은 회수됐지만 감사 로그 저장에 실패했습니다. 아래 버튼으로 기록 저장을 재시도할 수 있습니다.');
      } else {
        setPendingRevocationIds((ids) => ids.filter((id) => id !== wl.id));
        setSuccessMsg(wl.robloxNickname + ' 대상자의 진급 신청 권한을 회수했습니다. 기존 기록은 보존되었습니다.');
      }
    } catch {
      setError('네트워크 오류로 권한을 회수하지 못했습니다.');
    } finally {
      setRevokingId(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/whitelist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          robloxNickname,
          discordUsername,
          discordId,
          currentRank,
          targetRank,
          unitName,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || '대상자 등록에 실패했습니다.');
        return;
      }

      setWhitelists((prev) => [data.whitelist, ...prev]);
      setRobloxNickname('');
      setDiscordUsername('');
      setDiscordId('');
      setNotes('');
      setSuccessMsg(
        `${data.whitelist.robloxNickname} 대상자의 관리번호 ${data.whitelist.cycleName} 발급 및 1차 제출 권한이 열렸습니다. (${
          data.webhook?.sent
            ? '디스코드 웹훅 발송 완료'
            : data.webhook?.reason || '웹훅 백그라운드 전송 중'
        })${data.auditLogPending ? ' 단, 감사 로그 저장에 실패해 관리자 확인이 필요합니다.' : ''}`
      );
    } catch {
      setError('네트워크 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[#dce1da] pb-5">
        <p className="text-xs font-semibold tracking-wider text-[#627068]">
          육군연락망 전용 권한 부여 (화이트리스트)
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#17201c]">
          진급 대상자 등록 및 1차 제출 권한 관리
        </h1>
        <p className="mt-1 text-sm text-[#4a5750]">
          등록된 디스코드 ID / 로블록스 계정에 한해 1차 진급 신청서 작성 권한이 자동으로 개방됩니다.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* 등록 폼 */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-lg border border-[#dce1da] bg-white p-6 xl:col-span-5"
        >
          <div className="flex items-center gap-2 border-b border-[#ebeee9] pb-3">
            <UserPlus className="h-4 w-4 text-[#1c3127]" />
            <h2 className="text-sm font-bold text-[#17201c]">신규 진급 대상자 화이트리스트 등록</h2>
          </div>

          {error && (
            <div className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="flex items-start gap-2 rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="wl-roblox" className="block text-xs font-semibold text-[#314038]">
                로블록스 닉네임 *
              </label>
              <input
                id="wl-roblox"
                type="text"
                required
                placeholder="예: ROKA_KimMS"
                value={robloxNickname}
                onChange={(e) => setRobloxNickname(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#d4dbd2] px-3 py-2 text-sm outline-none focus:border-[#1c3127]"
              />
            </div>

            <div>
              <label htmlFor="wl-discord-user" className="block text-xs font-semibold text-[#314038]">
                디스코드 닉네임 *
              </label>
              <input
                id="wl-discord-user"
                type="text"
                required
                placeholder="예: kim_ms_maj"
                value={discordUsername}
                onChange={(e) => setDiscordUsername(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#d4dbd2] px-3 py-2 text-sm outline-none focus:border-[#1c3127]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="wl-discord-id" className="block text-xs font-semibold text-[#314038]">
              디스코드 고유 ID (15~22자리 숫자) *
            </label>
            <input
              id="wl-discord-id"
              type="text"
              required
              placeholder="예: 556677889900112233"
              value={discordId}
              onChange={(e) => setDiscordId(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#d4dbd2] px-3 py-2 font-mono text-sm outline-none focus:border-[#1c3127]"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="wl-current-rank" className="block text-xs font-semibold text-[#314038]">
                현 계급
              </label>
              <select
                id="wl-current-rank"
                value={currentRank}
                onChange={(e) => setCurrentRank(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#d4dbd2] bg-white px-2.5 py-2 text-sm outline-none focus:border-[#1c3127]"
              >
                {ARMY_RANKS.map((rank) => (
                  <option key={rank} value={rank}>
                    {rank}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="wl-target-rank" className="block text-xs font-semibold text-[#314038]">
                진급 계급
              </label>
              <select
                id="wl-target-rank"
                value={targetRank}
                onChange={(e) => setTargetRank(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#d4dbd2] bg-white px-2.5 py-2 text-sm outline-none focus:border-[#1c3127]"
              >
                {ARMY_RANKS.map((rank) => (
                  <option key={rank} value={rank}>
                    {rank}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="wl-unit" className="block text-xs font-semibold text-[#314038]">
                소속 부대
              </label>
              <select
                id="wl-unit"
                value={unitName}
                onChange={(e) => setUnitName(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#d4dbd2] bg-white px-2.5 py-2 text-sm outline-none focus:border-[#1c3127]"
              >
                {ARMY_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="wl-notes" className="block text-xs font-semibold text-[#314038]">
              부대장 종합의견 (선택)
            </label>
            <textarea
              id="wl-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="신청자에 대한 종합 평가 및 추천 의견을 구체적으로 작성하세요."
              className="mt-1 w-full rounded-md border border-[#d4dbd2] px-3 py-2 text-sm outline-none focus:border-[#1c3127]"
            />
          </div>

          <button
            id="wl-submit-btn"
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-[#1c3127] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#14241c] disabled:opacity-50"
          >
            {submitting ? '등록 및 권한 개방 중...' : '화이트리스트 등록 및 1차 권한 부여'}
          </button>
        </form>

        {/* 등록 목록 */}
        <section className="rounded-lg border border-[#dce1da] bg-white xl:col-span-7">
          <div className="flex items-center justify-between border-b border-[#ebeee9] px-5 py-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#1c3127]" />
              <h2 className="text-sm font-bold text-[#17201c]">
                등록된 진급 대상자 목록 ({whitelists.length}명)
              </h2>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e5e9e3] bg-[#f8f9f7] text-[#54625a]">
                  <th className="px-4 py-3 font-semibold">로블록스 / 디스코드</th>
                  <th className="px-4 py-3 font-semibold">소속 · 계급</th>
                  <th className="px-4 py-3 font-semibold">진행 상태</th>
                  <th className="px-4 py-3 font-semibold">등록자</th>
                  <th className="px-4 py-3 text-right font-semibold">문서</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1ec]">
                {whitelists.map((wl) => (
                  <tr key={wl.id} className="hover:bg-[#f9faf8]">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#17201c]">{wl.robloxNickname}</p>
                      <p className="font-mono text-[11px] text-[#64726a]">
                        @{wl.discordUsername} ({wl.discordId})
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#2c3a33]">{wl.unitName}</p>
                      <p className="font-semibold text-[#8f6f32]">
                        {wl.currentRank} → {wl.targetRank}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      {wl.applicationStatus ? (
                        <StatusBadge status={wl.applicationStatus} />
                      ) : (
                        <span className="text-[#6c7a72]">{wl.isActive ? '권한 개방' : '권한 회수됨'}</span>
                      )}
                      {!wl.isActive && <p className="mt-1 text-[10px] text-rose-700">비활성</p>}
                    </td>
                    <td className="px-4 py-3 text-[#4a5750]">{wl.registeredByName}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex flex-col items-end gap-2">
                        {wl.applicationId && (
                          <Link
                            href={`/applications/${wl.applicationId}`}
                            className="rounded border border-[#cfd7ce] px-2.5 py-1 font-semibold text-[#1c3127] hover:bg-[#eef2ed]"
                          >
                            열람
                          </Link>
                        )}
                        {wl.isActive || pendingRevocationIds.includes(wl.id) ? (
                          <button
                            type="button"
                            onClick={() => handleRevoke(wl)}
                            disabled={revokingId === wl.id}
                            className="rounded border border-rose-200 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                          >
                            {revokingId === wl.id ? '회수 중...' : pendingRevocationIds.includes(wl.id) ? '권한 회수 재시도' : '권한 회수'}
                          </button>
                        ) : (
                          <span className="text-[10px] text-[#8a958e]">비활성화됨</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
