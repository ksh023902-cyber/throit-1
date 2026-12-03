/** Supabase로 구글·애플 로그인을 처리해요. 설정이 있을 때만 불러와서, 설정이 없으면 앱 크기에 영향을 주지 않아요. */
import { createClient, type User } from '@supabase/supabase-js';
import { supabaseConfig } from './authConfig';
import type { AuthAdapter, AuthMode, AuthProviderId, AuthUser } from './auth';

const PENDING = 'throit-auth-pending';
const toUser = (u: User): AuthUser => {
  const m = u.user_metadata || {};
  const provider: AuthProviderId = (u.app_metadata?.provider === 'apple' || m.iss?.includes?.('apple')) ? 'apple' : 'google';
  return { uid: u.id, name: m.full_name || m.name || '', email: u.email || m.email || '', photo: m.avatar_url || m.picture || '', provider };
};
/** 처음 만든 계정이면 가입 시각과 마지막 로그인 시각이 거의 같아요. */
const isNewUser = (u: User) => !u.last_sign_in_at || Math.abs(Date.parse(u.last_sign_in_at) - Date.parse(u.created_at)) < 60_000;
const authError = (text: string) => {
  const code = /not enabled|unsupported provider|missing oauth|client_id/i.test(text) ? 'auth/operation-not-allowed' : /redirect/i.test(text) ? 'auth/unauthorized-domain' : 'auth/unknown';
  return Object.assign(new Error(text), { code });
};

export function createSupabaseAuth(): AuthAdapter {
  // 로그인하고 돌아오면 주소의 ?code=…를 읽어 세션을 만들어요(PKCE). 세션은 이 기기 localStorage에 기억돼요.
  const sb = createClient(supabaseConfig.url, supabaseConfig.anonKey, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } });
  const pending = (): { provider: AuthProviderId; mode: AuthMode } | null => { try { return JSON.parse(sessionStorage.getItem(PENDING) || 'null'); } catch { return null; } };
  return {
    onChange: cb => {
      void sb.auth.getSession().then(({ data }) => cb(data.session ? toUser(data.session.user) : null));
      const { data } = sb.auth.onAuthStateChange((_e, s) => cb(s ? toUser(s.user) : null));
      return () => data.subscription.unsubscribe();
    },
    redirectResult: async () => {
      const p = pending();
      const q = new URLSearchParams(location.search + '&' + location.hash.replace(/^#/, ''));
      const err = q.get('error_description') || q.get('error');
      if (err) {
        sessionStorage.removeItem(PENDING);
        history.replaceState(null, '', location.pathname);
        throw Object.assign(authError(err), { provider: p?.provider || 'google' });
      }
      if (!p) return null;
      const { data } = await sb.auth.getSession();
      sessionStorage.removeItem(PENDING);
      if (!data.session) return null;
      return { user: toUser(data.session.user), isNew: isNewUser(data.session.user), mode: p.mode };
    },
    signIn: async (provider, mode) => {
      sessionStorage.setItem(PENDING, JSON.stringify({ provider, mode }));
      const redirectTo = new URL(import.meta.env.BASE_URL || '/', location.origin).href;
      const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo, queryParams: provider === 'google' ? { prompt: 'select_account' } : undefined } });
      if (error) { sessionStorage.removeItem(PENDING); throw authError(error.message); }
      return null; // 구글·애플 화면으로 넘어가요. 돌아오면 redirectResult가 결과를 알려줘요.
    },
    signOut: async () => { await sb.auth.signOut(); },
    deleteAccount: async () => {
      // 계정 삭제는 Supabase에 만들어 둔 delete_user 함수가 맡아요(README 참고).
      const { error } = await sb.rpc('delete_user');
      if (error) throw Object.assign(new Error(error.message), { code: 'auth/delete-not-ready' });
      await sb.auth.signOut();
    },
  };
}
