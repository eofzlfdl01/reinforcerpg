// 몬스터의 투사체, 패턴 예고(바닥 경고 영역), 독 웅덩이.
// [ONLINE] 투사체·장판 판정은 서버에서 하고 결과(맞았는지)를 내려준다.

import Phaser from 'phaser';
import { FX_SHEETS } from '../data/skillFx';
import { PROJECTILES, type Element, type ProjectileKind } from '../data/monsters';
import { isWalkable, type Grid } from '../core/collision';
import type { Vec2 } from '../core/vec';
import { ISO_UNIT, isoX, isoY } from '../render/iso';
import { LAYER } from '../render/layers';
import type { Lighting } from '../render/lighting';

interface Projectile {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  radius: number;
  damage: number;
  /** 쏜 몹 (응징의 오라 원거리 반사) */
  source?: unknown;
  element: Element;
  glow: number;
}

interface Telegraph {
  circles: { x: number; y: number; r: number }[];
  t: number;
  warn: number;
  color: number;
  onFire: () => void;
  /** 부채꼴 (왕의 심판·모래폭풍 등): 가운데·반지름·방향·반각 */
  sector?: { x: number; y: number; r: number; a: number; half: number };
  /** 안전한 자리 (푸른 고리, 금 없음) */
  safe?: boolean;
  /** 금 모양 (원마다 갈래별 꺾인 점들, 0~1 비율) */
  cracks: { a: number; pts: { r: number; o: number }[] }[][];
}

/** 색을 어둡게 (0~1 배) */
function dim(color: number, k: number): number {
  const r = Math.round(((color >> 16) & 255) * k);
  const g = Math.round(((color >> 8) & 255) * k);
  const b = Math.round((color & 255) * k);
  return (r << 16) | (g << 8) | b;
}

/** 바닥 금: 가운데에서 바깥으로 꺾이며 뻗는 갈래 */
function makeCracks(): { a: number; pts: { r: number; o: number }[] }[] {
  const n = 6 + Math.floor(Math.random() * 3);
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
    const pts = [];
    for (let k = 1; k <= 4; k++) pts.push({ r: k / 4, o: (Math.random() - 0.5) * 0.35 });
    out.push({ a, pts });
  }
  return out;
}

interface Pool {
  x: number;
  y: number;
  r: number;
  t: number;
  dps: number;
  element: Element;
}

export interface HazardTarget extends Vec2 {
  radius: number;
  alive: boolean;
  /** 도약 중이면 맞지 않음 */
  invulnerable: boolean;
}

export class Hazards {
  private projectiles: Projectile[] = [];
  private pool: Phaser.GameObjects.Image[] = [];
  private telegraphs: Telegraph[] = [];
  private pools: Pool[] = [];
  private gfx: Phaser.GameObjects.Graphics;
  private time = 0;

  constructor(private scene: Phaser.Scene) {
    this.gfx = scene.add.graphics().setDepth(LAYER.decal + 30);
  }

  shoot(x: number, y: number, dir: Vec2, kind: ProjectileKind, speed: number, damage: number, element: Element, source?: unknown): void {
    const def = PROJECTILES[kind];
    const img = this.pool.pop() ?? this.scene.add.image(0, 0, def.texture);
    // 유저: 형광 구슬이 분위기와 안 맞음 → 일반 섞기 + 눌린 색 (빛은 약하게)
    const sheet = FX_SHEETS[def.texture];
    img.setTexture(def.texture, sheet ? 0 : undefined).setVisible(true).setBlendMode(Phaser.BlendModes.NORMAL).setOrigin(sheet ? 0.82 : 0.5, 0.5).setScale(def.scale).setTint(def.tint ?? 0xffffff);
    const sd = { x: (dir.x - dir.y), y: (dir.x + dir.y) / 2 };
    img.setRotation(Math.atan2(sd.y, sd.x));
    this.projectiles.push({ img, x, y, vx: dir.x * speed, vy: dir.y * speed, life: def.life, radius: def.radius, damage, element, glow: def.glow, source });
  }

  /** 바닥 경고 영역: warn초 동안 차오른 뒤 onFire 호출 */
  telegraph(circles: { x: number; y: number; r: number }[], warn: number, onFire: () => void, color = 0xff3020): void {
    this.telegraphs.push({ circles, t: 0, warn, color, onFire, cracks: circles.map(() => makeCracks()) });
  }

  /** 부채꼴 경고 (dir = 월드 방향 라디안, half = 반각 라디안) */
  telegraphSector(x: number, y: number, r: number, a: number, half: number, warn: number, onFire: () => void, color = 0xff3020): void {
    this.telegraphs.push({ circles: [], t: 0, warn, color, onFire, cracks: [], sector: { x, y, r, a, half } });
  }

  /** 여기로 숨으라는 표시 */
  safeSpot(circles: { x: number; y: number; r: number }[], sec: number): void {
    this.telegraphs.push({ circles, t: 0, warn: sec, color: 0x70c8ff, onFire: () => {}, cracks: circles.map(() => []), safe: true });
  }

  /** 아무 웅덩이 안의 무작위 점 (거품 연출용, 없으면 null) */
  randomPoolPoint(): { x: number; y: number; element: Element } | null {
    if (!this.pools.length) return null;
    const p = this.pools[Math.floor(Math.random() * this.pools.length)];
    const a = Math.random() * Math.PI * 2;
    const d = Math.sqrt(Math.random()) * p.r;
    return { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, element: p.element };
  }

  addPool(x: number, y: number, r: number, duration: number, dps: number, element: Element): void {
    this.pools.push({ x, y, r, t: duration, dps, element });
  }

  clear(): void {
    for (const p of this.projectiles) {
      p.img.setVisible(false);
      this.pool.push(p.img);
    }
    this.projectiles.length = 0;
    this.telegraphs.length = 0;
    this.pools.length = 0;
    this.gfx.clear();
  }

  update(dt: number, grid: Grid, target: HazardTarget, onHit: (damage: number, element: Element, source?: unknown, pool?: boolean) => void, lighting: Lighting): void {
    this.time += dt;
    // 투사체
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      let dead = p.life <= 0 || !isWalkable(grid, p.x, p.y);
      if (!dead && target.alive && !target.invulnerable) {
        const dx = p.x - target.x;
        const dy = p.y - target.y;
        const r = p.radius + target.radius;
        if (dx * dx + dy * dy < r * r) {
          onHit(p.damage, p.element, p.source);
          dead = true;
        }
      }
      const sx = isoX(p.x, p.y);
      const sy = isoY(p.x, p.y) - 30;
      p.img.setPosition(sx, sy).setDepth(isoY(p.x, p.y) + 2);
      const S = FX_SHEETS[p.img.texture.key];
      if (S) p.img.setFrame(Math.floor(this.time * S.fps + i * 3) % S.n);
      if (p.glow) lighting.addLight(sx, sy, 45, 0.22);
      if (dead) {
        p.img.setVisible(false);
        this.pool.push(p.img);
        this.projectiles.splice(i, 1);
      }
    }

    const g = this.gfx;
    g.clear();

    // 투사체 꼬리: 어두운 연기
    for (const p of this.projectiles) {
      if (!p.glow) continue;
      const sp = Math.hypot(p.vx, p.vy) || 1;
      for (let k = 1; k <= 3; k++) {
        const bx = p.x - (p.vx / sp) * 0.35 * k;
        const by = p.y - (p.vy / sp) * 0.35 * k;
        g.fillStyle(0x0a0608, 0.35 - k * 0.08).fillCircle(isoX(bx, by), isoY(bx, by) - 30, 9 - k * 1.5);
      }
    }

    // 독 웅덩이
    for (let i = this.pools.length - 1; i >= 0; i--) {
      const p = this.pools[i];
      p.t -= dt;
      if (p.t <= 0) {
        this.pools.splice(i, 1);
        continue;
      }
      const fade = Math.min(1, p.t);
      const w = p.r * ISO_UNIT;
      const sx = isoX(p.x, p.y);
      const sy = isoY(p.x, p.y);
      g.fillStyle(0x1a2410, 0.5 * fade).fillEllipse(sx, sy, w * 2, w);
      g.fillStyle(0x4a6a28, 0.16 * fade * (0.7 + Math.sin(this.time * 4 + i) * 0.3)).fillEllipse(sx, sy, w * 1.3, w * 0.65);
      lighting.addLight(sx, sy, w, 0.12 * fade);
      if (target.alive && !target.invulnerable && (target.x - p.x) ** 2 + (target.y - p.y) ** 2 < p.r * p.r) {
        onHit(p.dps * dt, p.element, undefined, true);
      }
    }

    // 경고 영역 (유저: 밝은 원은 분위기와 안 맞음) → 땅이 어둡게 그늘지고 금이 퍼지다가, 터지기 직전 금 사이가 달아오름
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const tg = this.telegraphs[i];
      tg.t += dt;
      const k = Math.min(1, tg.t / tg.warn);
      const hot = Math.max(0, (k - 0.6) / 0.4); // 마지막 40% 동안 달아오름
      const crack = dim(tg.color, 0.35 + 0.45 * hot);
      if (tg.sector) {
        const s = tg.sector;
        const fan = (r: number) => {
          g.beginPath();
          g.moveTo(isoX(s.x, s.y), isoY(s.x, s.y));
          const n = 28;
          for (let q = 0; q <= n; q++) {
            const a = s.a - s.half + (2 * s.half * q) / n;
            g.lineTo(isoX(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r), isoY(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r));
          }
          g.closePath();
        };
        g.fillStyle(0x000000, 0.16 + 0.2 * k);
        fan(s.r);
        g.fillPath();
        g.fillStyle(dim(tg.color, 0.5), 0.1 + 0.28 * k);
        fan(s.r * k);
        g.fillPath();
        g.lineStyle(2, dim(tg.color, 0.55 + 0.4 * hot), 0.5 + 0.4 * k);
        fan(s.r);
        g.strokePath();
      }
      if (tg.safe) {
        for (const c of tg.circles) {
          const w = c.r * ISO_UNIT;
          const pulse = 0.6 + Math.sin(tg.t * 9) * 0.25;
          g.fillStyle(tg.color, 0.1 + 0.1 * pulse).fillEllipse(isoX(c.x, c.y), isoY(c.x, c.y), w * 2, w);
          g.lineStyle(2.5, tg.color, 0.45 + 0.4 * pulse).strokeEllipse(isoX(c.x, c.y), isoY(c.x, c.y), w * 2, w);
        }
      } else tg.circles.forEach((c, ci) => {
        const w = c.r * ISO_UNIT;
        const sx = isoX(c.x, c.y);
        const sy = isoY(c.x, c.y);
        // 그늘: 바깥 테두리는 처음부터 희미하게, 안쪽 그늘은 점점 진하게
        g.fillStyle(0x000000, 0.18 + 0.3 * k).fillEllipse(sx, sy, w * 2, w);
        g.lineStyle(1.5, dim(tg.color, 0.4), 0.35 + 0.3 * k).strokeEllipse(sx, sy, w * 2, w);
        // 금: 가운데에서 차오르는 만큼 뻗는다 (아이소라 세로는 절반)
        g.lineStyle(2, crack, 0.55 + 0.4 * hot);
        for (const br of tg.cracks[ci]) {
          g.beginPath();
          g.moveTo(sx, sy);
          for (const pt of br.pts) {
            if (pt.r > k + 0.001) break;
            const a = br.a + pt.o;
            g.lineTo(sx + Math.cos(a) * w * pt.r, sy + Math.sin(a) * w * 0.5 * pt.r);
          }
          g.strokePath();
        }
        if (hot > 0) lighting.addLight(sx, sy, w * 0.8, 0.25 * hot);
      });
      if (tg.t >= tg.warn) {
        this.telegraphs.splice(i, 1);
        tg.onFire();
      }
    }
  }
}
