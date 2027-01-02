import { test, expect, type Page } from './feed';

/** 서버에 올리기가 실패하는 가짜 서버. window.__mode: fail(인터넷 오류) · limit(월 한도) · ok */
const mock = (mode: string) => {
  const w = window as any; w.__mode = mode; w.__posts = []; w.__tries = 0;
  const user = { uid: 'u-me', name: '', email: 'me@example.com', photo: '', provider: 'email' };
  localStorage.setItem('throit-storage-notice:u-me', 'device');
  w.__throitAuth = { onChange: (cb: any) => { setTimeout(() => cb(user), 0); return () => {}; }, signOut: async () => {} };
  w.__throitSync = { isSubscriber: async () => false };
  w.__throitPlan = { myPlan: async () => ({ plan: 'free', comments: { used: 0, limit: 3 }, posts: { used: w.__mode === 'limit' && w.__tries ? 3 : 0, limit: 3 } }), redeem: async () => 'none' };
  w.__throitSocial = { ...w.__throitSocial, saveProfile: async () => {}, uploadMedia: async (_: string, id: string) => 'https://cdn.example/' + id,
    savePost: async (_: string, p: any) => { w.__tries++; if (w.__mode === 'fail') throw new TypeError('Failed to fetch'); if (w.__mode === 'limit') throw { message: 'throit_limit_posts' }; w.__posts.push(p.title); } };
};
const bar = (page: Page) => page.getByRole('alert').filter({ hasText: '서버에 반영하지 못한 필렛이 있어요.' });
const posts = (page: Page) => page.evaluate(() => (window as any).__posts);
const setMode = (page: Page, m: string) => page.evaluate(x => { (window as any).__mode = x; }, m);
async function post(page: Page, mode: string) {
  await page.addInitScript(mock, mode); await page.goto('/');
  await page.getByRole('navigation', { name: '하단 메뉴' }).getByRole('button', { name: '책장', exact: true }).click();
  await page.getByRole('button', { name: /^필렛 추가$|첫 필렛 쓰기/ }).first().click();
  await page.getByRole('toolbar', { name: '편집 도구' }).getByRole('button', { name: '올리기', exact: true }).click();
  const d = page.getByRole('dialog', { name: '올리기' });
  await d.getByRole('textbox', { name: '필렛 제목', exact: true }).fill('산책'); await d.getByRole('button', { name: '올리기', exact: true }).click();
}

test('a fillet that did not reach the server is not announced as posted, and the button sends it again', async ({ page }) => {
  await post(page, 'fail');
  await expect(bar(page)).toBeVisible(); await expect(page.getByText('필렛을 올렸어요')).toHaveCount(0);
  await bar(page).getByRole('button', { name: '다시 시도' }).click(); await expect(bar(page)).toBeVisible();
  await setMode(page, 'ok'); await bar(page).getByRole('button', { name: '다시 시도' }).click();
  await expect(bar(page)).toHaveCount(0); expect(await posts(page)).toEqual(['산책']);
});

test('it is sent by itself when the connection comes back, and after reopening the app', async ({ page }) => {
  await post(page, 'fail'); await expect(bar(page)).toBeVisible();
  await page.reload(); await expect(bar(page)).toBeVisible();
  await setMode(page, 'ok'); await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(bar(page)).toHaveCount(0); expect(await posts(page)).toEqual(['산책']);
});

test('refused by the monthly limit on the server: the subscribe window opens and the fillet stays a draft', async ({ page }) => {
  await post(page, 'limit');
  await expect(page.getByRole('dialog', { name: 'throit 구독' })).toContainText('이번 달 게시물 3/3');
  await expect(page.getByText('필렛을 올렸어요')).toHaveCount(0); await expect(bar(page)).toHaveCount(0);
  await page.goto('/'); await expect(page.locator('.feed-pin')).toHaveCount(7);
});

test('a fillet that reached the server is announced once', async ({ page }) => {
  await post(page, 'ok');
  await expect(page.locator('.toast')).toHaveText('필렛을 올렸어요. 피드와 프로필에서 만나요.'); await expect(bar(page)).toHaveCount(0);
  await page.waitForTimeout(700); expect(await posts(page)).toEqual(['산책']);
});
