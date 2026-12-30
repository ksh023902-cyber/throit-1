/** 요금제(무료·베이직·프리미엄), 이번 달 등록 한도, 구독 창을 화면 어디서든 쓸 수 있게 한곳에 모아 둬요. */
import { useEffect, useState } from 'react';
import { getAuthState } from './auth';
import { authConfigured } from './authConfig';
import type { Plan } from './plans';

/** limit이 null이면 무제한. 숫자는 서버의 plan_limits 표에서 와요(supabase/subscriptions.sql). */
export type Quota = { used: number; limit: number | null };
export type PlanInfo = { plan: Plan; comments: Quota; posts: Quota };
export type PlanAdapter = {
  myPlan: () => Promise<PlanInfo>;
  /** 애플이 서명한 결제 정보를 서버가 확인하고 적어요. other-account: 다른 throit 계정이 쓰는 구독 */
  redeem: (transactions: string[]) => Promise<'ok' | 'none' | 'other-account'>;
};
/** info: null이면 아직 모름(확인 중이거나 로그인 전). prompt: 구독 창을 띄울지('comments'·'posts'면 그 한도를 다 써서 띄운 것). */
type Limited = 'comments' | 'posts';
type State = { info: PlanInfo | null; prompt: false | 'open' | Limited };
let state: State = { info: null, prompt: false };
const listeners = new Set<(s: State) => void>();
const set = (next: Partial<State>) => { state = { ...state, ...next }; listeners.forEach(f => f(state)); };

/** 구독 판매를 켜는 스위치. 첫 버전은 구독 없이 내요(구독 화면·월 한도·광고가 함께 꺼져요). 다시 켤 때 할 일은 README의 '구독'에 있어요. 테스트에서는 window.__throitSubscriptions로 바꿀 수 있어요. */
export const SUBSCRIPTIONS_LAUNCHED: boolean = false;
declare global { interface Window { __throitSubscriptions?: boolean; __throitPlan?: PlanAdapter } }
export const subscriptionsOn = () => (typeof window !== 'undefined' ? window.__throitSubscriptions : undefined) ?? SUBSCRIPTIONS_LAUNCHED;

let adapter: Promise<PlanAdapter | null> | null = null;
const load = () => adapter ||= (async () => typeof window !== 'undefined' && window.__throitPlan ? window.__throitPlan : authConfigured() ? (await import('./supabasePlan')).createSupabasePlan() : null)().catch(() => null);

export const openSubscribe = (why: 'open' | Limited = 'open') => { if (subscriptionsOn()) set({ prompt: why }); };
export const closeSubscribe = () => set({ prompt: false });
export const forgetPlan = () => set({ info: null, prompt: false });
export function useSubscription(): State { const [s, setS] = useState(state); useEffect(() => { listeners.add(setS); setS(state); return () => { listeners.delete(setS); }; }, []); return s; }

/** 서버에서 내 요금제와 이번 달 사용량을 다시 받아요. 못 받으면 알던 대로 둬요. */
export async function refreshPlan(): Promise<void> {
  const uid = getAuthState().user?.uid; if (!uid || !subscriptionsOn()) return;
  const info = await load().then(a => a?.myPlan()).catch(() => undefined);
  if (info && getAuthState().user?.uid === uid) set({ info });
}
export async function redeem(transactions: string[]) {
  const a = await load(); if (!a) throw new Error('off');
  const r = await a.redeem(transactions);
  if (r === 'ok') await refreshPlan();
  return r;
}

/** 이번 달 한도를 다 썼으면 구독 창을 띄우고 true. 마지막 판단은 서버가 해요. */
export function overLimit(kind: Limited): boolean {
  const q = state.info?.[kind];
  if (!subscriptionsOn() || !q || q.limit === null || q.used < q.limit) return false;
  openSubscribe(kind); return true;
}
export const countUp = (kind: Limited) => { const i = state.info; if (i) set({ info: { ...i, [kind]: { ...i[kind], used: i[kind].used + 1 } } }); };
/** 서버가 한도 때문에 거절했는지(supabase/subscriptions.sql의 count_usage). */
export const isLimitError = (e: unknown) => /throit_limit_/.test((e as { message?: string })?.message || '');
