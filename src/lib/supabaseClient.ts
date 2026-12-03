/** 로그인과 좋아요·댓글·팔로우가 같은 로그인 세션을 쓰도록 Supabase 연결을 하나만 만들어요. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { supabaseConfig } from './authConfig';

let client: SupabaseClient | null = null;
export function getSupabase(): SupabaseClient {
  // 로그인하고 돌아오면 주소의 ?code=…를 읽어 세션을 만들어요(PKCE). 세션은 이 기기 localStorage에 기억돼요.
  return client ||= createClient(supabaseConfig.url, supabaseConfig.anonKey, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } });
}
