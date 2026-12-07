import { test, expect, type Page } from '@playwright/test';
// 배경 제거 모델 대신, 밝은 종이색을 투명하게 만드는 가짜 모듈을 써요.
const fakeImgly=`export async function removeBackground(input){const b=await createImageBitmap(input);const c=document.createElement('canvas');c.width=b.width;c.height=b.height;const x=c.getContext('2d');x.drawImage(b,0,0);const d=x.getImageData(0,0,c.width,c.height);for(let i=0;i<d.data.length;i+=4)if(d.data[i]+d.data[i+1]+d.data[i+2]>540)d.data[i+3]=0;x.putImageData(d,0,0);return await new Promise(r=>c.toBlob(r,'image/png'));}`;
async function openEditor(page:Page){await page.getByRole('navigation',{name:'하단 메뉴'}).getByRole('button',{name:'책장',exact:true}).click();const tiles=page.locator('.page-tile');if(await tiles.count())await tiles.first().click();else await page.getByRole('button',{name:'첫 필렛 쓰기'}).click();await expect(page.getByTestId('editor-canvas')).toBeVisible();}
test('long-press a subject on the imported page image to lift it into a sticker',async({page})=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route(/@imgly_background-removal\.js/,r=>r.fulfill({contentType:'text/javascript',body:fakeImgly}));
 await page.goto('/');await openEditor(page);
 const b64=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=900;c.height=1200;const x=c.getContext('2d')!;x.fillStyle='#3a2e26';x.fillRect(0,0,900,1200);x.fillStyle='#f2efe8';x.fillRect(150,150,600,800);x.fillStyle='#c8453d';x.beginPath();x.arc(300,400,70,0,7);x.fill();x.fillStyle='#2d6cb0';x.fillRect(520,650,120,160);return c.toDataURL('image/png').split(',')[1];});
 const tools=page.getByRole('toolbar',{name:'편집 도구'});const chooser=page.waitForEvent('filechooser');await tools.getByRole('button',{name:'종이 스캔'}).click();await (await chooser).setFiles({name:'p.png',mimeType:'image/png',buffer:Buffer.from(b64,'base64')});
 const dialog=page.getByRole('dialog',{name:'종이 스캔'});await expect(dialog.locator('.scan-corner')).toHaveCount(4);await dialog.getByRole('button',{name:'넣기'}).click();await expect(dialog).toBeHidden();
 const canvas=page.getByTestId('editor-canvas');await expect(canvas.locator('img.paper-background')).toBeVisible();const before=await canvas.locator('.image-sticker img').count();
 const box=(await canvas.boundingBox())!;const at={x:box.x+box.width*(150/600),y:box.y+box.height*(250/800)};
 await page.mouse.move(at.x,at.y);await page.mouse.down();await page.waitForTimeout(200);await page.mouse.up();await page.waitForTimeout(700);await expect(canvas.locator('.image-sticker img')).toHaveCount(before);
 await page.mouse.down();await expect(page.getByTestId('lift-glow')).toBeVisible();await page.waitForTimeout(450);await page.screenshot({path:'/tmp/shots/glow.png'});await page.mouse.up();await expect(page.getByTestId('lift-glow')).toHaveCount(0);await expect(page.locator('.lift-ring')).toHaveCount(0);
 const stickers=canvas.locator('.image-sticker img');await expect(stickers).toHaveCount(before+1);await expect(page.getByTestId('lift-ring')).toHaveCount(0);
 const size=await stickers.last().evaluate(async(img:HTMLImageElement)=>{await img.decode();const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const x=c.getContext('2d')!;x.drawImage(img,0,0);let blue=0;const d=x.getImageData(0,0,c.width,c.height).data;for(let i=0;i<d.length;i+=4)if(d[i+3]>100&&d[i+2]>d[i]+40)blue++;return {w:img.naturalWidth,h:img.naturalHeight,blue};});
 expect(size.blue).toBe(0);expect(size.w/size.h).toBeGreaterThan(.8);expect(size.w/size.h).toBeLessThan(1.25);
 const red=()=>canvas.locator('img.paper-background').evaluate(async(img:HTMLImageElement)=>{await img.decode();const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const x=c.getContext('2d')!;x.drawImage(img,0,0);const d=x.getImageData(Math.round(c.width*.25),Math.round(c.height*.3125),1,1).data;return d[0]-d[2];});
 expect(await red()).toBeLessThan(30);
 const sb=(await canvas.locator('.paper-element.sticker.selected').boundingBox())!;expect(Math.abs(sb.x+sb.width/2-at.x)).toBeLessThan(10);expect(Math.abs(sb.y+sb.height/2-at.y)).toBeLessThan(10);
 await page.screenshot({path:'/tmp/shots/lift.png'});
 await page.getByRole('button',{name:'스티커 취소'}).click();await expect(stickers).toHaveCount(before);await expect.poll(red).toBeGreaterThan(100);
 await page.screenshot({path:'/tmp/shots/unlift.png'});
 await page.getByRole('button',{name:'스티커',exact:true}).click();await expect(page.locator('.sticker-picker img[alt="저장된 이미지 스티커"]').last()).toBeVisible();
 expect(errors).toEqual([]);});
