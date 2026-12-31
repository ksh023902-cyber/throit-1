import { test, expect, type Page } from '@playwright/test';

type Opts = { needsRegion?: boolean; server?: { handle: string; bio?: string; photo?: string }; taken?: string[]; raced?: string[] };
/** 이미 로그인한 계정 하나와, 프로필을 localStorage에 기억하는 가짜 서버 */
const setup = async (page: Page, o: Opts = {}) => {
  await page.route('https://example.com/**', r => r.fulfill({ contentType: 'image/png', body: png }));
  await page.addInitScript((o: Opts) => {
    const w = window as any, KEY = 'mock-profile';
    if (o.server && !localStorage.getItem(KEY)) localStorage.setItem(KEY, JSON.stringify(o.server));
    localStorage.setItem('throit-storage-notice:u-1', 'device');
    const user = () => ({ uid: 'u-1', name: '', email: 'me@example.com', photo: '', provider: o.needsRegion ? 'google' : 'email', needsRegion: !!o.needsRegion && !localStorage.getItem('mock-region') });
    w.__throitAuth = { onChange: (cb: any) => { setTimeout(() => cb(user()), 0); return () => {}; }, regionMissing: async () => !localStorage.getItem('mock-region'), saveRegion: async (r: unknown) => localStorage.setItem('mock-region', JSON.stringify(r)), signOut: async () => {} };
    w.__throitSocial = {
      feed: async () => ({ pages: [], authors: [] }), postStats: async () => ({}), comments: async () => [], blocks: async () => [], followStats: async () => ({ followers: 0, following: 0, iFollow: false }),
      authors: async () => { const p = localStorage.getItem(KEY); return p ? [{ id: 'u-1', ...JSON.parse(p) }] : []; },
      handleTaken: async (_: string, h: string) => (o.taken || []).includes(h.toLowerCase()),
      // 확인할 때는 비어 있었지만 저장하는 순간 서버가 거절하는 아이디
      claimHandle: async (_: string, h: string) => { if (localStorage.getItem('mock-offline')) throw new Error('offline'); return !(o.raced || []).includes(h.toLowerCase()); },
      saveProfile: async (_: string, p: any) => { if ((o.raced || []).includes(p.handle.toLowerCase())) throw Object.assign(new Error('duplicate key'), { code: '23505' }); localStorage.setItem(KEY, JSON.stringify(p)); localStorage.setItem('mock-saves', String(Number(localStorage.getItem('mock-saves') || 0) + 1)); },
      uploadMedia: async () => 'https://example.com/me.png',
    };
  }, o);
  await page.goto('/');
};
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('mock-profile') || 'null'));
const box = (page: Page) => page.getByRole('dialog', { name: '프로필', exact: true });
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

test('a new account picks a photo and a username; taken and blocked usernames are refused', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await setup(page, { taken: ['used.name'] });
  const d = box(page), id = d.getByLabel('프로필 아이디'), ok = d.getByRole('button', { name: '확인' }), ideas = d.locator('.handle-ideas button[aria-pressed]');
  await expect(ideas).toHaveCount(4);
  const first = await ideas.allTextContents(); expect(new Set(first).size).toBe(4);
  await expect(id).toHaveValue(first[0]);
  await ideas.nth(2).click(); await expect(id).toHaveValue(first[2]);
  await page.screenshot({ path: 'test-results/screenshots/account-setup.png' });
  await d.getByRole('button', { name: '아이디 새로 뽑기' }).click(); await expect(id).not.toHaveValue(first[2]);
  await id.fill('Used.Name'); await ok.click(); await expect(d.getByRole('alert')).toHaveText('이미 쓰고 있는 아이디예요.');
  await id.fill('병신'); await ok.click(); await expect(d.getByRole('alert')).toHaveText('쓸 수 없는 표현이 있어요.');
  await id.fill('a b'); await ok.click(); await expect(d.getByRole('alert')).toBeVisible();
  expect(await saved(page)).toBeNull();
  await d.getByLabel('프로필 사진 변경').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: png });
  await expect(d.getByAltText('프로필 사진 미리보기')).toBeVisible();
  await id.fill('sehyun.diary'); await ok.click(); await expect(d).toBeHidden();
  await expect.poll(() => saved(page)).toMatchObject({ handle: 'sehyun.diary', photo: 'https://example.com/me.png' });
  await page.reload(); await expect(page.getByRole('button', { name: '책장', exact: true })).toBeVisible(); await page.waitForTimeout(500); await expect(d).toHaveCount(0);
  await page.getByRole('button', { name: '책장', exact: true }).click(); await expect(page.getByRole('heading', { name: '@sehyun.diary' })).toBeVisible();
  expect(errors).toEqual([]);
});

for (const how of ['blank', 'close'] as const) test(`left ${how}: a random username and the default photo are used`, async ({ page }) => {
  await setup(page);
  const d = box(page);
  if (how === 'blank') { await d.getByLabel('프로필 아이디').fill(''); await d.getByRole('button', { name: '확인' }).click(); } else await d.getByRole('button', { name: '닫기' }).click();
  await expect(d).toBeHidden();
  await expect.poll(async () => (await saved(page))?.handle).toMatch(/^[a-z가-힣._]+\d{3}$/);
  expect((await saved(page)).photo).toBeUndefined();
});

test('an account that already has a username keeps it on a new device, without being asked or overwritten', async ({ page }) => {
  await setup(page, { server: { handle: 'already.me', bio: '안녕', photo: 'https://example.com/old.png' } });
  await page.getByRole('button', { name: '책장', exact: true }).click();
  await expect(page.getByRole('heading', { name: '@already.me' })).toBeVisible(); await expect(box(page)).toHaveCount(0);
  await page.waitForTimeout(700);
  expect(await saved(page)).toEqual({ handle: 'already.me', bio: '안녕', photo: 'https://example.com/old.png' });
});

test('first Google or Apple login asks everything in one window', async ({ page }) => {
  await setup(page, { needsRegion: true });
  const d = box(page); await expect(d.getByLabel('국가')).toBeVisible(); await expect(d.getByLabel('프로필 아이디')).toBeVisible();
  await page.screenshot({ path: 'test-results/screenshots/account-setup-social.png' });
  await expect(d.getByRole('button', { name: '확인' })).toBeDisabled(); await expect(d.getByRole('button', { name: '닫기' })).toHaveCount(0);
  await d.getByRole('checkbox').check(); await d.getByLabel('국가').selectOption('CA'); await d.getByRole('button', { name: '확인' }).click(); await expect(d).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mock-region')!))).toMatchObject({ country: 'CA' });
  await expect.poll(async () => (await saved(page))?.handle).toMatch(/\d{3}$/);
});

test('a username someone else took a moment earlier is refused, and asked again if it was chosen offline', async ({ page }) => {
  await setup(page, { raced: ['raced.id'] });
  const d = box(page), id = d.getByLabel('프로필 아이디'), ok = d.getByRole('button', { name: '확인' });
  await id.fill('Raced.Id'); await ok.click(); await expect(d.getByRole('alert')).toHaveText('이미 쓰고 있는 아이디예요.');
  // 오프라인이라 확인하지 못한 채 정했다면, 올릴 때 거절되고 창이 다시 떠요.
  await page.evaluate(() => localStorage.setItem('mock-offline', '1')); await ok.click(); await expect(d).toBeHidden();
  await expect(d).toBeVisible(); expect(await saved(page)).toBeNull();
  await page.evaluate(() => localStorage.removeItem('mock-offline')); await id.fill('free.id'); await ok.click();
  await expect.poll(async () => (await saved(page))?.handle).toBe('free.id'); await expect(d).toBeHidden();
});
