import { useEffect, useState } from 'react';
import { authErrorMessage, regionMissing, saveRegion, signOutAccount, useAuth } from '../lib/auth';
import { t } from '../lib/i18n';
import { guessRegion } from '../lib/region';
import { Modal } from './Modal';
import { SignupFields } from './SignupFields';

/** 로그인 탭에서 구글·애플로 처음 가입하면 약관 동의와 언어·국가를 받아요. 로그인 방식이 아니라 계정에 값이 있는지를 보고 띄워요. */
export function RegionModal() {
  const { user, status } = useAuth();
  const uid = status === 'signedIn' && user?.needsRegion ? user.uid : '';
  const [askFor, setAskFor] = useState('');
  useEffect(() => {
    if (!uid) return;
    let live = true;
    void regionMissing().then(missing => { if (live && missing) setAskFor(uid); });
    return () => { live = false; };
  }, [uid]);
  return uid && askFor === uid ? <RegionForm key={uid} /> : null;
}

function RegionForm() {
  const [agreed, setAgreed] = useState(false), [region, setRegion] = useState(guessRegion);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const run = async (job: () => Promise<void>, message: (e: unknown) => string) => { setError(''); setBusy(true); try { await job(); } catch (e) { setError(message(e)); setBusy(false); } };
  return <Modal title={t('언어와 국가')} required>
    <SignupFields agreed={agreed} onAgree={setAgreed} region={region} onRegion={setRegion} disabled={busy} />
    {error && <p className="account-error" role="alert">{error}</p>}
    <div className="account-confirm">
      <button type="button" className="secondary" disabled={busy} onClick={() => run(signOutAccount, () => t('로그아웃하지 못했어요. 다시 시도해주세요.'))}>{t('로그아웃')}</button>
      <button type="button" className="danger-fill storage-ok" disabled={busy || !agreed} onClick={() => run(() => saveRegion(region), e => authErrorMessage(e, 'google'))}>{t('확인')}</button>
    </div>
  </Modal>;
}
