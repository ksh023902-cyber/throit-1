import { test, expect } from '@playwright/test';
test('the bookshelf is a profile page; profile edit reorders and hides books and pages, and it survives a reload',async({page})=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');
 const nav=page.getByRole('navigation',{name:'하단 메뉴'});await nav.getByRole('button',{name:'＋ 책장'}).click();
 await expect(page.getByRole('heading',{name:'@my.little.days'})).toBeVisible();
 // write two pages in the first book
 for(let i=0;i<2;i++){await page.getByRole('button',{name:'내 작은 날들 열기'}).click();await page.getByRole('button',{name:/필렛 추가|첫 필렛 쓰기/}).first().click();await expect(page.getByTestId('editor-canvas')).toBeVisible();await page.getByRole('button',{name:'책장',exact:true}).click();}
 const grid=page.locator('.sp-grid');await expect(grid.getByRole('button',{name:/열기$/})).toHaveText([/내 작은 날들/,/문득 떠오른 생각/]);
 await page.getByRole('button',{name:'프로필 편집'}).click();const dialog=page.getByRole('dialog',{name:'프로필 편집'});
 await dialog.getByRole('button',{name:'문득 떠오른 생각 앞으로'}).click();
 await dialog.getByRole('tab',{name:/필렛/}).click();await dialog.getByRole('button',{name:'제목 없는 필렛 숨기기'}).first().click();
 await dialog.getByRole('button',{name:'저장하기'}).click();await expect(dialog).toBeHidden();
 await expect(grid.getByRole('button',{name:/열기$/})).toHaveText([/문득 떠오른 생각/,/내 작은 날들/]);
 await page.getByRole('tab',{name:'필렛 보기'}).click();await expect(page.locator('.sp-page')).toHaveCount(1);
 await page.waitForTimeout(600);await page.reload();await nav.getByRole('button',{name:'＋ 책장'}).click();
 await expect(page.locator('.sp-grid').getByRole('button',{name:/열기$/}).first()).toHaveText(/문득 떠오른 생각/);
 await page.getByRole('button',{name:'프로필 편집'}).click();await dialog.getByRole('button',{name:'내 작은 날들 숨기기'}).click();await dialog.getByRole('button',{name:'저장하기'}).click();
 await expect(page.getByRole('button',{name:'내 작은 날들 열기'})).toHaveCount(0);await page.getByRole('tab',{name:'필렛 보기'}).click();await expect(page.locator('.sp-page')).toHaveCount(0);
 await page.getByRole('button',{name:'프로필 편집'}).click();await dialog.getByRole('button',{name:'내 작은 날들 보이기'}).click();await dialog.getByRole('button',{name:'저장하기'}).click();
 await page.getByRole('tab',{name:'책 보기'}).click();await page.getByRole('button',{name:'내 작은 날들 열기'}).click();await expect(page.locator('.page-tile .hidden-badge')).toHaveCount(1);
 expect(errors).toEqual([]);});
