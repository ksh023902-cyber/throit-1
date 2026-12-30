import { useMemo } from 'react';
import { getLang, t } from '../lib/i18n';
import { PRIVACY_URL, TERMS_URL } from '../lib/legal';
import { countries, signupLanguages, type Region } from '../lib/region';

/** 가입할 때 받는 약관 동의와 언어·국가 칸. 회원가입 탭과 구글·애플 첫 로그인 뒤 창에서 같이 써요. */
export function SignupFields({ agreed, onAgree, region, onRegion, disabled }: { agreed: boolean; onAgree: (v: boolean) => void; region: Region; onRegion: (r: Region) => void; disabled?: boolean }) {
  const lang = getLang(), countryList = useMemo(countries, [lang]);
  return <>
    <label className="account-agree"><input type="checkbox" checked={agreed} onChange={e => onAgree(e.target.checked)} /><span><a href={TERMS_URL} target="_blank" rel="noreferrer">{t('이용약관')}</a> · <a href={PRIVACY_URL} target="_blank" rel="noreferrer">{t('개인정보처리방침')}</a> {t('동의')}</span></label>
    <div className="account-region">
      <label className="field"><span>{t('언어')}</span><select autoComplete="off" value={region.language} onChange={e => onRegion({ ...region, language: e.target.value })} disabled={disabled}>{signupLanguages.map(l => <option key={l.id} value={l.id} lang={l.id}>{l.label}</option>)}</select></label>
      <label className="field"><span>{t('국가')}</span><select autoComplete="country" value={region.country} onChange={e => onRegion({ ...region, country: e.target.value })} disabled={disabled}><option value="">{t('선택 안 함')}</option>{countryList.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
    </div>
  </>;
}
