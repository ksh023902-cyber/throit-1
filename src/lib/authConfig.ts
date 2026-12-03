/**
 * 로그인 서비스(Supabase Auth) 연결 정보.
 * Supabase 대시보드 → Project Settings → API(또는 Data API)에 나오는 Project URL과 공개 키(anon / publishable key)를 쓰면 돼요.
 * 이 두 값은 웹페이지에 그대로 공개되는 "공개용" 값이라 괜찮아요. service_role(secret) 키는 절대 넣지 마세요.
 * 배포할 때는 GitHub 저장소 Variables의 SUPABASE_URL, SUPABASE_ANON_KEY가 VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY로 들어와요.
 */
const env = import.meta.env ?? {};
export const supabaseConfig = {
  url: env.VITE_SUPABASE_URL || '',
  anonKey: env.VITE_SUPABASE_ANON_KEY || '',
};
export const authConfigured = () => !!(supabaseConfig.url && supabaseConfig.anonKey);
