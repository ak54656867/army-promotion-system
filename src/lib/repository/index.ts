import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { DemoPromotionRepository } from '@/lib/repository/demo-store';
import { SupabasePromotionRepository } from '@/lib/repository/supabase-store';
import type { PromotionRepository } from '@/lib/repository/types';

export function getPromotionRepository(): PromotionRepository {
  const adminClient = createSupabaseAdminClient();
  if (adminClient) {
    return new SupabasePromotionRepository(adminClient);
  }
  return new DemoPromotionRepository();
}
