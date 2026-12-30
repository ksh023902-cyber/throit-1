import { BadgeCheck, ChevronLeft, ChevronRight, Check, Cloud, ExternalLink, FileText, LogOut, Mail, ShieldCheck, Smartphone, Sparkles, UserRound } from 'lucide-react';
import { openSubscribe, subscriptionsOn, useSubscription } from '../lib/subscription';
import { canPurchase, manageSubscription } from '../lib/purchases';
import { APP_STORE_URL } from '../lib/plans';
import { CONTACT_EMAIL, PRIVACY_URL, TERMS_URL } from '../lib/legal';
import { storeError } from '../components/SubscribeModal';
import { useMemo, useState, type FormEvent } from 'react';
import { getLang, languages, setLang, t } from '../lib/i18n';
import { authErrorMessage, deleteAccount, resetPassword, signIn, signInEmail, signOutAccount, signUpEmail, useAuth, type AuthProviderId } from '../lib/auth';
import { countries, guessRegion, signupLanguages } from '../lib/region';
import { useStore } from '../lib/store';
import { Modal } from '../components/Modal';

const providerName: Record<AuthProviderId, string> = { google: 'Google', apple: 'Apple' };
const GoogleMark = () => <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>;
const AppleMark = () => <svg viewBox="0 0 384 512" width="17" height="17" aria-hidden="true"><path fill="currentColor" d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/></svg>;

/** 계정: 구글·애플 계정이나 이메일·비밀번호로 로그인하거나 새로 가입하고, 로그인한 뒤에는 로그아웃·탈퇴를 할 수 있어요. */
export function AccountSection({ onForgot, initialEmail = '' }: { onForgot: (email: string) => void; initialEmail?: string }) {
  const auth = useAuth();
  const { notify } = useStore();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [busy, setBusy] = useState<AuthProviderId | 'email' | 'out' | 'delete' | null>(null);
  const [email, setEmail] = useState(initialEmail), [password, setPassword] = useState(''), [info, setInfo] = useState('');
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [agreed, setAgreed] = useState(false), [region, setRegion] = useState(guessRegion);
  const lang = getLang(), countryList = useMemo(countries, [lang]);
  const off = auth.status === 'off';
  const needAgree = mode === 'signup' && !agreed;

  const start = async (p: AuthProviderId) => {
    setError(''); setInfo(''); setBusy(p);
    try {
      await signIn(p, mode, mode === 'signup' ? region : undefined); // 결과 알림은 App이 띄워요(다른 페이지로 갔다가 돌아와도 똑같이).
    } catch (e) { setError(authErrorMessage(e, p)); }
    finally { setBusy(null); }
  };
  const submitEmail = async (e: FormEvent) => {
    e.preventDefault(); setError(''); setInfo('');
    const address = email.trim();
    if (!address) { setError(t('먼저 이메일 주소를 적어주세요.')); return; }
    if (mode === 'signup' && password.length < 8) { setError(t('비밀번호는 8자 이상이어야 해요.')); return; }
    setBusy('email');
    try {
      if (mode === 'login') await signInEmail(address, password);
      else { const r = await signUpEmail(address, password, region); if (r.needsConfirm) setInfo(t('확인 메일을 {email}로 보냈어요. 메일의 링크를 누르면 가입이 끝나요.', { email: address })); }
      setPassword('');
    } catch (err) { setError(authErrorMessage(err, 'email')); }
    finally { setBusy(null); }
  };
  const out = async () => { setBusy('out'); try { await signOutAccount(); notify(t('로그아웃했어요.')); } catch { setError(t('로그아웃하지 못했어요. 다시 시도해주세요.')); } finally { setBusy(null); } };
  const remove = async () => { setBusy('delete'); setError(''); try { await deleteAccount(); setConfirmDelete(false); notify(t('탈퇴했어요. 그동안 고마웠어요.')); } catch (e) { setConfirmDelete(false); setError(authErrorMessage(e, auth.user?.provider || 'google')); } finally { setBusy(null); } };

  if (auth.status === 'signedIn' && auth.user) {
    const u = auth.user;
    return <fieldset className="settings-group account-group">
      <legend>{t('계정')}</legend>
      <div className="account-card">
        {u.photo ? <img className="account-photo" src={u.photo} alt={t('계정 사진')} referrerPolicy="no-referrer" /> : <span className="account-photo empty" aria-hidden="true"><UserRound size={22} /></span>}
        <div className="account-info"><strong>{u.name || u.email || t('이름 없는 계정')}</strong>{u.name && u.email && <span>{u.email}</span>}<span className="quiet">{u.provider === 'email' ? t('이메일로 로그인됨') : t('{provider}로 로그인됨', { provider: providerName[u.provider] })}</span></div>
      </div>
      {error && <p className="account-error" role="alert">{error}</p>}
      <div className="settings-options">
        <button type="button" onClick={out} disabled={!!busy}><span>{t('로그아웃')}</span><LogOut size={18} /></button>
        <button type="button" className="danger" onClick={() => setConfirmDelete(true)} disabled={!!busy}><span>{t('회원 탈퇴')}</span></button>
      </div>
      {confirmDelete && <Modal title={t('회원 탈퇴')} onClose={() => setConfirmDelete(false)}>
        <p className="quiet">{t('계정을 지우면 되돌릴 수 없어요. 이 기기에 저장된 필렛은 그대로 남아요.')}</p>
        <div className="account-confirm"><button type="button" className="secondary" onClick={() => setConfirmDelete(false)}>{t('취소')}</button><button type="button" className="danger-fill" onClick={remove} disabled={busy === 'delete'}>{busy === 'delete' ? t('탈퇴하는 중…') : t('탈퇴하기')}</button></div>
      </Modal>}
    </fieldset>;
  }

  return <fieldset className="settings-group account-group">
    <legend>{t('계정')}</legend>
    <div className="account-tabs" role="tablist" aria-label={t('계정')}>
      {(['login', 'signup'] as const).map(m => <button key={m} type="button" role="tab" aria-selected={mode === m} className={mode === m ? 'active' : ''} onClick={() => { setMode(m); setError(''); setInfo(''); }}>{m === 'login' ? t('로그인') : t('회원가입')}</button>)}
    </div>
    <div className="account-buttons" role="tabpanel" aria-label={mode === 'login' ? t('로그인') : t('회원가입')}>
      {mode === 'signup' && <label className="account-agree"><input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} /><span><a href={TERMS_URL} target="_blank" rel="noreferrer">{t('이용약관')}</a> · <a href={PRIVACY_URL} target="_blank" rel="noreferrer">{t('개인정보처리방침')}</a> {t('동의')}</span></label>}
      {mode === 'signup' && <div className="account-region">
        <label className="field"><span>{t('언어')}</span><select autoComplete="off" value={region.language} onChange={e => setRegion(r => ({ ...r, language: e.target.value }))} disabled={off}>{signupLanguages.map(l => <option key={l.id} value={l.id} lang={l.id}>{l.label}</option>)}</select></label>
        <label className="field"><span>{t('국가')}</span><select autoComplete="country" value={region.country} onChange={e => setRegion(r => ({ ...r, country: e.target.value }))} disabled={off}><option value="">{t('선택 안 함')}</option>{countryList.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
      </div>}
      {(['google', 'apple'] as const).map(p => <button key={p} type="button" className={`sso-btn ${p}`} disabled={off || auth.status === 'loading' || !!busy || needAgree} onClick={() => start(p)}>
        {p === 'google' ? <GoogleMark /> : <AppleMark />}
        <span>{busy === p ? t('로그인 중…') : mode === 'login' ? t('{provider}로 로그인', { provider: providerName[p] }) : t('{provider}로 가입하기', { provider: providerName[p] })}</span>
      </button>)}
      <div className="account-divider" aria-hidden="true"><span>{t('또는 이메일로')}</span></div>
      <form className="account-email" noValidate onSubmit={submitEmail} aria-label={mode === 'login' ? t('이메일로 로그인') : t('이메일로 가입하기')}>
        <label className="field"><span>{t('이메일')}</span><input type="email" required autoComplete="email" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} disabled={off} placeholder="you@example.com" /></label>
        <label className="field"><span>{t('비밀번호')}</span><input type="password" required minLength={mode === 'signup' ? 8 : undefined} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} disabled={off} placeholder={mode === 'signup' ? t('8자 이상') : ''} /></label>
        <button type="submit" className="primary full" disabled={off || auth.status === 'loading' || !!busy || needAgree}>{busy === 'email' ? (mode === 'login' ? t('로그인 중…') : t('가입하는 중…')) : mode === 'login' ? t('이메일로 로그인') : t('이메일로 가입하기')}</button>
        {mode === 'login' && <button type="button" className="text-button account-forgot" onClick={() => onForgot(email.trim())} disabled={off || !!busy}>{t('비밀번호를 잊으셨나요?')}</button>}
      </form>
    </div>
    {info && <p className="account-info-msg" aria-live="polite">{info}</p>}
    {error && <p className="account-error" role="alert">{error}</p>}
  </fieldset>;
}

/** 비밀번호 찾기: 가입한 이메일을 적으면 비밀번호를 다시 정하는 메일을 보내요. 메일의 링크로 들어오면 새 비밀번호 창이 떠요. */
function ForgotPassword({ initialEmail, onBack }: { initialEmail: string; onBack: () => void }) {
  const [email, setEmail] = useState(initialEmail), [busy, setBusy] = useState(false), [error, setError] = useState(''), [sent, setSent] = useState('');
  const send = async (e: FormEvent) => {
    e.preventDefault(); setError(''); setSent('');
    const address = email.trim();
    if (!address) { setError(t('먼저 이메일 주소를 적어주세요.')); return; }
    setBusy(true);
    try { await resetPassword(address); setSent(address); }
    catch (err) { setError(authErrorMessage(err, 'email')); }
    finally { setBusy(false); }
  };
  return <section className="content-screen settings-screen forgot-screen">
    <div className="sp-top"><button className="icon-btn" aria-label={t('뒤로')} title={t('뒤로')} onClick={onBack}><ChevronLeft size={22} /></button><h1>{t('비밀번호 찾기')}</h1><span /></div>
    <form className="account-email" noValidate onSubmit={send} aria-label={t('비밀번호 찾기')}>
      <label className="field"><span>{t('이메일')}</span><input type="email" required autoComplete="email" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoFocus /></label>
      <button type="submit" className="primary full" disabled={busy}>{busy ? t('보내는 중…') : sent ? t('메일 다시 보내기') : t('재설정 메일 보내기')}</button>
    </form>
    {sent && <p className="account-info-msg" aria-live="polite">{t('비밀번호를 다시 정하는 메일을 {email}로 보냈어요.', { email: sent })}</p>}
    {error && <p className="account-error" role="alert">{error}</p>}
    <button type="button" className="text-button account-forgot forgot-back" onClick={onBack}>{t('로그인으로 돌아가기')}</button>
  </section>;
}

/** 설정: 계정(구글·애플·이메일 로그인·회원가입)과 앱에 보이는 글의 언어를 정해요. 고른 언어는 이 기기에 기억해요. */
export function Settings({ onBack, forgotEmail }: { onBack: () => void; forgotEmail?: string }) {
  const lang = getLang();
  // 비밀번호 찾기 화면으로 갔다가 돌아와도 적어 둔 이메일은 그대로 둬요.
  const [forgot, setForgot] = useState(forgotEmail !== undefined), [email, setEmail] = useState(forgotEmail || '');
  if (forgot) return <ForgotPassword initialEmail={email} onBack={() => { if (forgotEmail !== undefined) { onBack(); return; } setForgot(false); window.scrollTo(0, 0); }} />;
  return <section className="content-screen settings-screen">
    <div className="sp-top"><button className="icon-btn" aria-label={t('뒤로')} title={t('뒤로')} onClick={onBack}><ChevronLeft size={22} /></button><h1>{t('설정')}</h1><span /></div>
    <AccountSection initialEmail={email} onForgot={e => { setEmail(e); setForgot(true); window.scrollTo(0, 0); }} />
    <SubscriptionRow />
    <StorageStatus />
    <fieldset className="settings-group">
      <legend>{t('언어')}</legend>
      <p className="quiet">{t('앱에 보이는 글의 언어를 골라요. 이 기기에만 저장돼요.')}</p>
      <div className="settings-options" role="radiogroup" aria-label={t('언어')}>
        {languages.map(l => <button key={l.id} type="button" role="radio" lang={l.id} aria-checked={lang === l.id} className={lang === l.id ? 'active' : ''} onClick={() => setLang(l.id)}><span>{l.label}</span>{lang === l.id && <Check size={18} />}</button>)}
      </div>
    </fieldset>
    <fieldset className="settings-group">
      <legend>{t('정보')}</legend>
      <div className="settings-options settings-links">
        <a href={TERMS_URL} target="_blank" rel="noreferrer"><span className="sub-row-label"><FileText size={18} />{t('이용약관')}</span><ExternalLink size={16} /></a>
        <a href={PRIVACY_URL} target="_blank" rel="noreferrer"><span className="sub-row-label"><ShieldCheck size={18} />{t('개인정보처리방침')}</span><ExternalLink size={16} /></a>
        <a href={`mailto:${CONTACT_EMAIL}`}><span className="sub-row-label"><Mail size={18} />{t('문의하기')}</span><ExternalLink size={16} /></a>
      </div>
    </fieldset>
  </section>;
}

/** 필렛이 어디에 저장되는지: 무료는 이 기기에만, 구독자는 서버에 보관하고 모든 기기에 동기화. */
export function StorageStatus() {
  const { account, storageMode } = useStore();
  if (!account || storageMode === 'checking') return null;
  const cloud = storageMode === 'cloud';
  return <fieldset className="settings-group">
    <legend>{t('저장')}</legend>
    <div className={`storage-status ${cloud ? 'cloud' : 'device'}`} role="status">
      {cloud ? <Cloud size={20} /> : <Smartphone size={20} />}
      <div><strong>{cloud ? t('모든 기기에 동기화돼요') : t('이 기기에만 저장돼요')}</strong>{!cloud && <span>{t('기기를 바꾸거나 브라우저 데이터를 지우면 필렛이 사라질 수 있어요.')}</span>}</div>
    </div>
  </fieldset>;
}

/** 로그인한 뒤 저장 방식을 한 번 꼭 확인하게 해요(무료 → 구독처럼 방식이 바뀌면 다시). */
export function StorageNotice() {
  const { account, storageMode, ready } = useStore();
  const key = `throit-storage-notice:${account}`;
  const [seen, setSeen] = useState<string | null>(() => { try { return localStorage.getItem(key); } catch { return null; } });
  const [shownFor, setShownFor] = useState(key);
  if (shownFor !== key) { setShownFor(key); try { setSeen(localStorage.getItem(key)); } catch { setSeen(null); } }
  if (!ready || !account || storageMode === 'checking' || seen === storageMode) return null;
  const ok = () => { try { localStorage.setItem(key, storageMode); } catch { /* 다음에 다시 보여요 */ } setSeen(storageMode); };
  const cloud = storageMode === 'cloud';
  return <Modal title={t('필렛 저장 위치')} onClose={ok}>
    <div className={`storage-status ${cloud ? 'cloud' : 'device'}`}>
      {cloud ? <Cloud size={20} /> : <Smartphone size={20} />}
      <div><strong>{cloud ? t('모든 기기에 동기화돼요') : t('이 기기에만 저장돼요')}</strong><span>{cloud ? t('필렛이 서버에 보관되고, 로그인한 컴퓨터·태블릿·휴대폰에서 똑같이 보여요.') : t('기기를 바꾸거나 브라우저 데이터를 지우면 필렛이 사라질 수 있어요.')}</span></div>
    </div>
    <div className="account-confirm"><button type="button" className="danger-fill storage-ok" onClick={ok}>{t('확인')}</button></div>
  </Modal>;
}

/** 구독: 무료·베이직이면 구독 창을 열고, 구독 중이면 애플의 구독 관리로 가요. 결제할 수 없는 웹에서는 상태만 보여요. */
function SubscriptionRow() {
  const { info } = useSubscription(); const { notify } = useStore();
  if (!subscriptionsOn() || !info) return null;
  const paid = info.plan !== 'free', sell = info.plan !== 'premium' && (canPurchase() || !!APP_STORE_URL);
  if (!paid && !sell) return null;
  return <fieldset className="settings-group">
    <legend>{t('구독')}</legend>
    <div className="settings-options">
      {paid && <button type="button" disabled className="sub-row on"><span className="sub-row-label"><BadgeCheck size={18} />{info.plan === 'premium' ? t('프리미엄') : t('베이직')}</span></button>}
      {sell && <button type="button" className="sub-row" onClick={() => openSubscribe()}><span className="sub-row-label"><Sparkles size={18} />{paid ? t('프리미엄으로 바꾸기') : t('구독하기')}</span><ChevronRight size={18} /></button>}
      {paid && canPurchase() && <button type="button" className="sub-row" onClick={() => { void manageSubscription().catch(() => notify(storeError())); }}><span className="sub-row-label">{t('구독 관리')}</span><ExternalLink size={16} /></button>}
    </div>
  </fieldset>;
}
