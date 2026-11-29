import { useState, type ChangeEvent } from 'react';
import { Camera, ChevronDown, ChevronUp, Eye, EyeOff } from 'lucide-react';
import { useStore } from '../lib/store';
import { storeMedia, useMedia } from '../lib/storage';
import { Modal } from './Modal';
import { PageCanvas } from './PageCanvas';

const move = (ids: string[], id: string, by: number) => { const i = ids.indexOf(id), j = i + by; if (i < 0 || j < 0 || j >= ids.length) return ids; const next = [...ids]; [next[i], next[j]] = [next[j], next[i]]; return next; };
const toggle = (ids: string[], id: string) => ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id];

/** 프로필 사진·아이디·소개를 고치고, withLayout이면 책장의 책과 필렛 순서·숨기기도 정해요. */
export function ProfileEditModal({ onClose, withLayout = false }: { onClose: () => void; withLayout?: boolean }) {
 const { data, updateProfile, saveShelf, notify } = useStore();
 const [handle, setHandle] = useState(data.profile.handle), [bio, setBio] = useState(data.profile.bio), [photo, setPhoto] = useState(data.profile.photo), [busy, setBusy] = useState(false);
 const [diaryOrder, setDiaryOrder] = useState(() => data.diaries.map(d => d.id)), [pageOrder, setPageOrder] = useState(() => data.drafts.map(p => p.id));
 const [hiddenDiaries, setHiddenDiaries] = useState(() => data.hiddenDiaryIds || []), [hiddenPages, setHiddenPages] = useState(() => (data.hiddenIds || []).filter(id => data.drafts.some(p => p.id === id)));
 const [section, setSection] = useState<'books' | 'pages'>('books');
 const draftAvatar = useMedia(photo);
 const upload = async (e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; if (!f) return; setBusy(true); try { setPhoto(await storeMedia(f)); } catch (err) { notify((err as Error).message); } finally { setBusy(false); } };
 const save = () => { const profile = { ...data.profile, handle: handle.trim().replace(/^@/, ''), bio, photo }; if (withLayout) saveShelf(profile, { diaryOrder, pageOrder, hiddenDiaryIds: hiddenDiaries, hiddenPageIds: hiddenPages }); else updateProfile(profile); onClose(); };
 const diaryTitle = (id: string) => data.diaries.find(d => d.id === id)?.title || '';
 const rows = section === 'books'
  ? diaryOrder.map(id => { const d = data.diaries.find(x => x.id === id)!; return { id, title: d.title, meta: `필렛 ${data.drafts.filter(p => p.diaryId === id).length}장`, hidden: hiddenDiaries.includes(id), thumb: <span className={`layout-cover book-cover ${d.cover}`}>{d.title.slice(0, 1)}</span> }; })
  : pageOrder.map(id => { const p = data.drafts.find(x => x.id === id)!; return { id, title: p.title || '제목 없는 필렛', meta: diaryTitle(p.diaryId) + (hiddenDiaries.includes(p.diaryId) ? ' · 숨긴 책' : ''), hidden: hiddenPages.includes(id), thumb: <span className="layout-page"><PageCanvas page={p} mini /></span> }; });
 const order = section === 'books' ? diaryOrder : pageOrder, setOrder = section === 'books' ? setDiaryOrder : setPageOrder;
 return <Modal title="프로필 편집" onClose={onClose}><form onSubmit={e => { e.preventDefault(); if (handle.trim()) save(); }}>
  <label className="avatar-upload">{draftAvatar ? <img src={draftAvatar} alt="프로필 사진 미리보기" /> : <span>✳</span>}<span className="camera-badge"><Camera size={16} /></span><input type="file" accept="image/*" aria-label="프로필 사진 변경" onChange={e => void upload(e)} /></label>
  <label className="field">아이디<input aria-label="프로필 아이디" required pattern="[A-Za-z0-9_.가-힣]+" maxLength={24} value={handle} onChange={e => setHandle(e.target.value)} title="한글, 영문, 숫자, 마침표와 밑줄을 사용할 수 있어요." /></label>
  <label className="field">한 줄 소개<input aria-label="한 줄 소개" maxLength={70} value={bio} onChange={e => setBio(e.target.value)} /></label>
  {withLayout && <fieldset className="shelf-layout"><legend>책장 배치</legend><p className="quiet">위아래 화살표로 순서를 바꾸고, 눈 모양으로 책장에서 숨겨요. 숨긴 필렛은 피드에도 보이지 않아요.</p>
   <div className="segmented" role="tablist" aria-label="배치할 항목"><button type="button" role="tab" aria-selected={section === 'books'} className={section === 'books' ? 'active' : ''} onClick={() => setSection('books')}>책 {diaryOrder.length}</button><button type="button" role="tab" aria-selected={section === 'pages'} className={section === 'pages' ? 'active' : ''} onClick={() => setSection('pages')}>필렛 {pageOrder.length}</button></div>
   {rows.length ? <ol className="layout-list">{rows.map((r, i) => <li key={r.id} className={r.hidden ? 'is-hidden' : ''}>{r.thumb}<div className="layout-text"><strong>{r.title}</strong><span>{r.hidden ? '숨김 · ' : ''}{r.meta}</span></div>
    <button type="button" className="icon-btn" aria-label={`${r.title} 앞으로`} disabled={i === 0} onClick={() => setOrder(move(order, r.id, -1))}><ChevronUp size={18} /></button>
    <button type="button" className="icon-btn" aria-label={`${r.title} 뒤로`} disabled={i === rows.length - 1} onClick={() => setOrder(move(order, r.id, 1))}><ChevronDown size={18} /></button>
    <button type="button" className="icon-btn" aria-label={`${r.title} ${r.hidden ? '보이기' : '숨기기'}`} aria-pressed={r.hidden} onClick={() => section === 'books' ? setHiddenDiaries(toggle(hiddenDiaries, r.id)) : setHiddenPages(toggle(hiddenPages, r.id))}>{r.hidden ? <EyeOff size={18} /> : <Eye size={18} />}</button></li>)}</ol>
    : <p className="quiet center layout-empty">{section === 'books' ? '아직 책이 없어요.' : '아직 쓴 필렛이 없어요.'}</p>}
  </fieldset>}
  <button className="primary full" disabled={busy || !handle.trim()}>{busy ? '사진 저장 중…' : '저장하기'}</button></form></Modal>;
}
