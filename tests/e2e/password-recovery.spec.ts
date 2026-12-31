import { test, expect, type Page } from '@playwright/test';

const user = { id: 'r-1', aud: 'authenticated', email: 'r@example.com', created_at: '2026-01-01T00:00:00Z', last_sign_in_at: '2026-06-01T00:00:00Z', app_metadata: { provider: 'email' }, user_metadata: {}, identities: [] };
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, exp: 4102444800 })}.c2ln`;

/** 진짜 로그인 코드를 쓰고 Supabase 서버만 가짜로 답해요. */
const setup = async (page: Page, expired = false) => {
  const seen = { verify: null as Record<string, string> | null, password: '', recover: null as Record<string, unknown> | null };
  await page.route('https://*.supabase.co/**', r => {
    const u = r.request().url(), m = r.request().method(), headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (m === 'OPTIONS') return r.fulfill({ status: 200, headers });
    if (u.includes('/auth/v1/verify')) {
      seen.verify = r.request().postDataJSON();
      return expired ? r.fulfill({ status: 403, headers, json: { code: 403, error_code: 'otp_expired', msg: 'Email link is invalid or has expired' } }) : r.fulfill({ headers, json: { access_token: jwt, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, user } });
    }
    if (u.includes('/auth/v1/recover')) { seen.recover = r.request().postDataJSON(); return r.fulfill({ headers, json: {} }); }
    if (u.includes('/auth/v1/user')) { if (m === 'PUT') seen.password = r.request().postDataJSON().password; return r.fulfill({ headers, json: user }); }
    return r.fulfill({ status: 200, headers, json: [] });
  });
  // 테스트 서버는 로그인이 꺼져 있어서, 실제 연결 코드를 가짜 로그인 자리에 넣어요.
  await page.route('**/src/lib/authConfig.ts*', async r => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace(/authConfigured = \(\) =>/, 'authConfigured = () => true ||') }); });
  return seen;
};
const setPassword = async (page: Page) => {
  await expect(page.getByRole('heading', { name: '새 비밀번호 정하기' })).toBeVisible();
  await page.getByLabel('새 비밀번호', { exact: true }).fill('new-password-1');
  await page.getByRole('button', { name: '비밀번호 바꾸기' }).click();
  await expect(page.getByText('비밀번호를 바꿨어요.')).toBeVisible();
};

test('a reset link opened in a browser that never asked for it opens the new password window', async ({ page }) => {
  const seen = await setup(page);
  await page.goto('/?token_hash=pkce_abc&type=recovery');
  await setPassword(page);
  expect(seen.verify).toMatchObject({ token_hash: 'pkce_abc', type: 'recovery' });
  expect(seen.password).toBe('new-password-1');
  expect(new URL(page.url()).search).toBe('');
});

test('a reset link that comes back through Supabase with tokens opens the new password window', async ({ page }) => {
  const seen = await setup(page);
  await page.goto(`/#access_token=${jwt}&refresh_token=r&expires_in=3600&token_type=bearer&type=recovery`);
  await setPassword(page);
  expect(seen.password).toBe('new-password-1');
  expect(new URL(page.url()).hash).toBe('');
});

test('an expired or used reset link says so', async ({ page }) => {
  await setup(page, true);
  await page.goto('/?token_hash=old&type=recovery');
  await expect(page.getByText('메일 링크가 만료됐거나 이미 사용됐어요. 메일을 다시 받아주세요.')).toBeVisible();
  await page.goto('/privacy.html');
  await page.goto('/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
  await expect(page.getByText('메일 링크가 만료됐거나 이미 사용됐어요. 메일을 다시 받아주세요.')).toBeVisible();
});

test('the reset email is requested without tying the link to this browser', async ({ page }) => {
  const seen = await setup(page);
  await page.goto('/');
  await page.evaluate(() => import('/src/lib/supabaseAuth.ts' as string).then(m => m.createSupabaseAuth().resetPassword('r@example.com')));
  expect(seen.recover).toMatchObject({ email: 'r@example.com' });
  expect(seen.recover!.code_challenge ?? null).toBeNull();
});
