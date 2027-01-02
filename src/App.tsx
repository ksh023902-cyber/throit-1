import { t } from './lib/i18n';
import { useEffect, useRef, useState } from 'react';
import { Home, Search as SearchIcon, UserRound } from 'lucide-react';
import type { DiaryPage } from './types';
import { StoreProvider, useStore } from './lib/store';
import { Feed } from './screens/Feed';
import { Search } from './screens/Search';
import { Bookshelf } from './screens/Bookshelf';
import { Editor } from './screens/Editor';
import { AccountSetup } from './components/AccountSetup';
import { AccountSection, Settings } from './screens/Settings';
import { Modal } from './components/Modal';
import { getLang, onLangChange } from './lib/i18n';
import { closeLoginPrompt, startAuth, takeAuthMessage, useAuth } from './lib/auth';
import { DEFAULT_HANDLE } from './lib/handles';
import { loadBlocks, syncMine, useSocial } from './lib/social';
import { PasswordRecoveryModal } from './components/PasswordRecoveryModal';
import { SubscribeModal } from './components/SubscribeModal';
import { closeSubscribe, openSubscribe, refreshPlan, useSubscription } from './lib/subscription';
function AppShell(){const [lang,setLangState]=useState(getLang);useEffect(()=>{document.documentElement.lang=lang;document.title=t('throit — 하루를 펼치다');},[lang]);useEffect(()=>onLangChange(setLangState),[]);useEffect(()=>startAuth(),[]);const {ready,error,retry,notice,notify,discardDraft,adoptProfile,data}=useStore();const auth=useAuth();const subscribePrompt=useSubscription().prompt;const uid=auth.status==='signedIn'?auth.user?.uid:undefined;useEffect(()=>{if(ready&&uid){const timer=setTimeout(()=>void syncMine(data,uid,()=>adoptProfile({...data.profile,handle:DEFAULT_HANDLE})),400);return()=>clearTimeout(timer);}},[ready,uid,data.published,data.hiddenIds,data.profile]);
 // 서버에 반영하지 못한 필렛은 인터넷이 돌아오거나 앱으로 돌아올 때, 그리고 30초마다 다시 올려요.
 const unsent=useSocial().unsent.length>0&&ready&&!!uid;const [resending,setResending]=useState(false);const latest=useRef(data);latest.current=data;
 const resend=async(asked=false)=>{if(!uid)return;if(asked)setResending(true);const d=latest.current;const r=await syncMine(d,uid,()=>adoptProfile({...latest.current.profile,handle:DEFAULT_HANDLE}));if(asked)setResending(false);if(!r.unsent.length)await refreshPlan();if(asked&&!r.unsent.length&&r.limited.length)openSubscribe('posts');};
 useEffect(()=>{if(!unsent)return;const go=()=>{if(document.visibilityState==='visible')void resend();};const timer=setInterval(go,30000);window.addEventListener('online',go);document.addEventListener('visibilitychange',go);return()=>{clearInterval(timer);window.removeEventListener('online',go);document.removeEventListener('visibilitychange',go);};},[unsent,uid]);useEffect(()=>{if(uid)void loadBlocks();},[uid]);const [authPrompt,setAuthPrompt]=useState(false),[forgotEmail,setForgotEmail]=useState<string|undefined>();useEffect(()=>{if(!ready)return;const m=takeAuthMessage();if(m)notify(m);},[ready,auth.lastResult,auth.lastError]);const [isNew,setIsNew]=useState(false);const [screen,setScreen]=useState<'feed'|'search'|'bookshelf'|'settings'|'editor'>('feed'),[editing,setEditing]=useState<DiaryPage|null>(null);const navigate=(s:typeof screen)=>{if(s!=='settings')setForgotEmail(undefined);setScreen(s);window.scrollTo(0,0);};
 // 로그인하지 않으면 프로필(책장)·설정·필렛 쓰기는 열 수 없어요. 비밀번호 찾기 화면만 예외예요. 기기에 저장된 필렛은 그대로 두고, 로그인하면 다시 보여요.
 const locked=auth.status==='signedOut'||auth.status==='loading';const isPrivate=(s:typeof screen)=>s==='bookshelf'||s==='editor'||(s==='settings'&&forgotEmail===undefined);
 useEffect(()=>{if(auth.status==='signedOut'&&isPrivate(screen)){setScreen('feed');window.scrollTo(0,0);}},[auth.status,screen,forgotEmail]);
 useEffect(()=>{if(auth.status==='signedIn'&&authPrompt){setAuthPrompt(false);navigate('bookshelf');}},[auth.status]);
 const openProfile=()=>{if(auth.status==='signedOut'){setAuthPrompt(true);return;}navigate('bookshelf');};
 if(!ready)return <div className="loading"><span className="wordmark">throit</span></div>;
 return <div className={`app-shell ${screen==='editor'?'is-editor':screen==='feed'?'is-feed':''}`}><header className="site-header"><button className="wordmark" aria-label={t('throit 피드 홈')} onClick={()=>navigate('feed')}>throit</button><div className="header-right">{screen==='feed'&&<button className="icon-btn search-trigger" aria-label={t('검색 열기')} onClick={()=>navigate('search')}><SearchIcon size={23}/></button>}</div></header>{error&&<div className="storage-error" role="alert">{error}<button onClick={retry}>{t('다시 저장')}</button></div>}{unsent&&<div className="storage-error" role="alert">{t('서버에 반영하지 못한 필렛이 있어요.')}<button disabled={resending} onClick={()=>void resend(true)}>{t('다시 시도')}</button></div>}<main>{locked&&isPrivate(screen)?null:screen==='feed'?<Feed/>:screen==='search'?<Search onBack={()=>navigate('feed')}/>:screen==='settings'?<Settings key={forgotEmail??'settings'} forgotEmail={forgotEmail} onBack={()=>{if(forgotEmail!==undefined&&auth.status!=='signedIn'){navigate('feed');setAuthPrompt(true);return;}setForgotEmail(undefined);navigate('bookshelf');}}/>:screen==='bookshelf'?<Bookshelf onSettings={()=>navigate('settings')} onEdit={(p,fresh)=>{setEditing(p);setIsNew(!!fresh);navigate('editor');}}/>:editing?<Editor initial={editing} onExit={()=>navigate('bookshelf')} onCancel={isNew?()=>{discardDraft(editing.id);navigate('bookshelf');}:undefined}/>:null}</main>{screen!=='editor'&&<nav className="bottom-nav" aria-label={t('하단 메뉴')}><button className={screen==='feed'||screen==='search'?'active':''} aria-current={screen==='feed'?'page':undefined} onClick={()=>navigate('feed')} aria-label={t('피드')} title={t('피드')}><Home size={26}/></button><button className={screen==='bookshelf'||screen==='settings'?'active':''} aria-current={screen==='bookshelf'?'page':undefined} onClick={openProfile} aria-label={t('책장')} title={t('책장')}><UserRound size={27}/></button></nav>}{((authPrompt&&auth.status==='signedOut')||(auth.prompt&&auth.status!=='signedIn'))&&<Modal title={t('로그인 또는 회원가입')} onClose={()=>{closeLoginPrompt();setAuthPrompt(false);}}><AccountSection onForgot={email=>{setAuthPrompt(false);closeLoginPrompt();setForgotEmail(email);navigate('settings');}}/></Modal>}<PasswordRecoveryModal/><AccountSetup/>{subscribePrompt&&auth.status==='signedIn'&&<SubscribeModal limited={subscribePrompt==='open'?undefined:subscribePrompt} onClose={closeSubscribe}/>}{notice&&<div className="toast" role="status">{notice}</div>}</div>;
}
export default function App(){return <StoreProvider><AppShell/></StoreProvider>;}
