/** 로그인과 좋아요·댓글·팔로우가 같은 로그인 세션을 쓰도록 Supabase 연결을 하나만 만들어요. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { supabaseConfig } from './authConfig';

/** 로그인 요청이 응답 없이 멈추면 20초 뒤에 끊어서, 화면이 '로그인 중…'에 머물지 않게 해요. */
const fetchWithLimit: typeof fetch = (input, init) => String(input instanceof Request ? input.url : input).includes('/auth/v1/') && !init?.signal ? fetch(input, { ...init, signal: AbortSignal.timeout(20_000) }) : fetch(input, init);

let client: SupabaseClient | null = null;
export function getSupabase(): SupabaseClient {
  // 로그인하고 돌아오면 주소의 ?code=…를 읽어 세션을 만들어요(PKCE). 세션은 이 기기 localStorage에 기억돼요.
  return client ||= createClient(supabaseConfig.url, supabaseConfig.anonKey, { global: { fetch: fetchWithLimit }, auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } });
}

/**
 * 비밀번호 재설정 메일만 보내는 연결. PKCE로 보내면 메일의 링크가 요청한 브라우저에서만 열려서,
 * 앱에서 요청하고 Safari나 메일 앱에서 누르면 아무 일도 일어나지 않아요. 이 연결로 보낸 링크는 어디서 눌러도 열려요.
 */
export const recoverySender = () => createClient(supabaseConfig.url, supabaseConfig.anonKey, { global: { fetch: fetchWithLimit }, auth: { flowType: 'implicit', storageKey: 'throit-recovery', detectSessionInUrl: false, persistSession: false, autoRefreshToken: false } });
