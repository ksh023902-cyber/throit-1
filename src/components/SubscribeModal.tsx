import { t } from '../lib/i18n';
import { Cloud, Heart, MonitorSmartphone } from 'lucide-react';
import { Modal } from './Modal';
import { useStore } from '../lib/store';

/** 구독하면 늘어나는 기능을 짧게 보여주고 구독하기·다음에 하기를 고르게 해요. 결제는 아직 연결 전이에요. */
export function SubscribeModal({ onClose }: { onClose: () => void }) {
  const { notify } = useStore();
  const subscribe = () => { notify(t('결제는 준비 중이에요.')); onClose(); };
  return <Modal title={t('throit 구독')} onClose={onClose} hideTitle>
    <p className="sub-price"><strong>{t('월 4,900원')}</strong></p>
    <ul className="sub-perks">
      <li><MonitorSmartphone size={20} /><span>{t('컴퓨터·아이패드·휴대폰 자동 동기화')}</span></li>
      <li><Cloud size={20} /><span>{t('필렛을 서버에 안전하게 보관')}</span></li>
      <li><Heart size={20} /><span>{t('좋아요·댓글')}</span></li>
    </ul>
    <div className="sub-actions">
      <button type="button" className="sub-primary" onClick={subscribe}>{t('구독하기')}</button>
      <button type="button" className="sub-later" onClick={onClose}>{t('다음에 하기')}</button>
    </div>
  </Modal>;
}
