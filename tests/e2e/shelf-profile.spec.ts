import { test, expect } from '@playwright/test';
test('the bookshelf is a profile page that shows my pages directly; profile edit reorders and hides them, and it survives a reload',async({page})=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');
 const nav=page.getByRole('navigation',{name:'하단 메뉴'});const shelf=()=>nav.getByRole('button',{name:'책장',exact:true}).click();await shelf();
 await expect(page.getByRole('heading',{name:'@my.little.days'})).toBeVisible();await expect(page.locator('.book-cover')).toHaveCount(0);
 const write=async(title:string)=>{await page.getByRole('button',{name:/^필렛 추가$|첫 필렛 쓰기/}).first().click();await expect(page.getByTestId('editor-canvas')).toBeVisible();await page.getByRole('toolbar',{name:'편집 도구'}).getByRole('button',{name:'올리기',exact:true}).click();const d=page.getByRole('dialog',{name:'올리기'});await d.getByRole('textbox',{name:'필렛 제목',exact:true}).fill(title);await d.getByRole('button',{name:'닫기'}).click();await page.getByRole('button',{name:'책장',exact:true}).click();};
 await write('봄 산책');await write('겨울 카페');
 const tiles=page.locator('.sp-grid .page-tile');await expect(tiles).toHaveCount(2);await expect(tiles.locator('h3')).toHaveText(['봄 산책','겨울 카페']);
 await page.getByRole('button',{name:'프로필 편집'}).click();const dialog=page.getByRole('dialog',{name:'프로필 편집'});
 await dialog.getByRole('button',{name:'겨울 카페 앞으로'}).click();await dialog.getByRole('button',{name:'봄 산책 숨기기'}).click();await dialog.getByRole('button',{name:'저장하기'}).click();await expect(dialog).toBeHidden();
 await expect(tiles.locator('h3')).toHaveText(['겨울 카페']);
 await page.waitForTimeout(600);await page.reload();await shelf();await expect(tiles.locator('h3')).toHaveText(['겨울 카페']);
 await page.getByRole('button',{name:'프로필 편집'}).click();await dialog.getByRole('button',{name:'봄 산책 보이기'}).click();await dialog.getByRole('button',{name:'저장하기'}).click();
 await expect(tiles.locator('h3')).toHaveText(['겨울 카페','봄 산책']);await tiles.first().click();await expect(page.getByTestId('editor-canvas')).toBeVisible();
 expect(errors).toEqual([]);});
test('the bottom menu has only the feed and the bookshelf, shown with a person icon',async({page})=>{await page.goto('/');const nav=page.getByRole('navigation',{name:'하단 메뉴'});await expect(nav.getByRole('button')).toHaveCount(2);await expect(nav.getByRole('button',{name:'프로필'})).toHaveCount(0);const shelf=nav.getByRole('button',{name:'책장',exact:true});await expect(shelf.locator('svg.lucide-user-round, svg.lucide-circle-user-round')).toHaveCount(1);await shelf.click();await expect(page.getByRole('heading',{name:'책장'})).toBeVisible();});
test('a new page opened from the plus in the right column can be cancelled, and nothing is left behind',async({page})=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');const nav=page.getByRole('navigation',{name:'하단 메뉴'});await nav.getByRole('button',{name:'책장',exact:true}).click();
 const tiles=page.locator('.sp-grid .page-tile');await expect(tiles).toHaveCount(0);
 // 빈 필렛은 바로 사라져요
 await page.getByRole('button',{name:'필렛 추가',exact:true}).click();await expect(page.getByTestId('editor-canvas')).toBeVisible();
 await page.getByRole('button',{name:'새 필렛 작성 취소'}).click();await expect(page.getByRole('heading',{name:'책장'})).toBeVisible();await expect(tiles).toHaveCount(0);
 // 무언가 쓴 필렛은 한 번 더 물어봐요
 await page.getByRole('button',{name:'필렛 추가',exact:true}).click();await page.getByRole('button',{name:'스티커',exact:true}).click();await page.getByRole('dialog',{name:'스티커'}).getByRole('button',{name:'✿ 스티커 추가',exact:true}).click();
 await page.getByRole('button',{name:'새 필렛 작성 취소'}).click();const ask=page.getByRole('dialog',{name:'작성 취소'});await ask.getByRole('button',{name:'계속 쓰기'}).click();await expect(page.getByTestId('editor-canvas')).toBeVisible();
 await page.getByRole('button',{name:'새 필렛 작성 취소'}).click();await ask.getByRole('button',{name:'지우고 나가기'}).click();await expect(tiles).toHaveCount(0);
 await page.waitForTimeout(600);await page.reload();await nav.getByRole('button',{name:'책장',exact:true}).click();await expect(tiles).toHaveCount(0);
 // 이미 있던 필렛을 다시 열면 취소 버튼이 없어요
 await page.getByRole('button',{name:'필렛 추가'}).click();await page.getByRole('button',{name:'책장',exact:true}).click();await expect(tiles).toHaveCount(1);await tiles.first().click();await expect(page.getByTestId('editor-canvas')).toBeVisible();await expect(page.getByRole('button',{name:'새 필렛 작성 취소'})).toHaveCount(0);
 expect(errors).toEqual([]);});
test('settings, the plus and the counts sit in a column on the right of the profile, at the same height as before',async({page})=>{await page.goto('/');await page.getByRole('navigation',{name:'하단 메뉴'}).getByRole('button',{name:'책장',exact:true}).click();
 const rail=await page.getByRole('navigation',{name:'책장 메뉴'}).boundingBox(),avatar=await page.locator('.sp-avatar').boundingBox(),vw=page.viewportSize()!.width;
 expect(rail&&avatar).toBeTruthy();expect(rail!.x).toBeGreaterThan(avatar!.x+avatar!.width);expect(rail!.x+rail!.width).toBeLessThanOrEqual(vw);expect(Math.abs(rail!.y-avatar!.y)).toBeLessThan(30);});
