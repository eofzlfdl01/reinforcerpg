import { defineConfig, type Plugin } from 'vite';

// 웹(GitHub Pages): https://eofzlfdl01.github.io/reinforcerpg/ 이므로 base 경로를 맞춘다.
// 폰 앱(Capacitor):  이면 파일 기준 상대 경로('./')로 만든다.

// 그림·게임 버전: 올릴 때마다 바뀜.
// - 그림 주소 끝에 ?v= 로 붙여 폰 브라우저가 예전 그림을 그대로 쓰지 않게 (유저: 아이콘이 안 바뀜)
// - version.json 으로도 내보내서, 홈 화면 바로가기처럼 첫 페이지를 오래 붙잡는 경우 게임이 스스로 새 버전을 알아채고 다시 불러옴
const ASSET_V = Date.now().toString(36);

function versionFile(): Plugin {
  return {
    name: 'version-file',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ v: ASSET_V }) });
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: mode === 'app' ? './' : '/reinforcerpg/',
  define: { __ASSET_V__: JSON.stringify(ASSET_V) },
  plugins: [versionFile()],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 2000,
  },
}));
