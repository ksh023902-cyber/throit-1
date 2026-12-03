import { test, expect, type Page } from '@playwright/test';

const openSettings = async (page: Page) => {
  await page.getByRole('navigation', { name: '하단 메뉴' }).getByRole('button', { name: '책장', exact: true }).click();
  await page.getByRole('button', { name: '설정 열기' }).click();
  await expect(page.getByRole('heading', { name: '설정' })).toBeVisible();
};

/** 가짜 로그인 서비스: 계정 목록과 로그인 상태를 localStorage에 기억해서 새로고침 뒤에도 유지돼요. */
const mockAuth = () => {
  const read = (k: string) => JSON.parse(localStorage.getItem(k) || 'null');
  const listeners = new Set<(u: unknown) => void>();
  const emit = (u: unknown) => listeners.forEach(f => f(u));
  (window as any).__throitAuth = {
    onChange: (cb: (u: unknown) => void) => { listeners.add(cb); setTimeout(() => cb(read('mock-user')), 0); return () => listeners.delete(cb); },
    signIn: async (p: string) => {
      if (p === 'apple' && localStorage.getItem('mock-apple-off')) throw Object.assign(new Error('x'), { code: 'auth/operation-not-allowed' });
      const accounts: string[] = read('mock-accounts') || [];
      const user = { uid: p + '-1', name: p === 'google' ? '김세현' : '', email: `${p}@example.com`, photo: '', provider: p };
      const isNew = !accounts.includes(p);
      localStorage.setItem('mock-accounts', JSON.stringify([...accounts, p]));
      localStorage.setItem('mock-user', JSON.stringify(user)); emit(user);
      return { user, isNew };
    },
    signOut: async () => { localStorage.removeItem('mock-user'); emit(null); },
    deleteAccount: async () => { const u = read('mock-user'); localStorage.setItem('mock-accounts', JSON.stringify((read('mock-accounts') || []).filter((x: string) => x !== u?.provider))); localStorage.removeItem('mock-user'); emit(null); },
  };
};

test('without sign-in keys, settings show Google and Apple buttons as not connected yet and the app keeps working', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/'); await openSettings(page);
  const account = page.getByRole('group', { name: '계정' });
  await expect(account.getByRole('tab', { name: '로그인' })).toHaveAttribute('aria-selected', 'true');
  await expect(account.getByRole('button', { name: 'Google로 로그인' })).toBeDisabled();
  await expect(account.getByRole('button', { name: 'Apple로 로그인' })).toBeDisabled();
  await account.getByRole('tab', { name: '회원가입' }).click();
  await expect(account.getByRole('button', { name: 'Google로 가입하기' })).toBeDisabled();
  await expect(account.getByRole('note')).toContainText('아직 연결되지 않았어요');
  await page.getByRole('radio', { name: 'English' }).click();
  await expect(page.getByRole('button', { name: 'Sign up with Apple' })).toBeVisible();
  await page.getByRole('radio', { name: '한국어' }).click();
  expect(errors).toEqual([]);
});

test('sign up with Google, stay signed in after a reload, log out, log back in, and delete the account', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(mockAuth);
  await page.goto('/'); await openSettings(page);
  const account = page.getByRole('group', { name: '계정' });
  await account.getByRole('tab', { name: '회원가입' }).click();
  await account.getByRole('button', { name: 'Google로 가입하기' }).click();
  await expect(page.getByRole('status')).toHaveText('가입을 완료했어요. 환영해요!');
  await expect(account.getByText('김세현')).toBeVisible();
  await expect(account.getByText('google@example.com')).toBeVisible();
  await expect(account.getByText('Google로 로그인됨')).toBeVisible();

  await page.reload(); await openSettings(page);
  await expect(page.getByRole('group', { name: '계정' }).getByText('Google로 로그인됨')).toBeVisible();

  await page.getByRole('button', { name: '로그아웃' }).click();
  await expect(page.getByRole('status')).toHaveText('로그아웃했어요.');
  await account.getByRole('tab', { name: '회원가입' }).click();
  await account.getByRole('button', { name: 'Google로 가입하기' }).click();
  await expect(page.getByRole('status')).toHaveText('이미 가입된 계정이라 로그인했어요.');

  await page.getByRole('button', { name: '회원 탈퇴' }).click();
  const dialog = page.getByRole('dialog', { name: '회원 탈퇴' });
  await dialog.getByRole('button', { name: '탈퇴하기' }).click();
  await expect(page.getByRole('status')).toHaveText('탈퇴했어요. 그동안 고마웠어요.');
  await expect(account.getByRole('button', { name: 'Google로 가입하기' })).toBeEnabled();
  expect(errors).toEqual([]);
});

test('log in with Apple shows the email when there is no name, and a clear message when Apple is not set up', async ({ page }) => {
  await page.addInitScript(mockAuth);
  await page.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('mock-apple-off', '1'); } });
  await page.goto('/'); await openSettings(page);
  const account = page.getByRole('group', { name: '계정' });
  await account.getByRole('button', { name: 'Apple로 로그인' }).click();
  await expect(account.getByRole('alert')).toHaveText('Apple 로그인이 아직 준비되지 않았어요.');
  await page.evaluate(() => localStorage.removeItem('mock-apple-off'));
  await account.getByRole('button', { name: 'Apple로 로그인' }).click();
  await expect(account.getByText('apple@example.com')).toBeVisible();
  await expect(account.getByText('Apple로 로그인됨')).toBeVisible();
});
