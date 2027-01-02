import { t } from './i18n';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { AppData, DiaryPage, Profile } from '../types';
import { stickerLibrary } from './stickerLibrary';
import { initialData, withoutSamples } from './initialData';
import { deleteState, readState, writeState } from './storage';
import { useAuth } from './auth';
import { stampChanges } from './syncMerge';
import { startSync } from './sync';
import { forgetPlan, refreshPlan, useSubscription } from './subscription';
import { watchPurchases } from './purchases';
import { arrangeShelf, deletePage, newPage, publishPage, uid, type ShelfLayout } from './domain';
/** device: 이 기기에만 저장, cloud: 구독자라 서버에 보관하고 기기끼리 맞춰요. */
export type StorageMode='checking'|'device'|'cloud';
type Store = { data:AppData; ready:boolean; account:string; storageMode:StorageMode; saving:boolean; error:string; notice:string; notify:(s:string)=>void; retry:()=>void; saveDraft:(p:DiaryPage)=>void; /** 이 기기에 게시본을 만들고 바뀐 데이터를 돌려줘요. 서버에 올리는 건 social.ts의 uploadPost예요. */ publish:(p:DiaryPage)=>Promise<AppData>; /** 서버가 거절한 새 필렛을 초안으로 되돌려요. */ unpublish:(id:string)=>Promise<void>; toggleSaved:(id:string)=>void; toggleHidden:(id:string)=>void; updateProfile:(p:Profile)=>void; /** 서버에 있던 내 프로필을 이 기기로 가져와요. 고친 시각을 찍지 않아서 동기화할 때 서버 설정을 덮지 않아요. */ adoptProfile:(p:{handle:string;bio?:string;photo?:string})=>void; saveShelf:(p:Profile,layout:ShelfLayout)=>void; arrangePages:(order:string[])=>void; unhidePage:(id:string)=>void; addSticker:(assetId:string)=>Promise<void>; removeSticker:(id:string)=>void; addDiary:(title:string)=>string; addPage:(diaryId:string)=>DiaryPage; discardDraft:(id:string)=>void; deletePublished:(id:string)=>Promise<void>; };
const Context=createContext<Store|null>(null);
export function StoreProvider({children}:{children:ReactNode}) {const [data,setData]=useState(initialData),[ready,setReady]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,notify]=useState('');const ref=useRef(data),queue=useRef(Promise.resolve()),pending=useRef(0);
 // 계정마다 이 기기 안에서 따로 저장해요. 로그인 확인 중(null)에는 기다려요.
 const auth=useAuth();const account=auth.status==='loading'?null:auth.status==='signedIn'&&auth.user?auth.user.uid:'';const key=account?`app:${account}`:'app';const keyRef=useRef(key);
 const [storageMode,setStorageMode]=useState<StorageMode>('device');const syncRef=useRef<ReturnType<typeof startSync>|null>(null);
 useEffect(()=>{if(account===null)return;let active=true;setReady(false);setStorageMode(account?'checking':'device');forgetPlan();
  void queue.current.catch(()=>{}).then(()=>loadAccount(key,account)).then(saved=>{if(!active)return;keyRef.current=key;const next=saved?.version===1?withoutSamples(saved):initialData();ref.current=next;setData(next);setReady(true);
   if(account){const s=startSync(account,{get:()=>ref.current,apply:d=>{if(!active)return Promise.resolve();return persist(d);},onActive:on=>{if(active)setStorageMode(on?'cloud':'device');}});syncRef.current=s;void refreshPlan().then(watchPurchases);}
  }).catch(()=>{if(active){keyRef.current=key;setError(t('기기 저장소를 열지 못했어요. 브라우저의 저장소 설정을 확인해주세요.'));setReady(true);}});
  return()=>{active=false;syncRef.current?.stop();syncRef.current=null;};},[account,key]);
 // 구독을 사거나 끝나면 서버 보관을 바로 켜고 꺼요.
 const plan=useSubscription().info?.plan;useEffect(()=>{if(plan)syncRef.current?.recheck();},[plan]);
 useEffect(()=>{if(notice){const timer=setTimeout(()=>notify(''),2600);return()=>clearTimeout(timer);}},[notice]);
 const persist=(next:AppData)=>{ref.current=next;setData(next);setSaving(true);pending.current++;const k=keyRef.current;const task=queue.current.catch(()=>{}).then(()=>writeState(next,k));queue.current=task;task.then(()=>setError('')).catch(()=>setError(t('저장하지 못했어요. 저장 공간을 확보한 뒤 다시 저장해주세요. 현재 화면의 내용은 유지됩니다.'))).finally(()=>{pending.current--;if(!pending.current)setSaving(false);});return task;};
 const change=(fn:(d:AppData)=>AppData)=>{const task=persist(stampChanges(ref.current,fn(ref.current)));void task.then(()=>syncRef.current?.changed()).catch(()=>{});return task;};
 const value:Store={data,ready,account:account||'',storageMode,saving,error,notice,notify,retry:()=>{void persist(ref.current).then(()=>syncRef.current?.changed()).catch(()=>{});},saveDraft:p=>{void change(d=>({...d,drafts:d.drafts.some(x=>x.id===p.id)?d.drafts.map(x=>x.id===p.id?p:x):[...d.drafts,p]})).catch(()=>{});},publish:async p=>{await change(d=>publishPage(d,p));return ref.current;},unpublish:async id=>{await change(d=>({...d,published:d.published.filter(p=>p.id!==id)}));},toggleHidden:id=>{if(!ref.current.published.some(p=>p.id===id&&p.authorId===ref.current.profile.id))return;const hidden=ref.current.hiddenIds?.includes(id);void change(d=>({...d,hiddenIds:hidden?(d.hiddenIds||[]).filter(x=>x!==id):[...(d.hiddenIds||[]),id]})).then(()=>notify(hidden?t('필렛을 다시 공개했어요.'):t('필렛을 숨겼어요.'))).catch(()=>{});},toggleSaved:id=>{const exists=ref.current.savedIds.includes(id);void change(d=>({...d,savedIds:exists?d.savedIds.filter(x=>x!==id):[...d.savedIds,id]})).then(()=>notify(exists?t('보관을 해제했어요.'):t('필렛을 보관했어요.'))).catch(()=>{});},saveShelf:(p,layout)=>{void change(d=>arrangeShelf({...d,profile:p},layout)).then(()=>notify(t('프로필과 책장 배치를 저장했어요.'))).catch(()=>{});},unhidePage:id=>{void change(d=>({...d,hiddenIds:(d.hiddenIds||[]).filter(x=>x!==id)})).then(()=>notify(t('필렛을 다시 보이게 했어요.'))).catch(()=>{});},arrangePages:order=>{void change(d=>arrangeShelf(d,{pageOrder:order,hiddenPageIds:(d.hiddenIds||[]).filter(id=>d.drafts.some(p=>p.id===id))})).then(()=>notify(t('필렛 위치를 저장했어요.'))).catch(()=>{});},adoptProfile:p=>{const old=ref.current.profile;void persist({...ref.current,profile:{...old,handle:p.handle,bio:p.bio??old.bio,photo:p.photo||old.photo}}).catch(()=>{});},updateProfile:p=>{void change(d=>({...d,profile:p})).then(()=>notify(t('프로필을 저장했어요.'))).catch(()=>{});},addSticker:async assetId=>{await change(d=>({...d,stickers:[...stickerLibrary(d).filter(s=>s.id!==assetId),{id:assetId,assetId}]}));},removeSticker:id=>{void change(d=>({...d,stickers:stickerLibrary(d).filter(s=>s.id!==id)})).catch(()=>{});},addDiary:title=>{const id=uid();void change(d=>({...d,diaries:[...d.diaries,{id,title,cover:d.diaries.length%2?'linen':'charcoal'}]})).catch(()=>{});return id;},discardDraft:id=>{if(ref.current.published.some(p=>p.id===id))return;void change(d=>({...d,drafts:d.drafts.filter(p=>p.id!==id),hiddenIds:(d.hiddenIds||[]).filter(x=>x!==id)})).then(()=>notify(t('새 필렛 작성을 취소했어요.'))).catch(()=>{});},deletePublished:async id=>{await change(d=>deletePage(d,id));notify(t('필렛을 지웠어요.'));},addPage:diaryId=>{const p=newPage(diaryId,ref.current.profile.id);void change(d=>({...d,drafts:[...d.drafts,p]})).catch(()=>{});return p;}};
 return <Context.Provider value={value}>{children}</Context.Provider>;
}
const LEGACY='legacy-claimed';
/** 계정 칸이 비어 있으면, 로그인 전에 이 기기에 쓰던 필렛을 처음 로그인한 계정 하나로 옮겨요. */
async function loadAccount(key:string,account:string):Promise<AppData|undefined>{
 const saved=await readState(key);if(saved||!account)return saved;
 const [legacy,claimed]=await Promise.all([readState('app'),readState<string>(LEGACY)]);
 if(!legacy||claimed)return undefined;
 await writeState(legacy,key);await writeState(account,LEGACY);await deleteState('app');return legacy;
}
export function useStore(){const c=useContext(Context);if(!c)throw new Error('Store missing');return c;}
