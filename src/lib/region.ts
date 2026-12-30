/** 가입할 때 받는 언어와 국가. 계정(user_metadata)에 저장하고, 나라별 안내와 언어별 인증 메일에 써요. */
import { getLang } from './i18n';

/** language: 'ko' 같은 언어 코드, country: 'KR' 같은 ISO 국가 코드(고르지 않았으면 빈 글) */
export type Region = { language: string; country: string };

export const signupLanguages: { id: string; label: string }[] = [
  { id: 'ko', label: '한국어' }, { id: 'en', label: 'English' }, { id: 'ja', label: '日本語' }, { id: 'zh-Hans', label: '简体中文' }, { id: 'zh-Hant', label: '繁體中文' },
  { id: 'es', label: 'Español' }, { id: 'fr', label: 'Français' }, { id: 'de', label: 'Deutsch' }, { id: 'it', label: 'Italiano' }, { id: 'pt', label: 'Português' }, { id: 'ru', label: 'Русский' },
  { id: 'id', label: 'Bahasa Indonesia' }, { id: 'vi', label: 'Tiếng Việt' }, { id: 'th', label: 'ไทย' }, { id: 'hi', label: 'हिन्दी' }, { id: 'ar', label: 'العربية' }, { id: 'tr', label: 'Türkçe' },
];
const codes = 'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');

/** 앱 언어로 쓴 나라 이름, 가나다(ABC) 순 */
export function countries(): { id: string; label: string }[] {
  const lang = getLang(), names = new Intl.DisplayNames([lang], { type: 'region' });
  return codes.map(id => ({ id, label: names.of(id) || id })).sort((a, b) => a.label.localeCompare(b.label, lang));
}
/** 기기 언어 설정으로 미리 골라 둬요. 한국어 기기에서 앱을 영어로 바꿔 쓰면 영어예요. */
export function guessRegion(): Region {
  let tag: Intl.Locale | null = null;
  try { tag = new Intl.Locale(navigator.language); } catch { /* 알 수 없으면 앱 언어만 써요 */ }
  const base = tag?.language === 'zh' ? `zh-${tag.maximize().script}` : tag?.language || '';
  const device = signupLanguages.some(l => l.id === base) ? base : 'en';
  // Chrome은 navigator.language가 'ko'처럼 나라 없이 올 때가 많아서, 같은 언어의 다음 설정('ko-KR')에서 나라를 찾아요.
  const country = [navigator.language, ...(navigator.languages || [])].map(l => { try { const x = new Intl.Locale(l); return x.language === tag?.language ? x.region : ''; } catch { return ''; } }).find(r => r && codes.includes(r)) || '';
  return { language: device === 'ko' ? getLang() : device, country };
}
