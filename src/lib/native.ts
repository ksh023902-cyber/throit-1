/** iOS 앱(Capacitor) 안에서 돌고 있는지, 그리고 앱 안에서 구글·애플 로그인 창을 여는 방법. */
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { SITE } from './legal';

export const isNative = () => Capacitor.isNativePlatform();
/** 로그인 후 앱으로 돌아오는 주소. Info.plist의 URL 스킴과 Supabase Redirect URLs에 같은 값이 있어야 해요. */
export const NATIVE_CALLBACK = 'com.throit.app://auth-callback';
/** 메일 링크(가입 확인·비밀번호 재설정)는 앱 안 주소로 갈 수 없어서 웹사이트로 보내요. */
export const webHome = () => `${SITE}/`;

/**
 * 로그인 화면을 Safari 보기(SFSafariViewController)로 열고, 앱으로 돌아온 주소를 돌려줘요.
 * 구글은 앱 내부 웹뷰 로그인을 막기 때문에 꼭 이 방식으로 열어야 해요. 창을 닫으면 취소 오류를 던져요.
 */
export async function openAuthSession(url: string, callback = NATIVE_CALLBACK): Promise<string> {
  const [{ Browser }, { App }] = await Promise.all([import('@capacitor/browser'), import('@capacitor/app')]);
  return new Promise<string>((resolve, reject) => {
    let done = false;
    const handles: { remove: () => Promise<void> }[] = [];
    const finish = (fn: () => void) => { if (done) return; done = true; handles.forEach(h => void h.remove()); fn(); };
    void App.addListener('appUrlOpen', ({ url: back }) => { if (!back.startsWith(callback)) return; void Browser.close().catch(() => {}); finish(() => resolve(back)); }).then(h => handles.push(h));
    void Browser.addListener('browserFinished', () => { setTimeout(() => finish(() => reject(Object.assign(new Error('cancelled'), { code: 'auth/user-cancelled' }))), 800); }).then(h => handles.push(h));
    void Browser.open({ url, presentationStyle: 'popover' }).catch(e => finish(() => reject(e)));
  });
}

/** 앱에서 폼 값을 보내고 JSON을 받아요. 웹뷰의 CORS 제한을 받지 않도록 네이티브로 보내요. */
export async function postForm<T>(url: string, form: Record<string, string>): Promise<T> {
  const r = await CapacitorHttp.post({ url, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, data: new URLSearchParams(form).toString(), responseType: 'json' });
  if (r.status >= 400) throw new Error(`HTTP ${r.status}`);
  return (typeof r.data === 'string' ? JSON.parse(r.data) : r.data) as T;
}
