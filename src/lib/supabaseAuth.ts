/** Supabase로 구글·애플·이메일 로그인을 처리해요. 설정이 있을 때만 불러와서, 설정이 없으면 앱 크기에 영향을 주지 않아요. */
import type { AuthError, User } from '@supabase/supabase-js';
import { getSupabase, recoverySender } from './supabaseClient';
import { GOOGLE_IOS_CLIENT_ID, googleIosToken, googleWebReady, googleWebUrl, takeGoogleToken, type GoogleToken } from './googleAuth';
import { isNative, NATIVE_CALLBACK, openAuthSession, postForm, webHome } from './native';
import type { Region } from './region';
import type { AuthAdapter, AuthMode, AuthProviderId, AuthUser } from './auth';

const PENDING = 'throit-auth-pending';
/** 회원가입 탭에서 이미 고른 값. 계정에 적는 동안에는 다시 묻지 않아요. */
let chosen: Region | undefined;
const toUser = (u: User): AuthUser => {
  const m = u.user_metadata || {};
  const pr = u.app_metadata?.provider;
  const provider: AuthUser['provider'] = pr === 'apple' ? 'apple' : pr === 'google' ? 'google' : 'email';
  return { uid: u.id, name: m.full_name || m.name || '', email: u.email || m.email || '', photo: m.avatar_url || m.picture || '', provider, needsRegion: provider !== 'email' && !m.language && !chosen };
};
/** 처음 만든 계정이면 가입 시각과 마지막 로그인 시각이 거의 같아요. */
const isNewUser = (u: User) => !u.last_sign_in_at || Math.abs(Date.parse(u.last_sign_in_at) - Date.parse(u.created_at)) < 60_000;
const authError = (text: string) => {
  const code = /not enabled|unsupported provider|missing oauth|client_id/i.test(text) ? 'auth/operation-not-allowed' : /redirect/i.test(text) ? 'auth/unauthorized-domain' : 'auth/unknown';
  return Object.assign(new Error(text), { code });
};

/** Supabase 오류 코드를 그대로 넘겨서 auth.ts가 알맞은 말로 바꿔요. */
const fail = (e: AuthError) => Object.assign(new Error(e.message), { code: e.code || (/invalid login/i.test(e.message) ? 'invalid_credentials' : /not confirmed/i.test(e.message) ? 'email_not_confirmed' : /already registered/i.test(e.message) ? 'user_already_exists' : /rate limit/i.test(e.message) ? 'over_email_send_rate_limit' : 'auth/unknown') });
/** 로그인·메일 링크가 돌아올 사이트 첫 화면 주소(throit.com처럼 루트에 있든, 하위 경로에 있든 맞게). */
const home = () => isNative() ? webHome() : new URL(import.meta.env.BASE_URL || '/', location.href.split(/[?#]/)[0]).href;

/** 로그인 화면을 열기 전에 Supabase 설정이 끝났는지 확인해요. 빠져 있으면 오류 코드만 보이는 화면 대신 앱 안에서 알려줘요. */
const ensureProvider = async (url: string) => {
  const check = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!check || check.type === 'opaqueredirect' || check.status < 400) return;
  const body = await check.json().catch(() => ({})) as { msg?: string; error_description?: string };
  throw authError(body.msg || body.error_description || 'provider error');
};

type RecoveryLink = { tokenHash: string } | { access_token: string; refresh_token: string };
/** 비밀번호 재설정 메일의 링크로 들어왔으면 토큰을 꺼내고 주소에서 바로 지워요. */
const takeRecoveryLink = (): RecoveryLink | null => {
  const q = new URLSearchParams(location.search + '&' + location.hash.replace(/^#/, ''));
  if (q.get('type') !== 'recovery') return null;
  const tokenHash = q.get('token_hash'), access_token = q.get('access_token'), refresh_token = q.get('refresh_token');
  const link = tokenHash ? { tokenHash } : access_token && refresh_token ? { access_token, refresh_token } : null;
  if (link) history.replaceState(null, '', location.pathname);
  return link;
};

export function createSupabaseAuth(): AuthAdapter {
  // 메일 링크(가입 확인)로 들어왔는지 알려고, Supabase가 주소를 지우기 전에 읽어 둬요.
  const cameWithCode = new URLSearchParams(location.search).has('code');
  // 구글에서 곧바로 돌아왔으면 토큰을 먼저 세션으로 바꾸고, 그동안은 로그아웃으로 보이지 않게 기다려요.
  const googleToken = isNative() ? null : takeGoogleToken();
  const recoveryLink = isNative() ? null : takeRecoveryLink();
  const sb = getSupabase();
  const openRecovery = async (link: RecoveryLink) => {
    const { error } = 'tokenHash' in link ? await sb.auth.verifyOtp({ token_hash: link.tokenHash, type: 'recovery' }) : await sb.auth.setSession(link);
    if (error) throw fail(error);
  };
  const recoveryBack = recoveryLink ? openRecovery(recoveryLink) : null;
  let recovered = false;
  const googleSignIn = async ({ token, nonce }: GoogleToken): Promise<User> => {
    const { data, error } = await sb.auth.signInWithIdToken({ provider: 'google', token, nonce });
    if (error) throw authError(error.message);
    return data.user;
  };
  const googleBack = googleToken ? googleSignIn(googleToken) : null;
  const settled = recoveryBack ? recoveryBack.then(() => { recovered = true; }, () => {}) : googleBack ? googleBack.then(() => {}, () => {}) : null;
  const pending = (): { provider: AuthProviderId; mode: AuthMode; region?: Region } | null => { try { return JSON.parse(sessionStorage.getItem(PENDING) || 'null'); } catch { return null; } };
  chosen = pending()?.region;
  /** 회원가입 탭에서 고른 언어·국가를 계정에 적어요. 못 적어도 가입은 그대로 끝나고, AccountSetup이 다시 물어봐요. */
  const applyChosen = async (u: User, region?: Region): Promise<User> => {
    const r = region && !u.user_metadata?.language ? await sb.auth.updateUser({ data: region }).catch(() => null) : null;
    chosen = undefined;
    return r?.data?.user || u;
  };
  return {
    onChange: cb => {
      let stopped = false, stop = () => {};
      const listen = () => {
        if (stopped) return;
        void sb.auth.getSession().then(({ data }) => cb(data.session ? toUser(data.session.user) : null, recovered && !!data.session));
        const { data } = sb.auth.onAuthStateChange((e, s) => cb(s ? toUser(s.user) : null, e === 'PASSWORD_RECOVERY'));
        stop = () => data.subscription.unsubscribe();
      };
      if (settled) void settled.then(listen); else listen();
      return () => { stopped = true; stop(); };
    },
    redirectResult: async () => {
      // 재설정 링크로 들어오면 알림 대신 새 비밀번호 창이 떠요. 링크가 만료됐으면 오류를 알려줘요.
      if (recoveryBack) { sessionStorage.removeItem(PENDING); chosen = undefined; await recoveryBack; return null; }
      const p = pending();
      const q = new URLSearchParams(location.search + '&' + location.hash.replace(/^#/, ''));
      const err = q.get('error_description') || q.get('error');
      if (err) {
        chosen = undefined;
        sessionStorage.removeItem(PENDING);
        history.replaceState(null, '', location.pathname);
        throw Object.assign(authError(err), { provider: p?.provider || 'google' }, q.get('error_code') === 'otp_expired' ? { code: 'otp_expired' } : {});
      }
      if (googleBack) {
        sessionStorage.removeItem(PENDING);
        const u = await googleBack.catch(e => { chosen = undefined; throw Object.assign(e, { provider: 'google' }); });
        return { user: toUser(await applyChosen(u, p?.region)), isNew: isNewUser(u), mode: p?.mode || 'login' };
      }
      if (!p && !cameWithCode) return null;
      const { data } = await sb.auth.getSession();
      sessionStorage.removeItem(PENDING);
      if (!data.session) { chosen = undefined; return null; }
      const u = data.session.user;
      // 비밀번호 재설정 링크로 들어오면 알림 대신 새 비밀번호 창이 떠요.
      if (!p && u.recovery_sent_at && Date.now() - Date.parse(u.recovery_sent_at) < 3600_000 && !isNewUser(u)) return null;
      return { user: toUser(await applyChosen(u, p?.region)), isNew: isNewUser(u), mode: p?.mode || 'signup' };
    },
    signIn: async (provider, mode, region) => {
      if (isNative()) {
        if (provider === 'google' && GOOGLE_IOS_CLIENT_ID) {
          const token = await googleIosToken(GOOGLE_IOS_CLIENT_ID, openAuthSession, postForm);
          chosen = region;
          const u = await googleSignIn(token).catch(e => { chosen = undefined; throw e; });
          return { user: toUser(await applyChosen(u, region)), isNew: isNewUser(u) };
        }
        // iOS 앱: 시스템 로그인 창으로 로그인하고 com.throit.app://auth-callback?code=… 로 돌아오면 세션으로 바꿔요.
        const { data, error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: NATIVE_CALLBACK, skipBrowserRedirect: true, queryParams: provider === 'google' ? { prompt: 'select_account' } : undefined } });
        if (error) throw authError(error.message);
        await ensureProvider(data.url);
        const back = new URL(await openAuthSession(data.url));
        const q = new URLSearchParams(back.search + '&' + back.hash.replace(/^#/, ''));
        const err = q.get('error_description') || q.get('error'); if (err) throw authError(err);
        const code = q.get('code'); if (!code) throw authError('no code');
        chosen = region;
        const { data: s, error: exErr } = await sb.auth.exchangeCodeForSession(code);
        if (exErr) { chosen = undefined; throw authError(exErr.message); }
        return { user: toUser(await applyChosen(s.user, region)), isNew: isNewUser(s.user) };
      }
      sessionStorage.setItem(PENDING, JSON.stringify({ provider, mode, region }));
      if (provider === 'google' && googleWebReady()) { location.assign(await googleWebUrl()); return null; }
      const redirectTo = home();
      const { data, error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo, skipBrowserRedirect: true, queryParams: provider === 'google' ? { prompt: 'select_account' } : undefined } });
      if (error) { sessionStorage.removeItem(PENDING); throw authError(error.message); }
      try { await ensureProvider(data.url); } catch (e) { sessionStorage.removeItem(PENDING); throw e; }
      location.assign(data.url);
      return null; // 구글·애플 화면으로 넘어가요. 돌아오면 redirectResult가 결과를 알려줘요.
    },
    signUpEmail: async (email, password, region) => {
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: home(), data: region } });
      if (error) throw fail(error);
      // 이미 가입된 이메일이면 Supabase가 빈 계정을 돌려줘요(누가 가입했는지 숨기려고).
      if (data.user && !data.session && data.user.identities?.length === 0) throw Object.assign(new Error('exists'), { code: 'user_already_exists' });
      return data.session ? { needsConfirm: false, result: { user: toUser(data.session.user), isNew: true } } : { needsConfirm: true, result: null };
    },
    signInEmail: async (email, password) => {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw fail(error);
      return { user: toUser(data.user), isNew: false };
    },
    resetPassword: async email => { const { error } = await recoverySender().auth.resetPasswordForEmail(email, { redirectTo: home() }); if (error) throw fail(error); },
    updatePassword: async password => { const { error } = await sb.auth.updateUser({ password }); if (error) throw fail(error); },
    regionMissing: async () => { const { data, error } = await sb.auth.getUser(); if (error) throw error; return !data.user.user_metadata?.language; },
    saveRegion: async region => { const { error } = await sb.auth.updateUser({ data: region }); if (error) throw fail(error); },
    signOut: async () => { await sb.auth.signOut(); },
    deleteAccount: async () => {
      // 올린 사진(media)과 구독 보관 사진(vault)을 먼저 지우고, 계정은 delete_user 함수가 지워요(README 참고).
      const { data: who } = await sb.auth.getUser(); const uid = who.user?.id;
      if (uid) for (const bucket of ['media', 'vault']) {
        try { for (;;) { const { data: files } = await sb.storage.from(bucket).list(uid, { limit: 100 }); if (!files?.length) break; const { error: rmError } = await sb.storage.from(bucket).remove(files.map(f => `${uid}/${f.name}`)); if (rmError) break; } } catch { /* 사진을 못 지워도 계정 삭제는 계속해요 */ }
      }
      const { error } = await sb.rpc('delete_user');
      if (error) throw Object.assign(new Error(error.message), { code: 'auth/delete-not-ready' });
      await sb.auth.signOut();
    },
  };
}
