import { test as base, type Page } from '@playwright/test';
import { samplePages } from '../fixtures/pages';
export { expect, type Page } from '@playwright/test';

/** 다른 사람이 올린 필렛이 있는 피드. 가짜 서버를 따로 넣는 테스트는 feed에서 window.__feedPages를 돌려줘요. */
export const addFeed = (page: Page) => page.addInitScript(pages => {
  const w = window as any; w.__feedPages = pages;
  w.__throitSocial = {
    feed: async () => ({ pages, authors: [] }), authors: async () => [], comments: async () => [], blocks: async () => [],
    postStats: async () => ({}), followStats: async () => ({ followers: 0, following: 0, iFollow: false }),
  };
}, samplePages);
export const test = base.extend({ page: async ({ page }, use) => { await addFeed(page); await use(page); } });
