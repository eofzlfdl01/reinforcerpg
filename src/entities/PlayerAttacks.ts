// 플레이어 스킬이 만든 것들: 투사체(화살·불꽃·얼음), 바닥 지속 범위(블리자드·화살비·화염벽·불타는 땅),
// 덫, 심판의 망치. 피해 계산은 월드 장면이 맡고, 여기서는 움직임과 "누구에게 닿았는지"만 판단한다.
// [ONLINE] 파티에서는 투사체 충돌 판정을 서버(또는 호스트)가 확정해야 한다.

import Phaser from 'phaser';
import { SKILL_BALANCE } from '../data/skills';
import type { Element } from '../data/monsters';
import { isWalkable, type Grid } from '../core/collision';
import type { Vec2 } from '../core/vec';
import { ISO_UNIT, isoX, isoY } from '../render/iso';
import { LAYER } from '../render/layers';
import type { Lighting } from '../render/lighting';
import type { Monster } from './Monster';

/** 맞았을 때 피해 내용 (월드가 계산) */
export interface HitSpec {
  /** 무기 피해 배율 (없으면 무기 피해 없음) */
  weaponMul?: number;
  /** 마법 피해 범위: 무기 피해의 % (flat이면 고정 피해) */
  magMin?: number;
  magMax?: number;
  /** magMin~magMax가 고정 피해 (시체 폭발 등). 몹 방어 무시 */
  flat?: boolean;
  /** 이 마법의 스킬 (힘·지능 중 높은 쪽을 쓰는 마법인지: core/stats.ts spellPower) */
  skill?: string;
  /** 몹 방어 무시 % */
  defIgnorePct?: number;
  element?: Element;
  bossMul?: number;
  slowPct?: number;
  slowDur?: number;
  stun?: number;
  /** 원거리 물리인지 (민첩 보너스) */
  ranged?: boolean;
  /** 넉백 세기 */
  knock?: 'basic' | 'heavy' | 'whirl';
}

export type HitFn = (m: Monster, spec: HitSpec, from: Vec2) => void;

interface Shot {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  radius: number;
  pierce: number;
  hit: Set<Monster>;
  /** 한 번에 같이 쏜 화살들이 나눠 쓰는 기록: 이미 맞은 몹은 repeatMul 만큼만 */
  volley?: { hit: Set<Monster>; repeatMul: number };
  spec: HitSpec;
  explode: number;
  glow: number;
  onExplode?: (x: number, y: number) => void;
}

interface Zone {
  x: number;
  y: number;
  /** 원 (반지름) 또는 선분 (x2,y2 + 폭) */
  r: number;
  x2?: number;
  y2?: number;
  t: number;
  tick: number;
  tickT: number;
  spec: HitSpec;
  color: number;
  kind: 'blizzard' | 'arrows' | 'fire' | 'burn';
  fxT: number;
}

interface Trap {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  trigger: number;
  radius: number;
  spec: HitSpec;
  life: number;
  armT: number;
}

interface Hammer {
  img: Phaser.GameObjects.Image;
  cx: number;
  cy: number;
  t: number;
  dur: number;
  radius: number;
  phase: number;
  x: number;
  y: number;
  spec: HitSpec;
  lastHit: Map<Monster, number>;
}

export interface FxCallbacks {
  /** 폭발·바닥 효과 연출 */
  burst(x: number, y: number, radius: number, color: number): void;
  /** 작은 불꽃 (kind: 바닥 효과 종류 → 원소에 맞는 파티클) */
  spark(x: number, y: number, color: number, kind?: string): void;
}

export class PlayerAttacks {
  private shots: Shot[] = [];
  private zones: Zone[] = [];
  private traps: Trap[] = [];
  private hammers: Hammer[] = [];
  private pool: Phaser.GameObjects.Image[] = [];
  private gfx: Phaser.GameObjects.Graphics;
  private time = 0;

  constructor(private scene: Phaser.Scene, private fx: FxCallbacks) {
    this.gfx = scene.add.graphics().setDepth(LAYER.decal + 25);
  }

  private img(key: string): Phaser.GameObjects.Image {
    const i = this.pool.pop() ?? this.scene.add.image(0, 0, key);
    return i.setTexture(key).setVisible(true).setAlpha(1).setScale(1).setRotation(0).clearTint().setBlendMode(Phaser.BlendModes.NORMAL);
  }

  private free(i: Phaser.GameObjects.Image): void {
    i.setVisible(false);
    this.pool.push(i);
  }

  get trapCount(): number {
    return this.traps.length;
  }

  shoot(o: {
    x: number; y: number; dir: Vec2; speed: number; range: number; radius: number; pierce: number;
    texture: string; tint: number; glow: number; scale: number; spec: HitSpec; explode?: number; onExplode?: (x: number, y: number) => void; volley?: Shot['volley'];
  }): void {
    const img = this.img(o.texture).setTint(o.tint).setScale(o.scale);
    if (o.glow) img.setBlendMode(Phaser.BlendModes.ADD);
    const sd = { x: o.dir.x - o.dir.y, y: (o.dir.x + o.dir.y) / 2 };
    img.setRotation(Math.atan2(sd.y, sd.x));
    this.shots.push({
      img, x: o.x, y: o.y, vx: o.dir.x * o.speed, vy: o.dir.y * o.speed, life: o.range / o.speed, radius: o.radius,
      pierce: o.pierce, hit: new Set(), spec: o.spec, explode: o.explode ?? 0, glow: o.glow, onExplode: o.onExplode, volley: o.volley,
    });
  }

  zone(z: Omit<Zone, 'tickT' | 'fxT'>): void {
    // 같은 장판은 최대 수까지만: 넘으면 가장 오래된 것을 없앤다 (겹쳐 깔아 피해가 수십 배가 되던 문제)
    const max = SKILL_BALANCE.limits.zoneMax[z.kind] ?? 99;
    const same = this.zones.filter((o) => o.kind === z.kind && o.t > 0);
    for (let i = 0; i <= same.length - max; i++) same[i].t = 0;
    this.zones.push({ ...z, tickT: 0, fxT: 0 });
  }

  placeTrap(x: number, y: number, trigger: number, radius: number, spec: HitSpec, max: number): void {
    if (this.traps.length >= max) {
      const old = this.traps.shift()!;
      this.free(old.img);
    }
    const img = this.img('trap_tex').setPosition(isoX(x, y), isoY(x, y)).setDepth(LAYER.decal + 6);
    this.traps.push({ img, x, y, trigger, radius, spec, life: 30, armT: 0.5 });
  }

  spawnHammers(cx: number, cy: number, count: number, dur: number, radius: number, spec: HitSpec): void {
    for (let i = 0; i < count; i++) {
      const img = this.img('hammer_tex').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe8a0);
      this.hammers.push({ img, cx, cy, t: 0, dur, radius, phase: (i / count) * Math.PI * 2, x: cx, y: cy, spec, lastHit: new Map() });
    }
  }

  clear(): void {
    for (const s of this.shots) this.free(s.img);
    for (const t of this.traps) this.free(t.img);
    for (const h of this.hammers) this.free(h.img);
    this.shots.length = 0;
    this.zones.length = 0;
    this.traps.length = 0;
    this.hammers.length = 0;
    this.gfx.clear();
  }

  private inRadius(monsters: readonly Monster[], x: number, y: number, r: number): Monster[] {
    const out: Monster[] = [];
    for (const m of monsters) {
      if (!m.alive || m.asleep) continue;
      const rr = r + m.radius;
      if ((m.x - x) ** 2 + (m.y - y) ** 2 <= rr * rr) out.push(m);
    }
    return out;
  }

  update(dt: number, monsters: readonly Monster[], grid: Grid, hit: HitFn, lighting: Lighting): void {
    if (dt <= 0) {
      this.drawZones();
      return;
    }
    this.time += dt;

    // ── 투사체
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      let dead = s.life <= 0;
      let blasted = false;
      if (!isWalkable(grid, s.x, s.y)) {
        dead = true;
        blasted = s.explode > 0;
      }
      if (!dead) {
        for (const m of this.inRadius(monsters, s.x, s.y, s.radius)) {
          if (s.hit.has(m)) continue;
          s.hit.add(m);
          if (s.explode > 0) {
            blasted = true;
            dead = true;
            break;
          }
          let sp = s.spec;
          if (s.volley) {
            const k = s.volley.repeatMul;
            if (s.volley.hit.has(m)) sp = { ...sp, weaponMul: sp.weaponMul && sp.weaponMul * k, magMin: sp.magMin && sp.magMin * k, magMax: sp.magMax && sp.magMax * k };
            s.volley.hit.add(m);
          }
          hit(m, sp, { x: s.x - s.vx, y: s.y - s.vy });
          if (s.pierce-- <= 0) {
            dead = true;
            break;
          }
        }
      }
      if (blasted) {
        for (const m of this.inRadius(monsters, s.x, s.y, s.explode)) hit(m, s.spec, { x: s.x, y: s.y });
        this.fx.burst(s.x, s.y, s.explode, s.img.tintTopLeft);
        s.onExplode?.(s.x, s.y);
      }
      const sx = isoX(s.x, s.y);
      const sy = isoY(s.x, s.y) - 28;
      s.img.setPosition(sx, sy).setDepth(isoY(s.x, s.y) + 3);
      if (s.glow) lighting.addLight(sx, sy, 80, 0.7);
      if (dead) {
        this.free(s.img);
        this.shots.splice(i, 1);
      }
    }

    // ── 바닥 지속 범위
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.t -= dt;
      z.tickT -= dt;
      z.fxT -= dt;
      if (z.tickT <= 0) {
        z.tickT += 1 / z.tick;
        const targets = z.x2 !== undefined ? this.onSegment(monsters, z) : this.inRadius(monsters, z.x, z.y, z.r);
        for (const m of targets) hit(m, z.spec, { x: z.x, y: z.y });
      }
      if (z.fxT <= 0) {
        z.fxT = z.kind === 'arrows' ? 0.05 : 0.09;
        const p = this.randomPoint(z);
        this.fx.spark(p.x, p.y, z.color, z.kind);
      }
      const cx = z.x2 !== undefined ? (z.x + z.x2) / 2 : z.x;
      const cy = z.y2 !== undefined ? (z.y + z.y2!) / 2 : z.y;
      if (z.kind !== 'arrows') lighting.addLight(isoX(cx, cy), isoY(cx, cy), Math.max(80, z.r * ISO_UNIT * 1.2), 0.5);
      if (z.t <= 0) this.zones.splice(i, 1);
    }
    this.drawZones();

    // ── 덫
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const t = this.traps[i];
      t.life -= dt;
      t.armT -= dt;
      t.img.setAlpha(0.7 + Math.sin(this.time * 6) * 0.3);
      const near = t.armT <= 0 && this.inRadius(monsters, t.x, t.y, t.trigger).length > 0;
      if (near || t.life <= 0) {
        if (near) {
          for (const m of this.inRadius(monsters, t.x, t.y, t.radius)) hit(m, t.spec, { x: t.x, y: t.y });
          this.fx.burst(t.x, t.y, t.radius, 0xff8030);
        }
        this.free(t.img);
        this.traps.splice(i, 1);
      }
    }

    // ── 심판의 망치: 나선으로 퍼져나간다
    for (let i = this.hammers.length - 1; i >= 0; i--) {
      const h = this.hammers[i];
      h.t += dt;
      const k = h.t / h.dur;
      const ang = h.phase + h.t * 4.2;
      const r = 0.6 + k * h.radius;
      h.x = h.cx + Math.cos(ang) * r;
      h.y = h.cy + Math.sin(ang) * r;
      const sx = isoX(h.x, h.y);
      const sy = isoY(h.x, h.y) - 26;
      h.img.setPosition(sx, sy).setRotation(h.t * 12).setDepth(isoY(h.x, h.y) + 2);
      lighting.addLight(sx, sy, 70, 0.6);
      for (const m of this.inRadius(monsters, h.x, h.y, 0.7)) {
        const last = h.lastHit.get(m) ?? -9;
        if (h.t - last < 0.45) continue;
        h.lastHit.set(m, h.t);
        hit(m, h.spec, { x: h.x, y: h.y });
      }
      if (h.t >= h.dur) {
        this.free(h.img);
        this.hammers.splice(i, 1);
      }
    }
  }

  private onSegment(monsters: readonly Monster[], z: Zone): Monster[] {
    const out: Monster[] = [];
    const dx = z.x2! - z.x;
    const dy = z.y2! - z.y;
    const L2 = dx * dx + dy * dy || 1;
    for (const m of monsters) {
      if (!m.alive || m.asleep) continue;
      const t = Math.max(0, Math.min(1, ((m.x - z.x) * dx + (m.y - z.y) * dy) / L2));
      const px = z.x + dx * t;
      const py = z.y + dy * t;
      const rr = z.r + m.radius;
      if ((m.x - px) ** 2 + (m.y - py) ** 2 <= rr * rr) out.push(m);
    }
    return out;
  }

  private randomPoint(z: Zone): Vec2 {
    if (z.x2 !== undefined) {
      const t = Math.random();
      return { x: z.x + (z.x2 - z.x) * t, y: z.y + (z.y2! - z.y) * t };
    }
    const a = Math.random() * Math.PI * 2;
    const d = Math.sqrt(Math.random()) * z.r;
    return { x: z.x + Math.cos(a) * d, y: z.y + Math.sin(a) * d };
  }

  private drawZones(): void {
    const g = this.gfx;
    g.clear();
    for (const z of this.zones) {
      const fade = Math.min(1, z.t * 2);
      if (z.x2 !== undefined) {
        const n = Math.max(2, Math.ceil(Math.hypot(z.x2 - z.x, z.y2! - z.y) / 0.6));
        for (let k = 0; k <= n; k++) {
          const x = z.x + ((z.x2 - z.x) * k) / n;
          const y = z.y + ((z.y2! - z.y) * k) / n;
          const w = z.r * ISO_UNIT * (1 + Math.sin(this.time * 9 + k * 1.7) * 0.08);
          g.fillStyle(z.color, 0.1 * fade).fillEllipse(isoX(x, y), isoY(x, y), w * 2.6, w * 1.3);
          g.fillStyle(z.color, 0.18 * fade).fillEllipse(isoX(x, y), isoY(x, y), w * 1.8, w * 0.9);
          g.fillStyle(0xffe0a0, 0.12 * fade).fillEllipse(isoX(x, y), isoY(x, y), w * 0.9, w * 0.45);
        }
      } else {
        const w = z.r * ISO_UNIT;
        const cx = isoX(z.x, z.y);
        const cy = isoY(z.x, z.y);
        const pulse = 1 + Math.sin(this.time * 4) * 0.04;
        const base = z.kind === 'burn' ? 0.16 : 0.12;
        g.fillStyle(z.color, base * 0.6 * fade).fillEllipse(cx, cy, w * 2.2 * pulse, w * 1.1 * pulse);
        g.fillStyle(z.color, base * fade).fillEllipse(cx, cy, w * 1.6, w * 0.8);
        g.fillStyle(z.color, base * 0.8 * fade).fillEllipse(cx, cy, w * 0.9, w * 0.45);
        g.lineStyle(2, z.color, 0.35 * fade).strokeEllipse(cx, cy, w * 2, w);
        g.lineStyle(1, 0xffffff, 0.12 * fade).strokeEllipse(cx, cy, w * 1.92, w * 0.96);
      }
    }
  }
}
