/** Supabase로 올린 필렛·좋아요·댓글·팔로우를 주고받아요. 표는 supabase/social.sql에 있어요. */
import { getSupabase } from './supabaseClient';
import type { DiaryPage } from '../types';
import { isTakenError } from './handles';
import type { SocialAdapter, SocialAuthor } from './social';

type ProfileRow = { id: string; handle: string; bio: string; photo_url: string | null };
const toAuthor = (r: ProfileRow): SocialAuthor => ({ id: r.id, handle: r.handle, bio: r.bio, photo: r.photo_url || undefined });
const ok = <T,>({ data, error }: { data: T; error: unknown }) => { if (error) throw error; return data; };

export function createSupabaseSocial(): SocialAdapter {
  const sb = getSupabase();
  const authors = async (ids: string[]) => ids.length ? (ok(await sb.from('profiles').select('id,handle,bio,photo_url').in('id', ids)) as ProfileRow[]).map(toAuthor) : [];
  return {
    feed: async () => {
      const rows = ok(await sb.from('posts').select('id,author_id,page,published_at').eq('hidden', false).order('published_at', { ascending: false }).limit(60)) as { id: string; author_id: string; page: DiaryPage; published_at: string }[];
      const pages = rows.map(r => ({ ...r.page, id: r.id, authorId: r.author_id, publishedAt: r.page.publishedAt || r.published_at }));
      return { pages, authors: await authors([...new Set(rows.map(r => r.author_id))]) };
    },
    authors,
    postStats: async (ids, me) => {
      const out: Record<string, { likes: number; comments: number; liked: boolean }> = {};
      if (!ids.length) return out;
      ids.forEach(id => { out[id] = { likes: 0, comments: 0, liked: false }; });
      const counts = ok(await sb.from('post_counts').select('post_id,likes,comments').in('post_id', ids)) as { post_id: string; likes: number; comments: number }[];
      counts.forEach(c => { out[c.post_id] = { ...out[c.post_id], likes: c.likes, comments: c.comments }; });
      if (me) (ok(await sb.from('likes').select('post_id').eq('user_id', me).in('post_id', ids)) as { post_id: string }[]).forEach(l => { out[l.post_id].liked = true; });
      return out;
    },
    setLike: async (postId, me, on) => { ok(on ? await sb.from('likes').upsert({ post_id: postId, user_id: me }, { ignoreDuplicates: true }) : await sb.from('likes').delete().eq('post_id', postId).eq('user_id', me)); },
    comments: async postId => {
      const rows = ok(await sb.from('comments').select('id,post_id,user_id,body,created_at').eq('post_id', postId).order('created_at').limit(200)) as { id: string; post_id: string; user_id: string; body: string; created_at: string }[];
      const who = new Map((await authors([...new Set(rows.map(r => r.user_id))])).map(a => [a.id, a]));
      return rows.map(r => ({ id: r.id, postId: r.post_id, userId: r.user_id, body: r.body, createdAt: r.created_at, author: who.get(r.user_id) }));
    },
    addComment: async (postId, me, body) => {
      const r = ok(await sb.from('comments').insert({ post_id: postId, user_id: me, body }).select('id,created_at').single()) as { id: string; created_at: string };
      return { id: r.id, postId, userId: me, body, createdAt: r.created_at };
    },
    deleteComment: async id => { ok(await sb.from('comments').delete().eq('id', id)); },
    followStats: async (target, me) => {
      const followers = await sb.from('follows').select('*', { count: 'exact', head: true }).eq('following_id', target);
      if (followers.error) throw followers.error;
      const following = await sb.from('follows').select('*', { count: 'exact', head: true }).eq('follower_id', /^[0-9a-f-]{36}$/i.test(target) ? target : '00000000-0000-0000-0000-000000000000');
      if (following.error) throw following.error;
      const mine = me && me !== target ? ok(await sb.from('follows').select('following_id').eq('follower_id', me).eq('following_id', target)) as unknown[] : [];
      return { followers: followers.count || 0, following: following.count || 0, iFollow: mine.length > 0 };
    },
    setFollow: async (me, target, on) => { ok(on ? await sb.from('follows').upsert({ follower_id: me, following_id: target }, { ignoreDuplicates: true }) : await sb.from('follows').delete().eq('follower_id', me).eq('following_id', target)); },
    handleTaken: async (me, handle) => (ok(await sb.from('profiles').select('id').ilike('handle', handle.replace(/[\\%_]/g, '\\$&')).neq('id', me).limit(1)) as unknown[]).length > 0,
    claimHandle: async (me, handle) => { const { error } = await sb.from('profiles').upsert({ id: me, handle }); if (error && !isTakenError(error)) throw error; return !error; },
    saveProfile: async (me, p) => { ok(await sb.from('profiles').upsert({ id: me, handle: p.handle, bio: p.bio, photo_url: p.photo || null, updated_at: new Date().toISOString() })); },
    uploadMedia: async (me, assetId, blob) => {
      const path = `${me}/${assetId}`;
      const { error } = await sb.storage.from('media').upload(path, blob, { contentType: blob.type || undefined, upsert: false });
      // 같은 사진은 이미 올라가 있으면 그대로 써요.
      if (error && !/exist|duplicate/i.test(error.message)) throw error;
      return sb.storage.from('media').getPublicUrl(path).data.publicUrl;
    },
    report: async (me, r) => { ok(await sb.from('reports').insert({ reporter_id: me, kind: r.kind, target_id: r.targetId, author_id: r.authorId, reason: r.reason })); },
    blocks: async me => (ok(await sb.from('blocks').select('blocked_id').eq('blocker_id', me)) as { blocked_id: string }[]).map(b => b.blocked_id),
    setBlock: async (me, target, on) => { ok(on ? await sb.from('blocks').upsert({ blocker_id: me, blocked_id: target }, { ignoreDuplicates: true }) : await sb.from('blocks').delete().eq('blocker_id', me).eq('blocked_id', target)); },
    deletePost: async (me, id) => {
      const urls = (x: unknown) => new Set((JSON.stringify(x) || '').match(new RegExp(`/media/${me}/[^"?\\\\]+`, 'g')) || []);
      const gone = urls(ok(await sb.from('posts').select('page').eq('id', id).eq('author_id', me)));
      ok(await sb.from('posts').delete().eq('id', id).eq('author_id', me));
      if (!gone.size) return;
      // 필렛은 이미 지웠으니, 사진 정리는 실패해도 괜찮아요. 남은 것을 확인하지 못하면 사진을 지우지 않아요.
      try {
        const used = urls([ok(await sb.from('posts').select('page').eq('author_id', me)), ok(await sb.from('profiles').select('photo_url').eq('id', me))]);
        const paths = [...gone].filter(u => !used.has(u)).map(u => u.slice('/media/'.length));
        if (paths.length) await sb.storage.from('media').remove(paths);
      } catch { /* 다음에 탈퇴할 때 함께 지워져요 */ }
    },
    savePost: async (me, page, hidden) => { ok(await sb.from('posts').upsert({ id: page.id, author_id: me, page, hidden, published_at: page.publishedAt || new Date().toISOString() })); },
  };
}
