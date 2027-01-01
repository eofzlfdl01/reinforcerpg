import Phaser from 'phaser';
import { DISPLAY, FPS_CAP_SLACK_MS, FPS_IDLE } from './data/display';
import { installErrorLog } from './game/errorLog';
import { onSettingsChange, Settings } from './game/settings';
import { Game } from './game/state';
import { Cloud } from './game/cloud';
import { fitScreen, watchFit } from './game/screenFit';
import { installBack } from './ui/back';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { UIScene } from './scenes/UIScene';
import { WorldScene } from './scenes/WorldScene';

/** 화면 비율에 맞춰 논리 해상도 가로 크기를 정한다 (세로는 고정) */
function logicalSize(): { width: number; height: number } {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const aspect = Phaser.Math.Clamp(Math.max(w, h) / Math.min(w, h), DISPLAY.minAspect, DISPLAY.maxAspect);
  return { width: Math.round(DISPLAY.logicalHeight * aspect), height: DISPLAY.logicalHeight };
}

// 새 버전 확인 (웹만): 홈 화면 바로가기는 첫 페이지를 오래 붙잡아서 새로 올린 게임·그림이 안 보일 수 있음 (유저: 껐다 켜도 안 바뀜)
// → 시작할 때 version.json 을 캐시 없이 읽어 다르면 주소에 버전을 붙여 새로 불러온다 (주소가 다르면 캐시를 안 씀)
if (import.meta.env.PROD && location.protocol.startsWith('http')) {
  fetch(import.meta.env.BASE_URL + 'version.json?t=' + Date.now(), { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((j: { v?: string } | null) => {
      if (j?.v && j.v !== __ASSET_V__ && new URLSearchParams(location.search).get('r') !== j.v) {
        location.replace(location.pathname + '?r=' + j.v);
      }
    })
    .catch(() => undefined);
}

const size = logicalSize();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: DISPLAY.backgroundColor,
  banner: false,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: size.width,
    height: size.height,
  },
  input: { activePointers: 4 },
  render: { antialias: true, powerPreference: 'high-performance' },
  scene: [BootScene, TitleScene, WorldScene, UIScene],
});

/** 화면 속도 고르기: 그리는 횟수 제한을 바꾼 뒤 루프를 다시 시작 (유저: 폰 발열) */
function applyFpsLimit(): void {
  const l = game.loop as Phaser.Core.TimeStep & { _limitRate: number };
  const w = game.scene.getScene('World') as WorldScene | null;
  const calm = !!w && !!game.scene.isActive('World') && (w.paused || w.isTown) && !w.visit;
  const lim = Settings.fpsCap && calm ? Math.min(Settings.fpsCap, FPS_IDLE) : Settings.fpsCap;
  if (l.fpsLimit === lim) return;
  const was = l.fpsLimit;
  l.fpsLimit = lim;
  l.hasFpsLimit = lim > 0;
  l._limitRate = lim > 0 ? 1000 / lim - FPS_CAP_SLACK_MS : 0;
  if (was > 0 && lim > 0) return; // 제한 값만 바뀜: 루프를 다시 켤 필요 없음
  l.sleep();
  l.wake();
}
onSettingsChange(applyFpsLimit);
game.events.once('ready', applyFpsLimit);
window.setInterval(applyFpsLimit, 250);

let resizeTimer = 0;
window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => fitScreen(game, logicalSize()), 150);
});
window.setInterval(watchFit(game, logicalSize), 500);

// 안드로이드: 첫 터치에 전체화면 + 가로 고정. (아이폰 사파리는 지원하지 않아 무시됨)
function enterFullscreen(e: PointerEvent): void {
  if (e.pointerType !== 'touch') return;
  const el = document.documentElement;
  if (document.fullscreenElement || !el.requestFullscreen) return;
  el.requestFullscreen({ navigationUI: 'hide' })
    .then(() => {
      const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      return orientation.lock?.('landscape');
    })
    .catch(() => {
      /* 지원하지 않는 브라우저 */
    });
}
window.addEventListener('pointerdown', enterFullscreen, { passive: true });
document.addEventListener('contextmenu', (e) => e.preventDefault());

installErrorLog(game, () => {
  const c = Game.save.characters[Game.slot];
  return c ? `${c.className} Lv${c.level} ${c.lastArea} ${c.difficulty}` : '첫 화면';
});
installBack(() => {
  if (Game.save.characters[Game.slot]) void Game.persist();
});
// 서버 저장: 다른 앱으로 나가거나 끌 때 + 오래 켜 두면 30분마다 (data/online.ts CLOUD)
const inWorld = () => game.scene.isActive('World');
const onLeavePage = () => {
  if (inWorld()) void Game.persist();
  Cloud.hide();
};
document.addEventListener('visibilitychange', () => document.hidden && onLeavePage());
window.addEventListener('pagehide', onLeavePage);
window.setInterval(() => Cloud.tick(), 60000);
Cloud.notice = (msg) => inWorld() && (game.scene.getScene('World') as WorldScene).toast(msg, '#ffb060');
// 폰이 공간이 모자랄 때 저장을 마음대로 지우지 않게 부탁
void navigator.storage?.persist?.().catch(() => undefined);

// 개발 중 디버깅용
if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;
