import { ROLE_LABELS } from '@/lib/constants';
import type { UserRole } from '@/types/domain';

const ROLE_STYLES: Record<UserRole, string> = {
  liaison: 'bg-[#e9eff2] text-[#224457] border-[#c9d8e0]',
  applicant: 'bg-[#eef1ee] text-[#33423a] border-[#d3dcd4]',
  commander: 'bg-[#f6efe2] text-[#75561f] border-[#e2d1ae]',
  chief_of_staff: 'bg-[#f5f0e5] text-[#6d5222] border-[#dfd2b6]',
  personnel_review_officer: 'bg-[#e6f0eb] text-[#1d4d38] border-[#c1d9cc]',
  personnel_review_chief: 'bg-[#ebe8e1] text-[#3a3122] border-[#d4cbb8]',
  reviewer: 'bg-[#e6f0eb] text-[#1d4d38] border-[#c1d9cc]',
  director: 'bg-[#ebe8e1] text-[#3a3122] border-[#d4cbb8]',
  department_head: 'bg-[#1c3127] text-[#f4efe4] border-[#1c3127]',
};

export function RoleBadge({ role }: { role: UserRole }) {
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-semibold tracking-tight ${ROLE_STYLES[role]}`}
    >
      {ROLE_LABELS[role]}
    </span>
  );
}
