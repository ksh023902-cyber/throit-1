import { addFeed, test, expect, type Page } from './feed';

type Opts = { plan?: 'free' | 'basic' | 'premium'; limit?: number | null; used?: number; store?: boolean; prices?: 'empty' | 'fail'; redeem?: string; serverFull?: boolean; subscriptions?: boolean };
/** 가짜 로그인·서버·App Store·광고. __log에 부른 일을 적어요. */
const mock = (o: Opts) => {
  const w = window as any, log: any[] = (w.__log = []);
  const user = { uid: 'u-me', name: '', email: 'me@example.com', photo: '', provider: 'email' };
  let plan = o.plan || 'free'; const quota = { used: o.used ?? 0, limit: o.limit ?? null };
  if (o.subscriptions === false) w.__throitSubscriptions = false;
  for (const m of ['device', 'cloud']) if ((plan === 'premium') === (m === 'cloud')) localStorage.setItem('throit-storage-notice:u-me', m);
  w.__throitAuth = { onChange: (cb: any) => { setTimeout(() => cb(user), 0); return () => {}; }, signIn: async () => null, signUpEmail: async () => ({ needsConfirm: true, result: null }), signInEmail: async () => null, resetPassword: async () => {}, updatePassword: async () => {}, signOut: async () => {}, deleteAccount: async () => {} };
  w.__throitSync = { isSubscriber: async () => plan === 'premium', pull: async () => { log.push(['pull']); return { records: [], state: null }; }, push: async () => {}, uploadMedia: async () => {}, downloadMedia: async () => null };
  w.__throitPlan = {
    myPlan: async () => ({ plan, comments: { ...quota, limit: plan === 'premium' ? null : quota.limit }, posts: { ...quota, limit: plan === 'premium' ? null : quota.limit } }),
    redeem: async (list: string[]) => { log.push(['redeem', list]); const r = o.redeem || 'ok'; if (r === 'ok') plan = list[0].split(':')[1] as any; return r; },
  };
  if (o.store !== false) w.__throitStore = {
    prices: async () => { if (o.prices === 'fail') throw new Error('store'); return o.prices === 'empty' ? {} : { basic: '$0.99', premium: '$3.99' }; },
    buy: async (id: string, account: string) => { log.push(['buy', id, account]); return w.__cancel ? null : { jws: `jws:${id.split('.')[3]}`, account }; },
    owned: async (ask: boolean) => ask ? [{ jws: 'jws:premium', account: '' }] : [{ jws: 'jws:premium', account: 'someone-else' }],
    onUpdate: () => {}, manage: async () => { log.push(['manage']); },
  };
  w.__throitAds = { show: async (bottom: number, onHeight: (h: number) => void) => { log.push(['ad', bottom]); onHeight(60); }, hide: async () => { log.push(['no-ad']); } };
  const comments: any[] = [];
  w.__throitSocial = {
    feed: async () => ({ pages: w.__feedPages, authors: [] }), authors: async () => [], postStats: async (ids: string[]) => Object.fromEntries(ids.map(id => [id, { likes: 0, comments: 0, liked: false }])), setLike: async () => {}, comments: async () => [...comments],
    addComment: async (postId: string, userId: string, body: string) => { if (o.serverFull) { quota.used = quota.limit!; throw { message: 'throit_limit_comments' }; } const c = { id: 'c' + comments.length, postId, userId, body, createdAt: new Date().toISOString() }; comments.push(c); return c; },
    deleteComment: async () => {}, followStats: async () => ({ followers: 0, following: 0, iFollow: false }), setFollow: async () => {}, saveProfile: async () => {}, uploadMedia: async (_: string, id: string) => 'https://cdn.example/' + id,
    savePost: async (_: string, p: any) => { log.push(['post', p.title]); }, report: async () => {}, blocks: async () => [], setBlock: async () => {},
  };
};
const open = async (page: Page, o: Opts = {}) => { await page.addInitScript(mock, o); await page.goto('/'); await expect(page.locator('.feed-pin').first()).toBeVisible(); };
const log = (page: Page, kind: string) => page.evaluate(k => (window as any).__log.filter((x: any) => x[0] === k), kind);
const lastAd = (page: Page) => page.evaluate(() => (window as any).__log.filter((x: any) => /ad$/.test(x[0])).at(-1)?.[0]);
const nav = (page: Page, name: string) => page.getByRole('navigation', { name: '하단 메뉴' }).getByRole('button', { name, exact: true }).click();
const settings = async (page: Page) => { await nav(page, '책장'); await page.getByRole('button', { name: '설정 열기' }).click(); return page.getByRole('group', { name: '구독' }); };
const dialog = (page: Page) => page.getByRole('dialog', { name: 'throit 구독' });
const comment = async (page: Page, text: string) => { const s = page.getByRole('dialog', { name: '댓글' }); await s.getByRole('textbox', { name: '댓글 쓰기' }).fill(text); await s.getByRole('button', { name: '댓글 올리기' }).click(); };

test('free: buy premium in the app; ads go away, cloud storage turns on, and settings show the plan', async ({ page }) => {
  await open(page);
  await expect.poll(() => lastAd(page)).toBe('ad');
  expect((await log(page, 'ad'))[0][1]).toBe(68);
  const row = await settings(page); await expect.poll(() => lastAd(page)).toBe('no-ad');
  await row.getByRole('button', { name: '구독하기' }).click();
  const d = dialog(page);
  await expect(d.getByRole('radio', { name: '베이직' })).toContainText('$0.99 / 월'); await expect(d.getByRole('radio', { name: '프리미엄' })).toContainText('$3.99 / 월');
  await expect(d.getByRole('link', { name: '이용약관' })).toBeVisible(); await expect(d.getByRole('link', { name: '개인정보처리방침' })).toBeVisible();
  await page.screenshot({ path: 'test-results/screenshots/subscribe-plans.png' });
  await d.getByRole('button', { name: '구독하기' }).click(); await expect(d).toBeHidden();
  expect(await log(page, 'buy')).toEqual([['buy', 'com.throit.app.premium.monthly', 'u-me']]); expect(await log(page, 'redeem')).toEqual([['redeem', ['jws:premium']]]);
  await page.getByRole('dialog', { name: '필렛 저장 위치' }).getByRole('button', { name: '확인' }).click();
  expect((await log(page, 'pull')).length).toBeGreaterThan(0);
  await expect(row).toContainText('프리미엄'); await expect(row.getByRole('button', { name: '구독하기' })).toHaveCount(0);
  await row.getByRole('button', { name: '구독 관리' }).click(); expect(await log(page, 'manage')).toHaveLength(1);
  await page.screenshot({ path: 'test-results/screenshots/subscribe-settings.png' });
  await nav(page, '피드'); await page.waitForTimeout(200); expect(await lastAd(page)).toBe('no-ad');
});

for (const o of [{ prices: 'empty' }, { prices: 'fail' }, { store: false }] as Opts[]) test(`prices show even without the App Store: ${JSON.stringify(o)}`, async ({ page }) => {
  await open(page, { ...o, used: 3, limit: 3 });
  await page.locator('.feed-pin').first().getByRole('button', { name: '댓글 보기 (0)' }).click(); await comment(page, '넘침'); const d = dialog(page);
  await expect(d.getByRole('radio', { name: '베이직' })).toContainText('₩1,000 / 월'); await expect(d.getByRole('radio', { name: '프리미엄' })).toContainText('₩4,900 / 월');
  // App Store 상품이 없으면 살 수 없어요.
  if (o.store === false) await expect(d.getByRole('button', { name: '구독하기' })).toHaveCount(0);
  else { await expect(d.getByRole('button', { name: '구독하기' })).toBeDisabled(); await expect(page.locator('.toast')).toContainText('App Store'); }
  await page.screenshot({ path: 'test-results/screenshots/subscribe-prices.png' });
});

test('basic: no ads, monthly limit still applies, can switch to premium', async ({ page }) => {
  await open(page, { plan: 'basic', used: 3, limit: 3 });
  await page.waitForTimeout(200); expect(await log(page, 'ad')).toHaveLength(0);
  await page.locator('.feed-pin').first().getByRole('button', { name: '댓글 보기 (0)' }).click(); await comment(page, '넘침');
  await expect(dialog(page)).toContainText('이번 달 댓글 3/3'); await expect(dialog(page).getByRole('radio', { name: '베이직' })).toBeDisabled();
  await page.screenshot({ path: 'test-results/screenshots/subscribe-limit.png' });
});

test('free limit: the last comment goes through, the next one opens the subscribe window; ads hide while a window is open', async ({ page }) => {
  await open(page, { used: 1, limit: 2 }); await expect.poll(() => lastAd(page)).toBe('ad');
  await page.locator('.feed-pin').first().getByRole('button', { name: '댓글 보기 (0)' }).click(); await expect.poll(() => lastAd(page)).toBe('no-ad');
  await comment(page, '마지막'); await expect(page.locator('.comment')).toHaveCount(1); await expect(dialog(page)).toHaveCount(0);
  await comment(page, '하나 더'); await expect(dialog(page)).toContainText('이번 달 댓글 2/2'); await expect(page.locator('.comment')).toHaveCount(1);
});

test('the ad stays right above the bottom menu even when a window closes with the keyboard up', async ({ page }) => {
  await open(page); await expect.poll(() => lastAd(page)).toBe('ad');
  await page.locator('.feed-pin').first().getByRole('button', { name: '댓글 보기 (0)' }).click(); await expect.poll(() => lastAd(page)).toBe('no-ad');
  // iOS는 키보드가 뜨면 화면에 고정된 메뉴를 위로 밀어 올려요.
  await page.addStyleTag({ content: '.bottom-nav{transform:translateY(-60px)}' });
  await page.getByRole('dialog', { name: '댓글' }).getByRole('button', { name: '닫기' }).click(); await expect.poll(() => lastAd(page)).toBe('ad');
  expect((await log(page, 'ad')).map((x: any) => x[1])).toEqual([68, 68]);
});

test('the server has the last word: a refused comment opens the subscribe window', async ({ page }) => {
  await open(page, { used: 0, limit: 2, serverFull: true });
  await page.locator('.feed-pin').first().getByRole('button', { name: '댓글 보기 (0)' }).click(); await comment(page, '다른 기기에서 다 씀');
  await expect(dialog(page)).toContainText('이번 달 댓글 2/2');
});

test('post limit: a new fillet over the limit is not posted and stays as a draft', async ({ page }) => {
  await open(page, { used: 1, limit: 1 }); await nav(page, '책장');
  await page.getByRole('button', { name: /^필렛 추가$|첫 필렛 쓰기/ }).first().click();
  await page.getByRole('toolbar', { name: '편집 도구' }).getByRole('button', { name: '올리기', exact: true }).click();
  const d = page.getByRole('dialog', { name: '올리기' }); await d.getByRole('textbox', { name: '필렛 제목', exact: true }).fill('한도 넘은 필렛'); await d.getByRole('button', { name: '올리기', exact: true }).click();
  await expect(dialog(page)).toContainText('이번 달 게시물 1/1'); await page.waitForTimeout(600); expect(await log(page, 'post')).toHaveLength(0);
});

test('cancelled purchase and a subscription owned by another account change nothing; restore works', async ({ page }) => {
  await open(page, { redeem: 'other-account' }); await page.evaluate(() => { (window as any).__cancel = true; });
  // 앱을 열 때 다른 계정의 구독을 가져오지 않아요.
  expect(await log(page, 'redeem')).toHaveLength(0);
  const row = await settings(page); await row.getByRole('button', { name: '구독하기' }).click(); const d = dialog(page);
  await d.getByRole('button', { name: '구독하기' }).click(); await expect(d.getByRole('button', { name: '구독하기' })).toBeEnabled(); expect(await log(page, 'redeem')).toHaveLength(0);
  await d.getByRole('button', { name: '구매 복원' }).click(); await expect(page.locator('.toast')).toHaveText('다른 계정에서 쓰는 구독이에요.'); await expect(d).toBeVisible();
});

test('web: no purchase buttons; subscriptions switched off: no limits, ads or subscription row', async ({ browser }) => {
  const web = await browser.newPage(); await addFeed(web); await open(web, { store: false });
  await nav(web, '책장'); await web.getByRole('button', { name: '설정 열기' }).click(); await expect(web.getByRole('group', { name: '언어' })).toBeVisible(); await expect(web.getByRole('group', { name: '구독' })).toHaveCount(0); await web.close();
  const off = await browser.newPage(); await addFeed(off); await open(off, { subscriptions: false, used: 9, limit: 1 });
  await off.locator('.feed-pin').first().getByRole('button', { name: '댓글 보기 (0)' }).click(); await comment(off, '자유'); await expect(off.locator('.comment')).toHaveCount(1); expect(await log(off, 'ad')).toHaveLength(0); await off.close();
});
