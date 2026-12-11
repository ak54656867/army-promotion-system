'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ARMY_RANKS, ARMY_UNITS } from '@/lib/constants';
type RequestType = 'personnel_staff' | 'army_liaison' | 'promotion_applicant';
const REQUEST_TYPES: { value: RequestType; label: string; description: string }[] = [
  { value: 'personnel_staff', label: '인사참모부원', description: '육군인사참모부 내부 구성원' },
  { value: 'army_liaison', label: '육군연락망', description: '각 부대 부대장 및 참모장 등 지휘부' },
  { value: 'promotion_applicant', label: '진급 신청자', description: '진급 심의 및 구술 면접 신청자' },
];
export function AccountRequestForm({ discordName, existingStatus, rejectionReason }: { discordName: string; existingStatus: string | null; rejectionReason: string | null; }) {
  const router = useRouter();
  const [requestType, setRequestType] = useState<RequestType>('personnel_staff');
  const [robloxNickname, setRobloxNickname] = useState('');
  const [currentRank, setCurrentRank] = useState('하사');
  const [unitName, setUnitName] = useState<string>(ARMY_UNITS[1]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(existingStatus === 'pending');
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setLoading(true); setMessage('');
    try {
      const response = await fetch('/api/account-requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requestType, robloxNickname, currentRank, unitName: requestType === 'personnel_staff' ? '육군인사참모부' : unitName }) });
      const data = await response.json();
      if (!response.ok) { setMessage(data.error ?? '신청에 실패했습니다.'); return; }
      if (data.redirect) { router.replace(data.redirect); router.refresh(); return; }
      setSubmitted(true); setMessage(data.message ?? '가입 신청이 접수되었습니다.'); router.refresh();
    } catch { setMessage('네트워크 오류가 발생했습니다.'); } finally { setLoading(false); }
  }
  return <div className="mx-auto max-w-xl overflow-hidden rounded-xl border border-[#dce1da] bg-white shadow-sm">
    <div className="bg-[#1c3127] p-6 text-white"><p className="text-xs tracking-widest text-[#c4d1c8]">ROKA PERSONNEL COMMAND</p><h1 className="mt-2 text-xl font-bold">시스템 계정 가입 신청</h1><p className="mt-2 text-sm text-[#d5dfd8]">Discord 인증이 완료되었습니다. 신청 유형에 맞는 정보를 제출하면 담당자의 확인 후 계정 권한이 부여됩니다.</p></div>
    <div className="space-y-4 p-6">
      <div className="rounded-md bg-[#f5f7f4] p-3 text-sm"><span className="text-[#647168]">연결된 Discord</span><p className="mt-1 font-semibold">{discordName}</p></div>
      {existingStatus === 'pending' || submitted ? <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><p className="font-bold">기존 가입 신청이 접수되어 있습니다.</p><p className="mt-1">최초 관리자 등록이 필요한 경우 아래에서 인사참모부원으로 정보를 다시 제출할 수 있습니다.</p></div> : null}
      <form onSubmit={submit} className="space-y-4">
        {existingStatus === 'rejected' && rejectionReason && <div className="rounded-md bg-rose-50 p-3 text-sm text-rose-800">이전 신청 반려 사유: {rejectionReason}</div>}
        <fieldset className="space-y-2"><legend className="text-xs font-semibold">신청 유형</legend><div className="grid gap-2">{REQUEST_TYPES.map(item=><label key={item.value} className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 ${requestType===item.value?'border-[#1c3127] bg-[#f3f6f2]':'border-[#dce1da]'}`}><input type="radio" name="requestType" value={item.value} checked={requestType===item.value} onChange={()=>setRequestType(item.value)} className="mt-1 accent-[#1c3127]"/><span><span className="block text-sm font-semibold">{item.label}</span><span className="mt-0.5 block text-xs text-[#647168]">{item.description}</span></span></label>)}</div></fieldset>
        <div><label className="text-xs font-semibold">로블록스 닉네임</label><input required minLength={2} maxLength={60} value={robloxNickname} onChange={e=>setRobloxNickname(e.target.value)} className="mt-1 w-full rounded-md border px-3 py-2 text-sm" placeholder="Roblox username"/></div>
        <div><label className="text-xs font-semibold">현재 계급</label><select required value={currentRank} onChange={e=>setCurrentRank(e.target.value)} className="mt-1 w-full rounded-md border bg-white px-3 py-2 text-sm">{ARMY_RANKS.map(rank=><option key={rank}>{rank}</option>)}</select></div>
        {requestType !== 'personnel_staff' ? <div><label className="text-xs font-semibold">소속 부대</label><select required value={unitName} onChange={e=>setUnitName(e.target.value)} className="mt-1 w-full rounded-md border bg-white px-3 py-2 text-sm">{ARMY_UNITS.filter(unit=>unit!=='육군인사참모부').map(unit=><option key={unit}>{unit}</option>)}</select></div> : <p className="rounded-md bg-[#f5f7f4] p-3 text-xs text-[#647168]">소속 부대는 육군인사참모부로 자동 지정됩니다.</p>}
        <button disabled={loading} className="w-full rounded-md bg-[#1c3127] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{loading?'신청 중...':(existingStatus === 'pending' || submitted ? '신청 정보 재제출' : '가입 신청 제출')}</button>
      </form>}
      {message && <p className="rounded-md bg-[#f3f5f2] p-3 text-sm text-[#314038]">{message}</p>}<p className="text-xs leading-relaxed text-[#78847c]">제출 정보는 계정 권한 확인 및 시스템 운영 목적으로만 사용됩니다.</p>
    </div>
  </div>;
}