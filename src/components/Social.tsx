import { t } from '../lib/i18n';
import { useEffect, useState, type FormEvent } from 'react';
import { Heart, Languages, MessageCircle, Send, Trash2 } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useStore } from '../lib/store';
import { fetchComments, loadFollow, postComment, removeComment, socialError, toggleFollow, toggleLike, useAuthor, useSocial, type SocialComment } from '../lib/social';
import { Modal } from './Modal';
import { requireSubscriber, useSubscription } from '../lib/subscription';
import { AuthorAvatar } from './AuthorProfile';
import { useTranslatedText } from '../lib/translate';

/** 하트: 누르면 좋아요, 다시 누르면 취소. 옆에 좋아요 수. */
export function LikeButton({postId}:{postId:string}){
 const {notify}=useStore();const s=useSocial().stats[postId];const liked=!!s?.liked,n=s?.likes||0;
 return <button className={`social-btn like-btn ${liked?'on':''}`} aria-pressed={liked} aria-label={liked?t('좋아요 취소 ({n})',{n}):t('좋아요 ({n})',{n})} onClick={()=>{void toggleLike(postId).then(e=>{if(e)notify(e);});}}><Heart size={22} fill={liked?'currentColor':'none'}/><span>{n}</span></button>;
}
export function CommentButton({postId,onOpen}:{postId:string;onOpen:()=>void}){
 const n=useSocial().stats[postId]?.comments||0;
 return <button className="social-btn comment-btn" aria-label={t('댓글 보기 ({n})',{n})} onClick={onOpen}><MessageCircle size={22}/><span>{n}</span></button>;
}

function CommentRow({c,onDelete}:{c:SocialComment;onDelete?:()=>void}){
 const a=useAuthor(c.userId);const body=useTranslatedText(c.body,a.own);
 return <li className="comment"><AuthorAvatar authorId={c.userId}/><div><strong>@{a.handle}</strong><p>{body}</p></div>{onDelete&&<button className="icon-btn" aria-label={t('댓글 지우기')} title={t('댓글 지우기')} onClick={onDelete}><Trash2 size={16}/></button>}</li>;
}
/** 댓글 창: 댓글 목록과 쓰는 칸. 로그인하지 않았으면 쓰려고 할 때 로그인 창이 떠요. */
export function CommentsSheet({postId,onClose}:{postId:string;onClose:()=>void}){
 const {notify}=useStore();const auth=useAuth();const [list,setList]=useState<SocialComment[]|null>(null),[text,setText]=useState(''),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
 useEffect(()=>{let live=true;fetchComments(postId).then(l=>{if(live)setList(l);}).catch(()=>{if(live){setList([]);setFailed(true);}});return()=>{live=false;};},[postId]);
 const submit=async(e:FormEvent)=>{e.preventDefault();if(!text.trim()||busy)return;setBusy(true);try{const c=await postComment(postId,text);if(c){setList(l=>[...(l||[]),c]);setText('');}}catch{notify(socialError());}finally{setBusy(false);}};
 const uid=auth.user?.uid;const sub=useSubscription().subscriber;const canWrite=auth.status==='signedIn'&&sub===true;
 const ask=(e:{preventDefault:()=>void;currentTarget:HTMLInputElement})=>{if(canWrite)return;e.preventDefault();e.currentTarget.blur();requireSubscriber();};
 return <Modal title={t('댓글')} onClose={onClose}><div className="comments">
  {list&&list.length>0&&<ul>{list.map(c=><CommentRow key={c.id} c={c} onDelete={uid===c.userId?()=>{void removeComment(c).then(()=>setList(l=>(l||[]).filter(x=>x.id!==c.id))).catch(()=>notify(socialError()));}:undefined}/>)}</ul>}{failed&&<p className="quiet center">{t('댓글을 불러오지 못했어요.')}</p>}
  <form className="comment-form" onSubmit={submit}><input aria-label={t('댓글 쓰기')} placeholder={t('댓글 달기')} value={text} maxLength={500} readOnly={!canWrite} onPointerDown={ask} onFocus={ask} onChange={e=>setText(e.target.value)}/><button className="icon-btn" type="submit" aria-label={t('댓글 올리기')} disabled={busy||!text.trim()}><Send size={18}/></button></form>
 </div></Modal>;
}

/** 프로필의 팔로워·팔로잉 숫자. */
export function FollowStats({target,className=''}:{target:string;className?:string}){
 const f=useSocial().follows[target];const auth=useAuth();
 useEffect(()=>{if(target)void loadFollow(target);},[target,auth.user?.uid]);
 return <div className={`follow-stats ${className}`}><div><strong>{f?.followers||0}</strong><span>{t('팔로워')}</span></div><div><strong>{f?.following||0}</strong><span>{t('팔로잉')}</span></div></div>;
}
export function FollowButton({target}:{target:string}){
 const {notify}=useStore();const on=!!useSocial().follows[target]?.iFollow;
 return <button className={`follow-btn ${on?'on':''}`} aria-pressed={on} onClick={()=>{void toggleFollow(target).then(e=>{if(e)notify(e);});}}>{on?t('팔로잉'):t('팔로우')}</button>;
}
/** 번역됐을 때만 보이는 번역·원문 전환 버튼. */
export function TranslateToggle({tr,className='social-btn'}:{tr:{translated:boolean;original:boolean;toggle:()=>void};className?:string}){if(!tr.translated)return null;return <button className={`${className} translate-btn ${tr.original?'':'on'}`} aria-pressed={!tr.original} aria-label={tr.original?t('번역 보기'):t('원문 보기')} title={tr.original?t('번역 보기'):t('원문 보기')} onClick={tr.toggle}><Languages size={18}/></button>;}
