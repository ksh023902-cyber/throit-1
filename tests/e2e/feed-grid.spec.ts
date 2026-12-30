import { test as plain } from '@playwright/test';
import { test, expect } from './feed';

test('the feed is a Pinterest-style grid: two columns on a phone, pins of different heights, tap opens the fillet', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.feed-col')).toHaveCount(2);
  const heights = await page.locator('.pin-crop').evaluateAll(els => els.map(e => Math.round(e.getBoundingClientRect().height)));
  expect(new Set(heights).size).toBeGreaterThan(1);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(page.locator('.feed-col')).toHaveCount(5);
  await page.locator('.feed-pin').first().getByRole('button', { name: /크게 보기$/ }).click();
  await expect(page.getByRole('dialog', { name: '엔딩 크레딧이 끝날 때까지' })).toBeVisible();
});

plain('a first visit shows an empty feed with no sample fillets', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('아직 올라온 필렛이 없어요.')).toBeVisible();
  await expect(page.locator('.feed-pin')).toHaveCount(0);
});
