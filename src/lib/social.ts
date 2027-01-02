/** 좋아요·댓글·팔로우와 다른 사람이 올린 필렛. 실제 데이터는 Supabase(supabase/social.sql)에 있어요. */
import { useEffect, useMemo, useState } from 'react';
import type { AppData, DiaryPage, Profile } from '../types';
import { authConfigured } from './authConfig';
import { getAuthState, requireLogin, useAuth } from './auth';
import { pageAssetIds, withAssets } from './domain';
import { isMediaUrl, readMedia } from './storage';
import { useStore } from './store';
import { getLang, t } from './i18n';
import { DEFAULT_HANDLE, isTakenError, randomHandles } from './handles';
import { isBlockedError, pageHasBlockedText } from './moderation';
import { countUp, isLimitError, openSubscribe, overLimit, refreshPlan } from './subscription';

export type SocialAuthor = { id: string; handle: string; bio?: string; photo?: string };
export type SocialComment = { id: string; postId: string; userId: string; body: string; createdAt: string; author?: SocialAuthor };
export type PostStat = { likes: number; comments: number; liked: boolean };
export type FollowStat = { followers: number; following: number; iFollow: boolean };
export type SocialAdapter = {
  feed: () => Promise<{ pages: DiaryPage[]; authors: SocialAuthor[] }>;
  authors: (ids: string[]) => Promise<SocialAuthor[]>;
  postStats: (ids: string[], me?: string) => Promise<Record<string, PostStat>>;
  setLike: (postId: string, me: string, on: boolean) => Promise<void>;
  comments: (postId: string) => Promise<SocialComment[]>;
  addComment: (postId: string, me: string, body: string) => Promise<SocialComment>;
  deleteComment: (id: string) => Promise<void>;
  followStats: (target: string, me?: string) => Promise<FollowStat>;
  setFollow: (me: string, target: string, on: boolean) => Promise<void>;
  saveProfile: (me: string, p: { handle: string; bio: string; photo?: string }) => Promise<void>;
  /** 다른 사람이 쓰는 아이디인지(대소문자 무시) */
  handleTaken?: (me: string, handle: string) => Promise<boolean>;
  /** 아이디를 서버에 먼저 잡아 둬요. 그사이 다른 사람이 정했으면 false예요. */
  claimHandle?: (me: string, handle: string) => Promise<boolean>;
  uploadMedia: (me: string, assetId: string, blob: Blob) => Promise<string>;
  savePost: (me: string, page: DiaryPage, hidden: boolean) => Promise<void>;
  /** 내 필렛과, 다른 내 필렛이 쓰지 않는 사진을 지워요. */
  deletePost: (me: string, id: string) => Promise<void>;
  report: (me: string, r: Report) => Promise<void>;
  blocks: (me: string) => Promise<string[]>;
  setBlock: (me: string, target: string, on: boolean) => Promise<void>;
};
export type ReportReason = 'spam' | 'inappropriate' | 'harassment' | 'other';
export type Report = { kind: 'post' | 'comment' | 'user'; targetId: string; authorId: string; reason: ReportReason };

declare global { interface Window { __throitSocial?: SocialAdapter } }

let adapter: Promise<SocialAdapter | null> | null = null;
/** 테스트에서는 window.__throitSocial로 가짜 서버를 넣을 수 있어요. */
export function loadSocial(): Promise<SocialAdapter | null> {
  return adapter ||= (async () => typeof window !== 'undefined' && window.__throitSocial ? window.__throitSocial : authConfigured() ? (await import('./supabaseSocial')).createSupabaseSocial() : null)().catch(() => null);
}
const me = () => getAuthState().user?.uid;
export const socialError = () => t('지금은 반영하지 못했어요. 잠시 후 다시 시도해주세요.');

// 화면 여러 곳이 같은 숫자를 보도록 한곳에 모아 둬요.
type State = { feedReady: boolean; remote: DiaryPage[]; authors: Record<string, SocialAuthor>; stats: Record<string, PostStat>; follows: Record<string, FollowStat>; blocked: string[]; reported: string[]; /** 서버에 아직 반영하지 못한 내 필렛 */ unsent: string[] };
// 차단한 사람과 신고한 글은 이 기기에도 기억해서 바로 가려요.
const BLOCK_KEY = 'throit-blocked', REPORT_KEY = 'throit-reported';
const readList = (k: string): string[] => { try { const v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; } catch { return []; } };
const writeList = (k: string, v: string[]) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 이번 방문 동안은 가려져요 */ } };
let state: State = { feedReady: false, remote: [], authors: {}, stats: {}, follows: {}, blocked: typeof localStorage === 'undefined' ? [] : readList(BLOCK_KEY), reported: typeof localStorage === 'undefined' ? [] : readList(REPORT_KEY), unsent: [] };
const listeners = new Set<(s: State) => void>();
const set = (fn: (s: State) => Partial<State>) => { state = { ...state, ...fn(state) }; listeners.forEach(f => f(state)); };
export function useSocial(): State { const [s, setS] = useState(state); useEffect(() => { listeners.add(setS); setS(state); return () => { listeners.delete(setS); }; }, []); return s; }
const addAuthors = (list: SocialAuthor[]) => set(s => ({ authors: { ...s.authors, ...Object.fromEntries(list.map(a => [a.id, a])) } }));

/** 다른 사람이 올린 필렛을 불러와요. 불러오기가 끝나기 전에는 피드가 비었다고 알리지 않아요. */
export async function refreshFeed() { try { const a = await loadSocial(); if (a) { const { pages, authors } = await a.feed(); addAuthors(authors); set(() => ({ remote: pages })); } } catch { /* 불러오지 못하면 있던 것만 보여요 */ } finally { set(() => ({ feedReady: true })); } }
export async function loadStats(ids: string[]) { const a = await loadSocial(); if (!a || !ids.length) return; try { const s = await a.postStats(ids, me()); set(st => ({ stats: { ...st.stats, ...s } })); } catch { /* 숫자는 0으로 보여요 */ } }
export async function loadFollow(target: string) { const a = await loadSocial(); if (!a || !target) return; try { const f = await a.followStats(target, me()); set(s => ({ follows: { ...s.follows, [target]: f } })); } catch { /* 숫자는 0으로 보여요 */ } }

const statOf = (id: string): PostStat => state.stats[id] || { likes: 0, comments: 0, liked: false };
const patchStat = (id: string, p: Partial<PostStat>) => set(s => ({ stats: { ...s.stats, [id]: { ...statOf(id), ...p } } }));

/** 좋아요를 누르거나 취소해요. 로그인하지 않았으면 로그인 창이 떠요. 실패하면 오류 문구를 돌려줘요. */
export async function toggleLike(postId: string): Promise<string> {
  const uid = requireLogin(); if (!uid) return '';
  const before = statOf(postId), on = !before.liked;
  patchStat(postId, { liked: on, likes: Math.max(0, before.likes + (on ? 1 : -1)) });
  try { const a = await loadSocial(); if (!a) throw new Error('off'); await a.setLike(postId, uid, on); return ''; }
  catch { patchStat(postId, before); return socialError(); }
}
export async function toggleFollow(target: string): Promise<string> {
  const uid = requireLogin(); if (!uid || uid === target) return '';
  const before = state.follows[target] || { followers: 0, following: 0, iFollow: false }, on = !before.iFollow;
  set(s => ({ follows: { ...s.follows, [target]: { ...before, iFollow: on, followers: Math.max(0, before.followers + (on ? 1 : -1)) } } }));
  try { const a = await loadSocial(); if (!a) throw new Error('off'); await a.setFollow(uid, target, on); void loadFollow(uid); return ''; }
  catch { set(s => ({ follows: { ...s.follows, [target]: before } })); return socialError(); }
}
export async function fetchComments(postId: string) { const a = await loadSocial(); if (!a) return []; const list = await a.comments(postId); addAuthors(list.flatMap(c => c.author ? [c.author] : [])); patchStat(postId, { comments: list.length }); return list; }
export async function postComment(postId: string, body: string): Promise<SocialComment | null> {
  const uid = requireLogin(); if (!uid || overLimit('comments')) return null;
  const a = await loadSocial(); if (!a) throw new Error('off');
  let c: SocialComment;
  try { c = await a.addComment(postId, uid, body.trim()); }
  catch (e) { if (!isLimitError(e)) throw e; await refreshPlan(); openSubscribe('comments'); return null; }
  countUp('comments');
  patchStat(postId, { comments: statOf(postId).comments + 1 });
  return c;
}
export async function removeComment(c: SocialComment) { const a = await loadSocial(); if (!a) throw new Error('off'); await a.deleteComment(c.id); patchStat(c.postId, { comments: Math.max(0, statOf(c.postId).comments - 1) }); }

/** 신고: 서버에 남기고, 신고한 글·댓글은 내 화면에서 바로 가려요. */
export async function reportContent(r: Report): Promise<string> {
  const uid = requireLogin(); if (!uid) return '';
  try { const a = await loadSocial(); if (!a) throw new Error('off'); await a.report(uid, r); }
  catch { return socialError(); }
  if (r.kind !== 'user') set(s => { const reported = [...new Set([...s.reported, r.targetId])]; writeList(REPORT_KEY, reported); return { reported }; });
  return '';
}
const setBlocked = (blocked: string[]) => { writeList(BLOCK_KEY, blocked); set(() => ({ blocked })); };
/** 차단: 그 사람의 필렛과 댓글이 보이지 않아요. 다시 누르면 풀려요. */
export async function toggleBlock(target: string): Promise<string> {
  const uid = requireLogin(); if (!uid || uid === target) return '';
  const before = state.blocked, on = !before.includes(target);
  setBlocked(on ? [...before, target] : before.filter(x => x !== target));
  if (on && state.follows[target]?.iFollow) void toggleFollow(target);
  try { const a = await loadSocial(); if (!a) throw new Error('off'); await a.setBlock(uid, target, on); return ''; }
  catch { setBlocked(before); return socialError(); }
}
export async function loadBlocks() { const uid = me(); const a = await loadSocial(); if (!a || !uid) return; try { const list = await a.blocks(uid); setBlocked([...new Set([...state.blocked, ...list])]); } catch { /* 이 기기에 기억한 목록을 써요 */ } }
export const isHiddenBySocial = (s: Pick<State, 'blocked' | 'reported'>, id: string, authorId: string) => s.blocked.includes(authorId) || s.reported.includes(id);

/** 내 필렛(이 기기) + 다른 사람이 올린 필렛. 같은 필렛이면 이 기기 것을 써요. 차단한 사람·신고한 필렛은 빼요. */
export function useAllPublished(): DiaryPage[] {
  const { data } = useStore(); const { remote, blocked, reported } = useSocial();
  return useMemo(() => { const local = new Set(data.published.map(p => p.id)); return [...data.published, ...remote.filter(p => !local.has(p.id))].filter(p => p.authorId === data.profile.id || !isHiddenBySocial({ blocked, reported }, p.id, p.authorId)); }, [data.published, data.profile.id, remote, blocked, reported]);
}
/** 글쓴이 정보: 내 필렛이면 내 프로필, 아니면 서버에 있는 프로필(없으면 아이디 그대로). */
export function useAuthor(authorId: string) {
  const { data } = useStore(); const { authors } = useSocial(); const auth = useAuth();
  const own = authorId === data.profile.id || (!!auth.user && authorId === auth.user.uid);
  const remote = authors[authorId];
  return { own, handle: own ? data.profile.handle : remote?.handle || authorId, photo: own ? data.profile.photo : remote?.photo, bio: own ? data.profile.bio : remote?.bio || '', followId: own ? auth.user?.uid || '' : authorId };
}

/** 서버에 있는 내 프로필. 서버가 없거나 확인하지 못하면 오류를 던져요. */
export async function serverProfile(uid: string): Promise<SocialAuthor | undefined> { const a = await loadSocial(); if (!a?.handleTaken) throw new Error('off'); return (await a.authors([uid])).find(x => x.id === uid); }
/** 아이디를 내 것으로 잡아요. 다른 사람이 쓰고 있으면 false. 확인하지 못하면(오프라인 등) 막지 않고, 올릴 때 다시 확인해요. */
export async function claimHandle(uid: string, handle: string): Promise<boolean> {
  try { const a = await loadSocial(); if (await a?.handleTaken?.(uid, handle)) return false; return await a?.claimHandle?.(uid, handle) ?? true; } catch { return true; }
}
/** 아무도 쓰지 않는 무작위 아이디를 하나 잡아요. */
export async function claimRandomHandle(uid: string): Promise<string> {
  const list = randomHandles(6, getLang());
  for (const h of list) if (await claimHandle(uid, h)) return h;
  return list[0];
}

// ---- 로그인한 동안 내 프로필과 올린 필렛을 서버에 맞춰 둬요 ----
const SYNC_KEY = 'throit-synced';
const readSynced = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(SYNC_KEY) || '{}'); } catch { return {}; } };
const writeSynced = (m: Record<string, string>) => { try { localStorage.setItem(SYNC_KEY, JSON.stringify(m)); } catch { /* 다음에 다시 올려요 */ } };
let queue: Promise<void> = Promise.resolve();
// 지운 필렛: 이미 줄 서 있던 올리기가 되살리지 않게 기억해요.
const removed = new Set<string>();

async function share(a: SocialAdapter, uid: string, ids: string[]): Promise<Record<string, string>> {
  const map: Record<string, string> = {};
  for (const id of ids) { if (isMediaUrl(id)) continue; const blob = await readMedia(id); if (blob) map[id] = await a.uploadMedia(uid, id, blob); }
  return map;
}
/** 이번에 올린 결과. unsent: 인터넷·서버 오류로 못 올림(다시 시도해요), limited: 월 한도, blocked: 표현 때문에 거절됨. */
export type SyncResult = { unsent: string[]; limited: string[]; blocked: string[] };
/** onHandleTaken: 오프라인에서 정한 아이디를 그사이 다른 사람이 쓰게 됐을 때. 다시 정하게 해요. */
/** 바뀐 것만 올려요. 사진·스티커는 저장소에 올리고 그 주소로 바꿔 넣어요. */
export function syncMine(data: AppData, uid: string, onHandleTaken?: () => void): Promise<SyncResult> {
  const result: SyncResult = { unsent: [], limited: [], blocked: [] };
  const job = queue.then(async () => {
    const a = await loadSocial(); if (!a) return;
    const synced = readSynced(), hidden = new Set(data.hiddenIds || []);
    const p: Profile = data.profile, profileKey = `${uid}:profile`, profileSig = JSON.stringify([p.handle, p.bio, p.photo || '']);
    // 아이디를 아직 정하지 않았으면 올리지 않아요. 새 기기의 기본값이 서버의 내 프로필을 덮으면 안 돼요.
    if (synced[profileKey] !== profileSig && p.handle !== DEFAULT_HANDLE) {
      const photo = p.photo ? (await share(a, uid, [p.photo]))[p.photo] || (isMediaUrl(p.photo) ? p.photo : undefined) : undefined;
      // 표현 때문에 거절되면 서버의 프로필은 그대로 두고 필렛은 마저 올려요.
      const saved = await a.saveProfile(uid, { handle: p.handle, bio: p.bio, photo }).then(() => true, e => { if (isTakenError(e)) { onHandleTaken?.(); return false; } if (isBlockedError(e)) return false; throw e; });
      if (saved) { synced[profileKey] = profileSig; writeSynced(synced); addAuthors([{ id: uid, handle: p.handle, bio: p.bio, photo }]); }
    }
    for (const page of data.published.filter(x => x.authorId === p.id)) {
      const key = `${uid}:${page.id}`, sig = `${page.publishedAt}|${hidden.has(page.id)}`;
      if (synced[key] === sig || removed.has(page.id) || (!hidden.has(page.id) && pageHasBlockedText(page))) continue;
      const shared = withAssets(page, await share(a, uid, pageAssetIds(page)));
      // 월 한도나 표현 때문에 거절된 필렛은 건너뛰고(이 기기에는 남아요) 나머지를 마저 올려요.
      try { await a.savePost(uid, { ...shared, authorId: uid }, hidden.has(page.id)); } catch (e) { if (isLimitError(e)) { result.limited.push(page.id); continue; } if (isBlockedError(e)) { result.blocked.push(page.id); continue; } throw e; }
      synced[key] = sig; writeSynced(synced);
    }
  }).catch(() => {
    // 표가 아직 없거나 인터넷이 끊기면 다음에 다시 시도해요. 무엇이 남았는지는 화면에 알려요.
    const synced = readSynced(), hidden = new Set(data.hiddenIds || []);
    result.unsent = data.published.filter(x => x.authorId === data.profile.id && !removed.has(x.id) && !result.limited.includes(x.id) && !result.blocked.includes(x.id)
      && (hidden.has(x.id) || !pageHasBlockedText(x)) && synced[`${uid}:${x.id}`] !== `${x.publishedAt}|${hidden.has(x.id)}`).map(x => x.id);
  }).then(() => {
    // 기다리던 필렛이 이번에 한도에 걸렸으면 계속 알려요. 알리지 않으면 올라간 줄 알아요.
    set(s => ({ unsent: [...result.unsent, ...result.limited.filter(id => s.unsent.includes(id))] }));
  });
  queue = job;
  return job.then(() => result);
}
const UPLOAD_WAIT = 20_000;
/** 방금 올린 필렛이 서버에 닿았는지 기다려요. 오래 걸리면 기다리지 않고 '아직'으로 알리고, 올리기는 뒤에서 계속해요. */
export async function uploadPost(data: AppData, uid: string, id: string, onHandleTaken?: () => void): Promise<'ok' | 'unsent' | 'limited' | 'blocked'> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>(r => { timer = setTimeout(() => r(null), UPLOAD_WAIT); });
  const r = await Promise.race([syncMine(data, uid, onHandleTaken), late]); clearTimeout(timer);
  if (!r) { set(s => ({ unsent: [...new Set([...s.unsent, id])] })); return 'unsent'; }
  return r.limited.includes(id) ? 'limited' : r.blocked.includes(id) ? 'blocked' : r.unsent.includes(id) ? 'unsent' : 'ok';
}
/** 올린 필렛을 서버에서 지워요. 지우지 못하면 오류 문구를 돌려줘요(이 기기의 필렛도 그대로 둬요). */
export async function removePost(id: string): Promise<string> {
  const uid = me(); if (!uid) return '';
  removed.add(id);
  const job = queue.then(async () => {
    const a = await loadSocial(); if (!a) return;
    await a.deletePost(uid, id);
    const synced = readSynced(); delete synced[`${uid}:${id}`]; writeSynced(synced);
    set(s => ({ remote: s.remote.filter(p => p.id !== id), unsent: s.unsent.filter(x => x !== id) }));
  });
  queue = job.catch(() => {});
  try { await job; return ''; } catch { removed.delete(id); return socialError(); }
}
