/** 요금제·사용량을 읽고, 애플 결제를 서버 함수(supabase/functions/apple-subscription)로 확인해요. */
import { getSupabase } from './supabaseClient';
import type { PlanAdapter, PlanInfo } from './subscription';

export function createSupabasePlan(): PlanAdapter {
  const sb = getSupabase();
  return {
    myPlan: async () => { const { data, error } = await sb.rpc('my_plan'); if (error) throw error; return data as PlanInfo; },
    redeem: async transactions => {
      const { data, error } = await sb.functions.invoke<{ ok: boolean }>('apple-subscription', { body: { transactions } });
      if (error) { if ((error as { context?: Response }).context?.status === 409) return 'other-account'; throw error; }
      return data?.ok ? 'ok' : 'none';
    },
  };
}
