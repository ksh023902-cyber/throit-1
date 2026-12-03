/** 구독자 기기 간 동기화: 바뀐 필렛·설정에 시각을 찍고, 서버 것과 합칠 때 더 나중에 바뀐 쪽을 써요. */
import type { AppData, DiaryPage, Diary, LibrarySticker, Profile } from '../types';
import { byOrder, pageAssetIds } from './domain.ts';

/** 서버의 필렛 한 장. key는 'd:<id>'(책장의 필렛) 또는 'p:<id>'(올린 필렛). page가 null이면 지운 필렛이에요. */
export type SyncRecord = { key: string; page: DiaryPage | null; updatedAt: string };
/** 필렛을 뺀 나머지: 프로필, 일기장, 숨김·보관, 스티커, 책장 순서. */
export type SyncState = { profile: Omit<Profile, 'id'>; diaries: Diary[]; hiddenIds: string[]; savedIds: string[]; stickers?: LibrarySticker[]; order: string[] };
export type SyncSnapshot = { records: SyncRecord[]; state: { data: SyncState; updatedAt: string } | null };

const mine = (data: AppData) => data.published.filter(p => p.authorId === data.profile.id);
const stampOf = (p: DiaryPage) => p.updatedAt || p.publishedAt || p.createdAt;
const metaSig = (d: AppData) => JSON.stringify([d.profile, d.diaries, d.hiddenIds || [], d.savedIds, d.stickers || null, d.drafts.map(p => p.id)]);

/** 바뀐 필렛에 시각을 찍고, 사라진 내 필렛은 지운 기록을 남겨요. */
export function stampChanges(prev: AppData, next: AppData, now = new Date().toISOString()): AppData {
  const stamp = (list: DiaryPage[], before: DiaryPage[]) => { const old = new Map(before.map(p => [p.id, p])); return list.map(p => old.get(p.id) === p ? p : { ...p, updatedAt: now }); };
  const deleted = { ...(next.deleted || {}) };
  const gone = (kind: string, before: DiaryPage[], after: DiaryPage[]) => { const ids = new Set(after.map(p => p.id)); before.forEach(p => { if (!ids.has(p.id)) deleted[`${kind}:${p.id}`] = now; }); };
  gone('d', prev.drafts, next.drafts); gone('p', mine(prev), mine(next));
  const drafts = stamp(next.drafts, prev.drafts), prevMine = mine(prev);
  const published = next.published.map(p => p.authorId !== next.profile.id ? p : stamp([p], prevMine)[0]);
  [...drafts.map(p => `d:${p.id}`), ...published.filter(p => p.authorId === next.profile.id).map(p => `p:${p.id}`)].forEach(k => delete deleted[k]);
  return { ...next, drafts, published, deleted, metaUpdatedAt: metaSig(prev) !== metaSig(next) ? now : next.metaUpdatedAt };
}

/** 이 기기에 있는 내 필렛과 지운 기록. */
export function localRecords(data: AppData): SyncRecord[] {
  return [
    ...data.drafts.map(p => ({ key: `d:${p.id}`, page: p, updatedAt: stampOf(p) })),
    ...mine(data).map(p => ({ key: `p:${p.id}`, page: p, updatedAt: stampOf(p) })),
    ...Object.entries(data.deleted || {}).map(([key, updatedAt]) => ({ key, page: null, updatedAt })),
  ];
}
export const localState = (data: AppData): SyncState => ({ profile: { handle: data.profile.handle, bio: data.profile.bio, photo: data.profile.photo }, diaries: data.diaries, hiddenIds: data.hiddenIds || [], savedIds: data.savedIds, stickers: data.stickers, order: data.drafts.map(p => p.id) });

/** 서버 것과 합쳐요. 같은 필렛이면 더 나중에 바뀐 쪽이 이겨요. */
export function mergeRemote(data: AppData, snap: SyncSnapshot): { data: AppData; changed: boolean } {
  const local = new Map(localRecords(data).map(r => [r.key, r]));
  let drafts = [...data.drafts], published = [...data.published], changed = false;
  const deleted = { ...(data.deleted || {}) };
  for (const r of snap.records) {
    const l = local.get(r.key);
    if (l && l.updatedAt >= r.updatedAt) continue;
    if (!l && !r.page) continue;
    changed = true;
    const [kind, ...rest] = r.key.split(':'), id = rest.join(':');
    if (kind === 'd') drafts = drafts.filter(p => p.id !== id); else published = published.filter(p => !(p.id === id && p.authorId === data.profile.id));
    if (r.page) {
      const page = { ...r.page, id, authorId: kind === 'p' || r.page.authorId === 'me' ? data.profile.id : r.page.authorId, updatedAt: r.updatedAt };
      if (kind === 'd') drafts.push(page); else published.push(page);
      delete deleted[r.key];
    } else deleted[r.key] = r.updatedAt;
  }
  let next: AppData = { ...data, deleted };
  let order = data.drafts.map(p => p.id);
  if (snap.state && snap.state.updatedAt > (data.metaUpdatedAt || '')) {
    const s = snap.state.data;
    next = { ...next, profile: { ...s.profile, id: data.profile.id }, diaries: s.diaries, hiddenIds: s.hiddenIds, savedIds: s.savedIds, stickers: s.stickers, metaUpdatedAt: snap.state.updatedAt };
    order = s.order; changed = true;
  }
  if (!changed) return { data, changed };
  const own = published.filter(p => p.authorId === data.profile.id).sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));
  next = { ...next, drafts: byOrder(drafts, order), published: [...own, ...published.filter(p => p.authorId !== data.profile.id)] };
  return { data: next, changed };
}

/** 아직 서버에 올리지 않은 것. pushed는 key별로 마지막으로 올린 시각이에요('state'는 나머지 설정). */
export function pendingPush(data: AppData, pushed: Record<string, string>) {
  const records = localRecords(data).filter(r => pushed[r.key] !== r.updatedAt);
  const stateAt = data.metaUpdatedAt || '1970-01-01T00:00:00.000Z';
  return { records, state: pushed.state !== stateAt ? { data: localState(data), updatedAt: stateAt } : null };
}

/** 동기화할 사진·영상 id: 내 필렛, 스티커, 프로필 사진. */
export function syncAssetIds(data: AppData): string[] {
  const ids = [...data.drafts, ...mine(data)].flatMap(pageAssetIds);
  (data.stickers || []).forEach(s => { if (s.assetId) ids.push(s.assetId); });
  if (data.profile.photo) ids.push(data.profile.photo);
  return [...new Set(ids)];
}
