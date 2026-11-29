import { useState } from 'react';
import { Plus, Feather, PenLine } from 'lucide-react';
import { useStore } from '../lib/store';
import { useMedia } from '../lib/storage';
import { visiblePages } from '../lib/domain';
import { PageCanvas } from '../components/PageCanvas';
import { PageViewer } from '../components/PageViewer';
import { Modal } from '../components/Modal';
import { ProfileEditModal } from '../components/ProfileEditModal';
import type { DiaryPage } from '../types';

/** 책장: 틱톡 프로필처럼 사진·아이디·숫자·소개를 위에 두고, 아래에 내가 쓴 필렛을 바로 3열로 보여줘요. */
export function Bookshelf({onEdit}:{onEdit:(page:DiaryPage,fresh?:boolean)=>void}){
 const {data,addDiary,addPage}=useStore();
 const [editing,setEditing]=useState(false),[savedOpen,setSavedOpen]=useState(false),[viewer,setViewer]=useState<DiaryPage|null>(null);
 const avatar=useMedia(data.profile.photo);
 const pages=visiblePages(data),hidden=new Set(data.hiddenIds||[]);
 const posted=data.published.filter(p=>p.authorId===data.profile.id&&!hidden.has(p.id)).length,hiddenCount=data.drafts.length-pages.length;
 const saved=data.savedIds.map(id=>data.published.find(p=>p.id===id&&!hidden.has(id))).filter((p):p is DiaryPage=>!!p);
 const write=()=>onEdit(addPage(data.diaries[0]?.id??addDiary('내 작은 날들')),true);
 return <section className="content-screen shelf-profile">
  <div className="sp-top"><span/><h1>책장</h1><button className="icon-btn" aria-label="새 필렛" title="새 필렛 쓰기" onClick={write}><Plus size={22}/></button></div>
  <div className="sp-avatar">{avatar?<img src={avatar} alt="내 프로필 사진"/>:<span>✳</span>}</div>
  <h2 className="sp-handle">@{data.profile.handle}</h2>
  <div className="sp-stats"><div><strong>{pages.length}</strong><span>필렛</span></div><div><strong>{posted}</strong><span>게시</span></div><button className="sp-stat" aria-label={`보관한 필렛 보기 (${saved.length})`} onClick={()=>setSavedOpen(true)}><strong>{saved.length}</strong><span>보관</span></button></div>
  <div className="sp-actions"><button className="sp-btn" onClick={()=>setEditing(true)}><PenLine size={15}/> 프로필 편집</button><button className="sp-btn" aria-label="필렛 추가" onClick={write}><Plus size={15}/> 필렛 쓰기</button></div>
  {data.profile.bio&&<p className="sp-bio">{data.profile.bio}</p>}
  {pages.length?<div className="sp-grid">{pages.map(p=><button key={p.id} className="page-tile sp-tile sp-page" onClick={()=>onEdit(p)}><PageCanvas page={p} mini/><h3>{p.title||'제목 없는 필렛'}</h3><span>{data.published.some(s=>s.id===p.id)?'게시한 필렛 · 편집':'나만의 초안'}</span></button>)}</div>
  :<div className="empty-state"><Feather size={32}/><h2>{hiddenCount?'모든 필렛을 숨겼어요':'아직 쓴 필렛이 없어요'}</h2><button className="primary" onClick={write}>첫 필렛 쓰기</button></div>}
  {savedOpen&&<Modal title="보관한 필렛" wide onClose={()=>setSavedOpen(false)}>{saved.length?<div className="sp-grid sp-saved">{saved.map(p=><button key={p.id} className="page-tile sp-tile sp-page" onClick={()=>{setSavedOpen(false);setViewer(p);}}><PageCanvas page={p} mini/><h3>{p.title}</h3><span>@{p.authorId}</span></button>)}</div>:<p className="quiet center layout-empty">피드에서 마음에 닿은 필렛을 보관해 보세요.</p>}</Modal>}
  {viewer&&<PageViewer page={viewer} onClose={()=>setViewer(null)}/>}
  {editing&&<ProfileEditModal withLayout onClose={()=>setEditing(false)}/>}
 </section>;
}
