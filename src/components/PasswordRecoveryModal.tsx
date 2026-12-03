import { useState, type FormEvent } from 'react';
import { t } from '../lib/i18n';
import { authErrorMessage, closeRecovery, updatePassword, useAuth } from '../lib/auth';
import { useStore } from '../lib/store';
import { Modal } from './Modal';

/** 비밀번호 재설정 메일의 링크로 들어오면 새 비밀번호를 정하는 창을 띄워요. */
export function PasswordRecoveryModal() {
  const { recovery } = useAuth();
  const { notify } = useStore();
  const [password, setPassword] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  if (!recovery) return null;
  const save = async (e: FormEvent) => {
    e.preventDefault(); setError('');
    if (password.length < 8) { setError(t('비밀번호는 8자 이상이어야 해요.')); return; }
    setBusy(true);
    try { await updatePassword(password); notify(t('비밀번호를 바꿨어요.')); }
    catch (err) { setError(authErrorMessage(err, 'email')); }
    finally { setBusy(false); }
  };
  return <Modal title={t('새 비밀번호 정하기')} onClose={closeRecovery}>
    <form noValidate onSubmit={save}>
      <label className="field"><span>{t('새 비밀번호')}</span><input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} placeholder={t('8자 이상')} /></label>
      {error && <p className="account-error" role="alert">{error}</p>}
      <button type="submit" className="primary full" disabled={busy}>{busy ? t('저장 중…') : t('비밀번호 바꾸기')}</button>
    </form>
  </Modal>;
}
