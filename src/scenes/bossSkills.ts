// 사람꼴 보스 6종의 특별 기술과 일반 공격 (수치는 data/bossSkills.ts).
// 기술 하나 = 매 프레임 도는 작은 대본(run). 보스가 죽거나 장면이 바뀌면 바로 멈추고 뒷정리(end)를 한다.
// [ONLINE] 여럿이 싸울 때는 기술 시작·자리는 서버가 정하고, 화면은 이 대본으로 그린다.

import Phaser from 'phaser';
import { BOSS_FX as F, bossFxKey, type BossFxGroup } from '../data/bossFx';
import { BOSS_SKILLS as K, LASH, type BossNormal } from '../data/bossSkills';
import { MONSTERS, type BossPatternId, type Element, type MonsterData } from '../data/monsters';
import { partHp, skillOf } from '../core/bossKit';
import { isWalkable, moveWithCollision, type Grid } from '../core/collision';
import { randRange, type Rng } from '../core/rng';
import { normalize, type Vec2 } from '../core/vec';
import { sfx } from '../audio/sfx';
import type { Hazards } from '../entities/Hazards';
import type { Monster } from '../entities/Monster';
import type { Player } from '../entities/Player';
import { BossFx } from '../render/bossFx';
import type { Effects } from '../render/effects';
import { isoX, isoY } from '../render/iso';
import { LAYER } from '../render/layers';
import { act1Moves } from './bossMoves/act1';
import { act2Moves } from './bossMoves/act2';
import { act3Moves } from './bossMoves/act3';
import { act4Moves } from './bossMoves/act4';
import { act5Moves } from './bossMoves/act5';
import { riftMoves } from './bossMoves/rift';
import { hardMoves } from './bossMoves/hard';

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
  /** 체력이 조금씩 샌다 (한 대로 치지 않음). 프레임마다 부른다 */
  drain(m: Monster, mul: number, el: Element): void;
  chill(pct: number, sec: number): void;
  /** sec초 동안 걷지 못한다 (때리기·구르기는 됨) */
  hold(sec: number): void;
  /** 둘레의 적이 모두 sec초 동안 걷지도 새로 때리지도 않는다 */
  hush(sec: number): void;
  /** 아직 피해야 할 것이 남아 있나: 터질 자리, 이 보스가 세운 물건 (석관) */
  busy(m: Monster): boolean;
  /** 보스가 제 기술에 당한다 */
  strike(m: Monster, amount: number): void;
  toast(text: string, color: string): void;
  shake(big: boolean): void;
  /** 둘레를 어둡게 (0 = 평소, 1 = 횃불이 거의 꺼짐) */
  dim(k: number): void;
  /** 어둠 속에서 잠깐 밝힘 (화면 좌표, 픽셀) */
  light(sx: number, sy: number, r: number, life: number): void;
}

interface Run {
  m: Monster;
  t: number;
  step(dt: number, t: number): boolean;
  end?(): void;
}

const FX = { wood: 0x9a7a48, blood: 0xc04030, poison: 0x80d060, fire: 0xff7030, cold: 0x90d0ff, sand: 0xd0a860, rift: 0xb070ff };
const DEG = Math.PI / 180;
/** 얼음 벽 그림 고르기: 가운데에서 본 방향 a 에 맞게 */
const wallFrame = (a: number, n: number): string => `wall_${(((Math.round((a / DEG + 45) / 45) % n) + n) % n)}`;

export class BossSkills {
  private runs: Run[] = [];
  private told = new Set<string>();
  /** 내 발자취 (과거의 나): 보스전 동안만 */
  private trail: { t: number; x: number; y: number; key: string; frame: string | number; flip: boolean; scale: number }[] = [];
  private trailT = 0;
  private clock = 0;
  /** 기술 그림 (솟는 뿌리·손·얼음, 석관, 불바위…) */
  readonly fx: BossFx;
  /** 서 있는 물건(석관·얼음 벽)의 장면 넘기기. 보스가 죽어도 이어진다 */
  private stood: { m: Monster; draw(age: number): void }[] = [];

  /** 움직이는 것들이 지금 덮는 자리 (모래공이 구르는 길, 회오리, 꺼지는 칸). 바닥 표시(Hazards)에 없는 위험을 시험용 봇이 본다 */
  readonly danger = new Set<(x: number, y: number) => boolean>();

  /** 석상이 눈을 뜨기까지 남은 시간 (뜨는 중이면 0보다 작음). 시험용 봇이 본다 */
  gaze: number | null = null;

  /** 장마다 따로 둔 새 기술들 (scenes/bossMoves) */
  private moves: Partial<Record<BossPatternId, (m: Monster) => { duration: number }>>;
  /** 어려움 필드에서 대본이 아예 다른 공용 기술 */
  private hard: ReturnType<typeof hardMoves>;
  /** 내가 지금 걷는 빠르기 (칸/초, 살짝 뭉갠 값): 앞을 노리는 기술이 쓴다 */
  readonly pace: Vec2 = { x: 0, y: 0 };
  private was: Vec2 | null = null;

  constructor(readonly h: BossHost) {
    this.fx = new BossFx(h.scene, (sx, sy, r, life) => h.light(sx, sy, r, life));
    this.moves = { ...act1Moves(this), ...act2Moves(this), ...act3Moves(this), ...act4Moves(this), ...act5Moves(this), ...riftMoves(this) };
    this.hard = hardMoves(this);
  }

  update(dt: number, wantTrail: boolean): void {
    this.clock += dt;
    if (this.dimT > 0) {
      this.dimT = Math.max(0, this.dimT - dt / 0.5);
      this.h.dim(this.dimT);
    }
    this.fx.update(dt);
    const me = this.h.player;
    if (this.was && dt > 0) {
      const k = Math.min(1, dt / 0.12);
      this.pace.x += ((me.x - this.was.x) / dt - this.pace.x) * k;
      this.pace.y += ((me.y - this.was.y) / dt - this.pace.y) * k;
      const v = Math.hypot(this.pace.x, this.pace.y);
      if (v > 6) { // 구르기·순간이동은 걸음으로 안 친다
        this.pace.x *= 6 / v;
        this.pace.y *= 6 / v;
      }
    }
    this.was = { x: me.x, y: me.y };
    this.stood = this.stood.filter((s) => {
      if (!s.m.alive || !s.m.data.prop) return false;
      s.draw(s.m.age);
      return true;
    });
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

  /** 장면이 끝날 때. 뒷정리(end)는 부르지 않는다: 그림은 장면이 지우고, 이미 닫힌 효과를 부르면 오류가 났다 (얼음 감옥 중에 마을로 가면) */
  clear(): void {
    this.runs = [];
    this.trail = [];
    this.stood = [];
    this.danger.clear();
    this.gaze = null;
    this.opened = [];
    this.fx.clear();
    this.dimT = 0;
    this.h.dim(0);
  }

  /** 어두워졌던 둘레가 천천히 돌아온다 */
  private dimT = 0;
  fadeDim(from: number): void {
    this.dimT = from;
  }

  run(m: Monster, step: (dt: number, t: number) => boolean, end?: () => void): void {
    this.runs.push({ m, t: 0, step, end });
  }

  /** 기술로 세운 큰 물건이 나를 가리면 비쳐 보이게 (wide·tall = 그림의 반너비와 키, 픽셀) */
  veil(img: Phaser.GameObjects.Image, x: number, y: number, wide: number, tall: number): void {
    const p = this.h.player;
    const dy = isoY(x, y) - isoY(p.x, p.y);
    const to = p.alive && dy > 0 && dy < tall && Math.abs(isoX(p.x, p.y) - isoX(x, y)) < wide ? 0.42 : 1;
    img.setAlpha(img.alpha + (to - img.alpha) * 0.2);
  }

  /** sec초 뒤에 (보스가 살아 있으면) */
  after(m: Monster, sec: number, fn: () => void): void {
    this.run(m, (_dt, t) => {
      if (t < sec) return true;
      fn();
      return false;
    });
  }

  once(key: string, text: string, color: string): void {
    if (this.told.has(key)) return;
    this.told.add(key);
    this.h.toast(text, color);
  }

  ok(x: number, y: number): boolean {
    return isWalkable(this.h.grid, x, y);
  }

  boom(x: number, y: number, r: number, color: number, crack = true): void {
    const e = this.h.effects;
    e.shockwave(isoX(x, y), isoY(x, y), r, color, 0.4);
    e.dustBurst(isoX(x, y), isoY(x, y), 12);
    if (crack) e.dent(isoX(x, y), isoY(x, y), r * 0.85, 3.5);
    this.h.shake(true);
    sfx.heavyHit();
  }

  /** 고리 모양으로 터질 때: 안전한 안쪽은 번쩍이지 않고 둘레 땅만 깨진다 */
  boomRing(x: number, y: number, inner: number, outer: number, color: number, crack = true): void {
    const e = this.h.effects;
    const r = (inner + outer) / 2;
    e.shockwave(isoX(x, y), isoY(x, y), outer, color, 0.4, inner / outer);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.698 + r;
      const q = { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r };
      if (!this.ok(q.x, q.y)) continue;
      e.dustBurst(isoX(q.x, q.y), isoY(q.x, q.y), 4);
      if (crack) e.dent(isoX(q.x, q.y), isoY(q.x, q.y), (outer - inner) * 0.55, 3);
    }
    this.h.shake(true);
    sfx.heavyHit();
  }

  burst(x: number, y: number, fx: keyof typeof FX, n = 6): void {
    const e = this.h.effects;
    const sx = isoX(x, y);
    const sy = isoY(x, y) - 12;
    if (fx === 'blood') e.sparkBurst(sx, sy, n);
    else if (fx === 'sand' || fx === 'wood') e.dustBurst(sx, sy, n);
    else e.elementBurst(sx, sy, fx === 'rift' ? 'light' : fx, n);
  }

  /** 이 보스가 쓰는 기술의 수치 (어려움 필드에서는 피하는 법이 하나 다르다: data/hardSkills.ts) */
  k<T extends keyof typeof K>(m: Monster, id: T): (typeof K)[T] {
    return skillOf(m.data, id);
  }

  /** 내가 sec초 뒤에 있을 자리. 벽에 막히면 지금 자리 */
  ahead(sec: number): Vec2 {
    const p = this.h.player;
    for (let k = 1; k > 0.3; k -= 0.25) {
      const q = { x: p.x + this.pace.x * sec * k, y: p.y + this.pace.y * sec * k };
      if (this.ok(q.x, q.y)) return q;
    }
    return { x: p.x, y: p.y };
  }

  tired(m: Monster, sec: number): void {
    m.play('tired', sec, true);
    m.hold(sec);
  }

  /** 물건 하나를 세운다: 장면은 pick 이 고른다 (나이 = 초). 밑에서 자라난다 */
  stand(e: Monster, g: BossFxGroup, name: string, size: number, tall: number, pick: (age: number, q: { n: number }) => string): void {
    const q = this.fx.seq(g, name);
    if (!q) return;
    const draw = (age: number): void => {
      const k = Math.min(1, age / 0.18);
      e.dress(bossFxKey(g), pick(age, q), 1 - q.foot, q.s * size * e.swell, tall * size, Math.max(0.05, k * (2 - k)));
    };
    draw(0);
    this.stood.push({ m: e, draw });
  }

  /** 석관을 세운다: 땅을 뚫고 솟고, 깨어날 때가 되면 뚜껑이 밀려난다 */
  private standCoffin(e: Monster): void {
    const up = this.fx.seq('coffin', 'up');
    const op = this.fx.seq('coffin', 'open');
    if (!up || !op) return;
    const C = F.coffin;
    const wake = (e.data.hatch?.after ?? 99) - C.open;
    const draw = (age: number): void => {
      const f = age < C.up ? `up_${Math.floor((age / C.up) * up.n)}` : age < wake ? `up_${up.n - 1}` : `open_${Math.min(op.n - 1, Math.floor(((age - wake) / C.open) * op.n))}`;
      e.dress(bossFxKey('coffin'), f, 1 - up.foot, up.s * C.size, C.tall * C.size);
    };
    draw(0);
    this.stood.push({ m: e, draw });
  }

  /** 얼음 벽을 세운다: 가운데로 기운 그림을 방향에 맞춰 고르고, 밑에서 자라난다 */
  private standWall(e: Monster, a: number): void {
    const q = this.fx.seq('ice', 'wall');
    if (!q) return;
    const W = F.wall;
    const f = wallFrame(a, q.n);
    const draw = (age: number): void => {
      const k = Math.min(1, age / W.up);
      e.dress(bossFxKey('ice'), f, 1 - q.foot, q.s * W.size, W.tall * W.size, Math.max(0.02, k * (2 - k)));
    };
    draw(0);
    this.stood.push({ m: e, draw });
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
      const roots = n.fx === 'wood';
      // 나무: 두 팔이 땅을 찍은 자리에서 뿌리가 앞으로 번져 간다
      if (roots) {
        const at = { x: m.x + dir.x * 1.5, y: m.y + dir.y * 1.5 };
        e.shockwave(isoX(at.x, at.y), isoY(at.x, at.y), 1, color, 0.3);
        e.dent(isoX(at.x, at.y), isoY(at.x, at.y), 0.8, 2.5);
        this.h.shake(false);
      }
      for (let k = roots ? 1.7 : 1; k <= n.range; k += hands ? 1.15 : 0.8) {
        const x = m.x + dir.x * k;
        const y = m.y + dir.y * k;
        if (!this.ok(x, y)) break;
        if (hands) this.fx.rise('hand', 'one', x, y, { ...F.hand, stay: 0.3, peak: 4, size: 0.72 + 0.04 * k, delay: k * 0.03 });
        if (roots) {
          // 가지런하면 울타리 같아서 좌우로 엇갈리고 크기도 들쭉날쭉하게, 갈수록 크게
          const side = (Math.round(k / 0.8) % 2 ? 1 : -1) * (0.12 + Math.random() * 0.16);
          this.fx.rise('root', 'up', x - dir.y * side, y + dir.x * side, { ...F.root, stay: 0.3, size: (n.size ?? 1) * (0.26 + 0.035 * k + Math.random() * 0.1), delay: (k - 1.7) * 0.045 });
        }
        this.burst(x, y, n.fx ?? 'blood', 4);
      }
      if (!hands && !roots) e.slash(isoX(m.x + dir.x * n.range * 0.6, m.y + dir.y * n.range * 0.6), isoY(m.x + dir.x * n.range * 0.6, m.y + dir.y * n.range * 0.6) - 26, a, n.range * 0.45, color, 0.16);
    } else if (n.shape === 'spot') {
      const x = m.x + dir.x * (n.range - (n.size ?? 1) * 0.6);
      const y = m.y + dir.y * (n.range - (n.size ?? 1) * 0.6);
      hit = this.h.inside(x, y, n.size ?? 1);
      e.shockwave(isoX(x, y), isoY(x, y), n.size ?? 1, color, 0.3);
      e.dent(isoX(x, y), isoY(x, y), (n.size ?? 1) * 0.8, 2.5);
      this.burst(x, y, n.fx ?? 'blood', 8);
      this.h.shake(false);
    } else {
      hit = this.h.inside(m.x, m.y, n.range);
      e.shockwave(sx, sy, n.range, color, 0.35);
      for (let i = 0; i < 9; i++) {
        const b = (i / 9) * Math.PI * 2;
        const x = m.x + Math.cos(b) * n.range * 0.85;
        const y = m.y + Math.sin(b) * n.range * 0.85;
        if (n.fx === 'cold') this.fx.grow('ice', 'spike', x, y, { ...F.spike, stay: 0.35, size: 0.72 });
        else if (n.fx === 'poison') this.fx.rise('hand', 'one', x, y, { ...F.hand, stay: 0.3, peak: 4, size: 0.7 });
      }
    }
    if (!hit || p.isAirborne) return;
    this.h.hurt(m, n.damageMul, m.element);
    if (n.chill) this.h.chill(n.chill, 1.5);
  }

  // ───────────── 특별 기술 ─────────────

  /** 이 파일의 기술이면 시작하고 걸리는 시간을 돌려준다 (끝나는 때는 대본이 hold 로 고침) */
  start(m: Monster, id: BossPatternId): { duration: number } | null {
    const other = m.data.more ? this.hard[id]?.(m) : null;
    if (other) return other;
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
      default: return this.moves[id]?.(m) ?? null;
    }
  }

  /** 갈고리 사슬: 맞으면 끌려가 큰 칼질, 빗나가면 비틀거린다 */
  private hook(m: Monster): { duration: number } {
    const c = this.k(m, 'hook');
    const p = this.h.player;
    const dir = normalize(p.x - m.x, p.y - m.y);
    let len = 0;
    for (let d = 1; d <= c.length && this.ok(m.x + dir.x * d, m.y + dir.y * d); d += 1) len = d;
    m.castMove('hook', 's1', c.warn);
    this.h.hazards.telegraphLane([{ x: m.x, y: m.y, a: Math.atan2(dir.y, dir.x), len, half: c.width / 2 + 0.1 }], c.warn, () => {
      if (!m.alive) return;
      sfx.swing();
      const along = Math.max(0, Math.min(len, (p.x - m.x) * dir.x + (p.y - m.y) * dir.y));
      const hit = this.h.inside(m.x + dir.x * along, m.y + dir.y * along, c.width / 2);
      this.chain(m, dir, hit ? along : len, hit);
      if (!hit) {
        if (c.ride) this.rideHook(m, dir, Math.max(Math.min(len, 2), Math.min(len, along + 0.6)), c.ride);
        else {
          this.after(m, 0.35, () => this.tired(m, c.tired));
          m.hold(0.5);
        }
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
        m.castMove('tripleChop', m.sheetData?.chop ?? 's2', c.chopWarn);
        this.h.hazards.telegraph([{ x, y, r: c.chopRadius }], c.chopWarn, () => {
          if (!m.alive) return;
          this.boom(x, y, c.chopRadius, 0xff6030);
          if (this.h.inside(x, y, c.chopRadius)) this.h.hurt(m, c.chopMul, 'physical');
        });
        return false;
      });
    });
    return { duration: c.warn + 0.6 };
  }

  /** 어려움: 빗나간 갈고리가 내 옆 땅에 박히고, 도살자가 사슬을 타고 날아와 내리찍는다 */
  private rideHook(m: Monster, dir: Vec2, len: number, sec: number): void {
    const c = this.k(m, 'hook');
    const from = { x: m.x, y: m.y };
    const to = { x: m.x + dir.x * len, y: m.y + dir.y * len };
    const air = 0.3;
    this.once('ride', '갈고리가 박힌 자리로 날아온다!', '#ffb090');
    m.hold(sec + 0.6);
    this.after(m, sec - air - 0.25, () => m.castMove('tripleChop', m.sheetData?.chop ?? 's2', air + 0.25));
    this.h.hazards.telegraph([{ ...to, r: c.rideRadius }], sec, () => {
      if (!m.alive) return;
      m.place(to.x, to.y);
      m.rise = 0;
      this.boom(to.x, to.y, c.rideRadius, 0xff6030);
      if (this.h.inside(to.x, to.y, c.rideRadius)) this.h.hurt(m, c.chopMul, 'physical');
      m.hold(0.4 + c.tired);
      this.after(m, 0.4, () => this.tired(m, c.tired));
    });
    this.run(m, (_dt, t) => {
      const k = (t - sec + air) / air;
      if (k >= 1) return false;
      if (k > 0) {
        m.place(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k);
        m.rise = Math.max(0.01, Math.sin(k * Math.PI) * 52);
      }
      return true;
    }, () => {
      m.rise = 0;
    });
  }

  /** 끌어당기기: 혀·붕대가 len 칸 뻗어 나간다. 맞았으면(hit) 휘감아 보스 앞 pullTo 칸까지 끌고 오고, 빗나가면 빈손으로 돌아온다 */
  lash(m: Monster, dir: Vec2, len: number, hit: boolean, pullTo: number): void {
    const p = this.h.player;
    const L = m.data.id === 'giantToad' ? LASH.tongue : LASH.wrap;
    const g = this.h.scene.add.graphics();
    const pull = Math.max(0, Math.hypot(p.x - m.x, p.y - m.y) - pullTo);
    const N = 18;
    this.run(m, (dt, t) => {
      if (!p.alive || t > LASH.out + LASH.back) return false;
      if (hit && t > LASH.out) {
        const left = Math.hypot(p.x - m.x, p.y - m.y) - pullTo;
        if (left > 0.03) {
          const v = Math.min(left, (pull / (LASH.back * 0.85)) * dt);
          const n = normalize(m.x - p.x, m.y - p.y);
          moveWithCollision(this.h.grid, p, n.x * v, n.y * v, p.radius);
        }
      }
      // 닿을 곳: 맞으면 내 몸, 빗나가면 줄 끝
      const ex = hit ? p.x : m.x + dir.x * len;
      const ey = hit ? p.y : m.y + dir.y * len;
      const x0 = isoX(m.x, m.y) + (isoX(ex, ey) < isoX(m.x, m.y) ? -1 : 1) * L.from.x;
      const y0 = isoY(m.x, m.y) - L.from.y;
      const k = t < LASH.out ? t / LASH.out : hit ? 1 : 1 - (t - LASH.out) / LASH.back;
      const x1 = x0 + (isoX(ex, ey) - x0) * k;
      const y1 = y0 + (isoY(ex, ey) - (hit ? 34 : 14) - y0) * k;
      // 뻗을 때는 출렁이고, 끌 때는 팽팽하게
      const w = L.wave * (!hit || t < LASH.out ? 1 : Math.max(0, 1 - (t - LASH.out) / 0.12));
      const pts: Vec2[] = [];
      const wide: number[] = [];
      for (let i = 0; i <= N; i++) {
        const q = i / N;
        pts.push({ x: x0 + (x1 - x0) * q, y: y0 + (y1 - y0) * q + Math.sin(q * Math.PI * 2.4 + t * 30) * w * Math.sin(q * Math.PI) + Math.sin(q * Math.PI) * 5 });
        // 천은 뒤집히며 얇아졌다 넓어졌다
        wide.push((L.w[0] + (L.w[1] - L.w[0]) * q) * (L.strip ? 0.45 + 0.55 * Math.abs(Math.cos(q * 7 + t * 9)) : 1));
      }
      g.clear().setDepth(Math.max(isoY(m.x, m.y), isoY(p.x, p.y)) + 3);
      const draw = (color: number, grow: number, add: number, dy: number) => {
        g.fillStyle(color, 1);
        for (let i = 0; i < N; i++) {
          g.lineStyle(Math.max(1, wide[i] * grow + add), color, 1).lineBetween(pts[i].x, pts[i].y + dy, pts[i + 1].x, pts[i + 1].y + dy);
          if (!L.strip) g.fillCircle(pts[i + 1].x, pts[i + 1].y + dy, Math.max(0.5, (wide[i] * grow + add) / 2));
        }
        if (L.tip) g.fillCircle(pts[N].x, pts[N].y + dy, L.tip * grow + add / 2);
      };
      draw(L.edge, 1, 3, 0);
      draw(L.body, 1, 0, 0);
      draw(L.shine, 0.3, 0, -L.w[1] * 0.2);
      // 감긴 자국: 비스듬한 어두운 줄, 끝은 너덜너덜
      if (L.strip) {
        g.lineStyle(1.2, L.edge, 0.7);
        for (let i = 1; i < N; i++) g.lineBetween(pts[i].x - 2, pts[i].y - wide[i] / 2, pts[i].x + 2, pts[i].y + wide[i] / 2);
        for (const a of [-0.7, 0.1, 0.8]) g.lineStyle(1.6, L.body, 1).lineBetween(pts[N].x, pts[N].y, pts[N].x + Math.sign(x1 - x0 || 1) * 9, pts[N].y + a * 9);
      }
      return true;
    }, () => g.destroy());
  }

  /** 날아갔다 돌아오는 사슬과 갈고리 */
  private chain(m: Monster, dir: Vec2, len: number, hit: boolean): void {
    // 도살자는 피 묻은 쇠, 균열의 힘으로 훔쳐 쓰면 보랏빛 금이 간 쇠
    const own = m.data.id === 'butcher' && !m.data.sheet;
    const tip = this.fx.image('hook', own ? 'meat' : 'rift', 0, 0, 0, F.hook.size)?.setOrigin(0.4, 0.3);
    const links: Phaser.GameObjects.Image[] = [];
    const out = 0.12;
    const back = K.hook.pullSec;
    const ang = Math.atan2(isoY(dir.x, dir.y), isoX(dir.x, dir.y));
    this.run(m, (_dt, t) => {
      const k = t < out ? t / out : 1 - (t - out) / back;
      if (k <= 0 && t > out) return false;
      const d = Math.max(hit ? K.hook.pullTo : 0.6, len * Math.min(1, k));
      const x0 = isoX(m.x, m.y) + Math.cos(ang) * 34;
      const y0 = isoY(m.x, m.y) - 74;
      // 갈고리의 휜 안쪽이 그 자리에 오게, 사슬 끝은 그만큼 앞에
      const ex = isoX(m.x + dir.x * d, m.y + dir.y * d) - x0;
      const ey = isoY(m.x + dir.x * d, m.y + dir.y * d) - 48 - y0;
      const cut = Math.max(0.15, 1 - F.hook.bend / Math.max(1, Math.hypot(ex, ey)));
      const x1 = x0 + ex * cut;
      const y1 = y0 + ey * cut;
      const depth = Math.max(isoY(m.x, m.y), isoY(m.x + dir.x * d, m.y + dir.y * d)) + 3;
      const n = Math.max(2, Math.floor(Math.hypot(x1 - x0, y1 - y0) / F.hook.gap));
      const sag = t < out ? 0 : 6;
      for (let i = 0; i <= n; i++) {
        const q = i / n;
        const x = x0 + (x1 - x0) * q;
        const y = y0 + (y1 - y0) * q + Math.sin(q * Math.PI) * sag;
        // 고리: 옆모습·앞모습이 번갈아
        const l = links[i] ?? this.fx.image('hook', own ? 'mlink' : 'rlink', i % 2, 0, 0, F.hook.size)?.setOrigin(0.5, 0.52);
        if (!l) break;
        links[i] = l;
        l.setVisible(true).setPosition(x, y).setDepth(depth).setRotation(Math.atan2(y1 - y0, x1 - x0) + Math.cos(q * Math.PI) * sag * 0.02);
      }
      for (let i = n + 1; i < links.length; i++) links[i].setVisible(false);
      // 왼쪽으로 날아갈 때는 뒤집어서 갈고리가 늘 아래로 휘게
      const r = Math.atan2(y1 - y0, x1 - x0);
      const left = Math.abs(r) > Math.PI / 2;
      tip?.setPosition(x1, y1).setRotation(r).setFlipY(left).setOrigin(0.4, left ? 0.7 : 0.3).setDepth(depth + 1);
      return true;
    }, () => {
      for (const l of links) l.destroy();
      tip?.destroy();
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
      m.castMove('tripleChop', 's2', warn);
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
          this.once('chop', m.data.id === 'butcher' ? '칼이 땅에 박혔다. 지금이다!' : '힘이 빠졌다. 지금이다!', '#ffd070');
          this.after(m, 0.15, () => this.tired(m, c.tired));
        }
      });
    };
    chop(0);
    return { duration: c.warn + 0.6 };
  }

  /** 가라앉기: 물결이 쫓아오다 멈추면 그 자리에서 죽은 손들이 솟구친다 */
  private sinkDown(m: Monster): { duration: number } {
    const c = this.k(m, 'sink');
    const p = this.h.player;
    const chase = c.chase + c.feint;
    const stop = c.down + c.chase * 0.62; // 어려움: 여기서 멈추는 척했다가 다시 쫓아온다
    let trick: (() => void) | null = null;
    const total = c.down + chase + c.lock + c.up;
    let ripple = 0;
    let locked = false;
    m.play(m.sheetData?.skill?.sink ?? 'a2', c.down * 1.6);
    sfx.monsterCast();
    this.once('sink', c.feint ? '물결이 멈추는 척한다! 두 번째에 벗어나라!' : '물결이 멈추면 그 자리에서 벗어나라!', '#a0e0a0');
    this.run(m, (dt, t) => {
      if (t < c.down) {
        m.sink = t / c.down;
        return true;
      }
      m.sink = 1;
      m.gone = true;
      if (c.feint && t >= stop && t < stop + c.feint) {
        trick ??= this.h.hazards.telegraph([{ x: m.x, y: m.y, r: c.radius }], c.lock, () => {}, 'poison');
        return true;
      }
      if (t < c.down + chase) {
        trick?.();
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
          this.fx.rise('hand', 'up', x, y, { ...F.hand, peak: 5, size: 1.05 });
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + 0.4;
            this.fx.rise('hand', 'one', x + Math.cos(a) * c.radius * 0.75, y + Math.sin(a) * c.radius * 0.75, { ...F.hand, peak: 4, delay: 0.04 + i * 0.025, size: 0.95 });
          }
          this.burst(x, y, 'poison', 16);
          if (this.h.inside(x, y, c.radius)) this.h.hurt(m, c.damageMul, 'poison');
        }, 'poison');
      }
      const u = (t - c.down - chase - c.lock) / c.up;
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
    const c = this.k(m, 'threeQueens');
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
        f.hp = f.maxHp = partHp(m, c.hpPct);
        f.noShadow = true;
        f.alert();
        return f;
      });
      for (const s of spots) mist(s.x, s.y);
      this.once('queens', '진짜는 하나! 가짜에게는 그림자가 없다', '#a0e0a0');
      let mixed = !c.shuffle;
      this.run(m, (_dt, t) => {
        const left = fakes.filter((f) => f.alive && f.summoner === m);
        if (!mixed && t >= c.shuffle && left.length && !m.casting && !m.gone && m.sink === 0) {
          // 안개 속에서 자리를 바꾼다
          mixed = true;
          const all = [m, ...left];
          const at = all.map((q) => ({ x: q.x, y: q.y }));
          const by = 1 + Math.floor(this.h.rng.next() * (all.length - 1));
          for (const q of at) mist(q.x, q.y);
          all.forEach((q, i) => q.place(at[(i + by) % at.length].x, at[(i + by) % at.length].y));
          sfx.teleport();
          this.once('mix', '자리를 다시 섞었다! 그림자를 찾아라', '#a0e0a0');
        }
        return t < c.life && left.length > 0;
      }, () => {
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
    const c = this.k(m, 'sandstorm');
    const p = this.h.player;
    const safe: { x: number; y: number; r: number }[] = [];
    const rows: Vec2[] = [];
    // 플레이어 양옆 어딘가: 보스에서 본 뒤쪽 자리도 걸을 수 있어야 함
    const base = Math.atan2(p.y - m.y, p.x - m.x);
    const flip = this.h.rng.next() < 0.5 ? -1 : 1;
    for (const da of [1.4, -1.4, 2.3, -2.3, 0.6, -0.6, 3.1, 0].map((a) => a * flip)) {
      if (safe.length >= c.coffins) break;
      for (const r of [c.dist, c.dist * 0.6]) {
        const x = p.x + Math.cos(base + da) * r;
        const y = p.y + Math.sin(base + da) * r;
        const out = normalize(x - m.x, y - m.y);
        const s = { x: x + out.x * c.behind, y: y + out.y * c.behind, r: c.safe };
        if (!this.ok(x, y) || !this.ok(s.x, s.y) || Math.hypot(x - m.x, y - m.y) < 1.8) continue;
        safe.push(s);
        this.h.effects.dustBurst(isoX(x, y), isoY(x, y), 14);
        rows.push({ x, y });
        break;
      }
    }
    // 폭풍이 지나갈 때까지 서 있다가 도로 가라앉는다
    const stay = c.warn - F.coffin.up + 0.35;
    const coffins = rows.map((s) => this.fx.rise('coffin', 'up', s.x, s.y, { up: F.coffin.up, stay, down: F.coffin.down, size: F.coffin.size, flip: false }));
    if (!m.brace('sandstorm', c.warn)) m.channel('s1', c.warn, 0.7);
    sfx.bossRoar();
    const radius = safe.length ? c.radius : c.narrow;
    if (safe.length) {
      this.once('storm', c.coffins > 1 ? '모래폭풍이다! 석관 뒤 푸른 자리로 숨어라!' : '모래폭풍이다! 석관이 하나뿐이다!', '#ffe0a0');
      this.h.hazards.safeSpot(safe, c.warn);
    } else this.h.hazards.telegraph([{ x: m.x, y: m.y, r: radius }], c.warn, () => {}, 'sand');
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
      if (!m.alive) for (const c of coffins) if (c) this.fx.hurry(c);
    });
    return { duration: c.warn + 0.5 };
  }

  /** 석관 깨우기: 빨리 부수지 않으면 미라가 걸어 나온다 */
  private wakeCoffins(m: Monster): { duration: number } {
    const c = this.k(m, 'wakeCoffins');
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
        this.standCoffin(e);
        this.h.effects.dustBurst(isoX(s.x, s.y), isoY(s.x, s.y), 16);
      }
      this.once('coffins', c.ambush ? '석관을 부숴라! 못 부수면 군주가 튀어나온다!' : '석관이 열리기 전에 부숴라!', '#ffe0a0');
    }, 'sand');
    return { duration: c.cast + 0.4 };
  }

  /** 얼어붙는 땅: 밟고 있는 자리가 차례로 얼어 솟는다 (멈추면 맞음) */
  private freezeGround(m: Monster): { duration: number } {
    const c = this.k(m, 'freezeGround');
    const p = this.h.player;
    let k = 0;
    const total = c.cast + c.count * c.gap;
    const planted = m.plant('freezeGround', c.cast, total);
    if (!planted) m.strike('s1', c.cast);
    this.once('freeze', c.lead ? '가는 길 앞이 얼어붙는다! 방향을 꺾어라!' : '땅이 얼어붙는다! 멈추지 말고 움직여라!', '#a0d8ff');
    this.run(m, (_dt, t) => {
      if (k === 0 && t >= c.cast) {
        this.boom(m.x, m.y, 1.6, 0x90d0ff);
        if (!planted) m.pose('s1', 0.95); // 지팡이를 꽂은 채
      }
      while (k < c.count && t >= c.cast + k * c.gap) {
        k++;
        const { x, y } = c.lead ? this.ahead(c.lead) : p;
        this.h.hazards.telegraph([{ x, y, r: c.radius }], c.warn, () => {
          this.iceBloom(x, y, c.radius);
          this.h.effects.shockwave(isoX(x, y), isoY(x, y), c.radius, 0x90d0ff, 0.3);
          this.burst(x, y, 'cold', 6);
          sfx.cast('cold');
          if (!m.alive || !this.h.inside(x, y, c.radius)) return;
          this.h.hurt(m, c.damageMul, 'cold');
          this.h.chill(c.chill, c.chillSec);
        }, 'cold');
      }
      if (t < total + 0.2) return true;
      this.tired(m, c.tired);
      return false;
    });
    return { duration: total + 0.5 };
  }

  /** 얼음 감옥: 좁혀 오는 얼음 벽. 한쪽을 부수고 나가야 한다 */
  private icePrison(m: Monster): { duration: number } {
    const c = this.k(m, 'icePrison');
    const p = this.h.player;
    m.strike('s2', c.cast);
    sfx.monsterCast();
    this.after(m, c.cast, () => {
      const cx = p.x;
      const cy = p.y;
      const step = (Math.PI * 2) / c.walls;
      // 어려움: 금 간 벽 하나 (나가서 설 땅이 있는 쪽에서)
      const ways = [...Array(c.walls).keys()].filter((i) => this.ok(cx + Math.cos(i * step) * (c.radius + 1.2), cy + Math.sin(i * step) * (c.radius + 1.2)));
      const weak = c.cracked && ways.length ? ways[Math.floor(this.h.rng.next() * ways.length)] : -1;
      const walls = [...Array(c.walls).keys()].map((i) => {
        const w = this.h.spawn(MONSTERS.iceWall, cx + Math.cos(i * step) * c.radius, cy + Math.sin(i * step) * c.radius, m);
        w.hp = w.maxHp = partHp(m, c.hpPct) * (weak >= 0 && i !== weak ? c.cracked : 1);
        this.standWall(w, i * step);
        this.burst(w.x, w.y, 'cold', 6);
        return w;
      });
      const mine = (w: Monster) => w.alive && w.summoner === m;
      this.h.shake(false);
      sfx.cast('cold');
      this.once('prison', weak >= 0 ? '금 간 벽을 찾아 부숴라!' : '얼음 벽을 하나 부수고 빠져나가라!', '#a0d8ff');
      const split = weak >= 0 ? this.crackOn(walls[weak], weak * step) : null;
      this.h.hazards.telegraph([{ x: cx, y: cy, r: c.end + 0.4 }], c.close, () => {}, 'cold');
      let out = false;
      m.hold(c.close + 0.4);
      this.run(m, (_dt, t) => {
        const R = c.radius + (c.end - c.radius) * Math.min(1, t / c.close);
        walls.forEach((w, i) => {
          if (mine(w)) w.place(cx + Math.cos(i * step) * R, cy + Math.sin(i * step) * R);
        });
        split?.(mine(walls[weak]), t);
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
        split?.(false, 0);
        for (const w of walls) if (mine(w)) this.shatter(w);
      });
    });
    return { duration: c.cast + 0.5 };
  }

  /** 금 간 얼음 벽: 속에서 빛이 새어 나와 혼자 밝게 뛴다 (a = 가운데에서 본 방향) */
  private crackOn(w: Monster, a: number): (on: boolean, t: number) => void {
    const g = this.h.scene.add.graphics();
    const q = this.fx.seq('ice', 'wall');
    const glow = q && this.h.scene.add.image(0, 0, bossFxKey('ice'), wallFrame(a, q.n)).setOrigin(0.5, 1 - q.foot).setScale(q.s * F.wall.size).setBlendMode(Phaser.BlendModes.ADD).setTint(0xbfeaff);
    const lines: Vec2[][] = [[{ x: 1, y: -60 }, { x: 6, y: -47 }, { x: -4, y: -34 }, { x: 2, y: -21 }, { x: -2, y: -7 }], [{ x: 6, y: -47 }, { x: 13, y: -38 }], [{ x: -4, y: -34 }, { x: -13, y: -26 }, { x: -14, y: -15 }], [{ x: 2, y: -21 }, { x: 11, y: -13 }]];
    let glint = 0;
    return (on, t) => {
      if (!g.active) return;
      if (!on) {
        g.destroy();
        glow?.destroy();
        return;
      }
      const beat = 0.5 + 0.5 * Math.sin(t * 7);
      glow?.setPosition(isoX(w.x, w.y), isoY(w.x, w.y)).setDepth(isoY(w.x, w.y) + 3).setAlpha(Math.min(1, t * 3) * (0.45 + 0.45 * beat));
      g.clear().setPosition(isoX(w.x, w.y), isoY(w.x, w.y)).setDepth(isoY(w.x, w.y) + 4);
      for (const [wide, color, a] of [[4, 0x0c1a2a, 0.9], [1.6, 0xe8fbff, 0.5 + 0.5 * beat]] as const) {
        g.lineStyle(wide, color, a);
        for (const l of lines) {
          g.beginPath().moveTo(l[0].x, l[0].y);
          for (const q of l.slice(1)) g.lineTo(q.x, q.y);
          g.strokePath();
        }
      }
      if (t > glint) {
        glint = t + 0.14;
        this.h.light(isoX(w.x, w.y), isoY(w.x, w.y) - 45, 120, 0.3);
      }
    };
  }

  private shatter(w: Monster): void {
    this.burst(w.x, w.y, 'cold', 10);
    w.release();
  }

  /** 하늘에서 내리꽂기: 그림자가 쫓아오다 멈추고, 떨어지면 땅이 갈라진다 */
  private skyDrop(m: Monster): { duration: number } {
    const c = this.k(m, 'skyDrop');
    const p = this.h.player;
    const up = 640;
    let locked = false;
    const sub = m.sheetData?.skill?.skyDrop; // 준보스: 뛰거나 내려치는 동작 하나를 솟을 때와 떨어질 때로 나눠 쓴다
    const hit = (sub && m.sheetData!.anims[sub]!.hit) || 0.7;
    if (sub) m.part(sub, 0.15, 0.5, c.rise * 0.65);
    else m.play('s1', c.rise * 0.9); // 웅크렸다가 날개를 치며 솟는다 (화면을 벗어나기 전에 다 펴지게)
    sfx.swing();
    this.h.effects.dustBurst(isoX(m.x, m.y), isoY(m.x, m.y), 18);
    this.once('sky', '그림자가 멈추면 피해라! 떨어진 뒤 땅이 갈라진다', '#ffb080');
    const t1 = c.rise + c.chase;
    const t2 = t1 + c.lock;
    this.run(m, (dt, t) => {
      if (t < c.rise) {
        m.rise = up * (t / c.rise) ** 3;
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
        this.h.hazards.telegraph([{ x: m.x, y: m.y, r: c.radius }], c.lock, () => {}, 'fire');
      }
      if (t < t2) {
        const left = t2 - t;
        m.rise = up * Math.min(1, left / 0.16);
        if (left < 0.16) m.pose(sub ?? 'land', sub ? hit - 0.12 : 0);
        return true;
      }
      m.rise = 0;
      m.gone = false;
      if (sub) m.part(sub, hit, 1, 0.5);
      else m.play('land', 0.6);
      const { x, y } = m;
      this.boom(x, y, c.radius, 0xff7030);
      this.burst(x, y, 'fire', 20);
      if (this.h.inside(x, y, c.radius)) this.h.hurt(m, c.damageMul, m.element);
      // 갈라지는 땅: 바깥으로 뻗는 금 (금 사이는 안전)
      const base = randRange(this.h.rng, 0, Math.PI * 2);
      const cracks: { x: number; y: number; r: number }[] = [];
      const lanes: { x: number; y: number; a: number; len: number; half: number }[] = [];
      const curl = c.curlDeg * DEG * (this.h.rng.next() < 0.5 ? -1 : 1);
      for (let i = 0; curl && i < c.cracks; i++) {
        // 어려움: 바깥으로 갈수록 휘어 돈다
        let from: Vec2 | null = null;
        for (let k = 1; k <= c.crackLen; k++) {
          const a = base + (i / c.cracks) * Math.PI * 2 + (k - 1) * curl;
          const r = c.radius * 0.7 + k * c.crackStep;
          const q = { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r };
          if (!this.ok(q.x, q.y)) break;
          cracks.push({ ...q, r: c.crackRadius });
          if (from) {
            const n = Math.hypot(q.x - from.x, q.y - from.y);
            cracks.push({ x: (q.x + from.x) / 2, y: (q.y + from.y) / 2, r: c.crackRadius });
            lanes.push({ ...from, a: Math.atan2(q.y - from.y, q.x - from.x), len: n, half: c.crackRadius });
          }
          from = q;
        }
      }
      for (let i = 0; !curl && i < c.cracks; i++) {
        const a = base + (i / c.cracks) * Math.PI * 2;
        let len = -1;
        for (let k = 1; k <= c.crackLen; k++) {
          const q = { x: x + Math.cos(a) * (c.radius * 0.7 + k * c.crackStep), y: y + Math.sin(a) * (c.radius * 0.7 + k * c.crackStep), r: c.crackRadius };
          if (!this.ok(q.x, q.y)) break;
          cracks.push(q);
          len = (k - 1) * c.crackStep;
        }
        const near = c.radius * 0.7 + c.crackStep;
        if (len >= 0) lanes.push({ x: x + Math.cos(a) * near, y: y + Math.sin(a) * near, a, len, half: c.crackRadius });
      }
      this.h.hazards.telegraphLane(lanes, c.crackWarn, () => {
        for (const q of cracks) this.burst(q.x, q.y, 'fire', 5);
        sfx.cast('fire');
        if (m.alive && cracks.some((q) => this.h.inside(q.x, q.y, q.r))) this.h.hurt(m, c.crackMul, 'fire');
      }, 'fire');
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
    const c = this.k(m, 'judgment');
    const p = this.h.player;
    sfx.monsterCast();
    this.once('judge', c.behind ? '앞을 벤 다음 뒤를 벤다! 벤 쪽으로 돌아 들어가라!' : '앞쪽을 모두 벤다! 등 뒤로 돌아가라!', '#ffb080');
    const cut = (a: number, warn: number, last: boolean): void => {
      if (!m.brace('judgment', warn)) m.strike('s2', warn);
      this.h.hazards.telegraphFan(m.x, m.y, c.radius, a, warn, () => {
        if (!m.alive) return;
        const sx = isoX(m.x, m.y);
        const sy = isoY(m.x, m.y);
        if (this.fx.seq('fan', 'd0')) this.fx.fan(m.x, m.y, a, c.radius);
        else this.h.effects.slash(sx, sy - 20, a, c.radius, 0xff7030, 0.3);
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
        if (!last) {
          this.after(m, 0.12, () => {
            m.look(-Math.cos(a), -Math.sin(a));
            cut(a + Math.PI, c.behind, true);
          });
          m.hold(c.behind + 0.8);
          return;
        }
        m.hold(0.6 + c.tired);
        this.after(m, 0.6, () => this.tired(m, c.tired));
      });
    };
    cut(Math.atan2(p.y - m.y, p.x - m.x), c.warn, !c.behind);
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
        }, 'rift');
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
    this.h.hazards.telegraph([{ x: m.x, y: m.y, r: c.radius }], c.warn, () => {
      if (!m.alive) return;
      this.boom(m.x, m.y, c.radius, 0xb070ff);
      this.h.effects.shockwave(isoX(m.x, m.y), isoY(m.x, m.y), c.radius * 1.4, 0x6020a0, 0.6);
      this.burst(m.x, m.y, 'rift', 24);
      if (this.h.inside(m.x, m.y, c.radius)) this.h.hurt(m, c.damageMul, 'light');
      m.hold(0.3 + c.tired);
      this.after(m, 0.3, () => this.tired(m, c.tired));
    }, 'rift');
    this.run(m, (dt, t) => {
      const d = Math.hypot(p.x - m.x, p.y - m.y);
      if (p.alive && !p.isAirborne && d < c.range && d > 0.9) {
        const n = normalize(m.x - p.x, m.y - p.y);
        moveWithCollision(this.h.grid, p, n.x * c.pull * dt, n.y * c.pull * dt, p.radius);
      }
      return t < c.warn;
    });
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
      this.h.hazards.telegraph([{ x, y, r: c.poolRadius }], c.poolWarn, () => this.h.hazards.addPool(x, y, c.poolRadius, c.poolSec, dps, 'poison'), 'poison');
      sfx.gore();
    } else if (m.data.prop === 'pot') {
      // 무쇠솥이 둘로 쪼개지고 독이 쏟아진다 (밟아도 안 아픔)
      const C = F.pot;
      this.fx.once('pot', 'break', isoX(x, y), isoY(x, y), C.size, C.crack, C.linger, 0.6);
      this.h.effects.hitBurst(isoX(x, y), isoY(x, y) - 30, 'goo', 16);
      sfx.forgeBreak();
      sfx.gore();
    } else if (m.data.prop === 'soul') {
      // 뽑혀 나온 그림자가 흩어져 나에게 돌아간다
      this.burst(x, y, 'rift', 16);
      this.h.effects.shockwave(isoX(x, y), isoY(x, y), 1.1, 0xd04030, 0.3);
      sfx.teleport();
    } else if (m.data.prop === 'bubble') {
      const B = F.bubble;
      this.fx.once('bubble', 'pop', isoX(x, y), isoY(x, y) - m.rise, B.size * m.swell, B.pop, 0, 0.18);
      this.h.effects.hitBurst(isoX(x, y), isoY(x, y) - 30, 'goo', 8);
      sfx.gore();
    } else {
      this.burst(x, y, m.data.prop === 'wall' ? 'cold' : 'sand', 16);
      if (m.data.prop === 'coffin') this.fx.sinkBack('coffin', 'up', isoX(x, y), isoY(x, y), F.coffin.size, 0.35);
      this.h.effects.dustBurst(isoX(x, y), isoY(x, y) - 20, 12);
      sfx.heavyHit();
    }
    m.release();
  }

  /** 땅을 뚫고 솟는 뿌리 (r = 맞는 반지름, 칸) */
  rootUp(x: number, y: number, r: number): void {
    this.fx.rise('root', 'up', x, y, { ...F.root, size: r * F.root.size });
  }

  /** 얼음판이 번지고 가운데 칼날이 솟는다 */
  iceBloom(x: number, y: number, r: number): void {
    this.fx.rise('ice', 'ground', x, y, { ...F.ground, size: r * 0.82, melt: true })?.setDepth(isoY(x, y) - 14);
    this.fx.grow('ice', 'spike', x, y, { ...F.spike, size: 0.7 + r * 0.4 });
  }

  /** 어려움: 못 부순 석관에서 무덤의 군주가 튀어나와 내리찍는다 (관 여럿이 한꺼번에 열려도 한 번) */
  private ambush(m: Monster, x: number, y: number): void {
    const c = this.k(m, 'wakeCoffins');
    if (!c.ambush || !m.alive) return;
    if (this.opened.length) {
      this.opened.push({ x, y });
      return;
    }
    // 같이 열린 관을 모아서, 내게 가까운 쪽에서 나온다
    this.opened = [{ x, y }];
    this.run(m, (_dt, t) => t < 0.05, () => {
      const p = this.h.player;
      const at = this.opened.reduce((a, b) => (Math.hypot(b.x - p.x, b.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? b : a));
      this.opened = [];
      if (m.alive && !m.casting && !m.gone) this.burstOut(m, at.x, at.y);
    });
  }
  private opened: Vec2[] = [];

  private burstOut(m: Monster, x: number, y: number): void {
    const c = this.k(m, 'wakeCoffins');
    m.rest(c.ambush + 0.8);
    this.h.hazards.telegraph([{ x, y, r: c.ambushRadius }], c.ambush, () => {
      if (!m.alive || m.casting) return;
      this.burst(m.x, m.y, 'sand', 18);
      this.h.effects.dustBurst(isoX(m.x, m.y), isoY(m.x, m.y) - 30, 14);
      m.place(x, y);
      m.look(this.h.player.x - x, this.h.player.y - y);
      m.part('a2', 0.62, 1, 0.45);
      sfx.teleport();
      this.boom(x, y, c.ambushRadius, 0xe0b870);
      this.burst(x, y, 'sand', 18);
      if (this.h.inside(x, y, c.ambushRadius)) this.h.hurt(m, c.ambushMul, 'physical');
    }, 'sand');
  }

  /** 석관이 열려 망자가 걸어 나온 뒤: 빈 석관이 잠깐 남았다가 스러진다 */
  hatched(m: Monster): void {
    const op = this.fx.seq('coffin', 'open');
    if (m.data.prop === 'coffin' && m.summoner) this.ambush(m.summoner, m.x, m.y);
    if (m.data.prop === 'coffin' && op) this.fx.linger('coffin', 'open', op.n - 1, isoX(m.x, m.y), isoY(m.x, m.y), F.coffin.size, F.coffin.linger, 0.5);
  }

  // ───────────── 공간을 가르고 나오는 난입 보스 ─────────────

  /**
   * 균열의 군주 등장 (유저: 하늘을 찢는 장면이 우스움): 허공에 칼로 그은 금이 생기고, 벌어진 어둠 속에서 걸어 나와 대검을 내리찍는다.
   * land = 걸어 나오기 시작할 때 (보스를 만든다)
   */
  tearSky(x: number, y: number, land: () => Monster): void {
    const T = K.arrive;
    const e = this.h.effects;
    // 틈은 보스가 설 자리보다 화면 위쪽(뒤)
    const from = { x: x - T.back, y: y - T.back };
    const sx = isoX(from.x, from.y);
    const sy = isoY(from.x, from.y);
    const out = () => {
      const m = land();
      m.gone = true;
      m.veil = 1;
      m.x = from.x;
      m.y = from.y;
      m.look(1, 1);
      m.daze(T.walk + T.slam + T.stare);
      m.play('walk', T.stride, true);
      let up = false;
      this.run(m, (_dt, t) => {
        const k = Math.min(1, t / T.walk);
        m.x = from.x + (x - from.x) * k;
        m.y = from.y + (y - from.y) * k;
        m.veil = Math.max(0, 1 - t / (T.walk * 0.75));
        if (t < T.walk) return true;
        if (!up) {
          up = true;
          m.look(this.h.player.x - m.x, this.h.player.y - m.y);
          m.strike('a2', T.slam);
        }
        if (t < T.walk + T.slam) return true;
        this.boom(x, y, 3.2, 0xb070ff);
        this.burst(x, y, 'rift', 26);
        this.h.light(isoX(x, y), isoY(x, y) - 60, 320, 0.8);
        sfx.bossRoar();
        return false;
      }, () => {
        m.veil = 0;
        m.gone = false;
      });
    };
    sfx.swing();
    // 키가 커서 머리가 잘리지 않게, 등장하는 동안만 카메라를 위로
    const cam = this.h.scene.cameras.main;
    const ease = (k: number) => Math.sin(Math.min(1, Math.max(0, k)) * Math.PI / 2) ** 2;
    const shown = this.fx.tear(sx, sy, T.stay, {
      tick: (t) => cam.setFollowOffset(0, T.lift * ease(t / 0.7) * (1 - ease((t - T.stay + 0.3) / (F.tear.close + 0.2)))),
      tip: (px, py) => e.sparkBurst(px, py, 2),
      slit: () => {
        this.h.shake(true);
        sfx.heavyHit();
        this.h.scene.cameras.main.flash(220, 70, 25, 110);
      },
      wide: () => {
        sfx.portal();
        out();
      },
    });
    if (!shown) out();
  }

  /** 균열 준보스의 등장 (유저 결정 2027-01-01): 쓰러진 몹들(from)의 빛이 모인 자리에서 땅을 뚫고 일어나 포효한다. 공간을 찢고 나오는 것은 균열의 군주만.
   *  land 가 null 을 돌려주면 (그사이 내가 쓰러짐) 그만둔다 */
  riseUp(x: number, y: number, from: Vec2[], land: () => Monster | null, ready: () => void): void {
    const T = K.riftRise;
    const e = this.h.effects;
    const p = this.h.player;
    const sx = isoX(x, y);
    const sy = isoY(x, y);
    const souls = Array.from({ length: T.souls }, (_, i) => {
      const q = from[i];
      const a = (i / T.souls) * Math.PI * 2 + 0.4;
      const dx = q ? q.x - p.x : Math.cos(a);
      const dy = q ? q.y - p.y : Math.sin(a);
      const d = Math.hypot(dx, dy) || 1;
      const k = q && d < T.far ? 1 : (T.far * (0.6 + 0.4 * ((i * 7) % 10) / 10)) / d;
      return { x: isoX(p.x + dx * k, p.y + dy * k), y: isoY(p.x + dx * k, p.y + dy * k) };
    });
    sfx.monsterCast();
    this.fx.gather(sx, sy, souls, T.gather, T.up, () => {
      const m = land();
      if (!m) return;
      m.gone = true;
      m.sink = 1;
      m.veil = 0.6;
      m.look(p.x - x, p.y - y);
      m.daze(T.up + T.roar + 0.25);
      sfx.growl(true);
      let dust = 0;
      let heave = 0;
      const ease = (k: number) => Math.sin((Math.min(1, Math.max(0, k)) * Math.PI) / 2);
      this.run(m, (_dt, t) => {
        const k = Math.min(1, t / T.up);
        // 두 번에 나눠 몸을 밀어 올린다
        m.sink = Math.max(0, 1 - 0.42 * ease(k / 0.4) - 0.58 * ease((k - 0.48) / 0.52));
        m.veil = Math.max(0, 0.6 * (1 - k * 1.1));
        if (heave === 0 || (heave === 1 && k > 0.48)) {
          heave++;
          this.h.shake(heave === 2);
          sfx.heavyHit();
        }
        if (k < 1 && t > dust) {
          dust = t + 0.11;
          const a = this.h.rng.next() * Math.PI * 2;
          e.dustBurst(sx + Math.cos(a) * 46, sy + Math.sin(a) * 20, 5);
        }
        if (k < 1) return true;
        if (heave < 3) {
          heave = 3;
          m.look(p.x - m.x, p.y - m.y);
          m.strike('a2', T.roar);
        }
        if (t < T.up + T.roar) return true;
        this.boom(x, y, 2.6, 0x9a50ff);
        this.burst(x, y, 'rift', 20);
        this.h.light(sx, sy - 50, 280, 0.7);
        sfx.bossRoar();
        ready();
        return false;
      }, () => {
        m.sink = m.veil = 0;
        m.gone = false;
      });
    });
  }
}
