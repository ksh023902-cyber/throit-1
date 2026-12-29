import { t } from '../lib/i18n';
import { useState, type ChangeEvent } from 'react';
import { Camera, ChevronDown, ChevronUp, Eye, EyeOff } from 'lucide-react';
import { useStore } from '../lib/store';
import { storeMedia, useMedia } from '../lib/storage';
import { asSymbol } from '../lib/stickerLibrary';
import { hasBlockedText } from '../lib/moderation';
import { Modal } from './Modal';
import { PageCanvas } from './PageCanvas';

const move = (ids: string[], id: string, by: number) => { const i = ids.indexOf(id), j = i + by; if (i < 0 || j < 0 || j >= ids.length) return ids; const next = [...ids]; [next[i], next[j]] = [next[j], next[i]]; return next; };

/** 프로필 사진·아이디·소개를 고치고, withLayout이면 책장에 보일 필렛의 순서와 숨기기도 정해요. */
export function ProfileEditModal({ onClose, withLayout = false }: { onClose: () => void; withLayout?: boolean }) {
 const { data, updateProfile, saveShelf, notify } = useStore();
 const [handle, setHandle] = useState(data.profile.handle), [bio, setBio] = useState(data.profile.bio), [photo, setPhoto] = useState(data.profile.photo), [busy, setBusy] = useState(false);
 const [pageOrder, setPageOrder] = useState(() => data.drafts.map(p => p.id));
 const [hidden, setHidden] = useState(() => (data.hiddenIds || []).filter(id => data.drafts.some(p => p.id === id)));
 const draftAvatar = useMedia(photo);
 const upload = async (e: ChangeEvent<HTMLInputElement>) => { const input = e.target, f = input.files?.[0]; if (!f) return; setBusy(true); try { setPhoto(await storeMedia(f)); } catch (err) { notify((err as Error).message); } finally { setBusy(false); input.value = ''; } };
 const save = () => { if (hasBlockedText(handle, bio)) { notify(t('쓸 수 없는 표현이 있어요.')); return; } const profile = { ...data.profile, handle: handle.trim().replace(/^@/, ''), bio, photo }; if (withLayout) saveShelf(profile, { pageOrder, hiddenPageIds: hidden }); else updateProfile(profile); onClose(); };
 return <Modal title={t('프로필 편집')} onClose={onClose}><form onSubmit={e => { e.preventDefault(); if (handle.trim()) save(); }}>
  <label className="avatar-upload">{draftAvatar ? <img src={draftAvatar} alt={t('프로필 사진 미리보기')} /> : <span>{asSymbol('✳')}</span>}<span className="camera-badge"><Camera size={16} /></span><input type="file" accept="image/*" aria-label={t('프로필 사진 변경')} onChange={e => void upload(e)} /></label>
  <label className="field">{t('아이디')}<input aria-label={t('프로필 아이디')} required pattern="[A-Za-z0-9_.가-힣]+" maxLength={24} value={handle} onChange={e => setHandle(e.target.value)} title={t('한글, 영문, 숫자, 마침표와 밑줄을 사용할 수 있어요.')} /></label>
  <label className="field">{t('한 줄 소개')}<input aria-label={t('한 줄 소개')} maxLength={70} value={bio} onChange={e => setBio(e.target.value)} /></label>
  {withLayout && <fieldset className="shelf-layout"><legend>{t('필렛 배치')} {pageOrder.length}</legend><p className="quiet">{t('위아래 화살표로 책장에 놓일 순서를 바꾸고, 눈 모양으로 숨겨요. 숨긴 필렛은 피드에도 보이지 않아요.')} {t('책장의 ‘위치 옮기기’에서는 필렛을 끌어서 옮길 수 있어요.')}</p>
   {pageOrder.length ? <ol className="layout-list">{pageOrder.filter(id => data.drafts.some(x => x.id === id)).map((id, i) => { const p = data.drafts.find(x => x.id === id)!, title = p.title || t('제목 없는 필렛'), off = hidden.includes(id); return <li key={id} className={off ? 'is-hidden' : ''}><span className="layout-page"><PageCanvas page={p} mini /></span><div className="layout-text"><strong>{title}</strong><span>{off ? t('숨김 · ') : ''}{data.published.some(s => s.id === id) ? t('게시함') : t('초안')}</span></div>
    <button type="button" className="icon-btn" aria-label={t('{title} 앞으로',{title})} disabled={i === 0} onClick={() => setPageOrder(move(pageOrder, id, -1))}><ChevronUp size={18} /></button>
    <button type="button" className="icon-btn" aria-label={t('{title} 뒤로',{title})} disabled={i === pageOrder.length - 1} onClick={() => setPageOrder(move(pageOrder, id, 1))}><ChevronDown size={18} /></button>
    <button type="button" className="icon-btn" aria-label={t(off ? '{title} 보이기' : '{title} 숨기기',{title})} aria-pressed={off} onClick={() => setHidden(off ? hidden.filter(x => x !== id) : [...hidden, id])}>{off ? <EyeOff size={18} /> : <Eye size={18} />}</button></li>; })}</ol>
    : <p className="quiet center layout-empty">{t('아직 쓴 필렛이 없어요.')}</p>}
  </fieldset>}
  <button className="primary full" disabled={busy || !handle.trim()}>{busy ? t('사진 저장 중…') : t('저장하기')}</button></form></Modal>;
}
