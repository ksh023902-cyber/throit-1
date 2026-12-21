import { t } from '../lib/i18n';
import { useState } from 'react';
import { useStore } from '../lib/store';
import { useMedia } from '../lib/storage';
import { toggleBlock, useAllPublished, useAuthor, useSocial } from '../lib/social';
import type { DiaryPage } from '../types';
import { Modal } from './Modal';
import { PageCanvas } from './PageCanvas';
import { PageViewer } from './PageViewer';
import { FollowButton, FollowStats, ReportButton } from './Social';
export function AuthorAvatar({authorId}:{authorId:string}) {
 const {photo}=useAuthor(authorId);
 const url=useMedia(photo);
 return <img className="author-photo" src={url||`${import.meta.env.BASE_URL}images/avatar-flower.png`} alt={t('작성자 프로필 사진')}/>;
}
/** 다른 사람 프로필: 사진·아이디·소개, 필렛·팔로워·팔로잉 수, 팔로우 버튼, 올린 필렛. */
export function AuthorProfile({authorId,onClose}:{authorId:string;onClose:()=>void}) {
 const {data,notify}=useStore();const blocked=useSocial().blocked.includes(authorId);const [page,setPage]=useState<DiaryPage|null>(null);
 const author=useAuthor(authorId),all=useAllPublished();
 const pages=all.filter(p=>p.authorId===authorId&&!data.hiddenIds?.includes(p.id));
 return <Modal title={t('@{handle} 프로필',{handle:author.handle})} onClose={onClose} wide><div className="profile-header"><div className="profile-avatar"><AuthorAvatar authorId={authorId}/></div><h1>@{author.handle}</h1>{author.bio&&<p className="quiet author-bio">{author.bio}</p>}<div className="author-stats"><div><strong>{pages.length}</strong><span>{t('필렛')}</span></div>{author.followId&&<FollowStats target={author.followId}/>}</div>{!author.own&&<div className="author-actions">{blocked?<button className="follow-btn" onClick={()=>{void toggleBlock(authorId).then(e=>notify(e||t('차단을 풀었어요.')));}}>{t('차단 해제')}</button>:<FollowButton target={author.followId}/>}<ReportButton className="icon-btn" target={{kind:'user',targetId:authorId,authorId}}/></div>}</div><div className="page-grid">{pages.map(p=><button className="page-tile" key={p.id} onClick={()=>setPage(p)}><PageCanvas page={p} mini/><h3>{p.title}</h3></button>)}</div>{!pages.length&&<p>{t('아직 올린 필렛이 없어요.')}</p>}{page&&<PageViewer page={page} onClose={()=>setPage(null)}/>}</Modal>;
}
