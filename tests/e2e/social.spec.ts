import { test, expect, type Page } from '@playwright/test';

/** 가짜 서버: 좋아요·댓글·팔로우를 메모리에 기억해요. signedIn이면 가짜 계정으로 로그인한 상태예요. */
const mockSocial = (signedIn: boolean) => {
  const w = window as any;
  const likes = new Set<string>(), comments: any[] = [], follows = new Set<string>(), blocks = new Set<string>();
  w.__reports = [];
  w.__calls = [];
  const user = { uid: 'u-me', name: '', email: 'me@example.com', photo: '', provider: 'email' };
  localStorage.setItem('throit-storage-notice:u-me', w.__free ? 'device' : 'cloud');
  // 좋아요·댓글은 구독자만: 기본은 구독자, __free면 무료 계정이에요.
  w.__throitSync = { isSubscriber: async () => !w.__free, pull: async () => ({ records: [], state: null }), push: async () => {}, uploadMedia: async () => {}, downloadMedia: async () => null };
  if (signedIn) w.__throitAuth = { onChange: (cb: any) => { setTimeout(() => cb(user), 0); return () => {}; }, signIn: async () => null, signUpEmail: async () => ({ needsConfirm: true, result: null }), signInEmail: async () => null, resetPassword: async () => {}, updatePassword: async () => {}, signOut: async () => {}, deleteAccount: async () => {} };
  w.__throitSocial = {
    feed: async () => ({ pages: [], authors: [] }),
    authors: async () => [],
    postStats: async (ids: string[], me?: string) => Object.fromEntries(ids.map(id => [id, { likes: [...likes].filter(k => k.startsWith(id + '|')).length, comments: comments.filter(c => c.postId === id).length, liked: likes.has(id + '|' + me) }])),
    setLike: async (id: string, me: string, on: boolean) => { if (on) likes.add(id + '|' + me); else likes.delete(id + '|' + me); },
    comments: async (id: string) => comments.filter(c => c.postId === id),
    addComment: async (postId: string, me: string, body: string) => { const c = { id: 'c' + comments.length, postId, userId: me, body, createdAt: new Date().toISOString() }; comments.push(c); return c; },
    deleteComment: async (id: string) => { const i = comments.findIndex(c => c.id === id); if (i >= 0) comments.splice(i, 1); },
    followStats: async (target: string, me?: string) => ({ followers: [...follows].filter(k => k.endsWith('>' + target)).length, following: [...follows].filter(k => k.startsWith(target + '>')).length, iFollow: follows.has(me + '>' + target) }),
    setFollow: async (me: string, target: string, on: boolean) => { if (on) follows.add(me + '>' + target); else follows.delete(me + '>' + target); },
    saveProfile: async (me: string, p: any) => { w.__calls.push(['profile', me, p.handle]); },
    uploadMedia: async (_me: string, id: string) => 'https://cdn.example/' + id,
    savePost: async (me: string, p: any, hidden: boolean) => { w.__calls.push(['post', me, p.title, hidden]); },
    report: async (me: string, r: any) => { w.__reports.push({ me, ...r }); },
    blocks: async () => [...blocks],
    setBlock: async (_me: string, target: string, on: boolean) => { if (on) blocks.add(target); else blocks.delete(target); },
  };
};
const slide = (page: Page) => page.locator('.feed-pin').first();

test('logged out: liking, commenting or following opens the log-in window', async ({ page }) => {
  await page.addInitScript(mockSocial, false);
  await page.goto('/');
  await slide(page).getByRole('button', { name: '좋아요 (0)' }).click();
  const login = page.getByRole('dialog', { name: '로그인 또는 회원가입' });
  await expect(login).toBeVisible();
  await login.getByRole('button', { name: '닫기' }).click();
  await expect(slide(page).getByRole('button', { name: '좋아요 (0)' })).toHaveAttribute('aria-pressed', 'false');
  await slide(page).getByRole('button', { name: '댓글 보기 (0)' }).click();
  await page.getByRole('textbox', { name: '댓글 쓰기' }).click();
  await expect(login).toBeVisible();
  await login.getByRole('button', { name: '닫기' }).click();
  await page.getByRole('dialog', { name: '댓글' }).getByRole('button', { name: '닫기' }).click();
  await slide(page).locator('.feed-author').click();
  await page.getByRole('button', { name: '팔로우', exact: true }).click();
  await expect(login).toBeVisible();
});

test('signed in: like, comment, follow, and see follower counts on profiles', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(mockSocial, true);
  await page.goto('/');
  const s = slide(page);
  await s.getByRole('button', { name: '좋아요 (0)' }).click();
  await expect(s.getByRole('button', { name: '좋아요 취소 (1)' })).toHaveAttribute('aria-pressed', 'true');
  await s.getByRole('button', { name: '댓글 보기 (0)' }).click();
  const sheet = page.getByRole('dialog', { name: '댓글' });
  await sheet.getByRole('textbox', { name: '댓글 쓰기' }).fill('오늘 필렛 너무 좋아요');
  await sheet.getByRole('button', { name: '댓글 올리기' }).click();
  await expect(sheet.getByText('오늘 필렛 너무 좋아요')).toBeVisible();
  await sheet.getByRole('button', { name: '닫기' }).click();
  await expect(s.getByRole('button', { name: '댓글 보기 (1)' })).toBeVisible();

  await s.locator('.feed-author').click();
  const profile = page.getByRole('dialog', { name: /프로필$/ });
  await expect(profile.locator('.follow-stats')).toContainText('0팔로워');
  await profile.getByRole('button', { name: '팔로우', exact: true }).click();
  await expect(profile.getByRole('button', { name: '팔로잉', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(profile.locator('.follow-stats')).toContainText('1팔로워');
  await profile.getByRole('button', { name: '닫기' }).click();

  await page.getByRole('navigation', { name: '하단 메뉴' }).getByRole('button', { name: '책장', exact: true }).click();
  const stats = page.locator('.sp-stats');
  await expect(stats).toContainText('필렛');
  await expect(stats).toContainText('0팔로워');
  await expect(stats).toContainText('1팔로잉');
  await expect(stats).not.toContainText('게시');
  await expect(stats).not.toContainText('보관');
  // 로그인하면 내 프로필이 서버에도 올라가요
  await expect.poll(() => page.evaluate(() => (window as any).__calls.some((c: any[]) => c[0] === 'profile' && c[1] === 'u-me'))).toBe(true);
  expect(errors).toEqual([]);
});

test('signed in: a posted fillet is shared so other people can see it', async ({ page }) => {
  await page.addInitScript(mockSocial, true);
  await page.goto('/');
  await page.getByRole('navigation', { name: '하단 메뉴' }).getByRole('button', { name: '책장', exact: true }).click();
  await page.getByRole('button', { name: /^필렛 추가$|첫 필렛 쓰기/ }).first().click();
  await page.getByRole('toolbar', { name: '편집 도구' }).getByRole('button', { name: '올리기', exact: true }).click();
  const d = page.getByRole('dialog', { name: '올리기' });
  await d.getByRole('textbox', { name: '필렛 제목', exact: true }).fill('함께 보는 필렛');
  await d.getByRole('button', { name: '올리기', exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__calls.filter((c: any[]) => c[0] === 'post'))).toEqual([['post', 'u-me', '함께 보는 필렛', false]]);
});

test('a fillet opened from the feed shows the page, then its title, then hashtags with like, comment and an icon-only save button', async ({ page }) => {
  await page.addInitScript(mockSocial, true);
  await page.goto('/');
  await slide(page).getByRole('button', { name: /크게 보기$/ }).click();
  const v = page.getByRole('dialog', { name: '엔딩 크레딧이 끝날 때까지' });
  const boxes = await Promise.all([v.locator('.paper').first(), v.locator('.viewer-title'), v.locator('.viewer-tags')].map(l => l.boundingBox()));
  expect(boxes[0]!.y).toBeLessThan(boxes[1]!.y); expect(boxes[1]!.y).toBeLessThan(boxes[2]!.y);
  await expect(v.locator('.viewer-tags')).toContainText('#영화');
  const save = v.getByRole('button', { name: '보관하기', exact: true });
  await expect(save).toHaveText('');
  const [tags, like] = await Promise.all([v.locator('.viewer-tags').boundingBox(), v.getByRole('button', { name: '좋아요 (0)' }).boundingBox()]);
  expect(Math.abs(tags!.y + tags!.height / 2 - (like!.y + like!.height / 2))).toBeLessThan(16);
  await save.click();
  await expect(v.getByRole('button', { name: '보관됨' })).toHaveAttribute('aria-pressed', 'true');
});

test('signed in without a subscription: liking or starting a comment opens the subscribe window', async ({ page }) => {
  await page.addInitScript(() => { (window as any).__free = true; (window as any).__throitSubscriptions = true; });
  await page.addInitScript(mockSocial, true);
  await page.goto('/');
  const sub = page.getByRole('dialog', { name: 'throit 구독' });
  await slide(page).getByRole('button', { name: '좋아요 (0)' }).click();
  await expect(sub).toBeVisible(); await expect(sub).toContainText('좋아요·댓글');
  await sub.getByRole('button', { name: '다음에 하기' }).click(); await expect(sub).toBeHidden();
  await expect(slide(page).getByRole('button', { name: '좋아요 (0)' })).toHaveAttribute('aria-pressed', 'false');
  await slide(page).getByRole('button', { name: '댓글 보기 (0)' }).click();
  await page.getByRole('textbox', { name: '댓글 쓰기' }).click();
  await expect(sub).toBeVisible();
  await sub.getByRole('button', { name: '구독하기' }).click(); await expect(sub).toBeHidden();
});

test('signed in: report a fillet hides it, and blocking an author hides all their fillets until unblocked', async ({ page }) => {
  await page.addInitScript(mockSocial, true);
  await page.goto('/');
  const pins = page.locator('.feed-pin');
  const before = await pins.count();
  await slide(page).locator('.pin-crop').click();
  const viewer = page.getByRole('dialog').last();
  await viewer.getByRole('button', { name: '신고' }).click();
  const sheet = page.getByRole('dialog', { name: '신고' });
  await sheet.getByRole('button', { name: '스팸' }).click();
  await expect(sheet).toBeHidden();
  await expect(pins).toHaveCount(before - 1);
  expect(await page.evaluate(() => (window as any).__reports[0])).toMatchObject({ me: 'u-me', kind: 'post', reason: 'spam' });

  await slide(page).locator('.feed-author').click();
  const profile = page.getByRole('dialog').last();
  await profile.getByRole('button', { name: '신고' }).click();
  await page.getByRole('dialog', { name: '신고' }).getByRole('button', { name: /차단$/ }).click();
  await expect(profile.getByRole('button', { name: '차단 해제' })).toBeVisible();
  await profile.getByRole('button', { name: '닫기' }).click();
  const afterBlock = await pins.count();
  expect(afterBlock).toBeLessThan(before - 1);
  await page.reload();
  await expect(pins).toHaveCount(afterBlock);
});

test('settings has terms, privacy and contact links, and the sign-up tab has the terms agreement box', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation', { name: '하단 메뉴' }).getByRole('button', { name: '책장', exact: true }).click();
  await page.getByRole('button', { name: '설정 열기' }).click();
  await expect(page.getByRole('link', { name: '이용약관' })).toHaveAttribute('href', 'https://throit.com/terms.html');
  await expect(page.getByRole('link', { name: '개인정보처리방침' })).toHaveAttribute('href', 'https://throit.com/privacy.html');
  await expect(page.getByRole('link', { name: '문의하기' })).toHaveAttribute('href', /^mailto:/);
  await page.getByRole('tab', { name: '회원가입' }).click();
  await expect(page.getByRole('checkbox', { name: /동의/ })).not.toBeChecked();
});

test('first release has no subscriptions: a free account can like and comment, and nothing mentions subscribing', async ({ page }) => {
  await page.addInitScript(() => { (window as any).__free = true; });
  await page.addInitScript(mockSocial, true);
  await page.goto('/');
  const s = slide(page);
  await s.getByRole('button', { name: '좋아요 (0)' }).click();
  await expect(s.getByRole('button', { name: '좋아요 취소 (1)' })).toBeVisible();
  await s.getByRole('button', { name: '댓글 보기 (0)' }).click();
  const sheet = page.getByRole('dialog', { name: '댓글' });
  await sheet.getByRole('textbox', { name: '댓글 쓰기' }).fill('무료로도 댓글');
  await sheet.getByRole('button', { name: '댓글 올리기' }).click();
  await expect(sheet.getByText('무료로도 댓글')).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'throit 구독' })).toHaveCount(0);
  await sheet.getByRole('button', { name: '닫기' }).click();
  await page.getByRole('navigation', { name: '하단 메뉴' }).getByRole('button', { name: '책장', exact: true }).click();
  await page.getByRole('button', { name: '설정 열기' }).click();
  await expect(page.getByRole('heading', { name: '설정' })).toBeVisible();
  await expect(page.locator('.settings-screen')).not.toContainText('구독');
});
