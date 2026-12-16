import { test, expect, type Page } from '@playwright/test';
async function openEditor(page:Page){await page.getByRole('navigation',{name:'하단 메뉴'}).getByRole('button',{name:'책장',exact:true}).click();const tiles=page.locator('.page-tile');if(await tiles.count())await tiles.first().click();else await page.getByRole('button',{name:'첫 필렛 쓰기'}).click();await expect(page.getByTestId('editor-canvas')).toBeVisible();}
const ratio=(page:Page)=>page.getByTestId('editor-canvas').evaluate(e=>(e as HTMLElement).offsetHeight/(e as HTMLElement).offsetWidth);
test('page size changes the page shape, keeps strokes in place, undoes and is saved',async({page})=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');await openEditor(page);const canvas=page.getByTestId('editor-canvas');
 expect(await ratio(page)).toBeCloseTo(4/3,1);
 await page.getByRole('button',{name:'펜',exact:true}).click();const box=(await canvas.boundingBox())!;await page.mouse.move(box.x+box.width*.2,box.y+box.width*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.8,box.y+box.width*.5,{steps:4});await page.mouse.up();
 const lineY=async()=>{const b=(await canvas.locator('polyline').boundingBox())!;const c=(await canvas.boundingBox())!;return (b.y+b.height/2-c.y)/c.width;};const y0=await lineY();
 await page.getByRole('button',{name:'페이지 크기'}).click();const tray=page.getByRole('radiogroup',{name:'페이지 크기'});await expect(page.getByRole('group',{name:'펜 설정'})).toBeHidden();await expect(tray.getByRole('radio',{name:'3:4'})).toHaveAttribute('aria-checked','true');
 await tray.getByRole('radio',{name:'1:1'}).click();await expect(tray.getByRole('radio',{name:'1:1'})).toHaveAttribute('aria-checked','true');await expect.poll(()=>ratio(page)).toBeCloseTo(1,1);expect(await lineY()).toBeCloseTo(y0,1);
 await tray.getByRole('radio',{name:'9:16'}).click();await expect.poll(()=>ratio(page)).toBeCloseTo(16/9,1);expect(await lineY()).toBeCloseTo(y0,1);
 await page.getByRole('button',{name:'되돌리기'}).click();await expect.poll(()=>ratio(page)).toBeCloseTo(1,1);
 await page.waitForTimeout(800);await page.reload();await openEditor(page);await expect.poll(()=>ratio(page)).toBeCloseTo(1,1);
 await page.getByRole('button',{name:'책장',exact:true}).first().click();await expect(page.locator('.sp-page .paper[data-size="1:1"]').first()).toBeVisible();
 expect(errors).toEqual([]);});
