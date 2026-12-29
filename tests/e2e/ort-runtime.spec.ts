import { test, expect } from '@playwright/test';
// iPhone Safari는 blob: 주소의 모듈 스크립트를 못 불러와요. 배경 제거 라이브러리가 런타임 경로를 blob:으로 넣어도 앱에 든 런타임으로 돌아가는지 확인해요.
const relu='CAg6OwoMCgF4EgF5IgRSZWx1EgFnWhMKAXgSDgoMCAESCAoCCAEKAggDYhMKAXkSDgoMCAESCAoCCAEKAggDQgQKABAN';
test('background-removal runtime ignores blob: script paths and runs from the bundled runtime',async({page})=>{await page.goto('/');
 const out=await page.evaluate(async(b64)=>{const {useBundledOrt}=await import('/src/lib/sticker.ts');const ort=await useBundledOrt();ort.env.wasm.numThreads=4;ort.env.wasm.wasmPaths={mjs:'blob:'+location.origin+'/0',wasm:'blob:x'};const s=await ort.InferenceSession.create(Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),{executionProviders:['wasm']});const r=await s.run({x:new ort.Tensor('float32',new Float32Array([-1,2,-3]),[1,3])});return Array.from(r.y.data as Float32Array);},relu);
 expect(out).toEqual([0,2,0]);});

test('the bundled U2-Net model cuts a subject out of a plain background on this device', async ({ page }) => {
  await page.goto('/');
  const r = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 600; c.height = 600; const x = c.getContext('2d')!;
    x.fillStyle = '#f4f1ea'; x.fillRect(0, 0, 600, 600); x.fillStyle = '#c8453d'; x.beginPath(); x.arc(300, 300, 150, 0, 7); x.fill();
    const blob: Blob = await new Promise(res => c.toBlob(b => res(b!), 'image/png'));
    const { cutoutSticker } = await import('/src/lib/sticker.ts');
    const f: File = await cutoutSticker(new File([blob], 'a.png', { type: 'image/png' }), () => {});
    const bmp = await createImageBitmap(f); return { w: bmp.width, h: bmp.height };
  });
  // 원(지름 300) 둘레만 남고 바탕은 잘려 나가요.
  expect(r.w).toBeGreaterThan(260); expect(r.w).toBeLessThan(400);
  expect(r.h).toBeGreaterThan(260); expect(r.h).toBeLessThan(400);
});
