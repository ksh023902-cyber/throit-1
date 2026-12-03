/** 구독자의 필렛을 Supabase에 보관해요(표: vault_pages, vault_state / 사진: 비공개 vault 저장소). 표는 supabase/social.sql에 있어요. */
import { getSupabase } from './supabaseClient';
import type { SyncAdapter } from './sync';
import type { SyncRecord, SyncState } from './syncMerge';
import type { DiaryPage } from '../types';

const ok = <T,>({ data, error }: { data: T; error: unknown }) => { if (error) throw error; return data; };

export function createSupabaseSync(): SyncAdapter {
  const sb = getSupabase();
  return {
    isSubscriber: async () => !!ok(await sb.rpc('is_subscriber')),
    pull: async (uid, since) => {
      let q = sb.from('vault_pages').select('key,page,updated_at,server_at').eq('user_id', uid).order('server_at').limit(1000);
      if (since) q = q.gt('server_at', since);
      const rows = ok(await q) as { key: string; page: DiaryPage | null; updated_at: string; server_at: string }[];
      let st = sb.from('vault_state').select('data,updated_at,server_at').eq('user_id', uid);
      if (since) st = st.gt('server_at', since);
      const state = (ok(await st) as { data: SyncState; updated_at: string; server_at: string }[])[0];
      const cursor = [since || '', ...rows.map(r => r.server_at), state?.server_at || ''].sort().at(-1) || undefined;
      const records: SyncRecord[] = rows.map(r => ({ key: r.key, page: r.page, updatedAt: new Date(r.updated_at).toISOString() }));
      return { records, state: state ? { data: state.data, updatedAt: new Date(state.updated_at).toISOString() } : null, cursor, more: rows.length === 1000 };
    },
    push: async (uid, records, state) => {
      for (let i = 0; i < records.length; i += 50) ok(await sb.from('vault_pages').upsert(records.slice(i, i + 50).map(r => ({ user_id: uid, key: r.key, page: r.page, updated_at: r.updatedAt }))));
      if (state) ok(await sb.from('vault_state').upsert({ user_id: uid, data: state.data, updated_at: state.updatedAt }));
    },
    uploadMedia: async (uid, id, blob) => {
      const { error } = await sb.storage.from('vault').upload(`${uid}/${id}`, blob, { contentType: blob.type || undefined, upsert: false });
      if (error && !/exist|duplicate/i.test(error.message)) throw error;
    },
    downloadMedia: async (uid, id) => { const { data, error } = await sb.storage.from('vault').download(`${uid}/${id}`); return error ? null : data; },
  };
}
