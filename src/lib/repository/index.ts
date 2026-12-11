import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { DemoPromotionRepository } from '@/lib/repository/demo-store';
import { SupabasePromotionRepository } from '@/lib/repository/supabase-store';
import type { PromotionRepository } from '@/lib/repository/types';

export function getPromotionRepository(): PromotionRepository {
  const adminClient = createSupabaseAdminClient();
  if (adminClient) {
    return new SupabasePromotionRepository(adminClient);
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('운영 DB 연결이 불완전합니다. Supabase Service Role Key를 Vercel 환경변수에 설정해야 합니다.');
  }
  return new DemoPromotionRepository();
}
