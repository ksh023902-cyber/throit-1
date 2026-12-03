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
test('the bookshelf has a visible “move” button: pages show numbers and handles, move by drag or arrows, and the order is kept after a reload',async({page})=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');
 await page.emulateMedia({reducedMotion:'reduce'}); // 흔들림 애니메이션이 멈춰야 클릭이 안정돼요
 const nav=page.getByRole('navigation',{name:'하단 메뉴'});const shelf=()=>nav.getByRole('button',{name:'책장',exact:true}).click();await shelf();
 const tiles=page.locator('.sp-grid .page-tile');const add=async()=>{await page.getByRole('button',{name:/^필렛 추가$|첫 필렛 쓰기/}).first().click();await expect(page.getByTestId('editor-canvas')).toBeVisible();await page.getByRole('button',{name:'책장',exact:true}).click();};
 await add();await expect(page.getByRole('button',{name:'위치 옮기기'})).toHaveCount(0);await add();await add();await expect(tiles).toHaveCount(3);await expect(page.getByRole('button',{name:'위치 옮기기'})).toHaveText('');
 const ids=async()=>tiles.evaluateAll(els=>els.map(e=>(e as HTMLElement).dataset.arrangeId||''));
 // 위치 옮기기를 누르면 번호와 손잡이가 보이고, 탭해도 편집기로 가지 않아요
 await page.getByRole('button',{name:'위치 옮기기'}).click();await expect(page.getByRole('img',{name:'위치 옮기기'})).toBeVisible();await expect(page.locator('.sp-grid-bar')).not.toContainText(/\S/);
 await expect(page.locator('.arrange-num')).toHaveText(['1','2','3']);await expect(page.locator('.arrange-grip')).toHaveCount(3);
 const start=await ids();await tiles.first().locator('.paper').click({position:{x:20,y:60},force:true});await expect(page.getByTestId('editor-canvas')).toHaveCount(0);
 // 화살표로 한 칸 뒤로
 await page.getByRole('button',{name:'제목 없는 필렛 뒤로'}).first().click();expect(await ids()).toEqual([start[1],start[0],start[2]]);
 // 손잡이를 끌어 맨 앞으로
 await page.evaluate(()=>window.scrollTo(0,(document.querySelector('.sp-grid') as HTMLElement).getBoundingClientRect().top+window.scrollY-160));
 const grip=await tiles.nth(2).locator('.arrange-grip').boundingBox(),first=await tiles.nth(0).boundingBox();await page.mouse.move(grip!.x+18,grip!.y+18);await page.mouse.down();await page.mouse.move(first!.x+first!.width/2,first!.y+first!.height/2,{steps:8});await expect(tiles.nth(0)).toHaveClass(/is-dragging/);await page.mouse.up();
 expect(await ids()).toEqual([start[2],start[1],start[0]]);
 // 취소하면 그대로, 완료하면 저장돼요
 await page.getByRole('button',{name:'취소'}).click();await page.getByRole('button',{name:'위치 옮기기'}).click();expect(await ids()).toEqual(start);
 await page.getByRole('button',{name:'제목 없는 필렛 뒤로'}).first().click();await page.getByRole('button',{name:'완료'}).click();await expect(page.getByText('필렛 위치를 저장했어요.')).toBeVisible();
 await page.waitForTimeout(600);await page.reload();await shelf();await page.getByRole('button',{name:'위치 옮기기'}).click();expect(await ids()).toEqual([start[1],start[0],start[2]]);
 expect(errors).toEqual([]);});
test('next to the move icon, icon buttons open saved fillets and hidden fillets, and a hidden fillet can be shown again',async({page})=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');
 const shelf=()=>page.getByRole('button',{name:'책장',exact:true}).click();await shelf();
 const add=async(title:string)=>{await page.getByRole('button',{name:/^필렛 추가$|첫 필렛 쓰기/}).first().click();await expect(page.getByTestId('editor-canvas')).toBeVisible();await page.getByRole('toolbar',{name:'편집 도구'}).getByRole('button',{name:'올리기',exact:true}).click();const d=page.getByRole('dialog',{name:'올리기'});await d.getByRole('textbox',{name:'필렛 제목',exact:true}).fill(title);await d.getByRole('button',{name:'닫기'}).click();await shelf();};
 await add('봄 산책');await add('겨울 카페');
 const savedBtn=page.getByRole('button',{name:'보관함 열기 (0)'}),hiddenBtn=page.getByRole('button',{name:'숨긴 필렛 보기 (0)'});await expect(savedBtn).toHaveText('');await expect(hiddenBtn).toHaveText('');
 const bar=page.locator('.sp-grid-tools');await expect(bar.getByRole('button')).toHaveCount(3);
 await savedBtn.click();await expect(page.getByRole('dialog',{name:'보관한 필렛'})).toBeVisible();await page.getByRole('dialog',{name:'보관한 필렛'}).getByRole('button',{name:'닫기'}).click();
 await hiddenBtn.click();await expect(page.getByRole('dialog',{name:'숨긴 필렛'}).getByText('숨긴 필렛이 없어요.')).toBeVisible();await page.getByRole('dialog',{name:'숨긴 필렛'}).getByRole('button',{name:'닫기'}).click();
 await page.getByRole('button',{name:'프로필 편집'}).click();const edit=page.getByRole('dialog',{name:'프로필 편집'});await edit.getByRole('button',{name:'봄 산책 숨기기'}).click();await edit.getByRole('button',{name:'저장하기'}).click();
 const tiles=page.locator('.content-screen > .sp-grid .page-tile');await expect(tiles.locator('h3')).toHaveText(['겨울 카페']);
 await page.getByRole('button',{name:'숨긴 필렛 보기 (1)'}).click();const hid=page.getByRole('dialog',{name:'숨긴 필렛'});await expect(hid.getByRole('button',{name:'봄 산책 열기'})).toBeVisible();
 await hid.getByRole('button',{name:'봄 산책 보이기'}).click();await expect(hid.getByText('숨긴 필렛이 없어요.')).toBeVisible();await hid.getByRole('button',{name:'닫기'}).click();
 await expect(tiles.locator('h3')).toHaveText(['봄 산책','겨울 카페']);expect(errors).toEqual([]);});
test('the profile page does not show the word “책장” as a title',async({page})=>{await page.goto('/');await page.getByRole('navigation',{name:'하단 메뉴'}).getByRole('button',{name:'책장',exact:true}).click();await expect(page.getByRole('heading',{name:'@my.little.days'})).toBeVisible();
 const visible=await page.locator('main').getByText('책장',{exact:true}).evaluateAll(els=>els.filter(e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1;}).length);expect(visible).toBe(0);});
test('the throit logo is just the word, with no small picture beside it',async({page})=>{await page.goto('/');const logo=page.getByRole('button',{name:'throit 피드 홈'});await expect(logo).toHaveText('throit');await expect(logo.locator('span, svg, img')).toHaveCount(0);});
test('the line above the bottom menu is 3px',async({page})=>{await page.goto('/');expect(await page.evaluate(()=>getComputedStyle(document.querySelector('.bottom-nav')!).borderTopWidth)).toBe('3px');});
test('the screen above the bottom menu is black, and like/comment/save show white line icons with no button background',async({page})=>{await page.goto('/');
 expect(await page.evaluate(()=>getComputedStyle(document.querySelector('.app-shell')!).backgroundColor)).toBe('rgb(0, 0, 0)');
 const btns=page.locator('.feed-slide').first().locator('.social-btn, .save-button');await expect(btns.first()).toBeVisible();
 const looks=await btns.evaluateAll(els=>els.map(e=>{const s=getComputedStyle(e);return [s.backgroundColor,s.color,s.borderTopWidth];}));
 expect(looks.length).toBeGreaterThanOrEqual(3);for(const [bg,color] of looks){expect(bg).toBe('rgba(0, 0, 0, 0)');expect(color).toBe('rgb(255, 255, 255)');}});
test('the profile column has no saved icon under following, and the icons above the grid have no outline',async({page})=>{await page.goto('/');await page.getByRole('navigation',{name:'하단 메뉴'}).getByRole('button',{name:'책장',exact:true}).click();
 await expect(page.locator('.sp-stats').getByRole('button',{name:/보관한 필렛 보기/})).toHaveCount(0);
 await page.getByRole('button',{name:'필렛 추가'}).click();await page.getByRole('button',{name:'책장',exact:true}).click();
 const ws=await page.locator('.sp-grid-tools .icon-btn').evaluateAll(els=>els.map(e=>getComputedStyle(e).borderTopWidth));expect(ws.length).toBeGreaterThan(0);for(const w of ws)expect(w).toBe('0px');});test('the settings button on the profile shows a person-with-gear icon',async({page})=>{await page.goto('/');await page.getByRole('navigation',{name:'하단 메뉴'}).getByRole('button',{name:'책장',exact:true}).click();await expect(page.getByRole('button',{name:'설정 열기'}).locator('svg.lucide-user-cog, svg.lucide-user-round-cog')).toHaveCount(1);});
