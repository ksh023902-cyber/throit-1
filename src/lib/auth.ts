/** 계정 상태: 구글·애플로 로그인/회원가입하고, 이 기기에 로그인 상태를 기억해요. 실제 로그인은 Supabase가 맡아요. */
import { useEffect, useState } from 'react';
import { authConfigured } from './authConfig';
import { t } from './i18n';

export type AuthProviderId = 'google' | 'apple';
export type AuthUser = { uid: string; name: string; email: string; photo: string; provider: AuthProviderId };
export type AuthMode = 'login' | 'signup';
export type SignInResult = { user: AuthUser; isNew: boolean; mode?: AuthMode } | null;
export type AuthAdapter = {
  onChange: (cb: (u: AuthUser | null) => void) => () => void;
  redirectResult?: () => Promise<SignInResult>;
  signIn: (p: AuthProviderId, mode: AuthMode) => Promise<SignInResult>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
};
/** off: 로그인 서비스가 아직 연결되지 않음, loading: 확인 중 */
export type AuthStatus = 'off' | 'loading' | 'signedOut' | 'signedIn';
export type AuthState = { status: AuthStatus; user: AuthUser | null; lastResult: SignInResult; lastError: string };

declare global { interface Window { __throitAuth?: AuthAdapter } }

let state: AuthState = { status: 'loading', user: null, lastResult: null, lastError: '' };
let adapter: Promise<AuthAdapter | null> | null = null;
const listeners = new Set<(s: AuthState) => void>();
const set = (next: Partial<AuthState>) => { state = { ...state, ...next }; listeners.forEach(f => f(state)); };

function load(): Promise<AuthAdapter | null> {
  if (adapter) return adapter;
  adapter = (async () => {
    // 테스트에서는 window.__throitAuth로 가짜 로그인을 넣을 수 있어요.
    const a = typeof window !== 'undefined' && window.__throitAuth ? window.__throitAuth : authConfigured() ? (await import('./supabaseAuth')).createSupabaseAuth() : null;
    if (!a) { set({ status: 'off' }); return null; }
    a.onChange(user => set({ status: user ? 'signedIn' : 'signedOut', user }));
    a.redirectResult?.().then(r => { if (r) set({ lastResult: r, status: 'signedIn', user: r.user }); }).catch(e => set({ lastError: authErrorMessage(e, (e as { provider?: AuthProviderId }).provider || 'google') }));
    return a;
  })().catch(() => { set({ status: 'off' }); return null; });
  return adapter;
}

export const getAuthState = () => state;
export function useAuth(): AuthState { const [s, setS] = useState(state); useEffect(() => { listeners.add(setS); void load(); setS(state); return () => { listeners.delete(setS); }; }, []); return s; }
export const startAuth = () => { void load(); };
/** 로그인하고 돌아온 결과(또는 오류)를 한 번만 꺼내요. 알림을 띄운 뒤 비워요. */
export function takeAuthMessage(): string {
  const { lastResult: r, lastError } = state;
  if (!r && !lastError) return '';
  set({ lastResult: null, lastError: '' });
  if (lastError) return lastError;
  return r!.isNew ? t('가입을 완료했어요. 환영해요!') : r!.mode === 'signup' ? t('이미 가입된 계정이라 로그인했어요.') : t('로그인했어요.');
}

export async function signIn(p: AuthProviderId, mode: AuthMode = 'login'): Promise<SignInResult> { const a = await load(); if (!a) throw Object.assign(new Error('not configured'), { code: 'throit/not-configured' }); const r = await a.signIn(p, mode); if (r) set({ lastResult: { ...r, mode }, status: 'signedIn', user: r.user }); return r; }
export async function signOutAccount() { const a = await load(); await a?.signOut(); set({ status: 'signedOut', user: null, lastResult: null, lastError: '' }); }
export async function deleteAccount() { const a = await load(); await a?.deleteAccount(); set({ status: 'signedOut', user: null, lastResult: null, lastError: '' }); }

/** 로그인 오류를 사람이 읽을 수 있는 말로 바꿔요. 창을 직접 닫은 경우는 오류로 보지 않아요(빈 글). */
export function authErrorMessage(e: unknown, p: AuthProviderId): string {
  const code = (e as { code?: string })?.code || '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request' || code === 'auth/user-cancelled') return '';
  if (code === 'throit/not-configured') return t('로그인 서비스가 아직 연결되지 않았어요.');
  if (code === 'auth/operation-not-allowed' || code === 'auth/invalid-oauth-provider' || code === 'auth/invalid-oauth-client-id') return p === 'apple' ? t('Apple 로그인이 아직 준비되지 않았어요.') : t('Google 로그인이 아직 준비되지 않았어요.');
  if (code === 'auth/unauthorized-domain') return t('이 주소에서는 아직 로그인을 쓸 수 없어요. 로그인 서비스 설정에 이 주소를 추가해야 해요.');
  if (code === 'auth/account-exists-with-different-credential') return t('같은 이메일로 다른 방법을 써서 가입한 계정이 있어요. 처음 가입한 방법으로 로그인해주세요.');
  if (code === 'auth/network-request-failed') return t('인터넷 연결을 확인하고 다시 시도해주세요.');
  if (code === 'auth/requires-recent-login') return t('보안을 위해 다시 로그인한 뒤 탈퇴해주세요.');
  if (code === 'auth/delete-not-ready') return t('지금은 탈퇴를 처리할 수 없어요. 잠시 후 다시 시도해주세요.');
  return t('로그인하지 못했어요. 잠시 후 다시 시도해주세요.');
}
