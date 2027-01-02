import { t } from './i18n';
import { useEffect, useState } from 'react';
import type { AppData } from '../types';
import { isMediaUrl } from './domain';
export { isMediaUrl };
let dbPromise: Promise<IDBDatabase>;
export function db() { return dbPromise ||= new Promise((resolve,reject) => { const r = indexedDB.open('throit-v1',1); r.onupgradeneeded = () => { r.result.createObjectStore('state'); r.result.createObjectStore('media'); }; r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); }); }
/** 저장 칸: 로그인하지 않았으면 'app', 로그인했으면 계정마다 'app:<계정 id>'. */
export async function readState<T = AppData>(key='app'): Promise<T | undefined> { const database=await db(); return new Promise((resolve,reject)=> { const r=database.transaction('state').objectStore('state').get(key); r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error); }); }
export async function writeState(data:unknown,key='app') { const database=await db();return new Promise<void>((resolve,reject)=>{const tx=database.transaction('state','readwrite');tx.objectStore('state').put(data,key);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);}); }
export async function storeMedia(file:File) { if(!/^(image|video)\//.test(file.type)) throw new Error(t('사진 또는 영상 파일을 선택해주세요.'));if(file.size>20*1024*1024)throw new Error(t('20MB 이하의 파일을 선택해주세요.'));await ensureSpace(file.size);const id=crypto.randomUUID(),database=await db();await new Promise<void>((resolve,reject)=>{const tx=database.transaction('media','readwrite');tx.objectStore('media').put(file,id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});return id; }
export async function deleteState(key:string) { const database=await db();return new Promise<void>((resolve,reject)=>{const tx=database.transaction('state','readwrite');tx.objectStore('state').delete(key);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);}); }
/** 다른 기기에서 받아 온 사진·영상을 같은 id로 저장해요. */
export async function putMedia(id:string,blob:Blob) { const database=await db();await new Promise<void>((resolve,reject)=>{const tx=database.transaction('media','readwrite');tx.objectStore('media').put(blob,id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);}); }
/** 이 기기에 저장한 사진·영상을 꺼내요(필렛을 다른 사람과 나눌 때 올리려고). */
export async function readMedia(id:string){const database=await db();return new Promise<Blob|undefined>((resolve,reject)=>{const r=database.transaction('media').objectStore('media').get(id);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
/** 사진을 고르지 않은 사람의 기본 프로필 그림: 앱 아이콘 꽃의 선만 남긴 것. */
export const DEFAULT_AVATAR=`${import.meta.env.BASE_URL}images/avatar-line.svg`;
export function useMedia(id?:string) {const [url,setUrl]=useState(isMediaUrl(id)?id!:'');useEffect(()=>{let dead=false,objectURL='';setUrl(isMediaUrl(id)?id!:'');if(id&&!isMediaUrl(id)){void db().then(database=>new Promise<Blob|undefined>((resolve,reject)=>{const r=database.transaction('media').objectStore('media').get(id);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);})).then(blob=>{if(blob&&!dead){objectURL=URL.createObjectURL(blob);setUrl(objectURL);}}).catch(()=>setUrl(''));}return()=>{dead=true;if(objectURL)URL.revokeObjectURL(objectURL);};},[id]);return url;}

/** 브라우저 저장 공간이 모자라면 미리 알려줘요. 추정치를 못 얻으면 그냥 저장해 봐요. */
export async function ensureSpace(bytes:number){
 try{const est=await navigator.storage?.estimate?.();if(est?.quota&&est.usage!==undefined&&est.usage+bytes*1.2>est.quota)throw Object.assign(new Error(t('저장 공간이 부족해요. 오래된 사진이나 영상을 지운 뒤 다시 시도해주세요.')),{name:'QuotaError'});}
 catch(err){if((err as Error).name==='QuotaError')throw err;}
 try{void navigator.storage?.persist?.();}catch{/* 무시 */}
}
/** 스티커에 넣을 큰 사진은 긴 변 1600px로 줄여서 저장 공간을 아껴요. GIF·영상은 그대로 둬요. */
export async function shrinkPhoto(file:File,max=1600):Promise<File>{
 if(!file.type.startsWith('image/')||file.type==='image/gif')return file;
 let bitmap:ImageBitmap;try{bitmap=await createImageBitmap(file);}catch{throw new Error(t('읽을 수 없는 이미지예요. 다른 사진을 선택해주세요.'));}
 const scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
 if(scale===1&&file.size<=1.5*1024*1024){bitmap.close();return file;}
 const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));
 const ctx=c.getContext('2d')!;const keepAlpha=file.type==='image/png'||file.type==='image/webp';if(!keepAlpha){ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);}ctx.drawImage(bitmap,0,0,c.width,c.height);bitmap.close();
 const type=keepAlpha?'image/webp':'image/jpeg';
 const blob=await new Promise<Blob|null>(r=>c.toBlob(r,type,.85));
 if(!blob||blob.size>=file.size)return file;
 return new File([blob],file.name.replace(/\.[^.]+$/,'')+(type==='image/webp'?'.webp':'.jpg'),{type});
}
