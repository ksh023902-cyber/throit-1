import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { authErrorMessage, regionMissing, saveRegion, signOutAccount, useAuth } from '../lib/auth';
import { DEFAULT_HANDLE, HANDLE_MAX, HANDLE_PATTERN, randomHandles } from '../lib/handles';
import { getLang, t } from '../lib/i18n';
import { defaultBio } from '../lib/initialData';
import { hasBlockedText } from '../lib/moderation';
import { guessRegion } from '../lib/region';
import { freeHandles, handleTaken, serverProfile, type SocialAuthor } from '../lib/social';
import { useStore } from '../lib/store';
import { StorageNotice } from '../screens/Settings';
import { AvatarInput } from './AvatarInput';
import { Modal } from './Modal';
import { SignupFields } from './SignupFields';

type ProfileAsk = { uid: string; ask: boolean; server?: SocialAuthor };
/**
 * 가입한 뒤 한 번 뜨는 창. 가입 방법이 아니라 계정에 무엇이 없는지를 보고 띄워요.
 * 구글·애플 계정에 언어·국가가 없으면 약관 동의와 함께 받고, 아이디를 정한 적이 없으면 사진과 아이디를 받아요.
 */
export function AccountSetup() {
  const { user, status } = useAuth(), { data, ready, account, adoptProfile } = useStore();
  const uid = status === 'signedIn' && ready && user?.uid === account ? account : '';
  const needsRegion = !!uid && !!user?.needsRegion, needsProfile = !!uid && data.profile.handle === DEFAULT_HANDLE;
  const [region, setRegion] = useState<{ uid: string; ask: boolean } | null>(null), [profile, setProfile] = useState<ProfileAsk | null>(null);
  useEffect(() => {
    if (!needsRegion) return;
    let live = true;
    void regionMissing().then(ask => { if (live) setRegion({ uid, ask }); });
    return () => { live = false; };
  }, [uid, needsRegion]);
  useEffect(() => {
    if (!needsProfile) return;
    let live = true;
    // 다른 기기에서 이미 정한 프로필이 있으면 묻지 않고 그대로 가져와요. 확인하지 못하면 다음에 물어봐요.
    void serverProfile(uid).then(server => {
      if (!live) return;
      if (server?.handle && server.handle !== DEFAULT_HANDLE) adoptProfile(server);
      else setProfile({ uid, ask: true, server });
    }).catch(() => { if (live) setProfile({ uid, ask: false }); });
    return () => { live = false; };
  }, [uid, needsProfile]);
  if ((needsRegion && region?.uid !== uid) || (needsProfile && profile?.uid !== uid)) return null;
  const askRegion = needsRegion && !!region?.ask, askProfile = needsProfile && !!profile?.ask;
  return askRegion || askProfile ? <SetupForm key={uid} uid={uid} askRegion={askRegion} askProfile={askProfile} server={profile?.server} /> : <StorageNotice />;
}

function SetupForm({ uid, askRegion, askProfile, server }: { uid: string; askRegion: boolean; askProfile: boolean; server?: SocialAuthor }) {
  const { data, updateProfile } = useStore();
  const [agreed, setAgreed] = useState(false), [region, setRegion] = useState(guessRegion);
  const [photo, setPhoto] = useState(data.profile.photo || server?.photo), [ideas, setIdeas] = useState(() => randomHandles(4, getLang())), [handle, setHandle] = useState(ideas[0]);
  const [busy, setBusy] = useState(false), [photoBusy, setPhotoBusy] = useState(false), [error, setError] = useState('');
  const reroll = () => { const next = randomHandles(4, getLang()); setIdeas(next); setHandle(next[0]); setError(''); };
  const randomFree = async () => (await freeHandles(uid, randomHandles(4, getLang())))[0];
  /** 비워 두면 무작위 아이디. 문제가 있으면 오류 문구를 던져요. */
  const finalHandle = async () => {
    const typed = handle.trim().replace(/^@/, '');
    if (!typed) return randomFree();
    if (!new RegExp(`^${HANDLE_PATTERN}$`).test(typed)) throw t('한글, 영문, 숫자, 마침표와 밑줄을 사용할 수 있어요.');
    if (hasBlockedText(typed)) throw t('쓸 수 없는 표현이 있어요.');
    if (typed.toLowerCase() === DEFAULT_HANDLE || await handleTaken(uid, typed)) throw t('이미 쓰고 있는 아이디예요.');
    return typed;
  };
  const save = async (skip = false) => {
    if (busy || photoBusy) return;
    setError(''); setBusy(true);
    try {
      const id = !askProfile ? '' : skip ? await randomFree() : await finalHandle();
      if (askRegion) await saveRegion(region);
      if (askProfile) updateProfile({ ...data.profile, handle: id, photo: skip ? data.profile.photo || server?.photo : photo, bio: data.profile.bio === defaultBio && server?.bio ? server.bio : data.profile.bio });
    } catch (e) { setError(typeof e === 'string' ? e : authErrorMessage(e, 'google')); }
    finally { setBusy(false); }
  };
  const logout = async () => { setError(''); setBusy(true); try { await signOutAccount(); } catch { setError(t('로그아웃하지 못했어요. 다시 시도해주세요.')); setBusy(false); } };
  return <Modal title={askProfile ? t('프로필') : t('언어와 국가')} required={askRegion} onClose={askRegion ? undefined : () => void save(true)}>
    <form className="account-setup" noValidate onSubmit={e => { e.preventDefault(); if (!askRegion || agreed) void save(); }}>
      {askProfile && <>
        <AvatarInput photo={photo} onPhoto={setPhoto} onBusy={setPhotoBusy} />
        <label className="field">{t('아이디')}<input aria-label={t('프로필 아이디')} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={HANDLE_MAX} value={handle} onChange={e => { setHandle(e.target.value); setError(''); }} /></label>
        <div className="handle-ideas">
          {ideas.map(x => <button key={x} type="button" aria-pressed={handle === x} onClick={() => { setHandle(x); setError(''); }}>{x}</button>)}
          <button type="button" className="handle-reroll" aria-label={t('아이디 새로 뽑기')} title={t('아이디 새로 뽑기')} onClick={reroll}><RefreshCw size={16} /></button>
        </div>
      </>}
      {askRegion && <SignupFields agreed={agreed} onAgree={setAgreed} region={region} onRegion={setRegion} disabled={busy} />}
      {error && <p className="account-error" role="alert">{error}</p>}
      <div className="account-confirm">
        {askRegion && <button type="button" className="secondary" disabled={busy} onClick={() => void logout()}>{t('로그아웃')}</button>}
        <button type="submit" className="danger-fill storage-ok" disabled={busy || photoBusy || (askRegion && !agreed)}>{t('확인')}</button>
      </div>
    </form>
  </Modal>;
}
