/**
 * 구글 로그인 창에 supabase.co 대신 throit.com(앱은 throit)이 보이도록, 구글에서 곧바로 throit으로 돌아와 ID 토큰을 받아요.
 * 받은 토큰은 Supabase signInWithIdToken에 넘기고, Supabase는 구글 계정 고유 번호(sub)로 사람을 찾기 때문에 기존 계정이 그대로 이어져요.
 * 구글 콘솔 설정이 끝나야 쓸 수 있어서, 끝나기 전에는 꺼 두고 원래 방식(Supabase를 거치는 로그인)을 써요. 켜는 방법은 README 참고.
 */
import { SITE } from './legal.ts';

/** Supabase Google 설정에 들어 있는 웹 클라이언트 ID(공개용 값). */
export const GOOGLE_WEB_CLIENT_ID = '589047507041-gicuun5quo675bt8pal2m7n0o8qd0l9t.apps.googleusercontent.com';
/** 구글 콘솔의 승인된 리디렉션 URI에 GOOGLE_WEB_REDIRECT를 넣은 뒤 true로 바꿔요. */
const GOOGLE_WEB_READY = false;
export const GOOGLE_WEB_REDIRECT = `${SITE}/`;
/** iOS 클라이언트 ID. Supabase Client IDs와 Info.plist URL 스킴에도 넣은 뒤에 채워요. 비어 있으면 원래 방식을 써요. */
export const GOOGLE_IOS_CLIENT_ID = '';

const PENDING = 'throit-google-pending';
/** 켜기 전에 배포된 사이트에서 미리 확인할 때 localStorage에 '1'을 넣어요. */
const PREVIEW = 'throit-google-direct';

/** 등록한 주소(throit.com)에서만 써요. 로컬 개발 주소에서는 원래 방식을 써요. */
export function googleWebReady(): boolean {
  if (location.origin !== SITE) return false;
  try { return GOOGLE_WEB_READY || localStorage.getItem(PREVIEW) === '1'; } catch { return GOOGLE_WEB_READY; }
}

const base64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
const sha256 = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
/** Supabase는 원래 nonce의 SHA-256(16진수)이 토큰 속 nonce와 같은지 확인해요. */
const hashedNonce = async (nonce: string) => [...await sha256(nonce)].map(b => b.toString(16).padStart(2, '0')).join('');
const authUrl = (params: Record<string, string>) => `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ scope: 'openid email profile', prompt: 'select_account', ...params })}`;

/** 웹: 구글로 보낼 주소를 만들고, 돌아왔을 때 확인할 값을 이 탭에 적어 둬요. */
export async function googleWebUrl(): Promise<string> {
  const nonce = random(), state = random();
  sessionStorage.setItem(PENDING, JSON.stringify({ nonce, state }));
  return authUrl({ client_id: GOOGLE_WEB_CLIENT_ID, redirect_uri: GOOGLE_WEB_REDIRECT, response_type: 'id_token', nonce: await hashedNonce(nonce), state });
}

export type GoogleToken = { token: string; nonce: string };
/** 웹: 구글에서 돌아온 주소(#id_token=…)에서 토큰을 꺼내고 주소에서 바로 지워요. 이 탭에서 시작한 로그인이 아니면 받지 않아요. */
export function takeGoogleToken(): GoogleToken | null {
  const q = new URLSearchParams(location.hash.replace(/^#/, '')), token = q.get('id_token');
  let saved: { nonce: string; state: string } | null = null;
  try { saved = JSON.parse(sessionStorage.getItem(PENDING) || 'null'); sessionStorage.removeItem(PENDING); } catch { /* 저장소를 못 쓰면 로그인도 시작되지 않았어요 */ }
  if (!token) return null;
  history.replaceState(null, '', location.pathname + location.search);
  return saved && saved.state === q.get('state') ? { token, nonce: saved.nonce } : null;
}

/** iOS: 뒤집은 클라이언트 ID가 앱으로 돌아오는 주소의 스킴이에요. */
export const googleIosRedirect = (clientId: string) => `${clientId.split('.').reverse().join('.')}:/oauth2redirect`;
/** iOS: 시스템 로그인 창으로 로그인하고, 돌아온 code를 ID 토큰으로 바꿔요(PKCE라서 보안 비밀이 필요 없어요). */
export async function googleIosToken(clientId: string, open: (url: string, callback: string) => Promise<string>, post: (url: string, form: Record<string, string>) => Promise<{ id_token?: string }>): Promise<GoogleToken> {
  const nonce = random(), state = random(), verifier = random(), redirect = googleIosRedirect(clientId);
  const back = new URL(await open(authUrl({ client_id: clientId, redirect_uri: redirect, response_type: 'code', code_challenge: base64url(await sha256(verifier)), code_challenge_method: 'S256', nonce: await hashedNonce(nonce), state }), redirect));
  const q = back.searchParams;
  if (q.get('error') === 'access_denied') throw Object.assign(new Error('cancelled'), { code: 'auth/user-cancelled' });
  const code = q.get('code');
  if (!code || q.get('state') !== state) throw new Error(q.get('error') || 'google sign-in failed');
  const { id_token } = await post('https://oauth2.googleapis.com/token', { client_id: clientId, code, code_verifier: verifier, grant_type: 'authorization_code', redirect_uri: redirect });
  if (!id_token) throw new Error('no id_token');
  return { token: id_token, nonce };
}
