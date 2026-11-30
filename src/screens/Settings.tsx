import { ChevronLeft, Check } from 'lucide-react';
import { getLang, languages, setLang, t } from '../lib/i18n';

/** 설정: 앱에 보이는 글의 언어를 한국어·영어 중에서 골라요. 고른 언어는 이 기기에 기억해요. */
export function Settings({ onBack }: { onBack: () => void }) {
  const lang = getLang();
  return <section className="content-screen settings-screen">
    <div className="sp-top"><button className="icon-btn" aria-label={t('뒤로')} title={t('뒤로')} onClick={onBack}><ChevronLeft size={22} /></button><h1>{t('설정')}</h1><span /></div>
    <fieldset className="settings-group">
      <legend>{t('언어')}</legend>
      <p className="quiet">{t('앱에 보이는 글의 언어를 골라요. 이 기기에만 저장돼요.')}</p>
      <div className="settings-options" role="radiogroup" aria-label={t('언어')}>
        {languages.map(l => <button key={l.id} type="button" role="radio" lang={l.id} aria-checked={lang === l.id} className={lang === l.id ? 'active' : ''} onClick={() => setLang(l.id)}><span>{l.label}</span>{lang === l.id && <Check size={18} />}</button>)}
      </div>
    </fieldset>
  </section>;
}
