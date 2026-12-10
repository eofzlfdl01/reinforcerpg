import Phaser from 'phaser';
import { DISPLAY } from './data/display';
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

let resizeTimer = 0;
window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    const s = logicalSize();
    if (s.width !== game.scale.width) game.scale.setGameSize(s.width, s.height);
    game.scale.refresh();
  }, 150);
});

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

// 개발 중 디버깅용
if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;
