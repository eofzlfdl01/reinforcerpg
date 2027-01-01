// 몬스터의 투사체, 패턴 예고(바닥 경고 영역), 독 웅덩이.
// [ONLINE] 투사체·장판 판정은 서버에서 하고 결과(맞았는지)를 내려준다.

import Phaser from 'phaser';
import { FX_SHEETS } from '../data/skillFx';
import { WARN, WARN_CELL, warnFrames, warnOf, type WarnKind } from '../data/warnFx';
import { PROJECTILES, type Element, type ProjectileKind } from '../data/monsters';
import { isWalkable, type Grid } from '../core/collision';
import type { Vec2 } from '../core/vec';
import { GroundLayer } from '../render/groundLayer';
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
  /** 한 번에 같이 쏜 묶음: 하나가 맞으면 나머지는 닿아도 피해 없이 사라짐 */
  once?: { hit: boolean };
  element: Element;
  glow: number;
  turn?: ShotTurn & { t: number };
}

/** 날아가다 at초에 멈추고, wait초 뒤에 다시 겨눈 쪽으로 speed 로 날아간다 (life초 뒤 사라짐) */
export interface ShotTurn { at: number; wait: number; speed: number; life: number; aim(x: number, y: number): Vec2 }

type Circle = { x: number; y: number; r: number };
type Img = Phaser.GameObjects.Image;

interface Telegraph {
  /** 겹쳐서 넘기는 두 장 (지금 장, 다음 장) */
  parts: [Img, Img][];
  /** 불빛 자리 */
  lights: Circle[];
  /** 장 수 */
  n: number;
  t: number;
  warn: number;
  onFire: () => void;
  /** 터진 뒤 사라지는 중 (남은 초) */
  out?: number;
}

/** 자리마다 다르지만 같은 자리는 늘 같은 방향 (예고가 그대로 웅덩이로 이어지게) */
function turnOf(x: number, y: number): number {
  const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return (v - Math.floor(v)) * Math.PI * 2;
}

/** 고리를 따라 놓는 불빛 자리 (skip 방향 = 빈틈, 어둡게 둔다) */
function around(x: number, y: number, r: number, size: number, n: number, skip?: number): Circle[] {
  const from = skip ?? 0;
  const out: Circle[] = [];
  for (let i = skip === undefined ? 0 : 1; i < n; i++) out.push({ x: x + Math.cos(from + (i / n) * Math.PI * 2) * r, y: y + Math.sin(from + (i / n) * Math.PI * 2) * r, r: size });
  return out;
}

interface Pool {
  x: number;
  y: number;
  r: number;
  t: number;
  dps: number;
  element: Element;
  imgs: [Img, Img];
  /** 한 줄기로 이어진 웅덩이: 여러 개를 겹쳐 밟아도 하나만 아프다 */
  trail?: { at: number };
  /** 이것을 따라 천천히 흐른다 (초당 v칸) */
  flow?: { to: Vec2; v: number };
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
  /** 아직 안 터진 자리가 있나 */
  get pending(): boolean {
    return this.telegraphs.some((q) => q.out === undefined);
  }
  private pools: Pool[] = [];
  /** 여기로 숨으라는 표시 */
  private safes: { img: Img; t: number; on?: Vec2 }[] = [];
  private ground: GroundLayer;
  private gfx: Phaser.GameObjects.Graphics;
  private time = 0;

  constructor(private scene: Phaser.Scene) {
    this.ground = new GroundLayer(scene, LAYER.decal + 30);
    this.gfx = scene.add.graphics().setDepth(LAYER.decal + 31);
  }

  shoot(x: number, y: number, dir: Vec2, kind: ProjectileKind, speed: number, damage: number, element: Element, source?: unknown, once?: { hit: boolean }, turn?: ShotTurn): void {
    const def = PROJECTILES[kind];
    const img = this.pool.pop() ?? this.scene.add.image(0, 0, def.texture);
    // 유저: 형광 구슬이 분위기와 안 맞음 → 일반 섞기 + 눌린 색 (빛은 약하게)
    const sheet = FX_SHEETS[def.texture];
    img.setTexture(def.texture, sheet ? 0 : undefined).setVisible(true).setBlendMode(Phaser.BlendModes.NORMAL).setOrigin(sheet ? 0.82 : 0.5, 0.5).setScale(def.scale).setTint(def.tint ?? 0xffffff);
    const sd = { x: (dir.x - dir.y), y: (dir.x + dir.y) / 2 };
    img.setRotation(Math.atan2(sd.y, sd.x));
    this.projectiles.push({ img, x, y, vx: dir.x * speed, vy: dir.y * speed, life: turn ? 99 : def.life, radius: def.radius, damage, element, glow: def.glow, source, once, turn: turn && { ...turn, t: 0 } });
  }

  private pair(key: string): [Img, Img] {
    return [this.ground.take(key, 0), this.ground.take(key, 1)];
  }

  /** 돌려준 것을 부르면 터지지 않고 사라진다 (기술이 깨졌을 때) */
  private warnBy(kind: WarnKind, parts: [Img, Img][], lights: Circle[], warn: number, onFire: () => void): () => void {
    for (const p of parts) for (const i of p) i.setAlpha(0);
    const tg: Telegraph = { parts, lights, n: warnFrames(kind), t: 0, warn, onFire };
    this.telegraphs.push(tg);
    return () => {
      if (tg.out !== undefined || !this.telegraphs.includes(tg)) return;
      for (const [, b] of parts) b.setAlpha(0);
      tg.out = WARN.fadeOut;
    };
  }

  /** 바닥 경고: warn초 동안 땅이 공격 종류대로 변해 간 뒤 onFire 호출 */
  telegraph(circles: Circle[], warn: number, onFire: () => void, kind: WarnKind = 'slam'): () => void {
    const parts = circles.map((c) => {
      const pr = this.pair(`warn_${kind}`);
      for (const i of pr) GroundLayer.disc(i, c.x, c.y, c.r, WARN.pad, turnOf(c.x, c.y));
      return pr;
    });
    return this.warnBy(kind, parts, circles, warn, onFire);
  }

  /** 줄 경고: (x, y) 에서 a 방향(월드 라디안)으로 len 만큼, 반너비 half. 시작 쪽부터 번져 간다 */
  telegraphLane(lanes: { x: number; y: number; a: number; len: number; half: number }[], warn: number, onFire: () => void, kind: 'slam' | 'fire' = 'slam'): () => void {
    const lights: Circle[] = [];
    const parts = lanes.map((l) => {
      const dx = Math.cos(l.a);
      const dy = Math.sin(l.a);
      for (let d = l.half; d < l.len; d += 2.4) lights.push({ x: l.x + dx * d, y: l.y + dy * d, r: l.half * 1.6 });
      const pr = this.pair(`warn_${kind}_lane`);
      for (const i of pr) {
        i.setOrigin(0, 0.5);
        GroundLayer.at(i, l.x - dx * l.half, l.y - dy * l.half, l.a);
        i.setScale(((l.len + l.half * 2) * ISO_UNIT) / WARN_CELL.lane.w, (l.half * 2 * WARN.lanePad * ISO_UNIT) / WARN_CELL.lane.h);
      }
      return pr;
    });
    return this.warnBy(kind, parts, lights, warn, onFire);
  }

  /** 숨결 부채꼴 (a = 월드 방향 라디안, half = 반각 라디안) */
  telegraphCone(x: number, y: number, r: number, a: number, half: number, warn: number, onFire: () => void, kind: 'fire' | 'cold' | 'poison'): void {
    const C = WARN.cone;
    const pr = this.pair(`warn_${kind}_cone`);
    const s = (r * ISO_UNIT * C.scale) / WARN_CELL.cone.w;
    for (const i of pr) {
      i.setOrigin(C.originX, 0.5);
      GroundLayer.at(i, x, y, a).setScale(s, (s * Math.sin(half)) / Math.sin((C.half * Math.PI) / 180));
    }
    this.warnBy(kind, [pr], [{ x: x + Math.cos(a) * r * 0.55, y: y + Math.sin(a) * r * 0.55, r: r * 0.55 }], warn, onFire);
  }

  /** 앞쪽 절반 (왕의 심판) */
  telegraphFan(x: number, y: number, r: number, a: number, warn: number, onFire: () => void): void {
    const pr = this.pair('warn_fire_fan');
    for (const i of pr) GroundLayer.disc(i, x, y, r, WARN.pad, a);
    this.warnBy('fire', [pr], [{ x: x + Math.cos(a) * r * 0.5, y: y + Math.sin(a) * r * 0.5, r: r * 0.7 }], warn, onFire);
  }

  /** 안쪽이 빈 고리 (두 겹 내려찍기의 바깥). r = 바깥 반지름 */
  telegraphRing(x: number, y: number, r: number, warn: number, onFire: () => void): void {
    const pr = this.pair('warn_slam_ring');
    for (const i of pr) GroundLayer.disc(i, x, y, r, WARN.pad, turnOf(x, y));
    this.warnBy('slam', [pr], around(x, y, r * 0.78, r * 0.32, 6), warn, onFire);
  }

  /** 한 군데(a 방향)만 빈 큰 원 (뿌리 파도) */
  telegraphGap(x: number, y: number, r: number, a: number, warn: number, onFire: () => void): void {
    const pr = this.pair('warn_root_gap');
    for (const i of pr) GroundLayer.disc(i, x, y, r, WARN.pad, a);
    this.warnBy('root', [pr], around(x, y, r * 0.66, r * 0.42, 7, a), warn, onFire);
  }

  /** 여기까지라는 둘레 (옭아매는 덩굴 · 되돌아가는 저주 · 역병 안개). on 을 주면 그것을 따라다닌다. 돌려준 것을 부르면 일찍 지운다 */
  reach(x: number, y: number, r: number, sec: number, tint: number, on?: Vec2): () => void {
    const q = { img: GroundLayer.disc(this.ground.take('fx_aim'), x, y, r, WARN.pad).setTint(tint).setAlpha(0), t: sec, on };
    this.safes.push(q);
    return () => {
      q.t = 0;
    };
  }

  /** 여기로 숨으라는 표시 */
  safeSpot(circles: Circle[], sec: number): void {
    for (const c of circles) this.safes.push({ img: GroundLayer.disc(this.ground.take('warn_safe'), c.x, c.y, c.r, WARN.pad, turnOf(c.x, c.y)).setAlpha(0), t: sec });
  }

  /** 아무 웅덩이 안의 무작위 점 (거품 연출용, 없으면 null) */
  randomPoolPoint(): { x: number; y: number; element: Element } | null {
    if (!this.pools.length) return null;
    const p = this.pools[Math.floor(Math.random() * this.pools.length)];
    const a = Math.random() * Math.PI * 2;
    const d = Math.sqrt(Math.random()) * p.r;
    return { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, element: p.element };
  }

  addPool(x: number, y: number, r: number, duration: number, dps: number, element: Element, trail?: { at: number }, flow?: { to: Vec2; v: number }): void {
    const kind = warnOf(element);
    const last = warnFrames(kind) - 1;
    const imgs: [Img, Img] = [this.ground.take(`warn_${kind}`, last), this.ground.take(`warn_${kind}`, last - 1)];
    for (const i of imgs) GroundLayer.disc(i, x, y, r, WARN.pad, turnOf(x, y));
    this.pools.push({ x, y, r, t: duration, dps, element, imgs, trail, flow });
  }

  clear(): void {
    for (const p of this.projectiles) {
      p.img.setVisible(false);
      this.pool.push(p.img);
    }
    this.projectiles.length = 0;
    for (const tg of this.telegraphs) for (const p of tg.parts) for (const i of p) this.ground.release(i);
    for (const p of this.pools) for (const i of p.imgs) this.ground.release(i);
    for (const q of this.safes) this.ground.release(q.img);
    this.telegraphs.length = 0;
    this.pools.length = 0;
    this.safes.length = 0;
    this.gfx.clear();
  }

  update(dt: number, grid: Grid, target: HazardTarget, onHit: (damage: number, element: Element, source?: unknown, pool?: boolean) => void, lighting: Lighting): void {
    this.time += dt;
    // 투사체
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const q = p.turn;
      if (q) {
        q.t += dt;
        if (q.t >= q.at) {
          // 허공에 멈춰 새로 겨눈다
          const d = q.aim(p.x, p.y);
          p.img.setRotation(Math.atan2((d.x + d.y) / 2, d.x - d.y));
          const go = q.t >= q.at + q.wait;
          p.vx = go ? d.x * q.speed : 0;
          p.vy = go ? d.y * q.speed : 0;
          if (go) {
            p.life = q.life;
            p.turn = undefined;
          }
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      let dead = p.life <= 0 || !isWalkable(grid, p.x, p.y);
      if (!dead && target.alive && !target.invulnerable) {
        const dx = p.x - target.x;
        const dy = p.y - target.y;
        const r = p.radius + target.radius;
        if (dx * dx + dy * dy < r * r) {
          if (!p.once?.hit) onHit(p.damage, p.element, p.source);
          if (p.once) p.once.hit = true;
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
        for (const q of p.imgs) this.ground.release(q);
        this.pools.splice(i, 1);
        continue;
      }
      if (p.flow) {
        const dx = p.flow.to.x - p.x;
        const dy = p.flow.to.y - p.y;
        const d = Math.hypot(dx, dy);
        const v = Math.min(d, p.flow.v * dt);
        if (d > 0.05 && isWalkable(grid, p.x + (dx / d) * v, p.y + (dy / d) * v)) {
          p.x += (dx / d) * v;
          p.y += (dy / d) * v;
          for (const g of p.imgs) g.setPosition(isoX(p.x, p.y), isoY(p.x, p.y) * 2);
        }
      }
      const fade = Math.min(1, p.t);
      const w = p.r * ISO_UNIT;
      const sx = isoX(p.x, p.y);
      const sy = isoY(p.x, p.y);
      // 끓는 것처럼 두 장 사이를 오간다
      p.imgs[0].setAlpha(fade * 0.92);
      p.imgs[1].setAlpha(fade * (0.4 + Math.sin(this.time * 3 + i * 1.7) * 0.4));
      lighting.addLight(sx, sy, w, 0.12 * fade);
      if (target.alive && !target.invulnerable && (target.x - p.x) ** 2 + (target.y - p.y) ** 2 < p.r * p.r && p.trail?.at !== this.time) {
        if (p.trail) p.trail.at = this.time;
        onHit(p.dps * dt, p.element, undefined, true);
      }
    }

    // 숨을 자리: 천천히 돌며 숨쉰다
    for (let i = this.safes.length - 1; i >= 0; i--) {
      const q = this.safes[i];
      q.t -= dt;
      q.img.rotation += dt * 0.35;
      if (q.on) q.img.setPosition(isoX(q.on.x, q.on.y), isoY(q.on.x, q.on.y) * 2);
      q.img.setAlpha(Math.min(1, q.img.alpha + dt * 5, Math.max(0, q.t) * 5) * (0.88 + Math.sin(this.time * 6) * 0.12));
      if (q.t > 0) continue;
      this.ground.release(q.img);
      this.safes.splice(i, 1);
    }

    // 경고: 앞뒤 두 장을 겹쳐 넘기며 땅이 변해 간다
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const tg = this.telegraphs[i];
      if (!tg) continue; // 터지면서 모두 지워졌을 때
      if (tg.out !== undefined) {
        tg.out -= dt;
        for (const [a] of tg.parts) a.setAlpha(Math.max(0, tg.out / WARN.fadeOut));
        if (tg.out > 0) continue;
        for (const p of tg.parts) for (const q of p) this.ground.release(q);
        this.telegraphs.splice(i, 1);
        continue;
      }
      tg.t += dt;
      const last = tg.n - 1;
      const k = Math.min(1, tg.t / tg.warn);
      const f = Math.min(last - 1, Math.floor(k * last));
      const u = (k * last - f) * (Math.PI / 2);
      const seen = Math.min(1, tg.t / Math.min(WARN.fadeIn, tg.warn * 0.3));
      for (const [a, b] of tg.parts) {
        a.setFrame(f, false, false).setAlpha(Math.cos(u) * seen);
        b.setFrame(f + 1, false, false).setAlpha(Math.sin(u) * seen);
      }
      const hot = Math.max(0, (k - 0.6) / 0.4);
      for (const c of tg.lights) lighting.addLight(isoX(c.x, c.y), isoY(c.x, c.y), c.r * ISO_UNIT * 0.9, seen * (WARN.light.base + WARN.light.hot * hot));
      if (tg.t >= tg.warn) {
        for (const [a, b] of tg.parts) {
          a.setFrame(last, false, false).setAlpha(1);
          b.setAlpha(0);
        }
        tg.out = WARN.fadeOut;
        tg.onFire();
      }
    }
  }
}
