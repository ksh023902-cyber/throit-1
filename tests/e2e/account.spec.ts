import { test, expect, type Page } from '@playwright/test';

const openSettings = async (page: Page) => {
  await page.getByRole('navigation', { name: '하단 메뉴' }).getByRole('button', { name: '책장', exact: true }).click();
  // 로그인하지 않았으면 로그인 창이 먼저 떠요. 닫으면 프로필이 그대로 보여요.
  const prompt = page.getByRole('dialog', { name: '로그인 또는 회원가입' });
  if (await prompt.isVisible({ timeout: 500 }).catch(() => false)) await prompt.getByRole('button', { name: '닫기' }).click();
  await page.getByRole('button', { name: '설정 열기' }).click();
  await expect(page.getByRole('heading', { name: '설정' })).toBeVisible();
};

/** 가짜 로그인 서비스: 계정 목록과 로그인 상태를 localStorage에 기억해서 새로고침 뒤에도 유지돼요. */
const mockAuth = () => {
  const read = (k: string) => JSON.parse(localStorage.getItem(k) || 'null');
  const listeners = new Set<(u: unknown) => void>();
  const emit = (u: unknown) => listeners.forEach(f => f(u));
  (window as any).__throitAuth = {
    onChange: (cb: (u: unknown, recovery?: boolean) => void) => { listeners.add(cb); setTimeout(() => cb(read('mock-user'), !!localStorage.getItem('mock-recovery')), 0); return () => listeners.delete(cb); },
    signIn: async (p: string) => {
      if (p === 'apple' && localStorage.getItem('mock-apple-off')) throw Object.assign(new Error('x'), { code: 'auth/operation-not-allowed' });
      const accounts: string[] = read('mock-accounts') || [];
      const user = { uid: p + '-1', name: p === 'google' ? '김세현' : '', email: `${p}@example.com`, photo: '', provider: p };
      const isNew = !accounts.includes(p);
      localStorage.setItem('mock-accounts', JSON.stringify([...accounts, p]));
      localStorage.setItem('mock-user', JSON.stringify(user)); emit(user);
      return { user, isNew };
    },
    signUpEmail: async (email: string, password: string) => {
      const users = read('mock-email-users') || {};
      if (users[email]) throw Object.assign(new Error('x'), { code: 'user_already_exists' });
      localStorage.setItem('mock-email-users', JSON.stringify({ ...users, [email]: password }));
      return { needsConfirm: true, result: null };
    },
    signInEmail: async (email: string, password: string) => {
      if ((read('mock-email-users') || {})[email] !== password) throw Object.assign(new Error('x'), { code: 'invalid_credentials' });
      const user = { uid: 'e-1', name: '', email, photo: '', provider: 'email' };
      localStorage.setItem('mock-user', JSON.stringify(user)); emit(user);
      return { user, isNew: false };
    },
    resetPassword: async () => {},
    updatePassword: async (password: string) => { const u = read('mock-user'); localStorage.setItem('mock-email-users', JSON.stringify({ ...(read('mock-email-users') || {}), [u.email]: password })); },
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
  await expect(account.getByRole('button', { name: '이메일로 로그인' })).toBeDisabled();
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

test('sign up with email and password, confirm by email, log in, and reset a forgotten password', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(mockAuth);
  await page.goto('/'); await openSettings(page);
  const account = page.getByRole('group', { name: '계정' });
  await account.getByRole('tab', { name: '회원가입' }).click();
  const signup = account.getByRole('form', { name: '이메일로 가입하기' });
  await signup.getByRole('textbox', { name: '이메일' }).fill('me@example.com');
  await signup.getByLabel('비밀번호').fill('short');
  await signup.getByRole('button', { name: '이메일로 가입하기' }).click();
  await expect(account.getByRole('alert')).toHaveText('비밀번호는 8자 이상이어야 해요.');
  await signup.getByLabel('비밀번호').fill('longenough1');
  await signup.getByRole('button', { name: '이메일로 가입하기' }).click();
  await expect(account.getByText('확인 메일을 me@example.com로 보냈어요. 메일의 링크를 누르면 가입이 끝나요.')).toBeVisible();
  await signup.getByLabel('비밀번호').fill('longenough1');
  await signup.getByRole('button', { name: '이메일로 가입하기' }).click();
  await expect(account.getByRole('alert')).toHaveText('이미 가입된 이메일이에요. 로그인해주세요.');

  await account.getByRole('tab', { name: '로그인' }).click();
  const login = account.getByRole('form', { name: '이메일로 로그인' });
  await login.getByRole('textbox', { name: '이메일' }).fill('me@example.com');
  await login.getByRole('button', { name: '비밀번호를 잊으셨나요?' }).click();
  await expect(page.getByRole('heading', { name: '비밀번호 찾기' })).toBeVisible();
  const find = page.getByRole('form', { name: '비밀번호 찾기' });
  await expect(find.getByRole('textbox', { name: '이메일' })).toHaveValue('me@example.com');
  await find.getByRole('textbox', { name: '이메일' }).fill('');
  await find.getByRole('button', { name: '재설정 메일 보내기' }).click();
  await expect(page.getByRole('alert')).toHaveText('먼저 이메일 주소를 적어주세요.');
  await find.getByRole('textbox', { name: '이메일' }).fill('me@example.com');
  await find.getByRole('button', { name: '재설정 메일 보내기' }).click();
  await expect(page.getByText('비밀번호를 다시 정하는 메일을 me@example.com로 보냈어요.', { exact: false })).toBeVisible();
  await expect(find.getByRole('button', { name: '메일 다시 보내기' })).toBeVisible();
  await page.getByRole('button', { name: '뒤로' }).click();
  await expect(page.getByRole('heading', { name: '설정' })).toBeVisible();
  await login.getByLabel('비밀번호').fill('wrong-password');
  await login.getByRole('button', { name: '이메일로 로그인' }).click();
  await expect(account.getByRole('alert')).toHaveText('이메일이나 비밀번호가 맞지 않아요.');
  await login.getByLabel('비밀번호').fill('longenough1');
  await login.getByRole('button', { name: '이메일로 로그인' }).click();
  await expect(page.getByRole('status')).toHaveText('로그인했어요.');
  await expect(account.getByText('이메일로 로그인됨')).toBeVisible();

  // 재설정 메일의 링크로 들어온 것처럼: 새 비밀번호 창이 떠요.
  await page.evaluate(() => localStorage.setItem('mock-recovery', '1'));
  await page.reload();
  const dialog = page.getByRole('dialog', { name: '새 비밀번호 정하기' });
  await dialog.getByLabel('새 비밀번호').fill('brandnew123');
  await dialog.getByRole('button', { name: '비밀번호 바꾸기' }).click();
  await expect(page.getByRole('status')).toHaveText('비밀번호를 바꿨어요.');
  await expect(dialog).toBeHidden();
  expect(errors).toEqual([]);
});

test('tapping the profile while logged out opens a log-in / sign-up window; closing it keeps the profile, logging in closes it', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(mockAuth);
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: '하단 메뉴' });
  await nav.getByRole('button', { name: '책장', exact: true }).click();
  const prompt = page.getByRole('dialog', { name: '로그인 또는 회원가입' });
  await expect(prompt.getByRole('button', { name: 'Google로 로그인' })).toBeVisible();
  await prompt.getByRole('button', { name: '닫기' }).click();
  await expect(prompt).toBeHidden();
  await expect(page.getByRole('button', { name: '프로필 편집' })).toBeVisible();

  // 비밀번호 찾기를 누르면 창이 닫히고 비밀번호 찾기 화면으로 가요.
  await nav.getByRole('button', { name: '피드', exact: true }).click();
  await nav.getByRole('button', { name: '책장', exact: true }).click();
  await prompt.getByRole('textbox', { name: '이메일' }).fill('me@example.com');
  await prompt.getByRole('button', { name: '비밀번호를 잊으셨나요?' }).click();
  await expect(prompt).toBeHidden();
  await expect(page.getByRole('heading', { name: '비밀번호 찾기' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: '이메일' })).toHaveValue('me@example.com');
  await page.getByRole('button', { name: '뒤로' }).click();
  await expect(page.getByRole('heading', { name: '설정' })).toBeVisible();

  await nav.getByRole('button', { name: '책장', exact: true }).click();
  await prompt.getByRole('tab', { name: '회원가입' }).click();
  await prompt.getByRole('button', { name: 'Google로 가입하기' }).click();
  await expect(prompt).toBeHidden();
  await expect(page.getByRole('status')).toHaveText('가입을 완료했어요. 환영해요!');
  await nav.getByRole('button', { name: '피드', exact: true }).click();
  await nav.getByRole('button', { name: '책장', exact: true }).click();
  await expect(page.getByRole('button', { name: '프로필 편집' })).toBeVisible();
  await expect(prompt).toBeHidden();
  expect(errors).toEqual([]);
});
