// 몬스터의 투사체, 패턴 예고(바닥 경고 영역), 독 웅덩이.
// [ONLINE] 투사체·장판 판정은 서버에서 하고 결과(맞았는지)를 내려준다.

import Phaser from 'phaser';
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
  element: Element;
  glow: number;
}

interface Telegraph {
  circles: { x: number; y: number; r: number }[];
  t: number;
  warn: number;
  color: number;
  onFire: () => void;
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

  shoot(x: number, y: number, dir: Vec2, kind: ProjectileKind, speed: number, damage: number, element: Element): void {
    const def = PROJECTILES[kind];
    const img = this.pool.pop() ?? this.scene.add.image(0, 0, def.texture);
    img.setTexture(def.texture).setVisible(true).setBlendMode(def.glow ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
    if (def.glow) img.setTint(def.glow);
    else img.clearTint();
    const sd = { x: (dir.x - dir.y), y: (dir.x + dir.y) / 2 };
    img.setRotation(Math.atan2(sd.y, sd.x));
    this.projectiles.push({ img, x, y, vx: dir.x * speed, vy: dir.y * speed, life: def.life, radius: def.radius, damage, element, glow: def.glow });
  }

  /** 바닥 경고 영역: warn초 동안 차오른 뒤 onFire 호출 */
  telegraph(circles: { x: number; y: number; r: number }[], warn: number, onFire: () => void, color = 0xff3020): void {
    this.telegraphs.push({ circles, t: 0, warn, color, onFire });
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

  update(dt: number, grid: Grid, target: HazardTarget, onHit: (damage: number, element: Element) => void, lighting: Lighting): void {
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
          onHit(p.damage, p.element);
          dead = true;
        }
      }
      const sx = isoX(p.x, p.y);
      const sy = isoY(p.x, p.y) - 30;
      p.img.setPosition(sx, sy).setDepth(isoY(p.x, p.y) + 2);
      if (p.glow) lighting.addLight(sx, sy, 70, 0.6);
      if (dead) {
        p.img.setVisible(false);
        this.pool.push(p.img);
        this.projectiles.splice(i, 1);
      }
    }

    const g = this.gfx;
    g.clear();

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
      g.fillStyle(0x50c030, 0.28 * fade).fillEllipse(sx, sy, w * 2, w);
      g.fillStyle(0x90ff50, 0.18 * fade * (0.7 + Math.sin(this.time * 6 + i) * 0.3)).fillEllipse(sx, sy, w * 1.4, w * 0.7);
      lighting.addLight(sx, sy, w * 1.2, 0.35 * fade);
      if (target.alive && !target.invulnerable && (target.x - p.x) ** 2 + (target.y - p.y) ** 2 < p.r * p.r) {
        onHit(p.dps * dt, p.element);
      }
    }

    // 경고 영역 (바닥이 붉게 차오름)
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const tg = this.telegraphs[i];
      tg.t += dt;
      const k = Math.min(1, tg.t / tg.warn);
      for (const c of tg.circles) {
        const w = c.r * ISO_UNIT;
        const sx = isoX(c.x, c.y);
        const sy = isoY(c.x, c.y);
        g.lineStyle(2, tg.color, 0.8).strokeEllipse(sx, sy, w * 2, w);
        g.fillStyle(tg.color, 0.12 + 0.2 * k).fillEllipse(sx, sy, w * 2 * k, w * k);
        lighting.addLight(sx, sy, w, 0.4);
      }
      if (tg.t >= tg.warn) {
        this.telegraphs.splice(i, 1);
        tg.onFire();
      }
    }
  }
}
