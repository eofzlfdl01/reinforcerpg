// 마을 불과 용암 틈처럼 제자리에서 계속 움직이는 배경. 화면 근처 것만 그림을 빌려 쓰고(PropRenderer 가 부름) 나가면 돌려준다.

import Phaser from 'phaser';
import { GROUND_GLOW, TOWN_FIRE, type FireSpot } from '../data/townArt';
import { FX_SHEETS } from '../data/skillFx';
import { Settings } from '../game/settings';
import { LAYER } from './layers';

type Img = Phaser.GameObjects.Image;
const ADD = Phaser.BlendModes.ADD;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export interface Live {
  /** alpha = 앞을 가려서 비칠 때의 흐림 */
  update(t: number, dt: number, alpha: number): void;
  free(): void;
}

export class LivePool {
  private pool: Img[] = [];
  constructor(private scene: Phaser.Scene) {}
  take(key: string, frame?: number): Img {
    const i = this.pool.pop() ?? this.scene.add.image(0, 0, key);
    return i.setTexture(key, frame).setVisible(true).setAlpha(1).setScale(1).setRotation(0).setOrigin(0.5).clearTint().setBlendMode(Phaser.BlendModes.NORMAL).setFlip(false, false);
  }
  give(i: Img): void {
    i.setVisible(false);
    this.pool.push(i);
  }
}

/** 갈라진 틈의 빛: 두 그림을 엇갈려 밝혀 속이 흐르는 것처럼 */
export function groundGlow(pool: LivePool, key: string, frames: [number, number], sx: number, sy: number, scale: number, flip: boolean, alpha: number): Live {
  const G = GROUND_GLOW;
  const imgs = frames.map((f) => pool.take(key, f).setBlendMode(ADD).setPosition(sx, sy).setScale(scale).setFlipX(flip).setDepth(LAYER.decor + 1));
  const seed = Math.random() * 20;
  return {
    update: (t) => {
      const k = 0.5 + 0.5 * Math.sin(t * G.speed + seed);
      const breath = 1 + Math.sin(t * G.breath + seed * 2) * G.swing;
      imgs[0].setAlpha(alpha * breath * (0.2 + 0.8 * k));
      imgs[1].setAlpha(alpha * breath * (1 - 0.8 * k));
    },
    free: () => imgs.forEach((i) => pool.give(i)),
  };
}

/** 타는 불: 불길 몇 개 + 바닥 불빛 + 가끔 오르는 불티. k0 = 전체 크기 배수 */
export function townFire(pool: LivePool, spot: FireSpot, sx: number, sy: number, depth: number, k0 = 1): Live {
  const F = TOWN_FIRE;
  const S = FX_SHEETS.fx_hearth;
  const seed = Math.random() * 50;
  const flames = spot.flames.map(([x, up, s, wide], i) => {
    const row = (i + Math.floor(seed)) % F.kinds;
    return { img: pool.take('fx_hearth', row * S.n).setOrigin(0.5, F.foot).setPosition(sx + x * k0, sy - up * k0).setDepth(depth + 0.1 + i * 0.01).setFlipX(i % 2 === 1), row: row * S.n, off: Math.random() * S.n, fps: S.fps * rnd(F.speed[0], F.speed[1]), s: s * k0, wide: wide ?? 1 };
  });
  const top = Math.max(...spot.flames.map((f) => f[1]));
  const glow = pool.take('fx_glow').setBlendMode(ADD).setTint(F.glow.color).setPosition(sx, sy - (spot.glowUp ?? 0) * k0).setDepth(spot.glowUp ? depth + 0.05 : LAYER.decor + 2);
  // 불티: 몇 개가 돌아가며 오름
  const n = Settings.quality === 'low' ? Math.ceil(spot.cinders / 2) : spot.cinders;
  const cinders = Array.from({ length: n }, (_, i) => ({ img: pool.take('fx_cinder').setBlendMode(ADD).setDepth(depth + 0.2).setAlpha(0), t: -rnd(0, 2) - i * 0.6, life: 1, x: 0, sway: 0, up: 0, s: 0 }));
  return {
    update: (t, dt, alpha) => {
      // 불빛의 흔들림: 빠른 떨림과 느린 숨을 섞음
      const f = 1 + Math.sin(t * 7.3 + seed) * 0.07 + Math.sin(t * 12.9 + seed * 3) * 0.05 + Math.sin(t * 2.1 + seed) * 0.06;
      for (const q of flames) q.img.setFrame(q.row + (Math.floor(t * q.fps + q.off) % S.n)).setScale(q.s * q.wide, q.s * (0.94 + 0.1 * f * Math.sin(t * 1.7 + q.off))).setAlpha(F.alpha * alpha);
      const w = spot.glow * f * k0;
      glow.setDisplaySize(w, spot.glowUp ? w * 0.8 : w * 0.5).setAlpha(F.glow.alpha * f * alpha);
      for (const c of cinders) {
        c.t += dt;
        if (c.t < 0) continue;
        if (c.t >= c.life) {
          // 다음 불티
          c.t = -rnd(F.cinder.wait[0], F.cinder.wait[1]);
          c.life = rnd(F.cinder.life[0], F.cinder.life[1]);
          c.x = rnd(-1, 1) * spot.glow * 0.07;
          c.sway = rnd(-1, 1);
          c.up = rnd(F.cinder.up[0], F.cinder.up[1]);
          c.s = rnd(F.cinder.scale[0], F.cinder.scale[1]);
          c.img.setAlpha(0);
          continue;
        }
        const k = c.t / c.life;
        c.img.setPosition(sx + (c.x + Math.sin(k * 5 + c.sway * 4) * 5 * k + c.sway * 12 * k) * k0, sy - (top + 18 + c.up * (1 - (1 - k) ** 1.4)) * k0);
        c.img.setScale(c.s * k0 * (1 - k * 0.5)).setTint(k < 0.3 ? 0xffb060 : k < 0.65 ? 0xf06a20 : 0xa82c0c).setAlpha(Math.min(1, k * 10) * (1 - k * k) * alpha);
      }
    },
    free: () => {
      for (const q of flames) pool.give(q.img);
      for (const c of cinders) pool.give(c.img);
      pool.give(glow);
    },
  };
}
