'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ARMY_RANKS, ARMY_UNITS } from '@/lib/constants';

export function AccountRequestForm({ discordName, existingStatus, rejectionReason }: {
  discordName: string; existingStatus: string | null; rejectionReason: string | null;
}) {
  const router = useRouter();
  const [robloxNickname, setRobloxNickname] = useState('');
  const [currentRank, setCurrentRank] = useState('대위');
  const [unitName, setUnitName] = useState('제1보병사단');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(existingStatus === 'pending');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setMessage('');
    try {
      const response = await fetch('/api/account-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ robloxNickname, currentRank, unitName }),
      });
      const data = await response.json();
      if (!response.ok) { setMessage(data.error ?? '신청에 실패했습니다.'); return; }
      setSubmitted(true);
      setMessage(data.message ?? '가입 신청이 접수되었습니다.');
      router.refresh();
    } catch {
      setMessage('네트워크 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl overflow-hidden rounded-xl border border-[#dce1da] bg-white shadow-sm">
      <div className="bg-[#1c3127] p-6 text-white">
        <p className="text-xs tracking-widest text-[#c4d1c8]">ROKA PERSONNEL COMMAND</p>
        <h1 className="mt-2 text-xl font-bold">시스템 계정 가입 신청</h1>
        <p className="mt-2 text-sm text-[#d5dfd8]">Discord 인증이 완료되었습니다. 아래 정보를 제출하면 담당자의 확인 후 계정 권한이 부여됩니다.</p>
      </div>
      <div className="space-y-4 p-6">
        <div className="rounded-md bg-[#f5f7f4] p-3 text-sm"><span className="text-[#647168]">연결된 Discord</span><p className="mt-1 font-semibold">{discordName}</p></div>
        {existingStatus === 'pending' || submitted ? (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-bold">가입 신청 심사 대기 중</p><p className="mt-1">담당자가 신청 내용을 확인한 뒤 승인하면 시스템에 접속할 수 있습니다.</p>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            {existingStatus === 'rejected' && rejectionReason && <div className="rounded-md bg-rose-50 p-3 text-sm text-rose-800">이전 신청 반려 사유: {rejectionReason}</div>}
            <div><label className="text-xs font-semibold">로블록스 닉네임</label><input required minLength={2} maxLength={60} value={robloxNickname} onChange={e=>setRobloxNickname(e.target.value)} className="mt-1 w-full rounded-md border px-3 py-2 text-sm" placeholder="Roblox username" /></div>
            <div><label className="text-xs font-semibold">현재 계급</label><select value={currentRank} onChange={e=>setCurrentRank(e.target.value)} className="mt-1 w-full rounded-md border bg-white px-3 py-2 text-sm">{ARMY_RANKS.map(rank=><option key={rank}>{rank}</option>)}</select></div>
            <div><label className="text-xs font-semibold">소속 부대</label><select value={unitName} onChange={e=>setUnitName(e.target.value)} className="mt-1 w-full rounded-md border bg-white px-3 py-2 text-sm">{ARMY_UNITS.map(unit=><option key={unit}>{unit}</option>)}</select></div>
            <button disabled={loading} className="w-full rounded-md bg-[#1c3127] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{loading ? '신청 중...' : '가입 신청 제출'}</button>
          </form>
        )}
        {message && <p className="rounded-md bg-[#f3f5f2] p-3 text-sm text-[#314038]">{message}</p>}
        <p className="text-xs leading-relaxed text-[#78847c]">제출 정보는 계정 권한 확인 및 시스템 운영 목적으로만 사용됩니다.</p>
      </div>
    </div>
  );
}
