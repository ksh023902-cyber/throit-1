import { t } from './i18n';
import { dilate, subjectMask } from './scan';
/** iPhone Safari는 blob: 주소의 모듈 스크립트를 못 불러와요("Importing a module script failed").
 * 그래서 런타임 경로를 비워 둔 채로 고정해, 앱에 함께 들어 있는 런타임과 같은 사이트의 wasm을 쓰게 해요. */
export async function useBundledOrt(){type Ort={env:{wasm:object}};const m=await import('onnxruntime-web') as Ort&{default?:Ort};const ort=m.default??m;const env=ort.env.wasm;if(!Object.getOwnPropertyDescriptor(env,'wasmPaths')?.set)Object.defineProperty(env,'wasmPaths',{get:()=>undefined,set:()=>{},configurable:true});return ort;}

/** 테스트에서는 window.__throitRemoveBackground(PNG Blob → 배경이 투명한 PNG Blob)로 모델 대신 가짜를 넣어요. */
declare global { interface Window { __throitRemoveBackground?: (input: Blob) => Promise<Blob> } }
type OrtModule = { InferenceSession: { create: (url: string, o?: object) => Promise<OrtSession> }; Tensor: new (type: string, data: Float32Array, dims: number[]) => unknown; env: { wasm: { numThreads?: number } } };
type OrtSession = { inputNames: string[]; outputNames: string[]; run: (feeds: Record<string, unknown>) => Promise<Record<string, { data: Float32Array }>> };
let session: Promise<OrtSession> | null = null;
const SIDE = 320;
/** U²-Net(작은 버전, Apache-2.0) 모델로 피사체 자리를 0~255 투명도로 돌려줘요. 모델은 앱에 들어 있고 사진은 기기 밖으로 나가지 않아요. */
async function subjectAlpha(canvas: HTMLCanvasElement): Promise<Uint8ClampedArray> {
 const ort = await useBundledOrt() as unknown as OrtModule;
 if (!session) { ort.env.wasm.numThreads = 1; session = ort.InferenceSession.create(`${import.meta.env.BASE_URL}models/u2netp.onnx`, { executionProviders: ['wasm'] }).catch(e => { session = null; throw e; }); }
 const s = await session;
 const small = document.createElement('canvas'); small.width = SIDE; small.height = SIDE;
 const sctx = small.getContext('2d')!; sctx.drawImage(canvas, 0, 0, SIDE, SIDE);
 const px = sctx.getImageData(0, 0, SIDE, SIDE).data, n = SIDE * SIDE, x = new Float32Array(3 * n);
 const mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
 for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = (px[i * 4 + c] / 255 - mean[c]) / std[c];
 const out = (await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, SIDE, SIDE]) }))[s.outputNames[0]].data;
 let lo = Infinity, hi = -Infinity; for (let i = 0; i < n; i++) { lo = Math.min(lo, out[i]); hi = Math.max(hi, out[i]); }
 const mask = document.createElement('canvas'); mask.width = SIDE; mask.height = SIDE;
 const mctx = mask.getContext('2d')!; const m = mctx.createImageData(SIDE, SIDE);
 for (let i = 0; i < n; i++) { const a = Math.round(255 * (out[i] - lo) / (hi - lo || 1)); m.data[i * 4 + 3] = a; }
 mctx.putImageData(m, 0, 0);
 const big = document.createElement('canvas'); big.width = canvas.width; big.height = canvas.height;
 const bctx = big.getContext('2d')!; bctx.imageSmoothingQuality = 'high'; bctx.drawImage(mask, 0, 0, big.width, big.height);
 const alpha = bctx.getImageData(0, 0, big.width, big.height).data, res = new Uint8ClampedArray(big.width * big.height);
 for (let i = 0; i < res.length; i++) res[i] = alpha[i * 4 + 3];
 return res;
}
/** 배경을 지운 캔버스를 돌려줘요. 이 기기 안에서 처리해요. */
async function removeBg(file: File, progress: (message: string) => void, keep?: (orig: HTMLCanvasElement) => void): Promise<HTMLCanvasElement> {
 if (!file.type.startsWith('image/')) throw new Error(t('이미지 파일을 선택해주세요.'));
 if (file.size > 20 * 1024 * 1024) throw new Error(t('20MB 이하의 파일을 선택해주세요.'));
 progress(t('이미지 준비 중…'));
 const bitmap = await createImageBitmap(file);
 const scale = Math.min(1, 1536 / Math.max(bitmap.width, bitmap.height));
 const canvas = document.createElement('canvas');
 canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
 const ctx = canvas.getContext('2d')!; ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
 if (keep) { const o = document.createElement('canvas'); o.width = canvas.width; o.height = canvas.height; o.getContext('2d')!.drawImage(canvas, 0, 0); keep(o); }
 progress(t('배경 제거 중…'));
 if (window.__throitRemoveBackground) {
  const fg = await createImageBitmap(await window.__throitRemoveBackground(await png(canvas)));
  ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(fg, 0, 0, canvas.width, canvas.height); fg.close();
  return canvas;
 }
 const alpha = await subjectAlpha(canvas);
 const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
 for (let i = 0; i < alpha.length; i++) img.data[i * 4 + 3] = alpha[i];
 ctx.putImageData(img, 0, 0);
 return canvas;
}
export async function cutoutSticker(file: File, progress: (message: string) => void): Promise<File> {
 const cropped=trimTransparent(await removeBg(file,progress),8);
 if(!cropped) throw new Error(t('피사체를 찾지 못했어요. 다른 이미지를 선택해주세요.'));
 return new File([await png(cropped)],'sticker.png',{type:'image/png'});
}
export type LiftRect = { x: number; y: number; w: number; h: number };
/** 이미지에서 (u,v)(0~1)를 꾹 누른 피사체를 떼어내요. 스티커, 피사체 자리를 종이색으로 메운 새 바탕, 스티커가 있던 자리(0~1)를 돌려줘요. */
export async function liftSticker(file: File, u: number, v: number, progress: (message: string) => void = () => {}): Promise<{ sticker: File; background: File; rect: LiftRect }> {
 let orig: HTMLCanvasElement | null = null;
 const canvas=await removeBg(file,progress,o=>{orig=o;});const W=canvas.width,H=canvas.height;const ctx=canvas.getContext('2d')!;const img=ctx.getImageData(0,0,W,H);
 const alpha=new Uint8Array(W*H);for(let i=0;i<alpha.length;i++)alpha[i]=img.data[i*4+3];
 let mask=subjectMask(alpha,W,H,u,v);
 if(!mask){mask=new Uint8Array(W*H);for(let i=0;i<mask.length;i++)mask[i]=alpha[i]>40?1:0;}
 let left=W,top=H,right=-1,bottom=-1;
 for(let i=0;i<mask.length;i++){if(!mask[i]){img.data[i*4+3]=0;continue;}const x=i%W,y=(i-x)/W;left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}
 if(right<0||!orig) throw new Error(t('피사체를 찾지 못했어요. 다른 이미지를 선택해주세요.'));
 ctx.putImageData(img,0,0);
 const cw=right-left+1,ch=bottom-top+1;const crop=document.createElement('canvas');crop.width=cw;crop.height=ch;crop.getContext('2d')!.drawImage(canvas,left,top,cw,ch,0,0,cw,ch);
 // 피사체 자리를 둘레의 종이색으로 메워요
 const base=orig as HTMLCanvasElement;const bctx=base.getContext('2d')!;const bg=bctx.getImageData(0,0,W,H);const hole=dilate(mask,W,H,3),ring=dilate(hole,W,H,4);
 let r=0,g=0,b=0,n=0;for(let i=0;i<ring.length;i++)if(ring[i]&&!hole[i]){r+=bg.data[i*4];g+=bg.data[i*4+1];b+=bg.data[i*4+2];n++;}
 if(n){r/=n;g/=n;b/=n;}else{r=g=b=245;}
 for(let i=0;i<hole.length;i++)if(hole[i]){bg.data[i*4]=r;bg.data[i*4+1]=g;bg.data[i*4+2]=b;bg.data[i*4+3]=255;}
 bctx.putImageData(bg,0,0);
 const background=new File([await jpeg(base)],'page.jpg',{type:'image/jpeg'});
 return { sticker:new File([await png(crop)],'sticker.png',{type:'image/png'}), background, rect:{x:left/W,y:top/H,w:cw/W,h:ch/H} };
}
/** 떼어낸 스티커를 원래 자리에 다시 그려 넣은 바탕을 돌려줘요. */
export async function putBack(background: Blob, sticker: Blob, rect: LiftRect): Promise<File> {
 const bmp=await createImageBitmap(background),st=await createImageBitmap(sticker);const c=document.createElement('canvas');c.width=bmp.width;c.height=bmp.height;const x=c.getContext('2d')!;x.drawImage(bmp,0,0);x.drawImage(st,rect.x*c.width,rect.y*c.height,rect.w*c.width,rect.h*c.height);bmp.close();st.close();
 return new File([await jpeg(c)],'page.jpg',{type:'image/jpeg'});
}
const jpeg=(c: HTMLCanvasElement)=>new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error(t('이미지를 변환하지 못했어요.'))),'image/jpeg',.93));

export const png = (c: HTMLCanvasElement) => new Promise<Blob>((resolve,reject) => c.toBlob(b => b ? resolve(b) : reject(new Error(t('이미지를 변환하지 못했어요.'))), 'image/png'));
/** 투명한 가장자리를 잘라내고 pad만큼 여백을 둔 새 캔버스를 돌려줘요. 그려진 게 없으면 null. */
export function trimTransparent(canvas: HTMLCanvasElement, pad: number): HTMLCanvasElement | null {
 const ctx=canvas.getContext('2d')!;const {data}=ctx.getImageData(0,0,canvas.width,canvas.height);let left=canvas.width,top=canvas.height,right=-1,bottom=-1;
 for(let y=0;y<canvas.height;y++) for(let x=0;x<canvas.width;x++) if(data[(y*canvas.width+x)*4+3]>12){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}
 if(right<0) return null;
 const cropped=document.createElement('canvas');cropped.width=right-left+1+pad*2;cropped.height=bottom-top+1+pad*2;
 cropped.getContext('2d')!.drawImage(canvas,left,top,right-left+1,bottom-top+1,pad,pad,right-left+1,bottom-top+1);
 return cropped;
}
