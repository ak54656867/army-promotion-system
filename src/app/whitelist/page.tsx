import Link from 'next/link';
import { AuthenticatedShell } from '@/components/AuthenticatedShell';
import { WhitelistManager } from '@/components/WhitelistManager';
import { canManageWhitelist } from '@/lib/constants';
import { getPromotionRepository } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export default async function WhitelistPage() {
  return (
    <AuthenticatedShell>
      {async ({ user }) => {
        if (!canManageWhitelist(user.role)) {
          return (
            <div className="rounded-lg border border-rose-200 bg-white p-8 text-center">
              <h1 className="text-lg font-bold text-[#17201c]">접근 권한이 없습니다</h1>
              <p className="mt-2 text-sm text-[#54625a]">
                대상자 화이트리스트 등록은 육군연락망(또는 처장·부장) 권한에서만 접근할 수 있습니다.
              </p>
              <Link
                href="/"
                className="mt-4 inline-block rounded-md bg-[#1c3127] px-4 py-2 text-xs font-semibold text-white"
              >
                통합 상황판으로 돌아가기
              </Link>
            </div>
          );
        }

        const repo = getPromotionRepository();
        const whitelists = await repo.listWhitelists(user);
        return <WhitelistManager initialWhitelists={whitelists} />;
      }}
    </AuthenticatedShell>
  );
}
