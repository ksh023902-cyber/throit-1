/** 계정 상태: 구글·애플·이메일로 로그인/회원가입하고, 이 기기에 로그인 상태를 기억해요. 실제 로그인은 Supabase가 맡아요. */
import { useEffect, useState } from 'react';
import { authConfigured } from './authConfig';
import { t } from './i18n';
import type { Region } from './region';

export type AuthProviderId = 'google' | 'apple';
export type AuthUser = { uid: string; name: string; email: string; photo: string; provider: AuthProviderId | 'email'; /** 구글·애플 계정에 언어·국가가 아직 없음 */ needsRegion?: boolean };
export type AuthMode = 'login' | 'signup';
export type SignInResult = { user: AuthUser; isNew: boolean; mode?: AuthMode } | null;
export type AuthAdapter = {
  /** recovery: 비밀번호 재설정 메일의 링크로 들어온 경우 */
  onChange: (cb: (u: AuthUser | null, recovery?: boolean) => void) => () => void;
  redirectResult?: () => Promise<SignInResult>;
  /** region: 언어·국가가 아직 없는 계정에만 저장해요. */
  signIn: (p: AuthProviderId, mode: AuthMode, region?: Region) => Promise<SignInResult>;
  /** 이메일 가입. 확인 메일을 보냈으면 needsConfirm이 true예요. */
  signUpEmail: (email: string, password: string, region?: Region) => Promise<{ needsConfirm: boolean; result: SignInResult }>;
  signInEmail: (email: string, password: string) => Promise<SignInResult>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  /** 서버의 계정에 언어·국가가 정말 없는지 다시 확인해요(이 기기에 기억된 정보는 오래됐을 수 있어요). */
  regionMissing?: () => Promise<boolean>;
  saveRegion?: (region: Region) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
};
/** off: 로그인 서비스가 아직 연결되지 않음, loading: 확인 중 */
export type AuthStatus = 'off' | 'loading' | 'signedOut' | 'signedIn';
/** prompt: 좋아요·댓글·팔로우처럼 로그인이 필요한 걸 눌러서 로그인 창을 띄워야 할 때 */
export type AuthState = { status: AuthStatus; user: AuthUser | null; lastResult: SignInResult; lastError: string; recovery: boolean; prompt: boolean };

declare global { interface Window { __throitAuth?: AuthAdapter } }

let state: AuthState = { status: 'loading', user: null, lastResult: null, lastError: '', recovery: false, prompt: false };
let adapter: Promise<AuthAdapter | null> | null = null;
const listeners = new Set<(s: AuthState) => void>();
const set = (next: Partial<AuthState>) => { state = { ...state, ...next }; if (state.status === 'signedIn') state.prompt = false; listeners.forEach(f => f(state)); };

function load(): Promise<AuthAdapter | null> {
  if (adapter) return adapter;
  adapter = (async () => {
    // 테스트에서는 window.__throitAuth로 가짜 로그인을 넣을 수 있어요.
    const a = typeof window !== 'undefined' && window.__throitAuth ? window.__throitAuth : authConfigured() ? (await import('./supabaseAuth')).createSupabaseAuth() : null;
    if (!a) { set({ status: 'off' }); return null; }
    a.onChange((user, recovery) => set({ status: user ? 'signedIn' : 'signedOut', user, ...(recovery ? { recovery: true } : {}) }));
    a.redirectResult?.().then(r => { if (r) set({ lastResult: r, status: 'signedIn', user: r.user }); }).catch(e => set({ lastError: authErrorMessage(e, (e as { provider?: AuthProviderId }).provider || 'google') }));
    return a;
  })().catch(() => { set({ status: 'off' }); return null; });
  return adapter;
}

export const getAuthState = () => state;
/** 로그인했으면 내 계정 id를 돌려주고, 아니면 로그인 창을 띄우고 null을 돌려줘요. */
export function requireLogin(): string | null { if (state.status === 'signedIn' && state.user) return state.user.uid; set({ prompt: true }); return null; }
export const closeLoginPrompt = () => set({ prompt: false });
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

export async function signIn(p: AuthProviderId, mode: AuthMode = 'login', region?: Region): Promise<SignInResult> { const a = await load(); if (!a) throw Object.assign(new Error('not configured'), { code: 'throit/not-configured' }); const r = await a.signIn(p, mode, region); if (r) set({ lastResult: { ...r, mode }, status: 'signedIn', user: r.user }); return r; }
const need = async () => { const a = await load(); if (!a) throw Object.assign(new Error('not configured'), { code: 'throit/not-configured' }); return a; };
export async function signUpEmail(email: string, password: string, region?: Region) { const r = await (await need()).signUpEmail(email, password, region); if (r.result) set({ lastResult: { ...r.result, mode: 'signup' }, status: 'signedIn', user: r.result.user }); return r; }
export async function signInEmail(email: string, password: string) { const r = await (await need()).signInEmail(email, password); if (r) set({ lastResult: { ...r, mode: 'login' }, status: 'signedIn', user: r.user }); return r; }
export async function resetPassword(email: string) { await (await need()).resetPassword(email); }
export async function updatePassword(password: string) { await (await need()).updatePassword(password); set({ recovery: false }); }
export const closeRecovery = () => set({ recovery: false });
const regionDone = () => { if (state.user?.needsRegion) set({ user: { ...state.user, needsRegion: false } }); };
/** 확인하지 못하면(오프라인 등) 이번에는 묻지 않아요. */
export async function regionMissing(): Promise<boolean> { const a = await load(); try { const missing = !!await a?.regionMissing?.(); if (!missing) regionDone(); return missing; } catch { return false; } }
export async function saveRegion(region: Region) { await (await need()).saveRegion?.(region); regionDone(); }
export async function signOutAccount() { const a = await load(); await a?.signOut(); set({ status: 'signedOut', user: null, lastResult: null, lastError: '' }); }
export async function deleteAccount() { const a = await load(); await a?.deleteAccount(); set({ status: 'signedOut', user: null, lastResult: null, lastError: '' }); }

/** 로그인 오류를 사람이 읽을 수 있는 말로 바꿔요. 창을 직접 닫은 경우는 오류로 보지 않아요(빈 글). */
export function authErrorMessage(e: unknown, p: AuthProviderId | 'email'): string {
  const code = (e as { code?: string })?.code || '';
  if (code === 'invalid_credentials') return t('이메일이나 비밀번호가 맞지 않아요.');
  if (code === 'email_not_confirmed') return t('아직 이메일 확인을 하지 않았어요. 받은 메일의 링크를 눌러주세요.');
  if (code === 'user_already_exists' || code === 'email_exists') return t('이미 가입된 이메일이에요. 로그인해주세요.');
  if (code === 'weak_password') return t('비밀번호가 너무 쉬워요. 8자 이상으로 더 길게 정해주세요.');
  if (code === 'email_address_invalid' || code === 'validation_failed' && p === 'email') return t('이메일 주소를 다시 확인해주세요.');
  if (code === 'otp_expired') return t('메일 링크가 만료됐거나 이미 사용됐어요. 메일을 다시 받아주세요.');
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit') return t('잠깐 사이에 너무 많이 시도했어요. 잠시 후 다시 시도해주세요.');
  if (code === 'email_provider_disabled' || code === 'signup_disabled') return t('지금은 이메일 가입을 받을 수 없어요.');
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request' || code === 'auth/user-cancelled') return '';
  if (code === 'throit/not-configured') return t('로그인 서비스가 아직 연결되지 않았어요.');
  if (code === 'auth/operation-not-allowed' || code === 'auth/invalid-oauth-provider' || code === 'auth/invalid-oauth-client-id') return p === 'email' ? t('지금은 이메일 가입을 받을 수 없어요.') : p === 'apple' ? t('Apple 로그인이 아직 준비되지 않았어요.') : t('Google 로그인이 아직 준비되지 않았어요.');
  if (code === 'auth/unauthorized-domain') return t('이 주소에서는 아직 로그인을 쓸 수 없어요. 로그인 서비스 설정에 이 주소를 추가해야 해요.');
  if (code === 'auth/account-exists-with-different-credential') return t('같은 이메일로 다른 방법을 써서 가입한 계정이 있어요. 처음 가입한 방법으로 로그인해주세요.');
  if (code === 'auth/network-request-failed') return t('인터넷 연결을 확인하고 다시 시도해주세요.');
  if (code === 'auth/requires-recent-login') return t('보안을 위해 다시 로그인한 뒤 탈퇴해주세요.');
  if (code === 'auth/delete-not-ready') return t('지금은 탈퇴를 처리할 수 없어요. 잠시 후 다시 시도해주세요.');
  return t('로그인하지 못했어요. 잠시 후 다시 시도해주세요.');
}
