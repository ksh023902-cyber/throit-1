/** 구독 상태(로그인한 계정이 구독자인지)와 구독 창을 화면 어디서든 띄울 수 있게 한곳에 모아 둬요. */
import { useEffect, useState } from 'react';
import { requireLogin } from './auth';

/** subscriber: null이면 아직 모름(확인 중이거나 로그인 전). prompt: 구독 창을 띄울지. */
type State = { subscriber: boolean | null; prompt: boolean };
let state: State = { subscriber: null, prompt: false };
const listeners = new Set<(s: State) => void>();
const set = (next: Partial<State>) => { state = { ...state, ...next }; listeners.forEach(f => f(state)); };

export const setSubscriber = (on: boolean | null) => set({ subscriber: on, ...(on ? { prompt: false } : {}) });
export const isSubscriber = () => state.subscriber === true;
export const openSubscribe = () => set({ prompt: true });
export const closeSubscribe = () => set({ prompt: false });
export function useSubscription(): State { const [s, setS] = useState(state); useEffect(() => { listeners.add(setS); setS(state); return () => { listeners.delete(setS); }; }, []); return s; }
/** 구독자만 쓸 수 있는 기능: 로그인 안 했으면 로그인 창, 무료면 구독 창을 띄우고 null을 돌려줘요. */
export function requireSubscriber(): string | null { const uid = requireLogin(); if (!uid) return null; if (state.subscriber === true) return uid; openSubscribe(); return null; }
