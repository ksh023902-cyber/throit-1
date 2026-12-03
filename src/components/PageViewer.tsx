import { t } from '../lib/i18n';
import { useState } from 'react';
import { Bookmark, BookmarkCheck } from 'lucide-react';
import type { DiaryPage } from '../types';
import { useStore } from '../lib/store';
import { useAuthor } from '../lib/social';
import { Modal } from './Modal';
import { PageCanvas } from './PageCanvas';
import { CommentButton, CommentsSheet, LikeButton } from './Social';
export function PageViewer({page,onClose}:{page:DiaryPage;onClose:()=>void}){const {data,toggleSaved}=useStore();const author=useAuthor(page.authorId);const [comments,setComments]=useState(false);const saved=data.savedIds.includes(page.id);return <Modal title={page.title||t('제목 없는 필렛')} onClose={onClose} wide><div className="viewer-meta"><span>@{author.handle}</span>{page.publishedAt&&<div className="viewer-actions"><LikeButton postId={page.id}/><CommentButton postId={page.id} onOpen={()=>setComments(true)}/><button className={`pill ${saved?'filled':''}`} onClick={()=>toggleSaved(page.id)}>{saved?<BookmarkCheck size={17}/>:<Bookmark size={17}/>} {saved?t('보관됨'):t('보관하기')}</button></div>}</div><PageCanvas page={page}/>{comments&&<CommentsSheet postId={page.id} onClose={()=>setComments(false)}/>}</Modal>;}
