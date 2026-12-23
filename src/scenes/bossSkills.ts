// 사람꼴 보스 6종의 특별 기술과 일반 공격 (수치는 data/bossSkills.ts).
// 기술 하나 = 매 프레임 도는 작은 대본(run). 보스가 죽거나 장면이 바뀌면 바로 멈추고 뒷정리(end)를 한다.
// [ONLINE] 여럿이 싸울 때는 기술 시작·자리는 서버가 정하고, 화면은 이 대본으로 그린다.

import Phaser from 'phaser';
import { BLENDER_PREFIX } from '../data/art';
import { BOSS_SKILLS as K, type BossNormal } from '../data/bossSkills';
import { MONSTERS, type BossPatternId, type Element, type MonsterData } from '../data/monsters';
import { isWalkable, moveWithCollision, type Grid } from '../core/collision';
import { randRange, type Rng } from '../core/rng';
import { normalize, type Vec2 } from '../core/vec';
import { sfx } from '../audio/sfx';
import type { Hazards } from '../entities/Hazards';
import type { Monster } from '../entities/Monster';
import type { Player } from '../entities/Player';
import type { Effects } from '../render/effects';
import { ISO_UNIT, isoX, isoY } from '../render/iso';
import { LAYER } from '../render/layers';
import { TEX } from '../render/textures';

export interface BossHost {
  scene: Phaser.Scene;
  grid: Grid;
  rng: Rng;
  player: Player;
  effects: Effects;
  hazards: Hazards;
  /** 새 몹 하나 (기술로 생기는 것). level 은 보스와 같게 */
  spawn(data: MonsterData, x: number, y: number, by: Monster): Monster;
  inside(x: number, y: number, r: number): boolean;
  hurt(m: Monster, mul: number, el: Element): void;
  chill(pct: number, sec: number): void;
  toast(text: string, color: string): void;
  shake(big: boolean): void;
}

interface Run {
  m: Monster;
  t: number;
  step(dt: number, t: number): boolean;
  end?(): void;
}

const FX = { blood: 0xc04030, poison: 0x80d060, fire: 0xff7030, cold: 0x90d0ff, sand: 0xd0a860, rift: 0xb070ff };
const DEG = Math.PI / 180;

export class BossSkills {
  private runs: Run[] = [];
  private told = new Set<string>();
  /** 내 발자취 (과거의 나): 보스전 동안만 */
  private trail: { t: number; x: number; y: number; key: string; frame: string | number; flip: boolean; scale: number }[] = [];
  private trailT = 0;
  private clock = 0;

  constructor(private h: BossHost) {}

  update(dt: number, wantTrail: boolean): void {
    this.clock += dt;
    if (wantTrail) {
      this.trailT -= dt;
      if (this.trailT <= 0) {
        this.trailT = 0.05;
        const p = this.h.player;
        const g = p.ghost();
        if (g && p.alive) this.trail.push({ t: this.clock, x: p.x, y: p.y, ...g });
        while (this.trail.length && this.trail[0].t < this.clock - K.pastMe.delay - 0.5) this.trail.shift();
      }
    }
    for (let i = this.runs.length - 1; i >= 0; i--) {
      const r = this.runs[i];
      r.t += dt;
      if (r.m.alive && r.step(dt, r.t)) continue;
      this.runs.splice(this.runs.indexOf(r), 1);
      r.end?.();
    }
  }

  /** 장면이 끝날 때 */
  clear(): void {
    for (const r of this.runs) r.end?.();
    this.runs = [];
    this.trail = [];
  }

  private run(m: Monster, step: (dt: number, t: number) => boolean, end?: () => void): void {
    this.runs.push({ m, t: 0, step, end });
  }

  /** sec초 뒤에 (보스가 살아 있으면) */
  private after(m: Monster, sec: number, fn: () => void): void {
    this.run(m, (_dt, t) => {
      if (t < sec) return true;
      fn();
      return false;
    });
  }

  private once(key: string, text: string, color: string): void {
    if (this.told.has(key)) return;
    this.told.add(key);
    this.h.toast(text, color);
  }

  private ok(x: number, y: number): boolean {
    return isWalkable(this.h.grid, x, y);
  }

  private boom(x: number, y: number, r: number, color: number, crack = true): void {
    const e = this.h.effects;
    e.shockwave(isoX(x, y), isoY(x, y), r, color, 0.4);
    e.dustBurst(isoX(x, y), isoY(x, y), 12);
    if (crack) e.decal(TEX.crack, isoX(x, y), isoY(x, y), 3.5, r * 0.5, 0.85);
    this.h.shake(true);
    sfx.heavyHit();
  }

  private burst(x: number, y: number, fx: keyof typeof FX, n = 6): void {
    const e = this.h.effects;
    const sx = isoX(x, y);
    const sy = isoY(x, y) - 12;
    if (fx === 'blood') e.sparkBurst(sx, sy, n);
    else if (fx === 'sand') e.dustBurst(sx, sy, n);
    else e.elementBurst(sx, sy, fx === 'rift' ? 'light' : fx, n);
  }

  private tired(m: Monster, sec: number): void {
    m.play('tired', sec, true);
    m.hold(sec);
  }

  /** 바닥에서 솟았다가 사라지는 그림 (손·얼음). 아래쪽이 땅에 붙어 자라남 */
  private pop(tex: string, x: number, y: number, scale: number, stay: number, originY = 0.8): Phaser.GameObjects.Image {
    const img = this.h.scene.add.image(isoX(x, y), isoY(x, y), BLENDER_PREFIX + tex).setOrigin(0.5, originY).setDepth(isoY(x, y) + 1).setFlipX(this.h.rng.next() < 0.5).setScale(scale, 0);
    this.h.scene.tweens.chain({
      targets: img,
      tweens: [
        { scaleY: scale * 1.12, duration: 110, ease: 'Quad.out' },
        { scaleY: scale, duration: 90 },
        { scaleY: 0, alpha: 0.4, delay: stay * 1000, duration: 320, ease: 'Quad.in' },
      ],
      onComplete: () => img.destroy(),
    });
    return img;
  }

  // ───────────── 일반 공격 ─────────────

  normal(m: Monster, n: BossNormal, dir: Vec2): void {
    const p = this.h.player;
    const e = this.h.effects;
    const color = FX[n.fx ?? 'blood'];
    const a = Math.atan2(dir.y, dir.x);
    const dx = p.x - m.x;
    const dy = p.y - m.y;
    const d = Math.hypot(dx, dy);
    const sx = isoX(m.x, m.y);
    const sy = isoY(m.x, m.y);
    let hit = false;
    sfx.monsterAttack(true);
    if (n.shape === 'arc') {
      let da = Math.abs(Math.atan2(dy, dx) - a);
      if (da > Math.PI) da = Math.PI * 2 - da;
      hit = d <= n.range + p.radius && (da <= ((n.size ?? 120) / 2) * DEG || d < 0.7);
      e.slash(sx, sy - 34, a, n.range, color, 0.2);
      for (let i = -2; i <= 2; i++) {
        const b = a + (i / 2) * ((n.size ?? 120) / 2) * DEG * 0.8;
        this.burst(m.x + Math.cos(b) * n.range * 0.85, m.y + Math.sin(b) * n.range * 0.85, n.fx ?? 'blood', 3);
      }
    } else if (n.shape === 'line') {
      const t = Math.max(0, Math.min(n.range, dx * dir.x + dy * dir.y));
      hit = Math.hypot(dx - dir.x * t, dy - dir.y * t) <= (n.size ?? 1) / 2 + p.radius;
      const hands = n.fx === 'poison';
      for (let k = 1; k <= n.range; k += hands ? 1.15 : 0.8) {
        const x = m.x + dir.x * k;
        const y = m.y + dir.y * k;
        if (!this.ok(x, y)) break;
        if (hands) this.pop('fx_hand', x, y, 0.34, 0.25);
        this.burst(x, y, n.fx ?? 'blood', 4);
      }
      if (!hands) e.slash(isoX(m.x + dir.x * n.range * 0.6, m.y + dir.y * n.range * 0.6), isoY(m.x + dir.x * n.range * 0.6, m.y + dir.y * n.range * 0.6) - 26, a, n.range * 0.45, color, 0.16);
    } else if (n.shape === 'spot') {
      const x = m.x + dir.x * (n.range - (n.size ?? 1) * 0.6);
      const y = m.y + dir.y * (n.range - (n.size ?? 1) * 0.6);
      hit = this.h.inside(x, y, n.size ?? 1);
      e.shockwave(isoX(x, y), isoY(x, y), n.size ?? 1, color, 0.3);
      e.decal(TEX.crack, isoX(x, y), isoY(x, y), 2.5, (n.size ?? 1) * 0.45, 0.8);
      this.burst(x, y, n.fx ?? 'blood', 8);
      this.h.shake(false);
    } else {
      hit = this.h.inside(m.x, m.y, n.range);
      e.shockwave(sx, sy, n.range, color, 0.35);
      for (let i = 0; i < 9; i++) {
        const b = (i / 9) * Math.PI * 2;
        this.pop(n.fx === 'cold' ? 'fx_icewall_0' : 'fx_hand', m.x + Math.cos(b) * n.range * 0.85, m.y + Math.sin(b) * n.range * 0.85, 0.24, 0.3);
      }
    }
    if (!hit || p.isAirborne) return;
    this.h.hurt(m, n.damageMul, m.element);
    if (n.chill) this.h.chill(n.chill, 1.5);
  }

  // ───────────── 특별 기술 ─────────────

  /** 이 파일의 기술이면 시작하고 걸리는 시간을 돌려준다 (끝나는 때는 대본이 hold 로 고침) */
  start(m: Monster, id: BossPatternId): { duration: number } | null {
    switch (id) {
      case 'hook': return this.hook(m);
      case 'tripleChop': return this.tripleChop(m);
      case 'sink': return this.sinkDown(m);
      case 'threeQueens': return this.threeQueens(m);
      case 'sandstorm': return this.sandstorm(m);
      case 'wakeCoffins': return this.wakeCoffins(m);
      case 'freezeGround': return this.freezeGround(m);
      case 'icePrison': return this.icePrison(m);
      case 'skyDrop': return this.skyDrop(m);
      case 'judgment': return this.judgment(m);
      case 'pastMe': return this.pastMe(m);
      case 'collapse': return this.collapse(m);
      default: return null;
    }
  }

  /** 갈고리 사슬: 맞으면 끌려가 큰 칼질, 빗나가면 비틀거린다 */
  private hook(m: Monster): { duration: number } {
    const c = K.hook;
    const p = this.h.player;
    const dir = normalize(p.x - m.x, p.y - m.y);
    const circles = [];
    let len = 0;
    for (let d = 1; d <= c.length && this.ok(m.x + dir.x * d, m.y + dir.y * d); d += 1) {
      circles.push({ x: m.x + dir.x * d, y: m.y + dir.y * d, r: c.width / 2 + 0.1 });
      len = d;
    }
    m.strike('s1', c.warn);
    this.h.hazards.telegraph(circles, c.warn, () => {
      if (!m.alive) return;
      sfx.swing();
      const along = Math.max(0, Math.min(len, (p.x - m.x) * dir.x + (p.y - m.y) * dir.y));
      const hit = this.h.inside(m.x + dir.x * along, m.y + dir.y * along, c.width / 2);
      this.chain(m, dir, hit ? along : len, hit);
      if (!hit) {
        this.after(m, 0.35, () => this.tired(m, c.tired));
        m.hold(0.5);
        return;
      }
      this.h.hurt(m, c.damageMul, 'physical');
      this.h.shake(false);
      const pull = Math.max(0, along - c.pullTo);
      m.hold(c.pullSec + c.chopWarn + 0.6);
      this.run(m, (dt, t) => {
        if (!p.alive) return false;
        const left = Math.hypot(p.x - m.x, p.y - m.y) - c.pullTo;
        if (left > 0.05) {
          const v = Math.min(left, (pull / c.pullSec) * dt);
          const n = normalize(m.x - p.x, m.y - p.y);
          moveWithCollision(this.h.grid, p, n.x * v, n.y * v, p.radius);
        }
        if (t < c.pullSec) return true;
        // 끌어온 자리에 큰 칼질 (구르거나 뛰어나오면 피함)
        const x = m.x + dir.x * c.pullTo * 0.8;
        const y = m.y + dir.y * c.pullTo * 0.8;
        m.strike('s2', c.chopWarn);
        this.h.hazards.telegraph([{ x, y, r: c.chopRadius }], c.chopWarn, () => {
          if (!m.alive) return;
          this.boom(x, y, c.chopRadius, 0xff6030);
          if (this.h.inside(x, y, c.chopRadius)) this.h.hurt(m, c.chopMul, 'physical');
        });
        return false;
      });
    }, 0xc0a060);
    return { duration: c.warn + 0.6 };
  }

  /** 날아갔다 돌아오는 사슬과 갈고리 */
  private chain(m: Monster, dir: Vec2, len: number, hit: boolean): void {
    const g = this.h.scene.add.graphics();
    const tip = this.h.scene.add.image(0, 0, BLENDER_PREFIX + 'fx_hook').setOrigin(0.15, 0.5).setScale(0.6);
    const out = 0.12;
    const back = K.hook.pullSec;
    const ang = Math.atan2(isoY(dir.x, dir.y), isoX(dir.x, dir.y));
    this.run(m, (_dt, t) => {
      const k = t < out ? t / out : 1 - (t - out) / back;
      if (k <= 0 && t > out) return false;
      const d = Math.max(hit ? K.hook.pullTo : 0.6, len * Math.min(1, k));
      const x0 = isoX(m.x, m.y) + Math.cos(ang) * 34;
      const y0 = isoY(m.x, m.y) - 74;
      const x1 = isoX(m.x + dir.x * d, m.y + dir.y * d);
      const y1 = isoY(m.x + dir.x * d, m.y + dir.y * d) - 42;
      const depth = Math.max(isoY(m.x, m.y), isoY(m.x + dir.x * d, m.y + dir.y * d)) + 3;
      g.clear().setDepth(depth);
      const n = Math.max(2, Math.floor(Math.hypot(x1 - x0, y1 - y0) / 11));
      const sag = t < out ? 0 : 6;
      for (let i = 0; i <= n; i++) {
        const q = i / n;
        const x = x0 + (x1 - x0) * q;
        const y = y0 + (y1 - y0) * q + Math.sin(q * Math.PI) * sag;
        // 고리: 옆모습·앞모습이 번갈아
        g.lineStyle(5, 0x100c0a, 1).strokeEllipse(x, y, i % 2 ? 11 : 6, i % 2 ? 7 : 5);
        g.lineStyle(2.5, 0x9a8a78, 1).strokeEllipse(x, y - 0.5, i % 2 ? 11 : 6, i % 2 ? 7 : 5);
      }
      tip.setPosition(x1, y1).setRotation(Math.atan2(y1 - y0, x1 - x0)).setDepth(depth + 1);
      return true;
    }, () => {
      g.destroy();
      tip.destroy();
    });
  }

  /** 세 번 찍기: 따라오며 세 번, 마지막에 칼이 박혀 꼼짝 못 한다 */
  private tripleChop(m: Monster): { duration: number } {
    const c = K.tripleChop;
    const p = this.h.player;
    const chop = (k: number) => {
      const warn = k === 0 ? c.warn : c.next;
      const dir = normalize(p.x - m.x, p.y - m.y);
      const go = Math.max(0, Math.min(c.step, Math.hypot(p.x - m.x, p.y - m.y) - c.reach));
      const from = { x: m.x, y: m.y };
      const x = m.x + dir.x * (go + c.reach);
      const y = m.y + dir.y * (go + c.reach);
      m.look(dir.x, dir.y);
      m.strike('s2', warn);
      m.hold(warn + 0.6);
      this.run(m, (_dt, t) => {
        const q = Math.min(1, t / (warn * 0.8));
        moveWithCollision(this.h.grid, m, from.x + dir.x * go * q - m.x, from.y + dir.y * go * q - m.y, m.radius);
        return t < warn * 0.8;
      });
      this.h.hazards.telegraph([{ x, y, r: c.radius }], warn, () => {
        if (!m.alive) return;
        this.boom(x, y, c.radius, 0xff6030);
        if (this.h.inside(x, y, c.radius)) this.h.hurt(m, c.damageMul, 'physical');
        if (k + 1 < c.hits) this.after(m, 0.16, () => chop(k + 1));
        else {
          this.once('chop', '칼이 땅에 박혔다. 지금이다!', '#ffd070');
          this.after(m, 0.15, () => this.tired(m, c.tired));
        }
      });
    };
    chop(0);
    return { duration: c.warn + 0.6 };
  }

  /** 가라앉기: 물결이 쫓아오다 멈추면 그 자리에서 죽은 손들이 솟구친다 */
  private sinkDown(m: Monster): { duration: number } {
    const c = K.sink;
    const p = this.h.player;
    const total = c.down + c.chase + c.lock + c.up;
    let ripple = 0;
    let locked = false;
    m.play('a2', c.down * 1.6);
    sfx.monsterCast();
    this.once('sink', '물결이 멈추면 그 자리에서 벗어나라!', '#a0e0a0');
    this.run(m, (dt, t) => {
      if (t < c.down) {
        m.sink = t / c.down;
        return true;
      }
      m.sink = 1;
      m.gone = true;
      if (t < c.down + c.chase) {
        const n = normalize(p.x - m.x, p.y - m.y);
        const v = Math.min(Math.hypot(p.x - m.x, p.y - m.y), c.speed * dt);
        moveWithCollision(this.h.grid, m, n.x * v, n.y * v, m.radius);
        ripple -= dt;
        if (ripple <= 0) {
          ripple = 0.16;
          this.h.effects.shockwave(isoX(m.x, m.y), isoY(m.x, m.y), 1.1, 0x70c080, 0.55);
          this.burst(m.x, m.y, 'poison', 3);
        }
        return true;
      }
      if (!locked) {
        locked = true;
        const { x, y } = m;
        this.h.hazards.telegraph([{ x, y, r: c.radius }], c.lock, () => {
          if (!m.alive) return;
          this.boom(x, y, c.radius, 0x80d070, false);
          this.pop('fx_hand', x, y, 0.95, 0.5);
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + 0.4;
            this.pop('fx_hand', x + Math.cos(a) * c.radius * 0.7, y + Math.sin(a) * c.radius * 0.7, 0.5, 0.4 + i * 0.03);
          }
          this.burst(x, y, 'poison', 16);
          if (this.h.inside(x, y, c.radius)) this.h.hurt(m, c.damageMul, 'poison');
        }, 0x70c060);
      }
      const u = (t - c.down - c.chase - c.lock) / c.up;
      if (u > 0) {
        m.gone = false;
        m.sink = Math.max(0, 1 - u);
      }
      if (u < 1) return true;
      this.tired(m, c.tired);
      return false;
    }, () => {
      m.gone = false;
      m.sink = 0;
    });
    return { duration: total + 0.3 };
  }

  /** 세 명의 여왕: 진짜 하나와 가짜 둘. 가짜는 그림자가 없고 잡으면 독이 터진다 */
  private threeQueens(m: Monster): { duration: number } {
    const c = K.threeQueens;
    const p = this.h.player;
    m.strike('s1', c.cast);
    sfx.monsterCast();
    this.after(m, c.cast, () => {
      const base = randRange(this.h.rng, 0, Math.PI * 2);
      const spots: Vec2[] = [];
      for (let i = 0; i <= c.fakes; i++) {
        for (let r = c.dist; r > 1; r -= 0.6) {
          const a = base + (i / (c.fakes + 1)) * Math.PI * 2;
          const q = { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r };
          if (!this.ok(q.x, q.y)) continue;
          spots.push(q);
          break;
        }
      }
      const mist = (x: number, y: number) => {
        this.h.effects.shockwave(isoX(x, y), isoY(x, y), 1.5, 0x70c080, 0.5);
        this.burst(x, y, 'poison', 12);
        this.h.effects.dustBurst(isoX(x, y), isoY(x, y) - 30, 12);
      };
      mist(m.x, m.y);
      if (!spots.length) return;
      sfx.teleport();
      const real = Math.floor(this.h.rng.next() * spots.length);
      m.place(spots[real].x, spots[real].y);
      const data: MonsterData = {
        ...m.data, id: 'queenShade', sheet: m.data.sheet ?? m.data.id, rank: 'normal', prop: 'shade', exp: 0, patterns: undefined, stages: undefined, knockbackResist: 1, aggroRange: 30, leashRange: 60,
        damage: { min: m.data.damage.min * c.fakeDamage, max: m.data.damage.max * c.fakeDamage },
      };
      const fakes = spots.filter((_, i) => i !== real).map((s) => {
        const f = this.h.spawn(data, s.x, s.y, m);
        f.hp = f.maxHp = Math.max(1, Math.round(m.maxHp * c.hpPct));
        f.noShadow = true;
        f.alert();
        return f;
      });
      for (const s of spots) mist(s.x, s.y);
      this.once('queens', '진짜는 하나! 가짜에게는 그림자가 없다', '#a0e0a0');
      this.run(m, (_dt, t) => t < c.life && fakes.some((f) => f.alive && f.summoner === m), () => {
        for (const f of fakes) if (f.alive && f.summoner === m) {
          mist(f.x, f.y);
          f.release();
        }
      });
    });
    return { duration: c.cast + 0.4 };
  }

  /** 모래폭풍: 솟은 석관 뒤(보스 반대쪽)에 숨어야 한다 */
  private sandstorm(m: Monster): { duration: number } {
    const c = K.sandstorm;
    const p = this.h.player;
    const safe: { x: number; y: number; r: number }[] = [];
    const imgs: Phaser.GameObjects.Image[] = [];
    // 플레이어 양옆 어딘가: 보스에서 본 뒤쪽 자리도 걸을 수 있어야 함
    const base = Math.atan2(p.y - m.y, p.x - m.x);
    for (const da of [1.4, -1.4, 2.3, -2.3, 0.6, -0.6, 3.1, 0]) {
      if (safe.length >= c.coffins) break;
      for (const r of [c.dist, c.dist * 0.6]) {
        const x = p.x + Math.cos(base + da) * r;
        const y = p.y + Math.sin(base + da) * r;
        const out = normalize(x - m.x, y - m.y);
        const s = { x: x + out.x * c.behind, y: y + out.y * c.behind, r: c.safe };
        if (!this.ok(x, y) || !this.ok(s.x, s.y) || Math.hypot(x - m.x, y - m.y) < 1.8) continue;
        safe.push(s);
        const img = this.h.scene.add.image(isoX(x, y), isoY(x, y) + 90, BLENDER_PREFIX + 'fx_coffin').setOrigin(0.5, 0.83).setScale(0.72).setDepth(isoY(x, y) + 1).setAlpha(0);
        this.h.scene.tweens.add({ targets: img, y: isoY(x, y), alpha: 1, duration: 420, ease: 'Back.out' });
        this.h.effects.dustBurst(isoX(x, y), isoY(x, y), 14);
        imgs.push(img);
        break;
      }
    }
    m.play('s1', 0.7);
    sfx.bossRoar();
    const radius = safe.length ? c.radius : c.narrow;
    if (safe.length) {
      this.once('storm', '모래폭풍이다! 석관 뒤 푸른 자리로 숨어라!', '#ffe0a0');
      this.h.hazards.safeSpot(safe, c.warn);
    } else this.h.hazards.telegraph([{ x: m.x, y: m.y, r: radius }], c.warn, () => {}, 0xd0a860);
    const cam = this.h.scene.cameras.main;
    const veil = this.h.scene.add.rectangle(cam.width / 2, cam.height / 2, cam.width * 2, cam.height * 2, 0x9a7440).setAlpha(0).setScrollFactor(0).setDepth(LAYER.darkness + 6);
    let puff = 0;
    this.run(m, (dt, t) => {
      const k = Math.min(1, t / c.warn);
      veil.setAlpha(0.24 * k);
      puff -= dt;
      if (puff <= 0) {
        puff = 0.05;
        const a = randRange(this.h.rng, 0, Math.PI * 2);
        const r = randRange(this.h.rng, 1, 7);
        this.h.effects.dustBurst(isoX(m.x + Math.cos(a) * r, m.y + Math.sin(a) * r), isoY(m.x + Math.cos(a) * r, m.y + Math.sin(a) * r) - 20, 3);
        if (Math.random() < 0.25) this.h.effects.shockwave(isoX(m.x, m.y), isoY(m.x, m.y), 2 + k * 4, 0xc09a58, 0.4);
      }
      if (t < c.warn) return true;
      // 폭풍: 석관이 막아 준 자리만 빼고 모두
      this.h.effects.shockwave(isoX(m.x, m.y), isoY(m.x, m.y), radius, 0xe0b870, 0.7);
      this.h.effects.shockwave(isoX(m.x, m.y), isoY(m.x, m.y), radius * 0.6, 0xe0b870, 0.5);
      this.h.shake(true);
      sfx.heavyHit();
      const hidden = safe.some((s) => Math.hypot(p.x - s.x, p.y - s.y) <= s.r + 0.15);
      if (!hidden && this.h.inside(m.x, m.y, radius)) {
        this.h.hurt(m, c.damageMul, 'fire');
        const n = normalize(p.x - m.x, p.y - m.y);
        moveWithCollision(this.h.grid, p, n.x * c.push, n.y * c.push, p.radius);
      }
      this.tired(m, c.tired);
      return false;
    }, () => {
      this.h.scene.tweens.add({ targets: veil, alpha: 0, duration: 400, onComplete: () => veil.destroy() });
      for (const img of imgs) this.h.scene.tweens.add({ targets: img, y: img.y + 70, alpha: 0, delay: 250, duration: 500, onComplete: () => img.destroy() });
    });
    return { duration: c.warn + 0.5 };
  }

  /** 석관 깨우기: 빨리 부수지 않으면 미라가 걸어 나온다 */
  private wakeCoffins(m: Monster): { duration: number } {
    const c = K.wakeCoffins;
    m.strike('s2', c.cast);
    sfx.monsterCast();
    const spots: Vec2[] = [];
    const base = randRange(this.h.rng, 0, Math.PI * 2);
    for (let i = 0; i < 12 && spots.length < c.count; i++) {
      const a = base + (i * Math.PI * 2 * 5) / 12;
      const q = { x: m.x + Math.cos(a) * c.dist, y: m.y + Math.sin(a) * c.dist };
      if (this.ok(q.x, q.y)) spots.push(q);
    }
    this.h.hazards.telegraph(spots.map((s) => ({ ...s, r: 0.8 })), c.cast, () => {
      if (!m.alive) return;
      this.h.shake(false);
      for (const s of spots) {
        const e = this.h.spawn(MONSTERS.coffin, s.x, s.y, m);
        e.hatchInto = 'mummy';
        this.h.effects.dustBurst(isoX(s.x, s.y), isoY(s.x, s.y), 16);
      }
      this.once('coffins', '석관이 열리기 전에 부숴라!', '#ffe0a0');
    }, 0xd0a860);
    return { duration: c.cast + 0.4 };
  }

  /** 얼어붙는 땅: 밟고 있는 자리가 차례로 얼어 솟는다 (멈추면 맞음) */
  private freezeGround(m: Monster): { duration: number } {
    const c = K.freezeGround;
    const p = this.h.player;
    m.strike('s1', c.cast);
    this.once('freeze', '땅이 얼어붙는다! 멈추지 말고 움직여라!', '#a0d8ff');
    let k = 0;
    const total = c.cast + c.count * c.gap;
    this.run(m, (_dt, t) => {
      if (k === 0 && t >= c.cast) {
        this.boom(m.x, m.y, 1.6, 0x90d0ff);
        m.pose('s1', 0.95); // 지팡이를 꽂은 채
      }
      while (k < c.count && t >= c.cast + k * c.gap) {
        k++;
        const x = p.x;
        const y = p.y;
        this.h.hazards.telegraph([{ x, y, r: c.radius }], c.warn, () => {
          this.pop(`fx_icewall_${k % 2}`, x, y, 0.55, 0.5);
          this.h.effects.shockwave(isoX(x, y), isoY(x, y), c.radius, 0x90d0ff, 0.3);
          this.burst(x, y, 'cold', 6);
          sfx.cast('cold');
          if (!m.alive || !this.h.inside(x, y, c.radius)) return;
          this.h.hurt(m, c.damageMul, 'cold');
          this.h.chill(c.chill, c.chillSec);
        }, 0x80c8ff);
      }
      if (t < total + 0.2) return true;
      this.tired(m, c.tired);
      return false;
    });
    return { duration: total + 0.5 };
  }

  /** 얼음 감옥: 좁혀 오는 얼음 벽. 한쪽을 부수고 나가야 한다 */
  private icePrison(m: Monster): { duration: number } {
    const c = K.icePrison;
    const p = this.h.player;
    m.strike('s2', c.cast);
    sfx.monsterCast();
    this.after(m, c.cast, () => {
      const cx = p.x;
      const cy = p.y;
      const step = (Math.PI * 2) / c.walls;
      const walls = [...Array(c.walls).keys()].map((i) => {
        const w = this.h.spawn(MONSTERS.iceWall, cx + Math.cos(i * step) * c.radius, cy + Math.sin(i * step) * c.radius, m);
        w.hp = w.maxHp = Math.max(1, Math.round(m.maxHp * c.hpPct));
        this.burst(w.x, w.y, 'cold', 6);
        return w;
      });
      const mine = (w: Monster) => w.alive && w.summoner === m;
      this.h.shake(false);
      sfx.cast('cold');
      this.once('prison', '얼음 벽을 하나 부수고 빠져나가라!', '#a0d8ff');
      this.h.hazards.telegraph([{ x: cx, y: cy, r: c.end + 0.4 }], c.close, () => {}, 0x80c8ff);
      let out = false;
      m.hold(c.close + 0.4);
      this.run(m, (_dt, t) => {
        const R = c.radius + (c.end - c.radius) * Math.min(1, t / c.close);
        walls.forEach((w, i) => {
          if (mine(w)) w.place(cx + Math.cos(i * step) * R, cy + Math.sin(i * step) * R);
        });
        const dx = p.x - cx;
        const dy = p.y - cy;
        const d = Math.hypot(dx, dy);
        if (!out && d > R - c.gap) {
          const i = Math.round((Math.atan2(dy, dx) + Math.PI * 2) / step) % c.walls;
          if (mine(walls[i]) && !p.isAirborne) {
            // 벽에 막힘
            const q = { x: cx + (dx / d) * (R - c.gap), y: cy + (dy / d) * (R - c.gap) };
            if (this.ok(q.x, q.y)) {
              p.x = q.x;
              p.y = q.y;
            }
          } else if (d > R + 0.2) out = true;
        }
        if (t < c.close && !(out && t > 0.6)) return true;
        for (const w of walls) if (mine(w)) this.shatter(w);
        this.boom(cx, cy, R + 0.6, 0x90d0ff);
        if (!out && this.h.inside(cx, cy, R + 0.4)) {
          this.h.hurt(m, c.damageMul, 'cold');
          this.h.chill(c.chill, c.chillSec);
          m.hold(0.4);
        } else this.tired(m, c.tired);
        return false;
      }, () => {
        for (const w of walls) if (mine(w)) this.shatter(w);
      });
    });
    return { duration: c.cast + 0.5 };
  }

  private shatter(w: Monster): void {
    this.burst(w.x, w.y, 'cold', 10);
    w.release();
  }

  /** 하늘에서 내리꽂기: 그림자가 쫓아오다 멈추고, 떨어지면 땅이 갈라진다 */
  private skyDrop(m: Monster): { duration: number } {
    const c = K.skyDrop;
    const p = this.h.player;
    const up = 640;
    let locked = false;
    m.play('s1', c.rise * 1.5);
    sfx.swing();
    this.h.effects.dustBurst(isoX(m.x, m.y), isoY(m.x, m.y), 18);
    this.once('sky', '그림자가 멈추면 피해라! 떨어진 뒤 땅이 갈라진다', '#ffb080');
    const t1 = c.rise + c.chase;
    const t2 = t1 + c.lock;
    this.run(m, (dt, t) => {
      if (t < c.rise) {
        m.rise = up * (t / c.rise) ** 2;
        return true;
      }
      if (t < t1) {
        m.gone = true;
        m.rise = up;
        const n = normalize(p.x - m.x, p.y - m.y);
        const v = Math.min(Math.hypot(p.x - m.x, p.y - m.y), c.speed * dt);
        moveWithCollision(this.h.grid, m, n.x * v, n.y * v, m.radius);
        return true;
      }
      if (!locked) {
        locked = true;
        this.h.hazards.telegraph([{ x: m.x, y: m.y, r: c.radius }], c.lock, () => {});
      }
      if (t < t2) {
        const left = t2 - t;
        m.rise = up * Math.min(1, left / 0.16);
        if (left < 0.16) m.pose('land', 0);
        return true;
      }
      m.rise = 0;
      m.gone = false;
      m.play('land', 0.6);
      const { x, y } = m;
      this.boom(x, y, c.radius, 0xff7030);
      this.burst(x, y, 'fire', 20);
      if (this.h.inside(x, y, c.radius)) this.h.hurt(m, c.damageMul, m.element);
      // 갈라지는 땅: 바깥으로 뻗는 금 (금 사이는 안전)
      const base = randRange(this.h.rng, 0, Math.PI * 2);
      const cracks: { x: number; y: number; r: number }[] = [];
      for (let i = 0; i < c.cracks; i++) {
        const a = base + (i / c.cracks) * Math.PI * 2;
        for (let k = 1; k <= c.crackLen; k++) {
          const q = { x: x + Math.cos(a) * (c.radius * 0.7 + k * c.crackStep), y: y + Math.sin(a) * (c.radius * 0.7 + k * c.crackStep), r: c.crackRadius };
          if (!this.ok(q.x, q.y)) break;
          cracks.push(q);
        }
      }
      this.h.hazards.telegraph(cracks, c.crackWarn, () => {
        for (const q of cracks) this.burst(q.x, q.y, 'fire', 5);
        sfx.cast('fire');
        if (m.alive && cracks.some((q) => this.h.inside(q.x, q.y, q.r))) this.h.hurt(m, c.crackMul, 'fire');
      }, 0xff6020);
      m.hold(0.5 + c.tired);
      this.after(m, 0.45, () => this.tired(m, c.tired));
      return false;
    }, () => {
      m.rise = 0;
      m.gone = false;
    });
    return { duration: t2 + 0.5 };
  }

  /** 왕의 심판: 앞쪽 절반을 벤다. 등 뒤로 돌아가야 한다 */
  private judgment(m: Monster): { duration: number } {
    const c = K.judgment;
    const p = this.h.player;
    const a = Math.atan2(p.y - m.y, p.x - m.x);
    m.strike('s2', c.warn);
    sfx.monsterCast();
    this.once('judge', '앞쪽을 모두 벤다! 등 뒤로 돌아가라!', '#ffb080');
    this.h.hazards.telegraphSector(m.x, m.y, c.radius, a, c.halfDeg * DEG, c.warn, () => {
      if (!m.alive) return;
      const sx = isoX(m.x, m.y);
      const sy = isoY(m.x, m.y);
      this.h.effects.slash(sx, sy - 20, a, c.radius, 0xff7030, 0.3);
      this.h.effects.slash(sx, sy - 40, a, c.radius * 0.7, 0xffb060, 0.24);
      for (let i = 0; i < 12; i++) {
        const b = a + ((i / 11) * 2 - 1) * c.halfDeg * DEG;
        const r = c.radius * (0.5 + 0.45 * (i % 2));
        this.burst(m.x + Math.cos(b) * r, m.y + Math.sin(b) * r, 'fire', 5);
      }
      this.h.shake(true);
      sfx.heavyHit();
      let da = Math.abs(Math.atan2(p.y - m.y, p.x - m.x) - a);
      if (da > Math.PI) da = Math.PI * 2 - da;
      if (da <= c.halfDeg * DEG && this.h.inside(m.x, m.y, c.radius)) this.h.hurt(m, c.damageMul, m.element);
      m.hold(0.6 + c.tired);
      this.after(m, 0.6, () => this.tired(m, c.tired));
    }, 0xff5020);
    return { duration: c.warn + 0.7 };
  }

  /** 과거의 나: 조금 전의 내가 나타나 지나온 길을 터뜨린다 */
  private pastMe(m: Monster): { duration: number } {
    const c = K.pastMe;
    m.strike('s1', c.cast);
    m.rest(c.cast + c.count * c.gap + 0.5);
    sfx.teleport();
    this.once('past', '과거의 내가 따라온다! 왔던 길로 돌아가지 마라!', '#d8a0ff');
    let ghost: Phaser.GameObjects.Image | null = null;
    let k = 0;
    // 보스는 곧 다시 움직이고, 유령은 따로 따라다닌다
    this.run(m, (_dt, t) => {
      if (t < c.cast) return true;
      const at = this.clock - c.delay;
      const f = this.trail.find((q) => q.t >= at) ?? this.trail[this.trail.length - 1];
      if (!f) return false;
      if (!ghost) {
        ghost = this.h.scene.add.image(0, 0, f.key, f.frame).setTintFill(0xb878ff).setBlendMode(Phaser.BlendModes.ADD).setDepth(LAYER.darkness + 2);
        this.h.effects.shockwave(isoX(f.x, f.y), isoY(f.x, f.y), 1.4, 0xb070ff, 0.4);
      }
      const o = this.h.player.ghostOrigin();
      ghost.setTexture(f.key, f.frame).setOrigin(o.x, o.y).setPosition(isoX(f.x, f.y), isoY(f.x, f.y)).setFlipX(f.flip).setScale(f.scale).setAlpha(0.8 + Math.sin(t * 14) * 0.2);
      while (k < c.count && t >= c.cast + k * c.gap) {
        k++;
        const last = k === c.count;
        const r = last ? c.lastRadius : c.radius;
        const { x, y } = f;
        this.h.hazards.telegraph([{ x, y, r }], c.warn, () => {
          this.h.effects.shockwave(isoX(x, y), isoY(x, y), r, 0xb070ff, 0.35);
          this.burst(x, y, 'rift', last ? 18 : 8);
          if (last) this.h.shake(true);
          sfx.cast('light');
          if (m.alive && this.h.inside(x, y, r)) this.h.hurt(m, last ? c.lastMul : c.damageMul, 'light');
        }, 0xe0a0ff);
      }
      return t < c.cast + (c.count - 1) * c.gap + c.warn;
    }, () => ghost?.destroy());
    return { duration: c.cast + 0.4 };
  }

  /** 공간 붕괴: 가운데로 빨려 들다가 터진다 (바깥으로 뛰기) */
  private collapse(m: Monster): { duration: number } {
    const c = K.collapse;
    const p = this.h.player;
    m.play('s2', c.warn);
    sfx.portal();
    this.once('collapse', '빨려 들어간다! 바깥으로 뛰어라!', '#d8a0ff');
    const g = this.h.scene.add.graphics().setDepth(LAYER.decal + 35);
    this.h.hazards.telegraph([{ x: m.x, y: m.y, r: c.radius }], c.warn, () => {
      if (!m.alive) return;
      this.boom(m.x, m.y, c.radius, 0xb070ff);
      this.h.effects.shockwave(isoX(m.x, m.y), isoY(m.x, m.y), c.radius * 1.4, 0x6020a0, 0.6);
      this.burst(m.x, m.y, 'rift', 24);
      if (this.h.inside(m.x, m.y, c.radius)) this.h.hurt(m, c.damageMul, 'light');
      m.hold(0.3 + c.tired);
      this.after(m, 0.3, () => this.tired(m, c.tired));
    }, 0xe0a0ff);
    this.run(m, (dt, t) => {
      const d = Math.hypot(p.x - m.x, p.y - m.y);
      if (p.alive && !p.isAirborne && d < c.range && d > 0.9) {
        const n = normalize(m.x - p.x, m.y - p.y);
        moveWithCollision(this.h.grid, p, n.x * c.pull * dt, n.y * c.pull * dt, p.radius);
      }
      // 안쪽으로 감겨 드는 소용돌이
      const sx = isoX(m.x, m.y);
      const sy = isoY(m.x, m.y);
      g.clear();
      for (let i = 0; i < 5; i++) {
        const q = 1 - ((t * 0.9 + i / 5) % 1);
        const w = q * c.range * 0.55 * ISO_UNIT;
        g.lineStyle(2 + (1 - q) * 3, 0x9050e0, 0.5 * (1 - q) + 0.12).strokeEllipse(sx, sy, w * 2, w);
      }
      return t < c.warn;
    }, () => g.destroy());
    return { duration: c.warn + 0.7 };
  }

  // ───────────── 기술로 생긴 것이 부서질 때 ─────────────

  /** 가짜 여왕은 독 웅덩이, 얼음 벽·석관은 부스러기 (경험치·드랍 없음) */
  propBroken(m: Monster): void {
    const { x, y } = m;
    if (m.data.prop === 'shade') {
      const c = K.threeQueens;
      const dps = ((m.damageMin + m.damageMax) / 2 / c.fakeDamage) * c.poolDps;
      this.burst(x, y, 'poison', 16);
      this.h.hazards.telegraph([{ x, y, r: c.poolRadius }], c.poolWarn, () => this.h.hazards.addPool(x, y, c.poolRadius, c.poolSec, dps, 'poison'), 0x70e050);
      sfx.gore();
    } else {
      this.burst(x, y, m.data.prop === 'wall' ? 'cold' : 'sand', 16);
      this.h.effects.dustBurst(isoX(x, y), isoY(x, y) - 20, 12);
      sfx.heavyHit();
    }
    m.release();
  }

  // ───────────── 하늘을 찢고 나오는 난입 보스 ─────────────

  /** 하늘이 갈라졌다가(tear초) 보스가 내려온다. land = 내려온 순간 (보스를 만든다) */
  tearSky(x: number, y: number, tear: number, land: () => Monster): void {
    const scene = this.h.scene;
    const sx = isoX(x, y);
    const sy = isoY(x, y);
    const top = sy - 118;
    const g = scene.add.graphics().setDepth(LAYER.darkness + 5);
    // 들쭉날쭉한 틈 (왼쪽·오른쪽 가장자리)
    const edge = [...Array(11).keys()].map((i) => ({ q: i / 10, l: 0.6 + Math.random() * 0.8, r: 0.6 + Math.random() * 0.8, j: (Math.random() - 0.5) * 34 }));
    const st = { open: 0, t: 0 };
    const draw = () => {
      g.clear();
      const H = 215;
      for (const [k, col, al] of [[1.5, 0x5a10a0, 0.35], [1.15, 0xb060ff, 0.8], [0.85, 0x12001e, 1]] as const) {
        g.fillStyle(col, al);
        g.beginPath();
        const w = (q: number) => Math.sin(q * Math.PI) * 74 * (0.06 + 0.94 * st.open) * k;
        edge.forEach((e, i) => {
          const px = sx + e.j - w(e.q) * e.l;
          const py = top - H / 2 + e.q * H;
          if (i === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        });
        [...edge].reverse().forEach((e) => g.lineTo(sx + e.j + w(e.q) * e.r, top - H / 2 + e.q * H));
        g.closePath();
        g.fillPath();
      }
      // 틈에서 뻗는 번개
      g.lineStyle(2, 0xe0b0ff, 0.7 * st.open);
      for (let i = 0; i < 4; i++) {
        let px = sx;
        let py = top + (Math.random() - 0.5) * 160;
        g.beginPath();
        g.moveTo(px, py);
        for (let k = 0; k < 5; k++) {
          px += (i % 2 ? 1 : -1) * (12 + Math.random() * 22);
          py += (Math.random() - 0.5) * 40;
          g.lineTo(px, py);
        }
        g.strokePath();
      }
    };
    const cam = scene.cameras.main;
    sfx.bossRoar();
    cam.shake(tear * 1000, 0.004);
    cam.flash(350, 90, 30, 140);
    const tick = scene.time.addEvent({ delay: 45, loop: true, callback: draw });
    scene.tweens.add({ targets: st, open: 1, duration: tear * 1000, ease: 'Cubic.in' });
    this.h.hazards.telegraph([{ x, y, r: 2.6 }], tear + 0.45, () => {}, 0xa060ff);
    scene.time.delayedCall(tear * 1000, () => {
      cam.flash(260, 90, 40, 140);
      const m = land();
      m.gone = true;
      const from = 190;
      m.rise = from;
      m.daze(1);
      m.play('s2', 2.2);
      this.run(m, (_dt, t) => {
        m.rise = from * Math.max(0, 1 - (t / 0.7) ** 2);
        if (t < 0.7) return true;
        m.daze(1.3); // 내려온 뒤 잠깐 노려봄
        this.boom(x, y, 3.2, 0xb070ff);
        this.burst(x, y, 'rift', 26);
        sfx.bossRoar();
        return false;
      }, () => {
        m.rise = 0;
        m.gone = false;
        scene.tweens.add({ targets: st, open: 0, duration: 700, ease: 'Quad.in', onComplete: () => {
          tick.remove();
          g.destroy();
        } });
      });
    });
  }
}
