import { test, expect, type Page } from '@playwright/test';

const openSettings = async (page: Page) => {
  await page.getByRole('navigation', { name: '하단 메뉴' }).getByRole('button', { name: '책장', exact: true }).click();
  await page.getByRole('button', { name: '설정 열기' }).click();
  await expect(page.getByRole('heading', { name: '설정' })).toBeVisible();
};

/** 가짜 로그인 서비스: 계정 목록과 로그인 상태를 localStorage에 기억해서 새로고침 뒤에도 유지돼요. */
const mockAuth = () => {
  const read = (k: string) => JSON.parse(localStorage.getItem(k) || 'null');
  // 저장 위치 확인 창은 sync.spec.ts에서 따로 확인해요.
  ['google-1', 'apple-1', 'e-1'].forEach(u => localStorage.setItem(`throit-storage-notice:${u}`, 'device'));
  const listeners = new Set<(u: unknown) => void>();
  const emit = (u: unknown) => listeners.forEach(f => f(u));
  (window as any).__throitAuth = {
    onChange: (cb: (u: unknown, recovery?: boolean) => void) => { listeners.add(cb); setTimeout(() => cb(read('mock-user'), !!localStorage.getItem('mock-recovery')), 0); return () => listeners.delete(cb); },
    signIn: async (p: string, _mode: string, region?: unknown) => {
      if (p === 'apple' && localStorage.getItem('mock-apple-off')) throw Object.assign(new Error('x'), { code: 'auth/operation-not-allowed' });
      const accounts: string[] = read('mock-accounts') || [];
      const user = { uid: p + '-1', name: p === 'google' ? '김세현' : '', email: `${p}@example.com`, photo: '', provider: p };
      const isNew = !accounts.includes(p); if (isNew) localStorage.setItem('mock-region', JSON.stringify(region ?? null));
      localStorage.setItem('mock-accounts', JSON.stringify([...accounts, p]));
      localStorage.setItem('mock-user', JSON.stringify(user)); emit(user);
      return { user, isNew };
    },
    signUpEmail: async (email: string, password: string, region?: unknown) => {
      const users = read('mock-email-users') || {};
      if (users[email]) throw Object.assign(new Error('x'), { code: 'user_already_exists' });
      localStorage.setItem('mock-email-users', JSON.stringify({ ...users, [email]: password }));
      localStorage.setItem('mock-region', JSON.stringify(region ?? null));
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

/** 로그인하지 않은 상태에서 프로필을 누르면 뜨는 로그인·회원가입 창 */
const openPrompt = async (page: Page) => {
  await page.getByRole('navigation', { name: '하단 메뉴' }).getByRole('button', { name: '책장', exact: true }).click();
  const prompt = page.getByRole('dialog', { name: '로그인 또는 회원가입' });
  await expect(prompt).toBeVisible();
  return prompt;
};

test('without sign-in keys, settings show Google, Apple and email sign-in as unavailable and the app keeps working', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/'); await openSettings(page);
  const account = page.getByRole('group', { name: '계정' });
  await expect(account.getByRole('tab', { name: '로그인' })).toHaveAttribute('aria-selected', 'true');
  await expect(account.getByRole('button', { name: 'Google로 로그인' })).toBeDisabled();
  await expect(account.getByRole('button', { name: 'Apple로 로그인' })).toBeDisabled();
  await expect(account.getByRole('button', { name: '이메일로 로그인' })).toBeDisabled();
  await account.getByRole('tab', { name: '회원가입' }).click();
  await expect(account.getByRole('button', { name: 'Google로 가입하기' })).toBeDisabled();
  await page.getByRole('radio', { name: 'English' }).click();
  await expect(page.getByRole('button', { name: 'Sign up with Apple' })).toBeVisible();
  await page.getByRole('radio', { name: '한국어' }).click();
  expect(errors).toEqual([]);
});

test('logged out, the profile stays locked: closing the window keeps the feed, and signing up opens the profile', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(mockAuth);
  await page.goto('/');
  let prompt = await openPrompt(page);
  await expect(prompt.getByText('지금은 로그인하지 않아도', { exact: false })).toHaveCount(0);
  await prompt.getByRole('button', { name: '닫기' }).click();
  await expect(prompt).toBeHidden();
  await expect(page.getByRole('button', { name: '프로필 편집' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '설정 열기' })).toHaveCount(0);

  prompt = await openPrompt(page);
  await prompt.getByRole('tab', { name: '회원가입' }).click();
  await prompt.getByRole('checkbox', { name: /동의/ }).check();
  await prompt.getByRole('button', { name: 'Google로 가입하기' }).click();
  await expect(prompt).toBeHidden();
  await expect(page.getByRole('status')).toHaveText('가입을 완료했어요. 환영해요!');
  await expect(page.getByRole('button', { name: '프로필 편집' })).toBeVisible();

  await page.reload(); await openSettings(page);
  const account = page.getByRole('group', { name: '계정' });
  await expect(account.getByText('김세현')).toBeVisible();
  await expect(account.getByText('google@example.com')).toBeVisible();
  await expect(account.getByText('Google로 로그인됨')).toBeVisible();

  // 로그아웃하면 프로필이 닫히고 피드로 가요.
  await page.getByRole('button', { name: '로그아웃' }).click();
  await expect(page.getByRole('status')).toHaveText('로그아웃했어요.');
  await expect(page.getByRole('heading', { name: '설정' })).toBeHidden();
  await expect(page.getByRole('button', { name: '프로필 편집' })).toHaveCount(0);

  prompt = await openPrompt(page);
  await prompt.getByRole('tab', { name: '회원가입' }).click();
  await prompt.getByRole('checkbox', { name: /동의/ }).check();
  await prompt.getByRole('button', { name: 'Google로 가입하기' }).click();
  await expect(page.getByRole('status')).toHaveText('이미 가입된 계정이라 로그인했어요.');

  await openSettings(page);
  await page.getByRole('button', { name: '회원 탈퇴' }).click();
  await page.getByRole('dialog', { name: '회원 탈퇴' }).getByRole('button', { name: '탈퇴하기' }).click();
  await expect(page.getByRole('status')).toHaveText('탈퇴했어요. 그동안 고마웠어요.');
  await expect(page.getByRole('heading', { name: '설정' })).toBeHidden();
  expect(errors).toEqual([]);
});

test('log in with Apple shows the email when there is no name, and a clear message when Apple is not set up', async ({ page }) => {
  await page.addInitScript(mockAuth);
  await page.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('mock-apple-off', '1'); } });
  await page.goto('/');
  const prompt = await openPrompt(page);
  await prompt.getByRole('button', { name: 'Apple로 로그인' }).click();
  await expect(prompt.getByRole('alert')).toHaveText('Apple 로그인이 아직 준비되지 않았어요.');
  await page.evaluate(() => localStorage.removeItem('mock-apple-off'));
  await prompt.getByRole('button', { name: 'Apple로 로그인' }).click();
  await expect(prompt).toBeHidden();
  await openSettings(page);
  const account = page.getByRole('group', { name: '계정' });
  await expect(account.getByText('apple@example.com')).toBeVisible();
  await expect(account.getByText('Apple로 로그인됨')).toBeVisible();
});

test('sign up with email and password, find a forgotten password on its own screen, log in, and set a new password', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(mockAuth);
  await page.goto('/');
  let prompt = await openPrompt(page);
  await prompt.getByRole('tab', { name: '회원가입' }).click();
  await prompt.getByRole('checkbox', { name: /동의/ }).check();
  const signup = prompt.getByRole('form', { name: '이메일로 가입하기' });
  await signup.getByRole('textbox', { name: '이메일' }).fill('me@example.com');
  await signup.getByLabel('비밀번호').fill('short');
  await signup.getByRole('button', { name: '이메일로 가입하기' }).click();
  await expect(prompt.getByRole('alert')).toHaveText('비밀번호는 8자 이상이어야 해요.');
  await signup.getByLabel('비밀번호').fill('longenough1');
  await signup.getByRole('button', { name: '이메일로 가입하기' }).click();
  await expect(prompt.getByText('확인 메일을 me@example.com로 보냈어요. 메일의 링크를 누르면 가입이 끝나요.')).toBeVisible();
  await signup.getByLabel('비밀번호').fill('longenough1');
  await signup.getByRole('button', { name: '이메일로 가입하기' }).click();
  await expect(prompt.getByRole('alert')).toHaveText('이미 가입된 이메일이에요. 로그인해주세요.');

  await prompt.getByRole('tab', { name: '로그인' }).click();
  const login = prompt.getByRole('form', { name: '이메일로 로그인' });
  await login.getByRole('textbox', { name: '이메일' }).fill('me@example.com');
  await login.getByRole('button', { name: '비밀번호를 잊으셨나요?' }).click();
  await expect(prompt).toBeHidden();
  await expect(page.getByRole('heading', { name: '비밀번호 찾기' })).toBeVisible();
  const find = page.getByRole('form', { name: '비밀번호 찾기' });
  await expect(find.getByRole('textbox', { name: '이메일' })).toHaveValue('me@example.com');
  await find.getByRole('textbox', { name: '이메일' }).fill('');
  await find.getByRole('button', { name: '재설정 메일 보내기' }).click();
  await expect(page.getByRole('alert')).toHaveText('먼저 이메일 주소를 적어주세요.');
  await find.getByRole('textbox', { name: '이메일' }).fill('me@example.com');
  await find.getByRole('button', { name: '재설정 메일 보내기' }).click();
  await expect(page.getByText('비밀번호를 다시 정하는 메일을 me@example.com로 보냈어요.')).toBeVisible();
  await expect(find.getByRole('button', { name: '메일 다시 보내기' })).toBeVisible();
  // 뒤로 가면 로그인 창으로 돌아와요.
  await page.getByRole('button', { name: '뒤로' }).click();
  prompt = page.getByRole('dialog', { name: '로그인 또는 회원가입' });
  await expect(prompt).toBeVisible();
  await expect(page.getByRole('heading', { name: '비밀번호 찾기' })).toBeHidden();

  const login2 = prompt.getByRole('form', { name: '이메일로 로그인' });
  await login2.getByRole('textbox', { name: '이메일' }).fill('me@example.com');
  await login2.getByLabel('비밀번호').fill('wrong-password');
  await login2.getByRole('button', { name: '이메일로 로그인' }).click();
  await expect(prompt.getByRole('alert')).toHaveText('이메일이나 비밀번호가 맞지 않아요.');
  await login2.getByLabel('비밀번호').fill('longenough1');
  await login2.getByRole('button', { name: '이메일로 로그인' }).click();
  await expect(page.getByRole('status')).toHaveText('로그인했어요.');
  await expect(prompt).toBeHidden();
  await expect(page.getByRole('button', { name: '프로필 편집' })).toBeVisible();
  await openSettings(page);
  await expect(page.getByRole('group', { name: '계정' }).getByText('이메일로 로그인됨')).toBeVisible();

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

test.describe('language and country at sign-up', () => {
  const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('mock-region') || 'null'));
  test.use({ locale: 'ja-JP' });
  test('the device language and country are chosen first, can be changed, and are saved with the new account', async ({ page }) => {
    await page.addInitScript(mockAuth); await page.goto('/');
    const prompt = await openPrompt(page);
    await expect(prompt.getByLabel('국가')).toHaveCount(0);
    await prompt.getByRole('tab', { name: '회원가입' }).click();
    const lang = prompt.getByLabel('언어'), country = prompt.getByLabel('국가');
    await expect(lang).toHaveValue('ja'); await expect(country).toHaveValue('JP');
    await page.screenshot({ path: 'test-results/screenshots/signup-region.png' });
    await prompt.getByRole('checkbox', { name: /동의/ }).check();
    const form = prompt.getByRole('form', { name: '이메일로 가입하기' });
    await form.getByRole('textbox', { name: '이메일' }).fill('me@example.com'); await form.getByLabel('비밀번호').fill('longenough1');
    await country.selectOption({ label: '캐나다' }); await lang.selectOption('fr');
    await form.getByRole('button', { name: '이메일로 가입하기' }).click();
    await expect(prompt.getByText('확인 메일을', { exact: false })).toBeVisible();
    expect(await saved(page)).toEqual({ language: 'fr', country: 'CA' });
    await country.selectOption('');
    await prompt.getByRole('button', { name: 'Google로 가입하기' }).click(); await expect(prompt).toBeHidden();
    expect(await saved(page)).toEqual({ language: 'fr', country: '' });
  });
  test('the country is still chosen first when the main browser language has no country', async ({ page }) => {
    await page.addInitScript(mockAuth);
    await page.addInitScript(() => { Object.defineProperty(navigator, 'language', { get: () => 'ko' }); Object.defineProperty(navigator, 'languages', { get: () => ['ko', 'ko-KR', 'en-US'] }); });
    await page.goto('/');
    const prompt = await openPrompt(page);
    await prompt.getByRole('tab', { name: '회원가입' }).click();
    await expect(prompt.getByLabel('언어')).toHaveValue('ko'); await expect(prompt.getByLabel('국가')).toHaveValue('KR');
  });
  test('a first Google login from the log-in tab must agree and choose a country once', async ({ page }) => {
    await page.addInitScript(mockAuth);
    await page.addInitScript(() => {
      // 계정에 언어·국가가 없는 서버를 흉내 내요.
      const a = (window as any).__throitAuth, signIn = a.signIn, onChange = a.onChange;
      const mark = (u: any) => u && { ...u, needsRegion: !localStorage.getItem('mock-saved') };
      a.onChange = (cb: any) => onChange((u: any, r?: boolean) => cb(mark(u), r));
      a.signIn = async (...args: unknown[]) => { const r = await signIn(...args); return { ...r, user: mark(r.user) }; };
      a.regionMissing = async () => !localStorage.getItem('mock-saved');
      a.saveRegion = async (r: unknown) => { if (localStorage.getItem('mock-fail')) throw new Error('x'); localStorage.setItem('mock-saved', JSON.stringify(r)); };
    });
    await page.goto('/');
    const prompt = await openPrompt(page);
    await prompt.getByRole('button', { name: 'Google로 로그인' }).click();
    const ask = page.getByRole('dialog', { name: '언어와 국가' }), ok = ask.getByRole('button', { name: '확인' });
    await expect(ask.getByLabel('국가')).toHaveValue('JP');
    await page.screenshot({ path: 'test-results/screenshots/first-login-region.png' });
    await expect(ok).toBeDisabled(); await expect(ask.getByRole('button', { name: '닫기' })).toHaveCount(0);
    await page.keyboard.press('Escape'); await expect(ask).toBeVisible();
    // 고르지 않고 새로 열어도 다시 물어봐요.
    await page.reload(); await ask.getByRole('checkbox').check();
    await ask.getByLabel('국가').selectOption({ label: '캐나다' }); await ask.getByLabel('언어').selectOption('fr');
    await page.evaluate(() => localStorage.setItem('mock-fail', '1')); await ok.click();
    await expect(ask.getByRole('alert')).toBeVisible();
    await page.evaluate(() => localStorage.removeItem('mock-fail')); await ok.click();
    await expect(ask).toBeHidden();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mock-saved')!))).toEqual({ language: 'fr', country: 'CA' });
    await page.reload(); await expect(page.getByRole('button', { name: '피드', exact: true })).toBeVisible(); await expect(ask).toHaveCount(0);
  });
});
