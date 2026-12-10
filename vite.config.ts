import { defineConfig } from 'vite';

// GitHub Pages 주소가 https://eofzlfdl01.github.io/reinforcerpg/ 이므로 base 경로를 맞춘다.
export default defineConfig({
  base: '/reinforcerpg/',
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 2000,
  },
});
