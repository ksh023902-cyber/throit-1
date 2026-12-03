import { t } from './lib/i18n';
import { useEffect, useState } from 'react';
import { Home, Search as SearchIcon, UserRound } from 'lucide-react';
import type { DiaryPage } from './types';
import { StoreProvider, useStore } from './lib/store';
import { Feed } from './screens/Feed';
import { Search } from './screens/Search';
import { Bookshelf } from './screens/Bookshelf';
import { Editor } from './screens/Editor';
import { Settings } from './screens/Settings';
import { getLang, onLangChange } from './lib/i18n';
import { startAuth, takeAuthMessage, useAuth } from './lib/auth';
import { PasswordRecoveryModal } from './components/PasswordRecoveryModal';
function AppShell(){const [lang,setLangState]=useState(getLang);useEffect(()=>{document.documentElement.lang=lang;document.title=t('throit — 하루를 펼치다');},[lang]);useEffect(()=>onLangChange(setLangState),[]);useEffect(()=>startAuth(),[]);const {ready,error,retry,notice,notify,discardDraft}=useStore();const auth=useAuth();useEffect(()=>{if(!ready)return;const m=takeAuthMessage();if(m)notify(m);},[ready,auth.lastResult,auth.lastError]);const [isNew,setIsNew]=useState(false);const [screen,setScreen]=useState<'feed'|'search'|'bookshelf'|'settings'|'editor'>('feed'),[editing,setEditing]=useState<DiaryPage|null>(null);const navigate=(s:typeof screen)=>{setScreen(s);window.scrollTo(0,0);};
 if(!ready)return <div className="loading"><span className="wordmark">throit<span>✳</span></span></div>;
 return <div className={`app-shell ${screen==='editor'?'is-editor':screen==='feed'?'is-feed':''}`}><header className="site-header"><button className="wordmark" aria-label={t('throit 피드 홈')} onClick={()=>navigate('feed')}>throit<span>✳</span></button><div className="header-right">{screen==='feed'&&<button className="icon-btn search-trigger" aria-label={t('검색 열기')} onClick={()=>navigate('search')}><SearchIcon size={23}/></button>}</div></header>{error&&<div className="storage-error" role="alert">{error}<button onClick={retry}>{t('다시 저장')}</button></div>}<main>{screen==='feed'?<Feed/>:screen==='search'?<Search onBack={()=>navigate('feed')}/>:screen==='settings'?<Settings onBack={()=>navigate('bookshelf')}/>:screen==='bookshelf'?<Bookshelf onSettings={()=>navigate('settings')} onEdit={(p,fresh)=>{setEditing(p);setIsNew(!!fresh);navigate('editor');}}/>:editing?<Editor initial={editing} onExit={()=>navigate('bookshelf')} onCancel={isNew?()=>{discardDraft(editing.id);navigate('bookshelf');}:undefined}/>:null}</main>{screen!=='editor'&&<nav className="bottom-nav" aria-label={t('하단 메뉴')}><button className={screen==='feed'||screen==='search'?'active':''} aria-current={screen==='feed'?'page':undefined} onClick={()=>navigate('feed')} aria-label={t('피드')} title={t('피드')}><Home size={21}/></button><button className={screen==='bookshelf'||screen==='settings'?'active':''} aria-current={screen==='bookshelf'?'page':undefined} onClick={()=>navigate('bookshelf')} aria-label={t('책장')} title={t('책장')}><UserRound size={22}/></button></nav>}<PasswordRecoveryModal/>{notice&&<div className="toast" role="status">{notice}</div>}</div>;
}
export default function App(){return <StoreProvider><AppShell/></StoreProvider>;}
