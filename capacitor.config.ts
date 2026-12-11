import type { CapacitorConfig } from '@capacitor/cli';

// 폰 앱 설정 (Capacitor). 자세한 방법은 docs/앱_만들기.md
const config: CapacitorConfig = {
  appId: 'com.eofzlfdl01.darkreinforce',
  appName: '어둠의 강화',
  // `npm run build:app` 결과물
  webDir: 'dist',
  backgroundColor: '#050405',
  android: { backgroundColor: '#050405' },
  ios: { backgroundColor: '#050405', contentInset: 'never' },
};

export default config;
