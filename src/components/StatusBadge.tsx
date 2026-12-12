import { STATUS_LABELS } from '@/lib/constants';
import type { PromotionStatus } from '@/types/domain';

const STATUS_STYLES: Record<PromotionStatus, string> = {
  WHITELISTED: 'bg-slate-100 text-slate-700 border-slate-200',
  STAGE1_SUBMITTED: 'bg-sky-50 text-sky-800 border-sky-200',
  STAGE1_REVIEWING: 'bg-teal-50 text-teal-800 border-teal-200',
  STAGE1_FAILED: 'bg-rose-50 text-rose-800 border-rose-200',
  STAGE2_INTERVIEW_PENDING: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  STAGE2_INTERVIEW_IN_PROGRESS: 'bg-amber-50 text-amber-900 border-amber-200',
  STAGE2_REVIEW_PENDING: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  STAGE2_FAILED: 'bg-rose-100 text-rose-900 border-rose-300',
  FINAL_APPROVAL_PENDING: 'bg-[#f7f2e7] text-[#7c5c20] border-[#e2d1ae]',
  APPROVED: 'bg-[#1c3127] text-white border-[#1c3127]',
  REJECTED: 'bg-red-900 text-white border-red-900',
};

export function StatusBadge({ status }: { status: PromotionStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded border px-2.5 py-0.5 text-xs font-semibold tracking-tight ${STATUS_STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
