import { defineConfig } from 'vite';

// 웹(GitHub Pages): https://eofzlfdl01.github.io/reinforcerpg/ 이므로 base 경로를 맞춘다.
// 폰 앱(Capacitor):  이면 파일 기준 상대 경로('./')로 만든다.
export default defineConfig(({ mode }) => ({
  base: mode === 'app' ? './' : '/reinforcerpg/',
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 2000,
  },
}));
