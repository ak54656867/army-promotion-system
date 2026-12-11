'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type AccountRequest = {
  id: string; discord_username: string; display_name: string; roblox_nickname: string;
  current_rank: string; unit_name: string; status: string; rejection_reason: string | null;
  created_at: string;
};

const ROLE_OPTIONS = [
  ['applicant', '진급신청자'], ['commander', '부대장'], ['chief_of_staff', '참모장'],
  ['reviewer', '심의관'], ['liaison', '육군연락망'], ['director', '처장'], ['department_head', '부장'],
] as const;

export function AccountRequestsManager({ initialRequests, canAssignRoles }: { initialRequests: AccountRequest[]; canAssignRoles: boolean }) {
  const [requests, setRequests] = useState(initialRequests);
  const [selectedRoles, setSelectedRoles] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const router = useRouter();

  async function process(id: string, action: 'approve' | 'reject') {
    let rejectionReason = '';
    if (action === 'reject') {
      rejectionReason = window.prompt('반려 사유를 입력하세요.')?.trim() ?? '';
      if (rejectionReason.length < 3) return;
    }
    setBusyId(id); setError('');
    try {
      const response = await fetch(`/api/account-requests/${id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, rejectionReason, role: selectedRoles[id] ?? 'applicant' }),
      });
      const data = await response.json();
      if (!response.ok) { setError(data.error ?? '처리에 실패했습니다.'); return; }
      setRequests(items => items.map(item => item.id === id ? { ...item, status: action === 'approve' ? 'approved' : 'rejected', rejection_reason: rejectionReason || null } : item));
      router.refresh();
    } catch { setError('네트워크 오류가 발생했습니다.'); }
    finally { setBusyId(null); }
  }

  const pending = requests.filter(item => item.status === 'pending');
  return <div className="space-y-6">
    <div className="border-b border-[#dce1da] pb-5"><p className="text-xs font-semibold tracking-wider text-[#627068]">PERSONNEL ACCESS CONTROL</p><h1 className="mt-1 text-2xl font-bold">계정 가입 신청 관리</h1><p className="mt-1 text-sm text-[#54625a]">Discord 인증을 마친 신규 계정의 소속 및 신원을 확인하고 권한을 승인합니다.</p></div>
    {error && <p className="rounded border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="rounded-lg border bg-white p-4"><p className="text-xs text-[#647168]">전체 신청</p><p className="mt-1 text-2xl font-bold">{requests.length}</p></div>
      <div className="rounded-lg border bg-white p-4"><p className="text-xs text-[#647168]">승인 대기</p><p className="mt-1 text-2xl font-bold">{pending.length}</p></div>
      <div className="rounded-lg border bg-white p-4"><p className="text-xs text-[#647168]">승인 완료</p><p className="mt-1 text-2xl font-bold">{requests.filter(item=>item.status==='approved').length}</p></div>
    </div>
    <div className="space-y-3">{requests.length === 0 ? <div className="rounded-lg border bg-white p-8 text-center text-sm text-[#647168]">접수된 가입 신청이 없습니다.</div> : requests.map(item=><article key={item.id} className="rounded-lg border border-[#dce1da] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm font-bold">{item.roblox_nickname} <span className="font-normal text-[#647168]">/ {item.current_rank}</span></p><p className="mt-1 text-xs text-[#647168]">{item.discord_username} · {item.unit_name}</p><p className="mt-1 text-[11px] text-[#8a958e]">{new Date(item.created_at).toLocaleString('ko-KR')}</p></div><span className={`rounded px-2 py-1 text-xs font-semibold ${item.status==='pending'?'bg-amber-50 text-amber-800':item.status==='approved'?'bg-emerald-50 text-emerald-800':'bg-rose-50 text-rose-800'}`}>{item.status==='pending'?'승인 대기':item.status==='approved'?'승인 완료':'반려'}</span></div>
      {item.status==='pending' ? <div className="mt-4 flex flex-wrap items-center gap-2">{canAssignRoles && <label className="flex items-center gap-2 text-xs text-[#647168]">승인 권한<select value={selectedRoles[item.id] ?? 'applicant'} onChange={event=>setSelectedRoles(current=>({...current,[item.id]:event.target.value}))} className="rounded border bg-white px-2 py-2 text-xs text-[#17201c]">{ROLE_OPTIONS.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>}<button disabled={busyId===item.id} onClick={()=>process(item.id,'approve')} className="rounded bg-[#1c3127] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">가입 승인</button><button disabled={busyId===item.id} onClick={()=>process(item.id,'reject')} className="rounded border border-rose-200 px-4 py-2 text-xs font-semibold text-rose-700 disabled:opacity-50">반려</button></div> : item.rejection_reason && <p className="mt-3 text-xs text-rose-700">반려 사유: {item.rejection_reason}</p>}
    </article>)}</div>
  </div>;
}
