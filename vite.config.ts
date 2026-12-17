import { defineConfig } from 'vite';

// 웹(GitHub Pages): https://eofzlfdl01.github.io/reinforcerpg/ 이므로 base 경로를 맞춘다.
// 폰 앱(Capacitor):  이면 파일 기준 상대 경로('./')로 만든다.
export default defineConfig(({ mode }) => ({
  base: mode === 'app' ? './' : '/reinforcerpg/',
  // 그림 버전: 올릴 때마다 바뀜 → 그림 주소 끝에 ?v= 로 붙여 폰 브라우저가 예전 그림을 그대로 쓰지 않게 (유저: 아이콘이 안 바뀜)
  define: { __ASSET_V__: JSON.stringify(Date.now().toString(36)) },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 2000,
  },
}));
