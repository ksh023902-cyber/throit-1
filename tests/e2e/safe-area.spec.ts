import { test, expect } from '@playwright/test';

test('scrolled content stays hidden behind the status bar area', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.site-header')).toBeVisible();
  const bar = () => page.evaluate(() => { const s = getComputedStyle(document.body, '::before'); return { position: s.position, top: s.top, height: s.height, background: s.backgroundColor, z: Number(s.zIndex) }; });
  expect((await bar()).height).toBe('0px');
  await page.evaluate(() => document.documentElement.style.setProperty('--sat', '59px'));
  await page.mouse.wheel(0, 500);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  const b = await bar();
  expect(b).toMatchObject({ position: 'fixed', top: '0px', height: '59px', background: 'rgb(0, 0, 0)' });
  expect(b.z).toBeGreaterThan(10);
  // 화면 맨 위 59px가 모두 검은색인지 픽셀로 확인해요.
  const png = (await page.screenshot({ clip: { x: 0, y: 0, width: 390, height: 59 } })).toString('base64');
  const bright = await page.evaluate(async src => { const i = new Image(); i.src = `data:image/png;base64,${src}`; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d')!; g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data.some((v, k) => k % 4 !== 3 && v > 8); }, png);
  expect(bright).toBe(false);
});
