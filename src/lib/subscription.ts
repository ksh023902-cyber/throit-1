/** 구독 상태(로그인한 계정이 구독자인지)와 구독 창을 화면 어디서든 띄울 수 있게 한곳에 모아 둬요. */
import { useEffect, useState } from 'react';
import { requireLogin } from './auth';

/** subscriber: null이면 아직 모름(확인 중이거나 로그인 전). prompt: 구독 창을 띄울지. */
type State = { subscriber: boolean | null; prompt: boolean };
let state: State = { subscriber: null, prompt: false };
const listeners = new Set<(s: State) => void>();
const set = (next: Partial<State>) => { state = { ...state, ...next }; listeners.forEach(f => f(state)); };

/**
 * 구독 판매를 켜는 스위치. 첫 버전은 구독 없이 내요(false): 구독 창·설정의 구독 줄이 안 보이고,
 * 좋아요·댓글은 로그인만 하면 쓸 수 있어요. 구독을 시작할 때 true로 바꾸면 예전처럼 돌아와요.
 * 테스트에서는 window.__throitSubscriptions = true 로 켤 수 있어요.
 */
export const SUBSCRIPTIONS_LAUNCHED = false;
declare global { interface Window { __throitSubscriptions?: boolean } }
export const subscriptionsOn = () => SUBSCRIPTIONS_LAUNCHED || (typeof window !== 'undefined' && window.__throitSubscriptions === true);

export const setSubscriber = (on: boolean | null) => set({ subscriber: on, ...(on ? { prompt: false } : {}) });
export const isSubscriber = () => state.subscriber === true;
export const openSubscribe = () => { if (subscriptionsOn()) set({ prompt: true }); };
export const closeSubscribe = () => set({ prompt: false });
export function useSubscription(): State { const [s, setS] = useState(state); useEffect(() => { listeners.add(setS); setS(state); return () => { listeners.delete(setS); }; }, []); return s; }
/** 구독자만 쓸 수 있는 기능: 로그인 안 했으면 로그인 창, 무료면 구독 창을 띄우고 null을 돌려줘요. */
export function requireSubscriber(): string | null { const uid = requireLogin(); if (!uid) return null; if (!subscriptionsOn()) return uid; if (state.subscriber === true) return uid; openSubscribe(); return null; }
