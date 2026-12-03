import { t } from '../lib/i18n';
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, Feather, GripVertical, LayoutGrid, Move, PenLine, Plus, UserCog as SettingsIcon, X, Bookmark, EyeOff, Eye, Sparkles, BadgeCheck } from 'lucide-react';
import { useStore } from '../lib/store';
import { useMedia } from '../lib/storage';
import { visiblePages } from '../lib/domain';
import { PageCanvas } from '../components/PageCanvas';
import { PageViewer } from '../components/PageViewer';
import { Modal } from '../components/Modal';
import { ProfileEditModal } from '../components/ProfileEditModal';
import { SubscribeModal } from '../components/SubscribeModal';
import type { DiaryPage } from '../types';
import { FollowStats } from '../components/Social';
import { useAllPublished, useAuthor } from '../lib/social';
import { useAuth } from '../lib/auth';
function Handle({authorId}:{authorId:string}){return <span>@{useAuthor(authorId).handle}</span>;}

const shift=(ids:string[],id:string,to:number)=>{const next=ids.filter(x=>x!==id);next.splice(Math.max(0,Math.min(next.length,to)),0,id);return next;};

/** 책장: 사진·아이디·프로필 편집·소개를 가운데에, 설정·새 필렛·숫자는 오른쪽 세로 줄에 두고, 아래에 내가 쓴 필렛을 바로 3열로 보여줘요. */
export function Bookshelf({onEdit,onSettings}:{onEdit:(page:DiaryPage,fresh?:boolean)=>void;onSettings?:()=>void}){
 const {data,addDiary,addPage,arrangePages,unhidePage,storageMode}=useStore();const [subscribing,setSubscribing]=useState(false);
 const [editing,setEditing]=useState(false),[savedOpen,setSavedOpen]=useState(false),[hiddenOpen,setHiddenOpen]=useState(false),[viewer,setViewer]=useState<DiaryPage|null>(null);
 const avatar=useMedia(data.profile.photo);
 const pages=visiblePages(data),hidden=new Set(data.hiddenIds||[]);
 const all=useAllPublished(),auth=useAuth();
 const hiddenCount=data.drafts.length-pages.length,hiddenPages=data.drafts.filter(p=>hidden.has(p.id));
 const saved=data.savedIds.map(id=>all.find(p=>p.id===id&&!hidden.has(id))).filter((p):p is DiaryPage=>!!p);
 // 위치 옮기기: 책장에서 바로 필렛을 끌어 원하는 자리에 놓고, 화살표로도 한 칸씩 옮겨요.
 const [order,setOrder]=useState<string[]|null>(null),[drag,setDrag]=useState<{id:string;gx:number;gy:number;x:number;y:number}|null>(null);
 const grid=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{const g=grid.current;if(!g)return;g.querySelectorAll<HTMLElement>('.arrange-tile').forEach(el=>{if(drag&&el.dataset.arrangeId===drag.id){const b=g.getBoundingClientRect();el.style.transform=`translate(${drag.x-b.left-drag.gx-el.offsetLeft}px,${drag.y-b.top-drag.gy-el.offsetTop}px) scale(1.06)`;}else el.style.transform='';});},[drag,order]);
 const arranged=order?order.map(id=>pages.find(p=>p.id===id)).filter((p):p is DiaryPage=>!!p):pages;
 const startArrange=()=>setOrder(pages.map(p=>p.id));
 const finishArrange=()=>{if(order&&order.join()!==pages.map(p=>p.id).join()){const visible=new Set(order);let k=0;arrangePages(data.drafts.map(p=>visible.has(p.id)?order[k++]:p.id));}setOrder(null);setDrag(null);};
 const grab=(e:PointerEvent<HTMLElement>,id:string)=>{const target=e.target as Element;if(target.closest('.arrange-step'))return;if(e.pointerType!=='mouse'&&!target.closest('.arrange-grip'))return;e.preventDefault();const r=e.currentTarget.getBoundingClientRect();setDrag({id,gx:e.clientX-r.left,gy:e.clientY-r.top,x:e.clientX,y:e.clientY});};
 const dragging=drag?.id;
 // 끄는 동안 필렛이 자리를 바꿔도 손을 놓칠 일이 없도록 창 전체에서 손가락을 따라가요.
 useEffect(()=>{if(!dragging)return;const move=(e:globalThis.PointerEvent)=>{e.preventDefault();setDrag(d=>d&&{...d,x:e.clientX,y:e.clientY});const over=document.elementsFromPoint(e.clientX,e.clientY).map(el=>(el as HTMLElement).closest<HTMLElement>('[data-arrange-id]')).find(el=>el&&el.dataset.arrangeId!==dragging);if(over)setOrder(o=>{if(!o)return o;const to=o.indexOf(over.dataset.arrangeId!);return to>=0&&to!==o.indexOf(dragging)?shift(o,dragging,to):o;});if(e.clientY<90)window.scrollBy(0,-14);else if(e.clientY>window.innerHeight-130)window.scrollBy(0,14);};const end=()=>setDrag(null);window.addEventListener('pointermove',move,{passive:false});window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);return()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',end);};},[dragging]);
 const write=()=>onEdit(addPage(data.diaries[0]?.id??addDiary(t('내 작은 날들'))),true);
 return <section className="content-screen shelf-profile">
  <h1 className="sr-only">{t('책장')}</h1>
  <div className="sp-head">
   <span aria-hidden="true"/>
   <div className="sp-profile">
    <div className="sp-avatar">{avatar?<img src={avatar} alt={t('내 프로필 사진')}/>:<span>✳</span>}</div>
    <h2 className="sp-handle">@{data.profile.handle}</h2>
    <div className="sp-actions"><button className="sp-btn" onClick={()=>setEditing(true)}><PenLine size={15}/> {t('프로필 편집')}</button>{storageMode==='cloud'?<span className="sp-btn sp-subscribed"><BadgeCheck size={15}/> {t('구독 중')}</span>:<button className="sp-btn" onClick={()=>setSubscribing(true)}><Sparkles size={15}/> {t('구독하기')}</button>}</div>
    {subscribing&&<SubscribeModal onClose={()=>setSubscribing(false)}/>}
    {data.profile.bio&&<p className="sp-bio">{data.profile.bio}</p>}
   </div>
   <nav className="sp-rail" aria-label={t('책장 메뉴')}>
    {onSettings&&<button className="icon-btn" aria-label={t('설정 열기')} title={t('설정')} onClick={onSettings}><SettingsIcon size={21}/></button>}
    <button className="icon-btn" aria-label={t('필렛 추가')} title={t('새 필렛 쓰기')} onClick={write}><Plus size={22}/></button>
    <div className="sp-stats"><div><strong>{pages.length}</strong><span>{t('필렛')}</span></div><FollowStats target={auth.user?.uid||''}/></div>
   </nav>
  </div>
  {(data.drafts.length>0||saved.length>0)&&<div className={`sp-grid-bar ${order?'arranging':''}`}>{order?<><span className="arrange-hint" role="img" aria-label={t('위치 옮기기')} title={t('손잡이를 끌어 원하는 자리에 놓거나, 화살표로 한 칸씩 옮겨요.')}><Move size={18}/></span><div className="arrange-actions"><button type="button" className="icon-btn arrange-cancel" aria-label={t('취소')} title={t('취소')} onClick={()=>{setOrder(null);setDrag(null);}}><X size={18}/></button><button type="button" className="icon-btn arrange-done" aria-label={t('완료')} title={t('완료')} onClick={finishArrange}><Check size={18}/></button></div></>
   :<><span className="sp-grid-label" role="img" aria-label={t('내 필렛')}><LayoutGrid size={17}/></span><div className="sp-grid-tools"><button type="button" className="icon-btn sp-move-btn" aria-label={t('보관함 열기 ({n})',{n:saved.length})} title={t('보관한 필렛')} onClick={()=>setSavedOpen(true)}><Bookmark size={18}/></button><button type="button" className="icon-btn sp-move-btn" aria-label={t('숨긴 필렛 보기 ({n})',{n:hiddenCount})} title={t('숨긴 필렛')} onClick={()=>setHiddenOpen(true)}><EyeOff size={18}/></button>{pages.length>1&&<button type="button" className="icon-btn sp-move-btn" aria-label={t('위치 옮기기')} title={t('위치 옮기기')} onClick={startArrange}><Move size={18}/></button>}</div></>}</div>}
  {pages.length?<div ref={grid} className={`sp-grid ${order?'is-arranging':''}`}>{order?arranged.map((p,i)=>{const title=p.title||t('제목 없는 필렛');return <div key={p.id} data-arrange-id={p.id} className={`page-tile sp-tile sp-page arrange-tile ${drag?.id===p.id?'is-dragging':''}`} style={{animationDelay:`${-(i%3)*.13}s`}} onPointerDown={e=>grab(e,p.id)}>
    <PageCanvas page={p} mini/><div className="arrange-num" aria-hidden="true">{i+1}</div><div className="arrange-grip" role="img" aria-label={t('{title} 끌어서 옮기기',{title})}><GripVertical size={18}/></div>
    <div className="arrange-steps"><button type="button" className="arrange-step" aria-label={t('{title} 앞으로',{title})} disabled={i===0} onClick={()=>setOrder(shift(order,p.id,i-1))}><ArrowLeft size={16}/></button><span className="arrange-title">{title}</span><button type="button" className="arrange-step" aria-label={t('{title} 뒤로',{title})} disabled={i===arranged.length-1} onClick={()=>setOrder(shift(order,p.id,i+1))}><ArrowRight size={16}/></button></div></div>;})
   :pages.map(p=><button key={p.id} className="page-tile sp-tile sp-page" onClick={()=>onEdit(p)}><PageCanvas page={p} mini/><h3>{p.title||t('제목 없는 필렛')}</h3><span>{data.published.some(s=>s.id===p.id)?t('게시한 필렛 · 편집'):t('나만의 초안')}</span></button>)}</div>
  :<div className="empty-state"><Feather size={32}/><h2>{hiddenCount?t('모든 필렛을 숨겼어요'):t('아직 쓴 필렛이 없어요')}</h2><button className="primary" onClick={write}>{t('첫 필렛 쓰기')}</button></div>}
  {savedOpen&&<Modal title={t('보관한 필렛')} wide onClose={()=>setSavedOpen(false)}>{saved.length?<div className="sp-grid sp-saved">{saved.map(p=><button key={p.id} className="page-tile sp-tile sp-page" onClick={()=>{setSavedOpen(false);setViewer(p);}}><PageCanvas page={p} mini/><h3>{p.title}</h3><Handle authorId={p.authorId}/></button>)}</div>:<p className="quiet center layout-empty">{t('피드에서 마음에 닿은 필렛을 보관해 보세요.')}</p>}</Modal>}
  {hiddenOpen&&<Modal title={t('숨긴 필렛')} wide onClose={()=>setHiddenOpen(false)}>{hiddenPages.length?<><p className="quiet hidden-note">{t('숨긴 필렛은 책장과 피드에 보이지 않아요.')}</p><div className="sp-grid sp-saved">{hiddenPages.map(p=>{const title=p.title||t('제목 없는 필렛');return <div key={p.id} className="hidden-tile"><button className="page-tile sp-tile sp-page" aria-label={t('{title} 열기',{title})} onClick={()=>{setHiddenOpen(false);onEdit(p);}}><PageCanvas page={p} mini/></button><button type="button" className="icon-btn unhide-btn" aria-label={t('{title} 보이기',{title})} title={t('다시 보이기')} onClick={()=>unhidePage(p.id)}><Eye size={17}/></button></div>;})}</div></>:<p className="quiet center layout-empty">{t('숨긴 필렛이 없어요.')}</p>}</Modal>}
  {viewer&&<PageViewer page={viewer} onClose={()=>setViewer(null)}/>}
  {editing&&<ProfileEditModal withLayout onClose={()=>setEditing(false)}/>}
 </section>;
}
