import type { CapacitorConfig } from '@capacitor/cli';

// iOS 앱: dist(웹 빌드)를 앱 안에 넣어 띄워요. `npm run ios`로 빌드 → 복사 → Xcode 열기.
const config: CapacitorConfig = {
  appId: 'com.throit.app',
  appName: 'throit',
  webDir: 'dist',
  backgroundColor: '#000000',
  ios: { contentInset: 'never', backgroundColor: '#000000' },
};

export default config;
