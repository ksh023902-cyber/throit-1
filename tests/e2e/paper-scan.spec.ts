import { test, expect, type Page } from '@playwright/test';
async function openEditor(page:Page){await page.getByRole('navigation',{name:'하단 메뉴'}).getByRole('button',{name:'책장',exact:true}).click();const tiles=page.locator('.page-tile');if(await tiles.count())await tiles.first().click();else await page.getByRole('button',{name:'첫 필렛 쓰기'}).click();await expect(page.getByTestId('editor-canvas')).toBeVisible();}
async function photo(page:Page){const b64=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=900;c.height=1200;const x=c.getContext('2d')!;x.fillStyle='#4a3b30';x.fillRect(0,0,900,1200);x.fillStyle='#ebe6da';x.beginPath();x.moveTo(190,170);x.lineTo(730,230);x.lineTo(700,1040);x.lineTo(140,960);x.closePath();x.fill();x.fillStyle='#333';x.font='60px serif';x.fillText('hello paper',260,520);return c.toDataURL('image/png').split(',')[1];});return {name:'paper.png',mimeType:'image/png',buffer:Buffer.from(b64,'base64')};}
test('camera button scans a paper photo into the page background',async({page})=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');await openEditor(page);
 const tools=page.getByRole('toolbar',{name:'편집 도구'});const buttons=tools.getByRole('button');const labels=await buttons.evaluateAll(b=>b.map(x=>x.getAttribute('aria-label')));expect(labels.indexOf('종이 스캔')).toBe(labels.indexOf('스티커')+1);
 const chooser=page.waitForEvent('filechooser');await tools.getByRole('button',{name:'종이 스캔'}).click();const fc=await chooser;expect(await page.locator('input[aria-label="스캔할 사진"]').getAttribute('capture')).toBeNull();await fc.setFiles(await photo(page));
 const dialog=page.getByRole('dialog',{name:'종이 스캔'});await expect(dialog.getByTestId('scan-stage').locator('img')).toBeVisible();await expect(dialog.locator('.scan-corner')).toHaveCount(4);
 const stage=(await dialog.getByTestId('scan-stage').boundingBox())!;const c=(await dialog.getByRole('button',{name:'모서리 1'}).boundingBox())!;
 expect((c.x+c.width/2-stage.x)/stage.width).toBeCloseTo(190/900,1);expect((c.y+c.height/2-stage.y)/stage.height).toBeCloseTo(170/1200,1);
 await page.screenshot({path:'/tmp/shots/scan-corners.png'});
 await page.mouse.move(c.x+c.width/2,c.y+c.height/2);await page.mouse.down();await page.mouse.move(c.x+c.width/2+4,c.y+c.height/2+3,{steps:4});await page.mouse.up();
 await dialog.getByRole('button',{name:'넣기'}).click();await expect(dialog).toBeHidden();
 const bg=page.getByTestId('editor-canvas').locator('img.paper-background');await expect(bg).toBeVisible();
 const r=await bg.evaluate(async(img:HTMLImageElement)=>{await img.decode();const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const x=c.getContext('2d')!;x.drawImage(img,0,0);const p=(u:number,v:number)=>x.getImageData(Math.round(u*c.width),Math.round(v*c.height),1,1).data[0];return {w:img.naturalWidth,h:img.naturalHeight,corners:[p(.03,.03),p(.97,.03),p(.97,.97),p(.03,.97)],mid:p(.5,.7),src:img.src.slice(0,40)};});
 expect(r.w/r.h).toBeCloseTo(.75,2);r.corners.forEach(v=>expect(v).toBeGreaterThan(200));
 await page.screenshot({path:'/tmp/shots/scan-applied.png'});
 expect(errors).toEqual([]);});
