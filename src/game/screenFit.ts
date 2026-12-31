// 게임 그림을 화면에 꽉 차게. 폰을 세로로 켰다가 가로로 돌리면 세로 폭에 맞춘 작은 그림으로 굳던 것 (유저 화면 2027-01-01):
// Phaser 의 refresh() 는 옛 화면 크기로 먼저 그림을 맞춘 뒤에 새 크기를 읽고, 그 뒤로는 "바뀐 게 없다"며 다시 안 맞춘다.
// → 언제나 새 크기를 먼저 읽고 맞추고, 그래도 어긋나 있으면 다시 맞춘다.

import type Phaser from 'phaser';

/** 이만큼(px)까지는 맞은 것으로 봄 (반올림) */
const SLACK = 2;
/** 같은 화면 크기에서 다시 맞춰 보는 횟수 (안 맞는 채로 끝없이 다시 그리지 않게) */
const TRIES = 3;

/** 화면(box)에 꽉 찰 때의 그림 폭과 지금 폭(shown)이 다른가 */
export function isMisfit(box: { width: number; height: number }, game: { width: number; height: number }, shown: number): boolean {
  if (box.width < 1 || box.height < 1) return false;
  return Math.abs(Math.min(box.width, (box.height * game.width) / game.height) - shown) > SLACK;
}

export function fitScreen(game: Phaser.Game, size: { width: number; height: number }): void {
  const s = game.scale;
  s.getParentBounds();
  if (size.width !== s.width) s.setGameSize(size.width, size.height);
  else s.refresh();
}

/** 어긋난 채로 굳어 있으면 다시 맞춤 (가끔 부름) */
export function watchFit(game: Phaser.Game, size: () => { width: number; height: number }): () => void {
  let key = '';
  let left = TRIES;
  return () => {
    const box = (game.canvas?.parentNode as HTMLElement | null)?.getBoundingClientRect();
    if (!box) return;
    const now = `${box.width}x${box.height}`;
    if (now !== key) {
      key = now;
      left = TRIES;
    }
    if (left < 1 || !isMisfit(box, game.scale, game.canvas.getBoundingClientRect().width)) return;
    left--;
    fitScreen(game, size());
  };
}
