// 균열의 군주가 대검을 꽂은 자리: 땅이 갈라지고 보랏빛이 샌다 (어려움 마을마다 남아 있다)

import type Phaser from 'phaser';
import { HARD_TOWN } from '../data/lordVisit';
import { LAYER } from './layers';

type Img = Phaser.GameObjects.Image;
/** 갈라진 땅 그림 [장면, 크기, 뒤집기] — 균열 들판의 바닥 무늬를 겹쳐 쓴다 */
const PITS: [number, number, boolean][] = [[0, 1.4, false], [2, 1.1, true]];
const MOTES = 5;

export class Scar {
  /** 얼마나 벌어졌나 (0~1) */
  k: number;
  private pits: { im: Img; glow: Img; s: number }[];
  private pool: Img;
  private motes: Img[];

  constructor(scene: Phaser.Scene, private sx: number, private sy: number, k = 1) {
    this.k = k;
    this.pool = scene.add.image(sx, sy, 'fx_glow').setBlendMode('ADD').setTint(0x6a2ac0).setDepth(LAYER.decal + 6);
    this.pits = PITS.map(([f, s, flip]) => ({
      s,
      im: scene.add.image(sx, sy, 'gm_rift', f).setFlipX(flip).setDepth(LAYER.decal + 7),
      glow: scene.add.image(sx, sy, 'gm_rift_glow', f).setFlipX(flip).setBlendMode('ADD').setDepth(LAYER.decal + 8),
    }));
    this.motes = Array.from({ length: MOTES }, () => scene.add.image(sx, sy, 'fx_glow').setBlendMode('ADD').setTint(0x9a5cf0).setDepth(sy + 1));
    this.update(0, () => undefined);
  }

  /** t = 장면 시간 (초) */
  update(t: number, light: (sx: number, sy: number, r: number, k: number) => void): void {
    const k = this.k;
    const on = k > 0.01;
    const breath = 0.72 + Math.sin(t * 1.7) * 0.16 + Math.sin(t * 4.3) * 0.05;
    const w = 0.3 + 0.7 * k;
    this.pool.setVisible(on).setDisplaySize(300 * w, 132 * w).setAlpha(0.34 * k * breath);
    for (const p of this.pits) {
      p.im.setVisible(on).setScale(p.s * w).setAlpha(Math.min(1, k * 1.5));
      p.glow.setVisible(on).setScale(p.s * w).setAlpha(Math.min(1, k * 1.5) * breath);
    }
    this.motes.forEach((m, i) => {
      const q = (t * 0.24 + i / MOTES) % 1;
      const a = i * 2.4 + Math.floor(t * 0.24 + i / MOTES) * 1.9;
      m.setVisible(on)
        .setPosition(this.sx + Math.cos(a) * 46 + Math.sin(t * 1.3 + i) * 5, this.sy + Math.sin(a) * 16 - q * 62)
        .setDisplaySize(9 - q * 4, 9 - q * 4)
        .setAlpha(0.75 * k * Math.min(1, q * 5) * (1 - q));
    });
    if (on) light(this.sx, this.sy, HARD_TOWN.light * w, 0.85 * k * breath);
  }
}
