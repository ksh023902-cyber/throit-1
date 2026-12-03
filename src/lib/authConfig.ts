/**
 * 로그인 서비스(Supabase Auth) 연결 정보.
 * Supabase 대시보드 → Project Settings → API(또는 Data API)에 나오는 Project URL과 공개 키(anon / publishable key)를 쓰면 돼요.
 * 이 두 값은 웹페이지에 그대로 공개되는 "공개용" 값이라 괜찮아요. service_role(secret) 키는 절대 넣지 마세요.
 * 배포할 때는 GitHub 저장소 Variables의 SUPABASE_URL, SUPABASE_ANON_KEY가 VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY로 들어와요.
 */
const env = import.meta.env ?? {};
// 환경 변수가 없으면 아래 기본값을 써요. VITE_AUTH_DISABLED=1이면 로그인이 꺼진 상태로 돌아가요(브라우저 테스트용).
export const supabaseConfig = {
  url: env.VITE_SUPABASE_URL || 'https://qipynsktdxmyzmmnwmrt.supabase.co',
  anonKey: env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_GVRwOcIsizKA0FdYIy7r5Q_pFAWVTaN',
};
export const authConfigured = () => env.VITE_AUTH_DISABLED !== '1' && !!(supabaseConfig.url && supabaseConfig.anonKey);
