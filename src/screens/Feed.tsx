import { t } from '../lib/i18n';
import { useEffect, useMemo, useState } from 'react';
import { Bookmark, BookmarkCheck } from 'lucide-react';
import { useStore } from '../lib/store';
import { recommendPages } from '../lib/domain';
import type { DiaryPage } from '../types';
import { PageCanvas } from '../components/PageCanvas';
import { sizeOf } from '../lib/pageSize';
import { AuthorProfile, AuthorAvatar } from '../components/AuthorProfile';
import { PageViewer } from '../components/PageViewer';
import { CommentButton, CommentsSheet, LikeButton, TranslateToggle } from '../components/Social';
import { loadStats, refreshFeed, useAllPublished, useAuthor, useSocial } from '../lib/social';
import { useAuth } from '../lib/auth';
import { useTranslatedPage } from '../lib/translate';
import { useBanner } from '../lib/ads';
import { useModalOpen } from '../components/Modal';
import { subscriptionsOn, useSubscription } from '../lib/subscription';

function AuthorChip({authorId,onOpen}:{authorId:string;onOpen:()=>void}){const a=useAuthor(authorId);return <button className="feed-author" onClick={onOpen} aria-label={t('{name} 프로필 보기',{name:a.handle})}><AuthorAvatar authorId={authorId}/><strong>@{a.handle}</strong></button>;}
/** 화면 너비에 맞춘 핀 열 개수. */
const colsFor=(w:number)=>w>=1400?5:w>=1080?4:w>=720?3:2;
/** 핀마다 보이는 높이를 조금씩 달리해요(위쪽부터 보여요). 같은 필렛은 늘 같은 높이예요. */
const RATIOS=['3/4','3/4','1/1','6/7','3/4','5/6'];
const pinRatio=(p:DiaryPage)=>{if(p.size){const z=sizeOf(p);return `${z.w}/${z.h}`;}return RATIOS[[...p.id].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7)%RATIOS.length];};
function useColumns(){const [n,setN]=useState(()=>colsFor(window.innerWidth));useEffect(()=>{const on=()=>setN(colsFor(window.innerWidth));addEventListener('resize',on);return()=>removeEventListener('resize',on);},[]);return n;}
function Pin({p,onView,onAuthor,onComments}:{p:DiaryPage;onView:()=>void;onAuthor:()=>void;onComments:()=>void}){const {data,toggleSaved}=useStore();const own=useAuthor(p.authorId).own;const tr=useTranslatedPage(p,own);const saved=data.savedIds.includes(p.id);return <article className="feed-pin"><div className="pin-crop" style={{aspectRatio:pinRatio(p)}}><PageCanvas page={tr.page} mini onOpen={onView}/></div><div className="pin-meta"><AuthorChip authorId={p.authorId} onOpen={onAuthor}/><div className="feed-actions"><LikeButton postId={p.id}/><CommentButton postId={p.id} onOpen={onComments}/><TranslateToggle tr={tr}/><button className={`save-button ${saved?'saved':''}`} aria-label={saved?t('보관 취소'):t('마음에 닿았다면, 보관')} aria-pressed={saved} onClick={()=>toggleSaved(p.id)}>{saved?<BookmarkCheck size={18}/>:<Bookmark size={18}/>}</button></div></div></article>;}
export function Feed(){const {data}=useStore();const free=useSubscription().info?.plan==='free';const covered=useModalOpen();useBanner(subscriptionsOn()&&free&&!covered);const [visitSaved]=useState(()=>data.savedIds);const all=useAllPublished();const {feedReady}=useSocial();const auth=useAuth();const pages=useMemo(()=>recommendPages(all.filter(p=>!data.hiddenIds?.includes(p.id)),visitSaved),[all,data.hiddenIds,visitSaved]);useEffect(()=>{void refreshFeed();},[]);const ids=pages.map(p=>p.id).join();useEffect(()=>{if(ids)void loadStats(ids.split(','));},[ids,auth.user?.uid]);const [comments,setComments]=useState<string|null>(null);const [viewer,setViewer]=useState<DiaryPage|null>(null);const [author,setAuthor]=useState<string|null>(null);
 const cols=useColumns();const columns=useMemo(()=>{const c:DiaryPage[][]=Array.from({length:cols},()=>[]);const h=Array(cols).fill(0);pages.forEach(p=>{const i=h.indexOf(Math.min(...h));c[i].push(p);const [a,b]=pinRatio(p).split('/').map(Number);h[i]+=b/a+.25;});return c;},[pages,cols]);
 const pin=(p:DiaryPage)=><Pin key={p.id} p={p} onView={()=>setViewer(p)} onAuthor={()=>setAuthor(p.authorId)} onComments={()=>setComments(p.id)}/>;
 return <section className="feed-screen">
 <div className="feed-grid" aria-label={t('추천 필렛 목록')}>{columns.map((c,i)=><div className="feed-col" key={i}>{c.map(pin)}</div>)}</div>{feedReady&&!pages.length&&<div className="empty-state"><h2>{t('아직 올라온 필렛이 없어요.')}</h2></div>}{author&&<AuthorProfile authorId={author} onClose={()=>setAuthor(null)}/>}{viewer&&<PageViewer page={viewer} onClose={()=>setViewer(null)}/>}{comments&&<CommentsSheet postId={comments} onClose={()=>setComments(null)}/>}</section>;
}
