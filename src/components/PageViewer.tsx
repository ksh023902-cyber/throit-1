import { t } from '../lib/i18n';
import { useState } from 'react';
import { Bookmark, BookmarkCheck } from 'lucide-react';
import type { DiaryPage } from '../types';
import { useStore } from '../lib/store';
import { Modal } from './Modal';
import { PageCanvas } from './PageCanvas';
import { CommentButton, CommentsSheet, LikeButton, ReportButton, TranslateToggle } from './Social';
import { DeletePageButton } from './DeletePageButton';
import { useAuthor } from '../lib/social';
import { useTranslatedPage } from '../lib/translate';
/** 필렛 크게 보기: 맨 위에 페이지, 그 아래 제목, 그 아래 해시태그와 좋아요·댓글·보관. */
export function PageViewer({page:source,onClose}:{page:DiaryPage;onClose:()=>void}){const own=useAuthor(source.authorId).own;const tr=useTranslatedPage(source,own);const page=tr.page;const {data,toggleSaved}=useStore();const [comments,setComments]=useState(false);const saved=data.savedIds.includes(page.id);const title=page.title||t('제목 없는 필렛');
 return <Modal title={title} onClose={onClose} wide hideTitle full><PageCanvas page={page}/><h2 className="viewer-title">{title}</h2><div className="viewer-meta"><div className="viewer-tags">{page.tags.map(tag=><span key={tag}>#{tag}</span>)}</div>{source.publishedAt&&<div className="viewer-actions"><TranslateToggle tr={tr}/><LikeButton postId={page.id}/><CommentButton postId={page.id} onOpen={()=>setComments(true)}/><button className={`social-btn save-btn ${saved?'on':''}`} aria-pressed={saved} aria-label={saved?t('보관됨'):t('보관하기')} title={saved?t('보관됨'):t('보관하기')} onClick={()=>toggleSaved(page.id)}>{saved?<BookmarkCheck size={20}/>:<Bookmark size={20}/>}</button>{own?<DeletePageButton id={page.id} className="social-btn" onDone={onClose}/>:<ReportButton target={{kind:'post',targetId:page.id,authorId:source.authorId}} onDone={onClose}/>}</div>}</div>{comments&&<CommentsSheet postId={page.id} onClose={()=>setComments(false)}/>}</Modal>;}
