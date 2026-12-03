import { t } from '../lib/i18n';
import { useMemo, useState } from 'react';
import { Search as SearchIcon, X, ChevronLeft } from 'lucide-react';
import { useStore } from '../lib/store';
import { searchPages } from '../lib/domain';
import type { DiaryPage } from '../types';
import { PageCanvas } from '../components/PageCanvas';
import { PageViewer } from '../components/PageViewer';
import { useAllPublished, useAuthor } from '../lib/social';
function Handle({authorId}:{authorId:string}){return <span>@{useAuthor(authorId).handle}</span>;}
export function Search({onBack}:{onBack:()=>void}){const {data}=useStore();const [query,setQuery]=useState(''),[viewer,setViewer]=useState<DiaryPage|null>(null);const all=useAllPublished();const results=useMemo(()=>searchPages(all.filter(p=>!data.hiddenIds?.includes(p.id)),query),[all,data.hiddenIds,query]);return <section className="content-screen search-screen"><button className="text-button back" onClick={onBack}><ChevronLeft size={18}/> {t('피드로')}</button><div className="section-intro"><div><h1>{t('검색')}</h1></div></div><div className="search-input"><SearchIcon size={21}/><input autoFocus aria-label={t('제목, 태그, 본문 검색')} placeholder={t('제목, 태그, 마음에 남은 문장')} value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button className="icon-btn" aria-label={t('검색어 지우기')} onClick={()=>setQuery('')}><X size={18}/></button>}</div>{!query?<div className="search-discover"><div className="tag-buttons">{['일상','작은행복','기록','산책','여행'].map(tag=><button key={tag} onClick={()=>setQuery(tag)}>#{tag}</button>)}</div></div>:<><div className="results-heading"><span>{t('기록 {n}개',{n:results.length})}</span><span className="quiet">{t('관련도순')}</span></div><div className="page-grid">{results.map(p=><button className="page-tile" key={p.id} onClick={()=>setViewer(p)}><PageCanvas page={p} mini/><h3>{p.title}</h3><Handle authorId={p.authorId}/></button>)}</div>{!results.length&&<div className="empty-state"><SearchIcon size={32}/><h2>{t('검색 결과 없음')}</h2></div>}</>}{viewer&&<PageViewer page={viewer} onClose={()=>setViewer(null)}/>}</section>;}
