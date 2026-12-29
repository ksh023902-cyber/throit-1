/** 구독자만: 이 기기에 먼저 저장하고, 몇 초 뒤 서버에 올리고, 로그인·앱으로 돌아올 때·주기적으로 서버에서 받아요. */
import type { AppData } from '../types';
import { authConfigured } from './authConfig';
import { isMediaUrl, putMedia, readMedia, readState, writeState } from './storage';
import { mergeRemote, pendingPush, syncAssetIds, type SyncRecord, type SyncSnapshot, type SyncState } from './syncMerge';

export type SyncAdapter = {
  isSubscriber: (uid: string) => Promise<boolean>;
  /** since(서버 시각) 이후에 바뀐 것만. cursor는 다음에 넘길 시각. */
  pull: (uid: string, since?: string) => Promise<SyncSnapshot & { cursor?: string; more?: boolean }>;
  push: (uid: string, records: SyncRecord[], state: { data: SyncState; updatedAt: string } | null) => Promise<void>;
  uploadMedia: (uid: string, id: string, blob: Blob) => Promise<void>;
  downloadMedia: (uid: string, id: string) => Promise<Blob | null>;
};
declare global { interface Window { __throitSync?: SyncAdapter } }

let adapter: Promise<SyncAdapter | null> | null = null;
/** 테스트에서는 window.__throitSync로 가짜 서버를 넣을 수 있어요. */
export function loadSync(): Promise<SyncAdapter | null> {
  return adapter ||= (async () => typeof window !== 'undefined' && window.__throitSync ? window.__throitSync : authConfigured() ? (await import('./supabaseSync')).createSupabaseSync() : null)().catch(() => null);
}

type Meta = { cursor?: string; pushed: Record<string, string>; uploaded: string[] };
export type SyncHooks = { get: () => AppData; apply: (d: AppData) => Promise<void>; onActive?: (on: boolean) => void };
const PUSH_DELAY = 2500, PULL_EVERY = 30_000;

/** 계정 하나의 동기화를 시작해요. 프리미엄이 아니면 아무것도 하지 않아요. 멈출 함수와 '바뀌었어요' 알림 함수를 돌려줘요. */
export function startSync(uid: string, hooks: SyncHooks): { stop: () => void; changed: () => void; recheck: () => void } {
  let stopped = false, active = false, pushTimer = 0, pullTimer = 0, queue: Promise<void> = Promise.resolve();
  const metaKey = `sync:${uid}`;
  let meta: Meta = { pushed: {}, uploaded: [] };
  const saveMeta = () => writeState(meta, metaKey).catch(() => {});
  const run = (job: (a: SyncAdapter) => Promise<void>) => { queue = queue.then(async () => { if (stopped || !active) return; const a = await loadSync(); if (a) await job(a); }).catch(() => { /* 인터넷이 끊기면 다음에 다시 해요 */ }); return queue; };

  const pull = () => run(async a => {
    for (let more = true; more && !stopped;) {
      const snap = await a.pull(uid, meta.cursor);
      // 새로 받은 필렛의 사진을 먼저 받아 두면 화면에 바로 보여요.
      const { data, changed } = mergeRemote(hooks.get(), snap);
      if (changed) {
        for (const id of syncAssetIds(data)) if (!isMediaUrl(id) && !(await readMedia(id))) { const blob = await a.downloadMedia(uid, id); if (blob) { await putMedia(id, blob); meta.uploaded.push(id); } }
        if (stopped) return;
        const fresh = mergeRemote(hooks.get(), snap).data;
        await hooks.apply(fresh);
      }
      snap.records.forEach(r => { meta.pushed[r.key] = r.updatedAt; });
      if (snap.state) meta.pushed.state = snap.state.updatedAt;
      meta.cursor = snap.cursor || meta.cursor; more = !!snap.more;
      await saveMeta();
    }
  });
  const push = () => run(async a => {
    const data = hooks.get(), { records, state } = pendingPush(data, meta.pushed);
    if (!records.length && !state) return;
    const done = new Set(meta.uploaded), need = new Set([...records.flatMap(r => r.page ? syncAssetIds({ ...data, drafts: [r.page], published: [], stickers: [], profile: { ...data.profile, photo: undefined } }) : []), ...(state ? syncAssetIds({ ...data, drafts: [], published: [] }) : [])]);
    for (const id of need) { if (isMediaUrl(id) || done.has(id)) continue; const blob = await readMedia(id); if (blob) await a.uploadMedia(uid, id, blob); meta.uploaded.push(id); done.add(id); }
    await a.push(uid, records, state);
    records.forEach(r => { meta.pushed[r.key] = r.updatedAt; }); if (state) meta.pushed.state = state.updatedAt;
    await saveMeta();
  });
  const sync = () => { void pull().then(push); };
  const unlisten = () => { clearInterval(pullTimer); document.removeEventListener('visibilitychange', onWake); window.removeEventListener('online', sync); window.removeEventListener('focus', onWake); };
  const onWake = () => { if (document.visibilityState === 'visible') sync(); };

  const check = async () => {
    const a = await loadSync(); if (stopped) return;
    if (!a) { hooks.onActive?.(false); return; }
    // 확인하지 못하면(인터넷 끊김) 저장 방식을 정하지 않고 다음 기회에 다시 확인해요.
    const sub = await a.isSubscriber(uid).catch(() => null);
    if (stopped || sub === null) return;
    if (sub === active) { if (!sub) hooks.onActive?.(false); return; }
    active = sub;
    hooks.onActive?.(active);
    if (!active) { unlisten(); return; }
    sync();
    pullTimer = window.setInterval(onWake, PULL_EVERY);
    document.addEventListener('visibilitychange', onWake); window.addEventListener('online', sync); window.addEventListener('focus', onWake);
  };
  const ready = (async () => { meta = { pushed: {}, uploaded: [], ...(await readState<Meta>(metaKey).catch(() => undefined)) }; await check(); })();
  return {
    stop: () => { stopped = true; clearTimeout(pushTimer); unlisten(); },
    /** 구독이 바뀌었을 때: 프리미엄인지 다시 확인해서 동기화를 켜거나 꺼요. */
    recheck: () => { void ready.then(check); },
    changed: () => { if (!active || stopped) return; clearTimeout(pushTimer); pushTimer = window.setTimeout(() => void push(), PUSH_DELAY); },
  };
}
