import { test, expect } from '@playwright/test';

test('on a phone, an opened fillet fills the screen, and sticker stories only open after the page is opened', async ({ page }) => {
  await page.goto('/');
  const slide = page.locator('.feed-slide').first();
  await expect(slide.locator('.paper-element.linked')).toHaveCount(0);
  await slide.locator('.paper-element.sticker').first().click();
  const v = page.getByRole('dialog', { name: '엔딩 크레딧이 끝날 때까지' });
  await expect(v).toBeVisible();
  await expect(page.getByRole('dialog', { name: '스티커 속 이야기' })).toHaveCount(0);
  const box = (await v.boundingBox())!;
  expect(box.x).toBe(0); expect(box.width).toBe(390); expect(box.height).toBeGreaterThanOrEqual(844);
  await v.getByRole('button', { name: /^스티커 열기/ }).first().click();
  await expect(page.getByRole('dialog', { name: '스티커 속 이야기' })).toBeVisible();
});
