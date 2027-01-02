import { useEffect, useState } from 'react';
import { BadgeCheck, Cloud, MessageCircle, Sparkles } from 'lucide-react';
import { t } from '../lib/i18n';
import { PRIVACY_URL, TERMS_URL } from '../lib/legal';
import { getAuthState } from '../lib/auth';
import { APP_STORE_URL, listPrices, type PaidPlan } from '../lib/plans';
import { buyPlan, canPurchase, loadPrices, restorePlan } from '../lib/purchases';
import { useSubscription } from '../lib/subscription';
import { useStore } from '../lib/store';
import { Modal } from './Modal';

export const storeError = () => t('App Store에 연결하지 못했어요. 잠시 후 다시 시도해주세요.');

/** 베이직·프리미엄 중 하나를 골라 구독해요. 이름·기간·가격·혜택·복원·약관은 App Store 심사에 꼭 필요한 것만 있어요. */
export function SubscribeModal({ limited, onClose }: { limited?: 'comments' | 'posts'; onClose: () => void }) {
  const { notify } = useStore(); const { info } = useSubscription();
  const sell = canPurchase(), current = info?.plan;
  const [plan, setPlan] = useState<PaidPlan>('premium'), [prices, setPrices] = useState<Partial<Record<PaidPlan, string>>>({}), [asked, setAsked] = useState(!sell), [busy, setBusy] = useState(false);
  // 앱에서는 App Store의 현지 가격이 먼저예요. 답이 온 뒤에도 가격이 없을 때만 기본 가격을 보여줘요.
  const shown = (p: PaidPlan) => prices[p] || (asked ? listPrices[p] : '');
  useEffect(() => { if (!sell) return; let live = true; loadPrices().then(p => { if (!live) return; setPrices(p); if (!p.basic || !p.premium) notify(storeError()); }).catch(() => { if (live) notify(storeError()); }).finally(() => { if (live) setAsked(true); }); return () => { live = false; }; }, []);
  const run = async (job: () => Promise<'ok' | 'none' | 'cancelled' | 'other-account'>) => {
    setBusy(true);
    try {
      const r = await job();
      if (r === 'ok') { notify(t('구독했어요.')); onClose(); }
      else if (r === 'none') notify(t('복원할 구독이 없어요.'));
      else if (r === 'other-account') notify(t('다른 계정에서 쓰는 구독이에요.'));
    } catch { notify(storeError()); } finally { setBusy(false); }
  };
  const buy = () => run(() => buyPlan(plan, getAuthState().user!.uid));
  const quota = limited && info?.[limited];
  const perks = { basic: [[Sparkles, t('광고 제거')]], premium: [[Sparkles, t('광고 제거')], [MessageCircle, t('댓글·게시물 무제한')], [Cloud, t('서버 저장·기기 간 동기화')]] } as const;
  const names = { basic: t('베이직'), premium: t('프리미엄') };
  return <Modal title={t('throit 구독')} onClose={onClose} hideTitle>
    {quota && quota.limit !== null && <p className="sub-quota">{limited === 'comments' ? t('이번 달 댓글 {used}/{limit}', { used: quota.used, limit: quota.limit }) : t('이번 달 게시물 {used}/{limit}', { used: quota.used, limit: quota.limit })}</p>}
    <div className="sub-plans" role="radiogroup" aria-label={t('구독')}>
      {(['basic', 'premium'] as const).map(p => <button key={p} type="button" role="radio" aria-checked={plan === p} aria-label={names[p]} className={`sub-plan ${plan === p ? 'active' : ''}`} disabled={current === p} onClick={() => setPlan(p)}>
        <span className="sub-plan-name">{names[p]}{current === p && <BadgeCheck size={18} />}</span>
        {shown(p) && <strong className="sub-plan-price">{t('{price} / 월', { price: shown(p) })}</strong>}
        <span className="sub-perks">{perks[p].map(([Icon, text]) => <span key={text}><Icon size={18} />{text}</span>)}</span>
      </button>)}
    </div>
    <div className="sub-actions">
      {sell && <button type="button" className="sub-primary" disabled={busy || !prices[plan] || current === plan} onClick={() => void buy()}>{busy ? t('처리하는 중…') : t('구독하기')}</button>}
      {!sell && APP_STORE_URL && <a className="sub-primary" href={APP_STORE_URL} target="_blank" rel="noreferrer">App Store</a>}
    </div>
    <div className="sub-links">
      {sell && <button type="button" disabled={busy} onClick={() => void run(restorePlan)}>{t('구매 복원')}</button>}
      <a href={TERMS_URL} target="_blank" rel="noreferrer">{t('이용약관')}</a>
      <a href={PRIVACY_URL} target="_blank" rel="noreferrer">{t('개인정보처리방침')}</a>
    </div>
  </Modal>;
}
