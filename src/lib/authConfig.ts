/**
 * 로그인 서비스(Firebase Authentication) 연결 정보.
 * Firebase 콘솔 → 프로젝트 설정 → 내 앱(웹)에 나오는 firebaseConfig 값을 아래에 붙여 넣으면 돼요.
 * 이 값들은 웹페이지에 그대로 공개되는 "공개용" 값이라 저장소에 올려도 괜찮아요(비밀 키가 아니에요).
 * 빌드할 때 VITE_FIREBASE_API_KEY 같은 환경 변수를 주면 그 값이 먼저 쓰여요.
 */
const env = import.meta.env ?? {};
export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || '',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: env.VITE_FIREBASE_PROJECT_ID || '',
  appId: env.VITE_FIREBASE_APP_ID || '',
};
export const authConfigured = () => !!(firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.appId);
