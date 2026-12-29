import { test, expect, type BrowserContext, type Page } from '@playwright/test';

/** 가짜 로그인(계정 하나, 로그아웃 가능)과, 테스트 쪽(Node)에 있는 가짜 서버로 구독자 동기화를 흉내 내요. */
const setup = async (context: BrowserContext, uid: string, subscriber: boolean, server = { rows: new Map<string, any>(), state: null as any, tick: 0 }) => {
  await context.exposeFunction('__vault', (op: string, arg: any) => {
    const at = () => String(++server.tick).padStart(8, '0');
    if (op === 'pull') {
      const since = arg || '';
      return { records: [...server.rows.values()].filter(r => r.serverAt > since).map(({ key, page, updatedAt }) => ({ key, page, updatedAt })), state: server.state && server.state.serverAt > since ? { data: server.state.data, updatedAt: server.state.updatedAt } : null, cursor: String(server.tick).padStart(8, '0') };
    }
    if (op === 'push') {
      for (const r of arg.records) { const old = server.rows.get(r.key); if (!old || old.updatedAt <= r.updatedAt) server.rows.set(r.key, { ...r, serverAt: at() }); }
      if (arg.state && (!server.state || server.state.updatedAt <= arg.state.updatedAt)) server.state = { ...arg.state, serverAt: at() };
    }
    return null;
  });
  await context.addInitScript(([uid, subscriber]) => {
    const w = window as any;
    const user = { uid, name: '', email: `${uid}@example.com`, photo: '', provider: 'email' };
    const listeners = new Set<(u: unknown) => void>();
    w.__throitAuth = { onChange: (cb: any) => { listeners.add(cb); setTimeout(() => cb(localStorage.getItem('signed-out') ? null : user), 0); return () => listeners.delete(cb); }, signIn: async () => null, signUpEmail: async () => ({ needsConfirm: true, result: null }), signInEmail: async () => null, resetPassword: async () => {}, updatePassword: async () => {}, signOut: async () => { localStorage.setItem('signed-out', '1'); listeners.forEach(f => f(null)); }, deleteAccount: async () => {} };
    w.__throitSync = {
      isSubscriber: async () => subscriber,
      pull: (_: string, since?: string) => w.__vault('pull', since || ''),
      push: (_: string, records: unknown[], state: unknown) => w.__vault('push', { records, state }),
      uploadMedia: async () => {}, downloadMedia: async () => null,
    };
  }, [uid, subscriber] as const);
  return server;
};
const shelf = (page: Page) => page.getByRole('navigation', { name: '하단 메뉴' }).getByRole('button', { name: '책장', exact: true }).click();
const write = async (page: Page, title: string) => {
  await page.getByRole('button', { name: /^필렛 추가$|첫 필렛 쓰기/ }).first().click(); await expect(page.getByTestId('editor-canvas')).toBeVisible();
  await page.getByRole('toolbar', { name: '편집 도구' }).getByRole('button', { name: '올리기', exact: true }).click();
  const d = page.getByRole('dialog', { name: '올리기' }); await d.getByRole('textbox', { name: '필렛 제목', exact: true }).fill(title); await d.getByRole('button', { name: '닫기' }).click();
  await page.getByRole('button', { name: '책장', exact: true }).click();
};
const tiles = (page: Page) => page.locator('.sp-grid .page-tile h3');

test('free account: told once that fillets stay on this device, and each account on the device keeps its own fillets', async ({ browser }) => {
  const context = await browser.newContext(); await setup(context, 'free-1', false); const page = await context.newPage();
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  const notice = page.getByRole('dialog', { name: '필렛 저장 위치' });
  await expect(notice).toContainText('이 기기에만 저장돼요'); await expect(notice).toContainText('사라질 수 있어요');
  await notice.getByRole('button', { name: '확인' }).click(); await expect(notice).toBeHidden();
  await shelf(page); await write(page, '나만의 필렛'); await expect(tiles(page)).toHaveText(['나만의 필렛']);
  await page.waitForTimeout(600); await page.reload(); await expect(page.getByRole('navigation', { name: '하단 메뉴' })).toBeVisible();
  await expect(notice).toHaveCount(0);
  await shelf(page); await expect(tiles(page)).toHaveText(['나만의 필렛']);
  await page.getByRole('button', { name: '설정 열기' }).click();
  await expect(page.getByRole('group', { name: '저장' })).toContainText('이 기기에만 저장돼요');
  // 로그아웃하면 이 계정의 필렛은 보이지 않아요
  await page.getByRole('button', { name: '로그아웃' }).click();
  await page.evaluate(() => localStorage.removeItem('signed-out'));
  await page.reload(); await expect(notice).toHaveCount(0); await shelf(page); await expect(tiles(page)).toHaveText(['나만의 필렛']);
  expect(errors).toEqual([]);
  await context.close();
});

test('subscriber: fillets written on one device show up on another device after logging in', async ({ browser }) => {
  const computer = await browser.newContext(); const server = await setup(computer, 'sub-1', true); const a = await computer.newPage();
  await a.goto('/');
  const notice = a.getByRole('dialog', { name: '필렛 저장 위치' });
  await expect(notice).toContainText('모든 기기에 동기화돼요'); await notice.getByRole('button', { name: '확인' }).click();
  await shelf(a); await write(a, '컴퓨터에서 쓴 필렛');
  await expect.poll(() => [...server.rows.values()].some(r => r.page?.title === '컴퓨터에서 쓴 필렛'), { timeout: 10000 }).toBe(true);

  const phone = await browser.newContext(); await setup(phone, 'sub-1', true, server); const b = await phone.newPage();
  await b.goto('/');
  await b.getByRole('dialog', { name: '필렛 저장 위치' }).getByRole('button', { name: '확인' }).click();
  await shelf(b); await expect(tiles(b)).toHaveText(['컴퓨터에서 쓴 필렛'], { timeout: 10000 });
  await b.getByRole('button', { name: '설정 열기' }).click(); await expect(b.getByRole('group', { name: '저장' })).toContainText('모든 기기에 동기화돼요');
  // 휴대폰에서 쓴 것도 컴퓨터로 와요(돌아오면 바로 받아요)
  await b.getByRole('button', { name: '뒤로' }).click(); await write(b, '휴대폰에서 쓴 필렛');
  await expect.poll(() => [...server.rows.values()].some(r => r.page?.title === '휴대폰에서 쓴 필렛'), { timeout: 10000 }).toBe(true);
  await a.reload(); await shelf(a); await expect(tiles(a)).toContainText(['컴퓨터에서 쓴 필렛', '휴대폰에서 쓴 필렛'], { timeout: 10000 });
  await computer.close(); await phone.close();
});

test('when subscriptions are switched on: a subscribe row opens a short perks window with subscribe and later; subscribers see "subscribed"; the profile has no subscribe button', async ({ browser }) => {
  const free = await browser.newContext(); await free.addInitScript(() => { (window as any).__throitSubscriptions = true; }); await setup(free, 'free-2', false); const a = await free.newPage();
  await a.goto('/'); await a.getByRole('dialog', { name: '필렛 저장 위치' }).getByRole('button', { name: '확인' }).click();
  await shelf(a); await expect(a.locator('.sp-actions')).not.toContainText('구독');
  await a.getByRole('button', { name: '설정 열기' }).click();
  const group = a.getByRole('group', { name: '구독' });
  await group.getByRole('button', { name: '구독하기' }).click();
  const d = a.getByRole('dialog', { name: 'throit 구독' });
  await expect(d).toContainText('월 4,900원'); await expect(d.getByRole('listitem')).toHaveCount(3);
  await d.getByRole('button', { name: '다음에 하기' }).click(); await expect(d).toBeHidden();
  await group.getByRole('button', { name: '구독하기' }).click(); await d.getByRole('button', { name: '구독하기' }).click();
  await expect(d).toBeHidden(); await expect(a.locator('.toast')).toHaveText('결제는 준비 중이에요.');
  await a.locator('.settings-screen').screenshot({ path: 'test-results/screenshots/settings-subscribe.png' });
  await free.close();
  const paid = await browser.newContext(); await paid.addInitScript(() => { (window as any).__throitSubscriptions = true; }); await setup(paid, 'sub-2', true); const b = await paid.newPage();
  await b.goto('/'); await b.getByRole('dialog', { name: '필렛 저장 위치' }).getByRole('button', { name: '확인' }).click();
  await shelf(b); await b.getByRole('button', { name: '설정 열기' }).click();
  await expect(b.getByRole('group', { name: '구독' })).toContainText('구독 중'); await expect(b.getByRole('button', { name: '구독하기' })).toHaveCount(0);
  await paid.close();
});
