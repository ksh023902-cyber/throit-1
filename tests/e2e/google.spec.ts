import { test, expect, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';

const user = { id: 'g-1', aud: 'authenticated', email: 'g@example.com', created_at: '2026-01-01T00:00:00Z', last_sign_in_at: '2026-06-01T00:00:00Z', app_metadata: { provider: 'google' }, user_metadata: { full_name: '구글' }, identities: [] };

/** throit.com 주소로 개발 서버 화면을 보여주고, 구글과 Supabase는 가짜로 답해요. */
const setup = async (page: Page, back: (q: URLSearchParams) => string, direct = true) => {
  const seen = { google: null as URLSearchParams | null, token: null as Record<string, string> | null, region: null as unknown };
  await page.route('https://throit.com/**', async r => { const u = new URL(r.request().url()); await r.fulfill({ response: await r.fetch({ url: 'http://127.0.0.1:5173' + u.pathname + u.search }) }); });
  await page.route('https://accounts.google.com/**', r => { seen.google = new URL(r.request().url()).searchParams; return r.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(back(seen.google))})</script>` }); });
  await page.route('https://*.supabase.co/**', r => {
    const u = r.request().url(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors });
    if (u.includes('grant_type=id_token')) { seen.token = r.request().postDataJSON(); return r.fulfill({ headers: cors, json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, user } }); }
    if (u.endsWith('/auth/v1/user') && r.request().method() === 'PUT') { seen.region = r.request().postDataJSON().data; return r.fulfill({ headers: cors, json: { ...user, user_metadata: { ...user.user_metadata, ...(seen.region as object) } } }); }
    return r.fulfill({ status: 200, headers: cors, json: {} });
  });
  await page.addInitScript(on => { if (on && location.origin === 'https://throit.com') localStorage.setItem('throit-google-direct', '1'); }, direct);
  await page.goto('https://throit.com/');
  return seen;
};
const signIn = (page: Page, region?: { language: string; country: string }) => page.evaluate(rg => { void import('/src/lib/supabaseAuth.ts' as string).then(m => m.createSupabaseAuth().signIn('google', rg ? 'signup' : 'login', rg)); }, region);
const result = (page: Page) => page.evaluate(async () => {
  const a = (await import('/src/lib/supabaseAuth.ts' as string)).createSupabaseAuth();
  const first = new Promise(res => { a.onChange((u: { uid: string } | null) => res(u?.uid ?? null)); });
  const r = await a.redirectResult().catch((e: Error) => ({ error: e.message }));
  return { r, first: await first, url: location.href };
});

test('Google sign-in returns straight to throit.com and hands Supabase the token with the matching nonce', async ({ page }) => {
  const seen = await setup(page, q => `https://throit.com/#id_token=tok&state=${q.get('state')}`);
  await signIn(page); await page.waitForURL(/#id_token/);
  const { r, first, url } = await result(page);
  expect(seen.google!.get('redirect_uri')).toBe('https://throit.com/');
  expect(seen.token!.id_token).toBe('tok');
  expect(seen.google!.get('nonce')).toBe(createHash('sha256').update(seen.token!.nonce).digest('hex'));
  expect(r).toMatchObject({ user: { uid: 'g-1', provider: 'google', needsRegion: true }, isNew: false, mode: 'login' });
  expect(first).toBe('g-1');
  expect(url).toBe('https://throit.com/');
});

test('language and country picked on the sign-up tab are saved after returning from Google, so they are not asked again', async ({ page }) => {
  const seen = await setup(page, q => `https://throit.com/#id_token=tok&state=${q.get('state')}`);
  await signIn(page, { language: 'ko', country: 'KR' }); await page.waitForURL(/#id_token/);
  const { r } = await result(page);
  expect(seen.region).toEqual({ language: 'ko', country: 'KR' });
  expect(r).toMatchObject({ user: { needsRegion: false }, mode: 'signup' });
});

test('a Google token this tab did not ask for is ignored', async ({ page }) => {
  const seen = await setup(page, () => 'https://throit.com/#id_token=tok&state=other');
  await signIn(page); await page.waitForURL(/#id_token/);
  const { first, url } = await result(page);
  expect(seen.token).toBeNull(); expect(first).toBeNull(); expect(url).toBe('https://throit.com/');
});

test('until the Google console is set up, Google sign-in still goes through Supabase', async ({ page }) => {
  const seen = await setup(page, () => 'https://throit.com/', false);
  const went = page.waitForRequest(r => r.isNavigationRequest() && r.url().includes('/auth/v1/authorize'));
  await signIn(page);
  expect((await went).url()).toContain('provider=google');
  expect(seen.google).toBeNull();
});
