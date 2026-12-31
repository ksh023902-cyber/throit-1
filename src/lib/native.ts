/** iOS 앱(Capacitor) 안에서 돌고 있는지, 그리고 앱 안에서 구글·애플 로그인 창을 여는 방법. */
import { Capacitor, CapacitorHttp, registerPlugin } from '@capacitor/core';
import { SITE } from './legal';

export const isNative = () => Capacitor.isNativePlatform();
/** 로그인 후 앱으로 돌아오는 주소. Info.plist의 URL 스킴과 Supabase Redirect URLs에 같은 값이 있어야 해요. */
export const NATIVE_CALLBACK = 'com.throit.app://auth-callback';
/** 메일 링크(가입 확인·비밀번호 재설정)는 앱 안 주소로 갈 수 없어서 웹사이트로 보내요. */
export const webHome = () => `${SITE}/`;

/** ios/App/App/AuthSessionPlugin.swift */
const AuthSession = registerPlugin<{ start: (o: { url: string; scheme: string }) => Promise<{ url: string }> }>('AuthSession');
/**
 * 로그인 화면을 iOS 시스템 로그인 창(ASWebAuthenticationSession)으로 열고, 앱으로 돌아온 주소를 돌려줘요.
 * 구글은 앱 내부 웹뷰 로그인을 막기 때문에 꼭 이 방식으로 열어야 해요. 창을 닫으면 auth/user-cancelled 오류를 던져요.
 */
export async function openAuthSession(url: string, callback = NATIVE_CALLBACK): Promise<string> {
  return (await AuthSession.start({ url, scheme: callback.split(':')[0] })).url;
}

/** 앱에서 폼 값을 보내고 JSON을 받아요. 웹뷰의 CORS 제한을 받지 않도록 네이티브로 보내요. */
export async function postForm<T>(url: string, form: Record<string, string>): Promise<T> {
  const r = await CapacitorHttp.post({ url, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, data: new URLSearchParams(form).toString(), responseType: 'json' });
  if (r.status >= 400) throw new Error(`HTTP ${r.status}`);
  return (typeof r.data === 'string' ? JSON.parse(r.data) : r.data) as T;
}
