/** 올릴 수 없는 표현: 욕설, 혐오, 위협, 성적 권유. 서버(supabase/moderation.sql)에도 같은 목록이 있고, 한쪽만 바뀌면 npm test가 알려줘요. */
import type { DiaryPage } from '../types';

// 멀쩡한 낱말('다시 발견', '시발점', '감염병 신고')이 걸리지 않게 앞뒤 글자를 함께 봐요. JS와 Postgres가 똑같이 읽는 문법만 써요.
export const BLOCKED_PATTERNS = [
  String.raw`씨[^가-힣a-z\s]{0,3}[발팔](?!라)`,
  String.raw`(^|[^가-힣])시[^가-힣a-z\s]{0,3}발(?!점|역|택시|지|하|되|표)`,
  String.raw`(^|[^가-힣]|개)병[^가-힣a-z\s]{0,3}신(?!고|속|체)`,
  String.raw`지[^가-힣a-z\s]{0,3}랄`,
  String.raw`개[^가-힣a-z\s]{0,3}새[^가-힣a-z\s]{0,3}끼`,
  String.raw`좆`,
  String.raw`씹(새|년|놈|창)`,
  String.raw`미친년`,
  String.raw`느금마`,
  String.raw`니애미`,
  String.raw`(^|[^가-힣])(창녀|야동|섹파)`,
  String.raw`조건만남`,
  String.raw`[ㅅㅆ]ㅂ`,
  String.raw`ㅂㅅ`,
  String.raw`ㅄ`,
  String.raw`짱깨`,
  String.raw`쪽바리`,
  String.raw`깜둥이`,
  String.raw`김치녀`,
  String.raw`한남충`,
  String.raw`맘충`,
  String.raw`틀딱`,
  String.raw`자살해라`,
  String.raw`죽여\s?버(린다|릴)`,
  String.raw`나가\s?(죽어|뒤져)라`,
  String.raw`(^|[^a-z0-9])(mother)?f[u*@v]c?k(s|ed|er|ers|ing|in|you|off|face)?([^a-z0-9]|$)`,
  String.raw`(^|[^a-z0-9])n[i1]gg(er|a)s?([^a-z0-9]|$)`,
  String.raw`(^|[^a-z0-9])(faggot|cunt|kike|retard|whore|slut|bitch)(s|es)?([^a-z0-9]|$)`,
  String.raw`(^|[^a-z0-9])(kys|kill\s+(yourself|urself))([^a-z0-9]|$)`,
  String.raw`(^|[^a-z0-9])(pornhub|child\s?porn)([^a-z0-9]|$)`,
];
// NFKC로 전각 글자와 한글 자모를 한 모양으로 맞춰요. 목록도 똑같이 맞춰야 자모가 걸려요.
const blocked = new RegExp(BLOCKED_PATTERNS.map(p => `(${p})`).join('|').normalize('NFKC'));
export const hasBlockedText = (...texts: (string | undefined)[]) => blocked.test(texts.filter(Boolean).join('\n').replace(/[\u200B-\u200D\u2060\uFEFF]/g, '').normalize('NFKC').toLowerCase());
export const pageHasBlockedText = (p: Pick<DiaryPage, 'title' | 'body' | 'tags' | 'elements'>) => hasBlockedText(p.title, p.body, ...p.tags, ...p.elements.flatMap(e => [e.text, e.attachment?.text]));
/** 서버가 표현 때문에 거절했을 때. */
export const isBlockedError = (e: unknown) => /throit_blocked_text/.test((e as { message?: string })?.message || '');
