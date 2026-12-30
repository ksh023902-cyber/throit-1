import { useState, type ChangeEvent } from 'react';
import { Camera } from 'lucide-react';
import { t } from '../lib/i18n';
import { asSymbol } from '../lib/stickerLibrary';
import { storeMedia, useMedia } from '../lib/storage';
import { useStore } from '../lib/store';

/** 프로필 사진 고르기. 고르지 않으면 기본 그림이에요. */
export function AvatarInput({ photo, onPhoto, onBusy }: { photo?: string; onPhoto: (id: string) => void; onBusy: (busy: boolean) => void }) {
  const { notify } = useStore(), url = useMedia(photo), [busy, setBusy] = useState(false);
  const upload = async (e: ChangeEvent<HTMLInputElement>) => { const input = e.target, f = input.files?.[0]; if (!f) return; setBusy(true); onBusy(true); try { onPhoto(await storeMedia(f)); } catch (err) { notify((err as Error).message); } finally { setBusy(false); onBusy(false); input.value = ''; } };
  return <label className="avatar-upload">{url ? <img src={url} alt={t('프로필 사진 미리보기')} /> : <span>{asSymbol('✳')}</span>}<span className="camera-badge"><Camera size={16} /></span><input type="file" accept="image/*" aria-label={t('프로필 사진 변경')} disabled={busy} onChange={e => void upload(e)} /></label>;
}
