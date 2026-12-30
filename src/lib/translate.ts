/** 다른 나라 사람이 쓴 필렛과 댓글을 보는 사람의 언어로 자동 번역해요.
 * 브라우저에 내장된 AI 번역(Chrome Translator API)이 준비돼 있으면 기기 안에서 번역하고,
 * 없으면 Supabase의 translate 함수(supabase/functions/translate, 공식 Google Cloud Translation API)로 번역해요.
 * 그 함수가 없으면 번역하지 않아요. 번역은 화면에만 보이고 원래 필렛은 바뀌지 않아요. */
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { DiaryPage } from '../types';
import { getLang, onLangChange } from './i18n.ts';
import { authConfigured, supabaseConfig } from './authConfig.ts';

declare global { interface Window { __throitTranslateUrl?: string } }
const env = (import.meta.env ?? {}) as Record<string, string | undefined>;
/** 번역 함수 주소와 함께 보낼 공개 키. 테스트에서는 window.__throitTranslateUrl로 바꿔요. */
function endpoint(): { url: string; key?: string } | null {
  if (typeof window !== 'undefined' && window.__throitTranslateUrl) return { url: window.__throitTranslateUrl };
  if (env.VITE_TRANSLATE_URL) return { url: env.VITE_TRANSLATE_URL };
  // 로그인과 같은 Supabase 프로젝트의 translate 함수를 써요(.env 값이 없으면 authConfig의 기본값).
  if (authConfigured()) return { url: `${supabaseConfig.url.replace(/\/$/, '')}/functions/v1/translate`, key: supabaseConfig.anonKey };
  return null;
}

/** 번역할 언어: 브라우저 언어가 한국어·영어가 아니면 그 언어, 아니면 앱에서 고른 언어. */
export function viewerLang(nav: { language?: string } | undefined = globalThis.navigator) {
  const b = (nav?.language || '').split('-')[0].toLowerCase();
  return b && b !== 'ko' && b !== 'en' ? b : getLang();
}

/** 글자 모양만 보고 바로 알 수 있는 언어(한글이면 ko 등). 라틴 문자처럼 알 수 없으면 null. */
export function scriptLang(s: string): string | null {
  if (/[\p{Script=Hangul}]/u.test(s)) return 'ko';
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(s)) return 'ja';
  if (/\p{Script=Han}/u.test(s)) return 'zh';
  for (const [re, l] of [[/\p{Script=Cyrillic}/u, 'ru'], [/\p{Script=Arabic}/u, 'ar'], [/\p{Script=Thai}/u, 'th'], [/\p{Script=Greek}/u, 'el'], [/\p{Script=Hebrew}/u, 'he'], [/\p{Script=Devanagari}/u, 'hi']] as const) if (re.test(s)) return l;
  return null;
}
/** 번역해 볼 만한 글인지: 글자가 있고, 이미 보는 사람의 언어로 쓴 게 확실하지 않을 때. */
export const worthTranslating = (s: string | undefined, to: string): s is string => !!s && /\p{L}/u.test(s) && scriptLang(s) !== to;

type AI = { availability(o: object): Promise<string>; create(o: object): Promise<{ translate(s: string): Promise<string> }> };
type Detector = { availability(o?: object): Promise<string>; create(o?: object): Promise<{ detect(s: string): Promise<{ detectedLanguage: string; confidence: number }[]> }> };
let detector: ReturnType<Detector['create']> | null = null, noDevice = false;
const translators = new Map<string, Promise<{ translate(s: string): Promise<string> } | null>>();

/** 기기 안의 AI 번역. 모델이 이미 받아져 있을 때만 쓰고, 한 번이라도 안 되면 다시 시도하지 않아요. */
async function onDevice(text: string, to: string): Promise<string | null> {
  const g = globalThis as unknown as { Translator?: AI; LanguageDetector?: Detector };
  if (noDevice || !g.Translator || !g.LanguageDetector) return null;
  try {
    if (!detector) { if (await g.LanguageDetector.availability() !== 'available') { noDevice = true; return null; } detector = g.LanguageDetector.create(); }
    const [top] = await (await detector).detect(text);
    if (!top || top.confidence < .5) return null;
    const from = top.detectedLanguage.split('-')[0];
    if (from === to) return text;
    const key = `${from}>${to}`;
    if (!translators.has(key)) translators.set(key, g.Translator.availability({ sourceLanguage: from, targetLanguage: to }).then(a => a === 'available' ? g.Translator!.create({ sourceLanguage: from, targetLanguage: to }) : null).catch(() => null));
    const tr = await translators.get(key);
    return tr ? await tr.translate(text) : null;
  } catch { noDevice = true; return null; }
}

/** 서버(번역 함수)로 여러 글을 한 번에 번역해요. 함수가 없으면 원래 글을 그대로 돌려줘요. */
let offline = false;
async function online(texts: string[], to: string): Promise<string[]> {
  const ep = endpoint();
  if (!ep || offline) return texts;
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (ep.key) { headers.apikey = ep.key; headers.authorization = `Bearer ${ep.key}`; }
  let res: Response | null = null;
  for (let i = 0; i < 3 && !res?.ok; i++) {
    if (i) await new Promise(r => setTimeout(r, 600 * i));
    res = await fetch(ep.url, { method: 'POST', headers, body: JSON.stringify({ q: texts, target: to }) }).catch(() => null);
    // 함수를 아직 배포하지 않았거나 키가 없으면 이번 방문 동안은 다시 묻지 않아요.
    if (res && (res.status === 404 || res.status === 503)) { offline = true; return texts; }
  }
  if (!res?.ok) throw new Error('translate failed');
  const json = await res.json() as { translations?: { text: string; from?: string }[] };
  const out = json.translations || [];
  if (out.length !== texts.length) throw new Error('translate split');
  return out.map((r, i) => (r.from || '').split('-')[0] === to ? texts[i] : r.text);
}

// 한꺼번에 너무 많이 요청하지 않도록 2개씩 차례로 보내요.
let running = 0; const waiting: (() => void)[] = [];
async function limited<T>(job: () => Promise<T>) {
  if (running >= 2) await new Promise<void>(r => waiting.push(r));
  running++;
  try { return await job(); } finally { running--; waiting.shift()?.(); }
}

const cache = new Map<string, Promise<string>>();
/** 글 여러 개를 번역해요. 같은 글은 한 번만 번역하고, 실패하면 원래 글을 돌려줘요(다음에 다시 시도). */
export function translateTexts(texts: string[], to = viewerLang()): Promise<string[]> {
  const fresh = [...new Set(texts.filter(s => worthTranslating(s, to) && !cache.has(`${to}\n${s}`)))];
  // 번역 함수가 받는 양(글 50개, 5000자)을 넘지 않게 나눠서 보내요.
  const chunks: string[][] = []; let size = 0;
  for (const s of fresh) { const n = Math.min(s.length, 4000); if (!chunks.length || size + n > 4500 || chunks.at(-1)!.length >= 40) { chunks.push([]); size = 0; } chunks.at(-1)!.push(s); size += n; }
  for (const chunk of chunks) {
    const job = limited(async () => {
      const device = await Promise.all(chunk.map(s => onDevice(s, to)));
      const rest = chunk.filter((_, i) => device[i] === null);
      const net = !rest.length ? [] : await online(rest, to);
      return chunk.map((s, i) => device[i] ?? net[rest.indexOf(s)]);
    });
    chunk.forEach((s, i) => { const key = `${to}\n${s}`; const p = job.then(r => r[i]); p.catch(() => cache.delete(key)); cache.set(key, p); });
  }
  return Promise.all(texts.map(s => (worthTranslating(s, to) ? cache.get(`${to}\n${s}`)! : Promise.resolve(s)).catch(() => s)));
}
export const translateText = (text: string, to = viewerLang()) => translateTexts([text], to).then(([r]) => r);

/** 필렛 안의 글(제목·태그·본문·글 조각·사진 설명·스티커 속 이야기)을 번역한 복사본. 바뀐 게 없으면 null. */
export async function translatePage(page: DiaryPage, translate: (texts: string[]) => Promise<string[]>): Promise<DiaryPage | null> {
  const texts = [page.title, page.body, ...page.tags, ...page.elements.flatMap(e => [e.assetId && e.kind === 'sticker' ? undefined : e.text, e.attachment?.kind === 'text' ? e.attachment.text : undefined])];
  const unique = [...new Set(texts.filter((s): s is string => !!s && /\p{L}/u.test(s)))];
  const done = unique.length ? await translate(unique) : [];
  const map = new Map(unique.map((s, i) => [s, done[i]]));
  const tr = (s: string | undefined) => s && map.has(s) ? map.get(s)! : s;
  if (![...map].some(([a, b]) => a !== b)) return null;
  return {
    ...page, title: tr(page.title)!, body: tr(page.body)!, tags: page.tags.map(t => tr(t)!.replace(/\s+/g, '_')),
    elements: page.elements.map(e => ({ ...e, text: e.assetId && e.kind === 'sticker' ? e.text : tr(e.text), ...(e.attachment?.kind === 'text' ? { attachment: { ...e.attachment, text: tr(e.attachment.text) } } : {}) })),
  };
}

// 원문으로 돌려 본 필렛 id. 피드와 크게 보기가 같은 상태를 써요.
const originals = new Set<string>(); const watchers = new Set<() => void>(); let version = 0;
const watch = (f: () => void) => { watchers.add(f); return () => { watchers.delete(f); }; };
export function toggleOriginal(id: string) { if (!originals.delete(id)) originals.add(id); version++; watchers.forEach(f => f()); }

function useViewerLang() {
  const [to, setTo] = useState(viewerLang);
  useEffect(() => onLangChange(() => setTo(viewerLang())), []);
  return to;
}

/** 필렛을 보는 사람의 언어로. translated가 있으면 번역 버튼을 보여 주고, original이면 원문을 보여 줘요. */
export function useTranslatedPage(page: DiaryPage, skip = false) {
  const to = useViewerLang();
  const [result, setResult] = useState<{ key: string; page: DiaryPage | null } | null>(null);
  const key = `${to}|${page.id}|${page.updatedAt || page.publishedAt || ''}`;
  useEffect(() => {
    if (skip) return;
    let live = true;
    void translatePage(page, list => translateTexts(list, to)).then(p => { if (live) setResult({ key, page: p }); });
    return () => { live = false; };
  }, [key, skip]); // eslint-disable-line react-hooks/exhaustive-deps
  useSyncExternalStore(watch, () => version);
  const translated = !skip && result?.key === key ? result.page : null;
  const original = originals.has(page.id);
  return { page: translated && !original ? translated : page, translated: !!translated, original, toggle: () => toggleOriginal(page.id) };
}

/** 댓글처럼 짧은 글 하나를 보는 사람의 언어로. */
export function useTranslatedText(text: string, skip = false) {
  const to = useViewerLang();
  const [out, setOut] = useState<{ src: string; text: string } | null>(null);
  useEffect(() => {
    if (skip || !worthTranslating(text, to)) return;
    let live = true;
    void translateText(text, to).then(r => { if (live) setOut({ src: `${to}\n${text}`, text: r }); });
    return () => { live = false; };
  }, [text, to, skip]);
  return !skip && out?.src === `${to}\n${text}` ? out.text : text;
}
