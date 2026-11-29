import { useState } from 'react';
import { Plus, ChevronLeft, Feather, Grid3x3, FileText, PenLine, BookOpen, EyeOff } from 'lucide-react';
import { useStore } from '../lib/store';
import { useMedia } from '../lib/storage';
import { visibleShelf } from '../lib/domain';
import { Modal } from '../components/Modal';
import { PageCanvas } from '../components/PageCanvas';
import { ProfileEditModal } from '../components/ProfileEditModal';
import type { DiaryPage } from '../types';

/** 책장: 틱톡 프로필처럼 사진·아이디·숫자·소개를 위에 두고, 아래에 책 표지와 필렛을 3열로 보여줘요. */
export function Bookshelf({onEdit}:{onEdit:(page:DiaryPage)=>void}){
 const {data,addDiary,addPage}=useStore();
 const [opened,setOpened]=useState<string|null>(null),[creating,setCreating]=useState(false),[name,setName]=useState(''),[editing,setEditing]=useState(false),[tab,setTab]=useState<'books'|'pages'>('books');
 const avatar=useMedia(data.profile.photo);
 const diary=data.diaries.find(d=>d.id===opened);const hidden=new Set(data.hiddenIds||[]);
 if(diary){const pages=data.drafts.filter(p=>p.diaryId===opened);return <section className="content-screen"><button className="text-button back" onClick={()=>setOpened(null)}><ChevronLeft size={18}/> 내 책장</button><div className="section-intro"><div><h1>{diary.title}</h1></div><button className="primary" onClick={()=>onEdit(addPage(diary.id))}><Plus size={18}/> 필렛 추가</button></div>{pages.length?<div className="page-grid">{pages.map(p=><button className={`page-tile ${hidden.has(p.id)?'is-hidden':''}`} key={p.id} onClick={()=>onEdit(p)}><PageCanvas page={p} mini/>{hidden.has(p.id)&&<i className="hidden-badge"><EyeOff size={12}/> 숨김</i>}<h3>{p.title||'제목 없는 필렛'}</h3><span>{data.published.some(s=>s.id===p.id)?'게시한 필렛 · 편집':'나만의 초안'}</span></button>)}</div>:<div className="empty-state"><Feather size={38}/><button className="primary" onClick={()=>onEdit(addPage(diary.id))}>첫 필렛 쓰기</button></div>}</section>;}
 const {books,pages}=visibleShelf(data);
 const posted=data.published.filter(p=>p.authorId===data.profile.id&&!hidden.has(p.id)).length;
 return <section className="content-screen shelf-profile">
  <div className="sp-top"><span/><h1>책장</h1><button className="icon-btn" aria-label="새 필렛" title="새 책 만들기" onClick={()=>setCreating(true)}><Plus size={22}/></button></div>
  <div className="sp-avatar">{avatar?<img src={avatar} alt="내 프로필 사진"/>:<span>✳</span>}</div>
  <h2 className="sp-handle">@{data.profile.handle}</h2>
  <div className="sp-stats"><div><strong>{books.length}</strong><span>책</span></div><div><strong>{pages.length}</strong><span>필렛</span></div><div><strong>{posted}</strong><span>게시</span></div></div>
  <div className="sp-actions"><button className="sp-btn" onClick={()=>setEditing(true)}><PenLine size={15}/> 프로필 편집</button><button className="sp-btn" onClick={()=>setCreating(true)}><Plus size={15}/> 새 책</button></div>
  {data.profile.bio&&<p className="sp-bio">{data.profile.bio}</p>}
  <div className="sp-tabs" role="tablist" aria-label="책장 보기"><button role="tab" aria-selected={tab==='books'} aria-label="책 보기" className={tab==='books'?'active':''} onClick={()=>setTab('books')}><Grid3x3 size={21}/></button><button role="tab" aria-selected={tab==='pages'} aria-label="필렛 보기" className={tab==='pages'?'active':''} onClick={()=>setTab('pages')}><FileText size={21}/></button></div>
  {tab==='books'?(books.length?<div className="sp-grid">{books.map(d=>{const n=data.drafts.filter(p=>p.diaryId===d.id).length;return <button key={d.id} className={`sp-tile book-cover ${d.cover}`} aria-label={`${d.title} 열기`} onClick={()=>setOpened(d.id)}><span className="cover-top">THROIT</span><span className="cover-symbol">{d.cover==='linen'?'✳':'✿'}</span><strong>{d.title}</strong><em><BookOpen size={12}/> {n}</em></button>;})}<button className="sp-tile sp-new" aria-label="새 필렛 추가" title="새 책 만들기" onClick={()=>setCreating(true)}><Plus size={24}/></button></div>:<div className="empty-state"><BookOpen size={32}/><h2>책장에 보이는 책이 없어요</h2><button className="primary" onClick={()=>setCreating(true)}>새 책 만들기</button></div>)
  :(pages.length?<div className="sp-grid">{pages.map(p=><button key={p.id} className="sp-tile sp-page" aria-label={`${p.title||'제목 없는 필렛'} 편집`} onClick={()=>onEdit(p)}><PageCanvas page={p} mini/></button>)}</div>:<div className="empty-state"><Feather size={32}/><h2>책장에 보이는 필렛이 없어요</h2></div>)}
  {editing&&<ProfileEditModal withLayout onClose={()=>setEditing(false)}/>}
  {creating&&<Modal title="새 필렛" onClose={()=>setCreating(false)}><form onSubmit={e=>{e.preventDefault();if(name.trim()){setOpened(addDiary(name.trim()));setCreating(false);setName('');}}}><label className="field">필렛 이름<input autoFocus maxLength={30} value={name} onChange={e=>setName(e.target.value)} placeholder="필렛 이름"/></label><button className="primary full" disabled={!name.trim()}>책장에 놓기</button></form></Modal>}
 </section>;
}
