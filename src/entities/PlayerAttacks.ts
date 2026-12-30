// 플레이어 스킬이 만든 것들: 투사체(화살·불꽃·얼음), 바닥 지속 범위(블리자드·화살비·화염벽·불타는 땅),
// 덫, 심판의 망치. 피해 계산은 월드 장면이 맡고, 여기서는 움직임과 "누구에게 닿았는지"만 판단한다.
// [ONLINE] 파티에서는 투사체 충돌 판정을 서버(또는 호스트)가 확정해야 한다.

import Phaser from 'phaser';
import { SKILL_BALANCE } from '../data/skills';
import type { Element } from '../data/monsters';
import type { Trait } from '../data/elements';
import { isWalkable, type Grid } from '../core/collision';
import { nextBounce } from '../core/bounce';
import type { Vec2 } from '../core/vec';
import { ISO_UNIT, isoX, isoY } from '../render/iso';
import { LAYER } from '../render/layers';
import type { Lighting } from '../render/lighting';
import type { SkillFx, ZoneLook } from '../render/skillFx';
import { BONE_WHIRL, DRIP_GAP, FX_SHEETS, HAMMER_LOOK, SHIELD_LOOK, type ShotLook } from '../data/skillFx';
import { sfx } from '../audio/sfx';
import { TEX } from '../render/textures';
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
  /** 넉백 세기 */
  knock?: 'basic' | 'heavy' | 'whirl';
  /** 속성 특성: 화상·얼리기·감전 */
  trait?: Trait;
  /** 얼리기·감전에서 한 번을 몇 번으로 셀지 */
  traitHits?: number;
  /** 원소 융합 (마법사 각성기): 함께 붙는 다른 속성과 그 특성 */
  fuse?: { element: Element; trait: Trait };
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
  look: ShotLook;
  /** 뒤에 끌고 가는 불·서리 */
  behind: Phaser.GameObjects.Image | null;
  /** 지나온 길의 빛줄기 */
  streak: Phaser.GameObjects.Image | null;
  /** 다음에 흘릴 때까지 (px) */
  dripIn: number;
  /** 전격: 지금 번개 모양 (앞뒤 px, 옆 px) 과 다음 모양까지 남은 시간 */
  zap?: { pts: number[]; fork: number[]; t: number; lag: number };
  /** 방향마다 그림이 있는 것: 이 방향의 첫 장 */
  dir0: number;
  /** 날아온 거리 (화면 px): 빛줄기가 쏜 사람 뒤로 삐져나오지 않게 */
  flown: number;
  onExplode?: (x: number, y: number) => void;
  /** 맞을 때마다 (피의 칼날: 체력이 돌아옴) */
  onHit?: (m: Monster) => void;
}

/** 돌아오는 방패: 적과 적 사이를 튕기다 손으로 */
interface Disc {
  img: Phaser.GameObjects.Image;
  streak: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  x: number;
  y: number;
  t: number;
  speed: number;
  spec: HitSpec;
  /** 노리는 적. 없으면 to 로 날아갔다가 돌아온다 */
  target: Monster | null;
  /** 들를 곳 (처음 날아가는 끝, 혼자 남은 적에게서 튕겨 나온 자리) */
  via: Vec2 | null;
  hits: Map<Monster, number>;
  /** 남은 횟수, 처음 횟수, 한 적이 맞는 최대, 튕기는 거리 */
  left: number;
  max: number;
  perMob: number;
  jump: number;
  home: () => Vec2 | null;
  back: boolean;
  /** 맞는 순간 잠깐 멈칫 (초) */
  bite: number;
  onBack: () => void;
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
  kind: 'blizzard' | 'arrows' | 'fire' | 'burn';
  /** 화살비에 메아리 화살이 섞임 (궁수 각성기) */
  echo?: boolean;
  fxT: number;
  look: ZoneLook;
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
  glow: Phaser.GameObjects.Image;
  streak: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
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

/** 뼈 폭풍: 주인을 따라다니며 둘레의 적을 번갈아 때린다 */
interface Whirl {
  at: () => Vec2;
  r: number;
  /** 적 하나가 맞는 횟수와 간격 (초) */
  count: number;
  gap: number;
  t: number;
  spec: HitSpec;
  next: Map<Monster, { t: number; n: number }>;
  look: ReturnType<SkillFx['boneWhirl']>;
  /** 다음 바람 소리까지 */
  soundT: number;
}

export interface FxCallbacks {
  /** 폭발 연출 (element: 불·얼음에 맞는 모습) */
  burst(x: number, y: number, radius: number, element?: Element, powder?: boolean): void;
  /** 덫이 물림 */
  trap(x: number, y: number, radius: number): void;
  /** 바닥 불에서 튀는 불씨 */
  spark(x: number, y: number): void;
}

export class PlayerAttacks {
  private shots: Shot[] = [];
  private zones: Zone[] = [];
  private traps: Trap[] = [];
  private hammers: Hammer[] = [];
  private whirls: Whirl[] = [];
  private disc: Disc | null = null;
  private pool: Phaser.GameObjects.Image[] = [];
  /** 빛줄기·번개 (어둠 위에 빛나게) */
  private gfx: Phaser.GameObjects.Graphics;
  private time = 0;

  constructor(private scene: Phaser.Scene, private fx: FxCallbacks, private skillFx: SkillFx) {
    this.gfx = scene.add.graphics().setDepth(LAYER.glowOverDark - 1).setBlendMode(Phaser.BlendModes.ADD);
  }

  private img(key: string): Phaser.GameObjects.Image {
    const i = this.pool.pop() ?? this.scene.add.image(0, 0, key);
    return i.setTexture(key).setVisible(true).setAlpha(1).setScale(1).setRotation(0).clearTint().setOrigin(0.5).setFlip(false, false).setBlendMode(Phaser.BlendModes.NORMAL);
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
    look: ShotLook; spec: HitSpec; explode?: number; onExplode?: (x: number, y: number) => void; volley?: Shot['volley']; onHit?: (m: Monster) => void;
  }): void {
    const L = o.look;
    const sd = { x: o.dir.x - o.dir.y, y: (o.dir.x + o.dir.y) / 2 };
    const rot = Math.atan2(sd.y, sd.x);
    const img = this.img(L.tex === 'zap' ? '__WHITE' : L.tex).setScale(L.scale).setRotation(rot).setVisible(L.tex !== 'zap');
    // 덩어리(불·서리)는 머리가 오른쪽 끝에 있음 → 머리가 판정 자리에 오게
    if (FX_SHEETS[L.tex] && !L.dirs) img.setOrigin(0.82, 0.5);
    let dir0 = 0;
    if (L.dirs) {
      const left = sd.x < 0;
      dir0 = Math.round((Math.atan2(sd.y, Math.abs(sd.x)) / Math.PI + 0.5) * (L.dirs.n - 1)) * L.dirs.frames;
      img.setRotation(0).setFlipX(left).setFrame(dir0);
    }
    if (L.tint) L.fill ? img.setTintFill(L.tint) : img.setTint(L.tint);
    if (L.add) img.setBlendMode(Phaser.BlendModes.ADD);
    const behind = L.behind ? this.img(L.behind.tex).setScale(L.behind.scale).setRotation(rot).setOrigin(0.82, 0.5).setBlendMode(L.behind.tex === 'fx_firecomet' ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD).setAlpha(L.behind.alpha ?? 1) : null;
    if (behind && L.behind!.tint) behind.setTint(L.behind!.tint);
    const streak = L.trail ? this.img('fx_streak').setRotation(rot).setOrigin(1, 0.5).setBlendMode(L.trail.smoke ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD).setTint(L.trail.color).setAlpha(L.trail.a ?? 0.7).setVisible(false) : null;
    this.shots.push({
      img, x: o.x, y: o.y, vx: o.dir.x * o.speed, vy: o.dir.y * o.speed, life: o.range / o.speed, radius: o.radius,
      pierce: o.pierce, hit: new Set(), spec: o.spec, explode: o.explode ?? 0, look: L, behind, streak, dripIn: 20, dir0, flown: 0, onExplode: o.onExplode, volley: o.volley, onHit: o.onHit,
    });
  }

  /** 방패 던지기. home = 지금 손의 자리 (없으면 그냥 사라짐) */
  throwShield(o: { from: Vec2; dir: Vec2; target: Monster | null; range: number; speed: number; hits: number; perMob: number; jump: number; spec: HitSpec; home: () => Vec2 | null; onBack: () => void }): void {
    this.freeDisc();
    const L = SHIELD_LOOK;
    const streak = this.img('fx_streak').setOrigin(1, 0.5).setBlendMode(Phaser.BlendModes.ADD).setTint(L.trail.color).setAlpha(L.trail.alpha).setVisible(false);
    this.disc = {
      img: this.img(L.tex).setScale(L.scale).setTint(L.tint), streak, shadow: this.img(TEX.shadow).setAlpha(0.45).setScale(0.6),
      x: o.from.x, y: o.from.y, t: 0, speed: o.speed, spec: o.spec, target: o.target, via: o.target ? null : { x: o.from.x + o.dir.x * o.range, y: o.from.y + o.dir.y * o.range },
      hits: new Map(), left: o.hits, max: o.hits, perMob: o.perMob, jump: o.jump, home: o.home, back: false, bite: 0, onBack: o.onBack,
    };
  }

  /** 던진 방패가 돌아오기까지 (1 = 막 던짐 → 0 = 손에 있음) */
  get shieldOut(): number {
    const d = this.disc;
    return d ? (d.back ? 0.15 : 0.2 + (0.8 * d.left) / d.max) : 0;
  }

  private freeDisc(): void {
    const d = this.disc;
    if (!d) return;
    for (const o of [d.img, d.streak, d.shadow]) this.free(o);
    this.disc = null;
    d.onBack();
  }

  zone(z: Omit<Zone, 'tickT' | 'fxT' | 'look'>): void {
    // 같은 장판은 최대 수까지만: 넘으면 가장 오래된 것을 없앤다 (겹쳐 깔아 피해가 수십 배가 되던 문제)
    const max = SKILL_BALANCE.limits.zoneMax[z.kind] ?? 99;
    const same = this.zones.filter((o) => o.kind === z.kind && o.t > 0);
    for (let i = 0; i <= same.length - max; i++) same[i].t = 0;
    const F = this.skillFx;
    const look = z.kind === 'fire' && z.x2 !== undefined ? F.fireWall(z.x, z.y, z.x2, z.y2!) : z.kind === 'blizzard' ? F.blizzard(z.x, z.y, z.r, z.spec.fuse?.element) : z.kind === 'arrows' ? F.arrowRain(z.x, z.y, z.r, z.echo) : F.burning(z.x, z.y, z.r, z.spec.fuse?.element);
    this.zones.push({ ...z, tickT: 0, fxT: 0, look });
  }

  placeTrap(x: number, y: number, trigger: number, radius: number, spec: HitSpec, max: number): void {
    if (this.traps.length >= max) {
      const old = this.traps.shift()!;
      this.free(old.img);
    }
    const img = this.img('fx_trap_open').setOrigin(0.5, 1 - 46 / 104).setScale(0.56).setPosition(isoX(x, y), isoY(x, y)).setDepth(LAYER.shadow + 5);
    this.traps.push({ img, x, y, trigger, radius, spec, life: 30, armT: 0.5 });
  }

  spawnHammers(cx: number, cy: number, count: number, dur: number, radius: number, spec: HitSpec): void {
    for (let i = 0; i < count; i++) {
      const L = HAMMER_LOOK;
      const img = this.img('fx_hammer').setScale(L.scale);
      const glow = this.img('fx_glow').setBlendMode(Phaser.BlendModes.ADD).setTint(L.glow.color).setDisplaySize(L.glow.size, L.glow.size).setAlpha(L.glow.alpha);
      const streak = this.img('fx_streak').setOrigin(1, 0.5).setBlendMode(Phaser.BlendModes.ADD).setTint(L.trail.color).setAlpha(L.trail.alpha).setVisible(false);
      const shadow = this.img(TEX.shadow).setAlpha(0.5).setScale(0.7);
      this.hammers.push({ img, glow, streak, shadow, cx, cy, t: 0, dur, radius, phase: (i / count) * Math.PI * 2, x: cx, y: cy, spec, lastHit: new Map() });
    }
  }

  /** 한 번에 하나만: 다시 쓰면 앞의 것은 사라진다 */
  spawnWhirl(at: () => Vec2, r: number, count: number, gap: number, spec: HitSpec): void {
    for (const w of this.whirls) w.look.free();
    this.whirls = [{ at, r, count, gap, t: 0, spec, next: new Map(), look: this.skillFx.boneWhirl(r), soundT: 0 }];
  }

  clear(): void {
    for (const w of this.whirls) w.look.free();
    this.whirls.length = 0;
    this.freeDisc();
    for (const s of this.shots) this.freeShot(s);
    for (const z of this.zones) z.look.free();
    for (const t of this.traps) this.free(t.img);
    for (const h of this.hammers) this.freeHammer(h);
    this.shots.length = 0;
    this.zones.length = 0;
    this.traps.length = 0;
    this.hammers.length = 0;
    this.gfx.clear();
  }

  private freeHammer(h: Hammer): void {
    for (const o of [h.img, h.glow, h.streak, h.shadow]) this.free(o);
  }

  private freeShot(s: Shot): void {
    this.free(s.img);
    if (s.behind) this.free(s.behind);
    if (s.streak) this.free(s.streak);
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
    if (dt <= 0) return;
    this.time += dt;
    this.gfx.clear();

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
          s.onHit?.(m);
          this.skillFx.impact(s.look.hit, isoX(m.x, m.y), isoY(m.x, m.y));
          if (s.pierce-- <= 0) {
            dead = true;
            break;
          }
        }
      }
      if (blasted) {
        for (const m of this.inRadius(monsters, s.x, s.y, s.explode)) hit(m, s.spec, { x: s.x, y: s.y });
        this.fx.burst(s.x, s.y, s.explode, s.spec.element, s.look.hit === 'powder');
        s.onExplode?.(s.x, s.y);
      }
      const sx = isoX(s.x, s.y);
      const sy = isoY(s.x, s.y) - 28;
      const pv = Math.hypot(isoX(s.vx, s.vy), isoY(s.vx, s.vy)) || 1;
      const ux = isoX(s.vx, s.vy) / pv;
      const uy = isoY(s.vx, s.vy) / pv;
      s.flown += pv * dt;
      s.img.setPosition(sx, sy).setDepth(isoY(s.x, s.y) + 3);
      const S = FX_SHEETS[s.look.tex];
      const G = s.look.dirs;
      if (G) s.img.setFrame(s.dir0 + (Math.floor(this.time * G.fps) % G.frames)).setAlpha(Math.min(1, s.life * 7));
      else if (S) s.img.setFrame(Math.floor(this.time * S.fps + i * 3) % S.n);
      if (s.behind) {
        const B = FX_SHEETS[s.look.behind!.tex];
        const at = s.look.behind!.at;
        s.behind.setPosition(sx + ux * at, sy + uy * at).setDepth(isoY(s.x, s.y) + 3.1).setFrame(Math.floor(this.time * B.fps + i * 3) % B.n);
      }
      if (s.look.light) lighting.addLight(sx, sy, s.look.light, 0.75);
      if (!dead) {
        if (s.look.tex === 'zap') this.drawZap(s, sx, sy, ux, uy, dt);
        if (s.streak) {
          const T = s.look.trail!;
          const len = Math.min(T.len, s.flown);
          // 빛줄기 끝 = 그림 앞쪽 (촉 바로 뒤)
          const fwd = s.img.displayWidth * (0.92 - s.img.originX);
          s.streak.setVisible(len > 6).setPosition(sx + ux * fwd, sy + uy * fwd).setDisplaySize(len + fwd, T.width * 2).setDepth(isoY(s.x, s.y) + 2.8);
        }
        const D = s.look.drip;
        if (D) {
          s.dripIn -= pv * dt;
          if (s.dripIn <= 0) {
            s.dripIn += Math.max(DRIP_GAP[D] * (0.4 + Math.random() * 1.2), pv * dt);
            // 심지는 화약통 뒤쪽 위, 불덩이는 몸통 뒤, 나머지는 촉
            const q = D === 'fuse' ? 0.05 : S ? -0.12 : 0.36;
            const lift = D === 'fuse' ? 7 * s.look.scale : 0;
            this.skillFx.drip(D, sx + ux * s.img.displayWidth * q, sy + uy * s.img.displayWidth * q - lift, ux, uy, isoY(s.x, s.y) + 3.2);
          }
        }
      }
      if (dead) {
        this.freeShot(s);
        this.shots.splice(i, 1);
      }
    }

    if (this.disc) this.updateDisc(this.disc, dt, monsters, grid, hit, lighting);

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
        z.fxT = 0.12;
        const p = this.randomPoint(z);
        if (z.kind === 'fire' || (z.kind === 'burn' && z.spec.fuse?.element !== 'cold')) this.fx.spark(p.x, p.y);
      }
      const cx = z.x2 !== undefined ? (z.x + z.x2) / 2 : z.x;
      const cy = z.y2 !== undefined ? (z.y + z.y2!) / 2 : z.y;
      if (z.kind !== 'arrows') lighting.addLight(isoX(cx, cy), isoY(cx, cy), Math.max(80, z.r * ISO_UNIT * 1.2), 0.5);
      z.look.update(dt, Math.max(0, Math.min(1, z.t * 2.2)));
      if (z.t <= 0) {
        z.look.free();
        this.zones.splice(i, 1);
      }
    }

    // ── 덫
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const t = this.traps[i];
      t.life -= dt;
      t.armT -= dt;
      // 놓을 때 톡 튀어나오고, 준비되면 가끔 쇠가 번뜩임
      t.img.setScale(0.56 * (t.armT > 0 ? 1.25 - 0.25 * Math.min(1, (0.5 - t.armT) * 5) : 1));
      lighting.addLight(isoX(t.x, t.y), isoY(t.x, t.y), 46, 0.35 + Math.sin(this.time * 5) * 0.12);
      const near = t.armT <= 0 && this.inRadius(monsters, t.x, t.y, t.trigger).length > 0;
      if (near || t.life <= 0) {
        if (near) {
          for (const m of this.inRadius(monsters, t.x, t.y, t.radius)) hit(m, t.spec, { x: t.x, y: t.y });
          this.fx.trap(t.x, t.y, t.radius);
        }
        this.free(t.img);
        this.traps.splice(i, 1);
      }
    }

    // ── 뼈 폭풍: 범위 안의 적마다 엇갈리게 같은 횟수로 맞는다
    for (let i = this.whirls.length - 1; i >= 0; i--) {
      const w = this.whirls[i];
      w.t += dt;
      const dur = w.count * w.gap;
      const c = w.at();
      w.soundT -= dt;
      if (w.soundT <= 0 && w.t < dur) {
        w.soundT = 0.45;
        sfx.whirlTick();
      }
      w.look.update(dt, Math.min(1, w.t / BONE_WHIRL.fadeIn, (dur + BONE_WHIRL.fadeOut - w.t) / BONE_WHIRL.fadeOut), c.x, c.y);
      if (w.t <= dur) {
        for (const m of this.inRadius(monsters, c.x, c.y, w.r)) {
          let q = w.next.get(m);
          if (!q) w.next.set(m, (q = { t: w.t + Math.random() * w.gap * 0.9, n: 0 }));
          if (w.t < q.t || q.n >= w.count) continue;
          q.t += w.gap;
          q.n++;
          hit(m, w.spec, c);
          this.skillFx.impact('bone', isoX(m.x, m.y), isoY(m.x, m.y));
        }
      } else if (w.t >= dur + BONE_WHIRL.fadeOut) {
        w.look.free();
        this.whirls.splice(i, 1);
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
      const L = HAMMER_LOOK;
      const foot = isoY(h.x, h.y);
      const sx = isoX(h.x, h.y);
      const sy = foot - L.height;
      const grow = Math.min(1, h.t / 0.12) * Math.min(1, (h.dur - h.t) / 0.15);   // 나타나고 사라질 때 툭 끊기지 않게
      h.img.setPosition(sx, sy).setRotation(h.t * L.spin + h.phase).setDepth(foot + 2).setScale(L.scale * (0.6 + 0.4 * grow)).setAlpha(Math.max(0, grow));
      h.glow.setPosition(sx, sy).setDepth(foot + 1.9).setAlpha(L.glow.alpha * Math.max(0, grow));
      h.shadow.setPosition(sx, foot).setDepth(LAYER.shadow + 2);
      // 돌아온 길을 따라 끌리는 빛 (예전: 금빛 망치 잔상 여러 개)
      const bx = isoX(h.cx + Math.cos(ang - 0.5) * r, h.cy + Math.sin(ang - 0.5) * r);
      const by = isoY(h.cx + Math.cos(ang - 0.5) * r, h.cy + Math.sin(ang - 0.5) * r) - L.height;
      h.streak.setVisible(true).setPosition(sx, sy).setRotation(Math.atan2(sy - by, sx - bx)).setDisplaySize(Math.min(L.trail.len, Math.hypot(sx - bx, sy - by) * 1.3), L.trail.width * 2).setDepth(foot + 1.8).setAlpha(L.trail.alpha * Math.max(0, grow));
      lighting.addLight(sx, sy, 60, 0.4);
      for (const m of this.inRadius(monsters, h.x, h.y, 0.7)) {
        const last = h.lastHit.get(m) ?? -9;
        if (h.t - last < 0.45) continue;
        h.lastHit.set(m, h.t);
        hit(m, h.spec, { x: h.x, y: h.y });
      }
      if (h.t >= h.dur) {
        this.freeHammer(h);
        this.hammers.splice(i, 1);
      }
    }
  }

  private updateDisc(d: Disc, dt: number, monsters: readonly Monster[], grid: Grid, hit: HitFn, lighting: Lighting): void {
    const L = SHIELD_LOOK;
    const home = d.home();
    if (!home || Math.hypot(home.x - d.x, home.y - d.y) > L.lost) return this.freeDisc();
    d.t += dt;
    const px = d.x;
    const py = d.y;
    let go = d.speed * (d.back ? L.backSpeed : 1) * dt;
    if (d.bite > 0) {
      d.bite -= dt;
      go = 0;
    }
    if (d.target && !d.target.alive) d.target = this.nextFor(d, d.target, monsters);
    if (!d.back && !d.target && !d.via) d.back = true;
    const to = d.back ? home : d.via ?? d.target!;
    const dist = Math.hypot(to.x - d.x, to.y - d.y);
    const near = d.back ? L.grab : d.via ? 0.05 : d.target!.radius * 0.6;
    if (go > 0) {
      const k = dist > 1e-6 ? Math.min(1, go / dist) : 1;
      d.x += (to.x - d.x) * k;
      d.y += (to.y - d.y) * k;
      // 벽에 막히면 손으로 (돌아올 때는 벽을 넘어서 온다)
      if (!d.back && !isWalkable(grid, d.x, d.y) && !isWalkable(grid, px, py)) d.back = true;
      if (dist - go <= near) {
        if (d.back) {
          sfx.block();
          this.skillFx.light(isoX(home.x, home.y), isoY(home.x, home.y) - 34, 70, 0.16);
          return this.freeDisc();
        }
        if (d.via) d.via = null;
        else this.discHit(d, d.target!, { x: px, y: py }, monsters, hit);
      }
    }
    const foot = isoY(d.x, d.y);
    const sx = isoX(d.x, d.y);
    const sy = foot - L.height;
    const S = FX_SHEETS[L.tex];
    d.img.setPosition(sx, sy).setDepth(foot + 3).setFrame(Math.floor(d.t * S.fps) % S.n);
    d.shadow.setPosition(sx, foot).setDepth(LAYER.shadow + 2);
    const bx = isoX(px, py);
    const by = isoY(px, py) - L.height;
    const moved = Math.hypot(sx - bx, sy - by);
    // 지나온 길의 빛: 방향이 바뀌는 순간엔 숨겨서 엉뚱한 쪽으로 안 뻗게
    d.streak.setVisible(moved > 1 && d.bite <= 0);
    if (moved > 1) d.streak.setPosition(sx, sy).setRotation(Math.atan2(sy - by, sx - bx)).setDisplaySize(L.trail.len, L.trail.width * 2).setDepth(foot + 2.8);
    lighting.addLight(sx, sy, 62, 0.5);
  }

  private nextFor(d: Disc, now: Monster, monsters: readonly Monster[]): Monster | null {
    return d.left > 0 ? nextBounce(d, now, monsters.filter((m) => m.alive && !m.asleep && !m.gone && !m.data.prop), d.hits, d.jump, d.perMob) : null;
  }

  private discHit(d: Disc, m: Monster, from: Vec2, monsters: readonly Monster[], hit: HitFn): void {
    const L = SHIELD_LOOK;
    d.left--;
    d.hits.set(m, (d.hits.get(m) ?? 0) + 1);
    hit(m, d.spec, from);
    d.bite = L.bite;
    sfx.block();
    const sx = isoX(m.x, m.y);
    const sy = isoY(m.x, m.y) - L.height;
    this.skillFx.cut(sx, sy, Math.random() * Math.PI, L.cut.len, L.cut.color, 0.16);
    this.skillFx.light(sx, sy, 80, 0.12);
    const next = this.nextFor(d, m, monsters);
    d.target = next;
    // 혼자 남은 적: 옆으로 비껴 튕겨 나왔다가 다시
    if (next === m) {
      const a = Math.atan2(d.y - from.y, d.x - from.x) + Math.PI + (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.5);
      const out = m.radius + L.rebound;
      d.via = { x: m.x + Math.cos(a) * out, y: m.y + Math.sin(a) * out };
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

  /** 전격: 둥근 머리 없이 짧은 번개 줄기. 모양을 잠깐 붙들었다가 확 바꿈 (매 순간 바꾸면 꼬리가 꿈틀거려 올챙이 같음 — 유저) */
  private drawZap(s: Shot, sx: number, sy: number, ux: number, uy: number, dt: number): void {
    const len = Math.min(34, 8 + s.flown * 0.4);
    let z = s.zap;
    if (!z || (z.t -= dt) <= 0) {
      const n = 5;
      const pts: number[] = [];
      for (let k = 0; k <= n; k++) {
        const end = k === 0 || k === n;
        pts.push(end ? k / n : (k + (Math.random() - 0.5) * 0.7) / n, end ? (Math.random() - 0.5) * 3 : (Math.random() - 0.5) * 10);
      }
      // 가끔 곁가지 하나
      const q = 1 + Math.floor(Math.random() * 3);
      const f = pts[q * 2 + 1] < 0 ? -1 : 1;
      const fork = Math.random() < 0.4 ? [pts[q * 2], pts[q * 2 + 1], pts[q * 2] + 0.16, pts[q * 2 + 1] + f * 4, pts[q * 2] + 0.34, pts[q * 2 + 1] + f * (5 + Math.random() * 4)] : [];
      // lag: 여러 개가 나란히 날 때 앞뒤로 어긋나 그물처럼 겹치지 않게
      z = s.zap = { pts, fork, t: 0.05 + Math.random() * 0.05, lag: z?.lag ?? Math.random() * 1.3 - 0.3 };
    }
    const g = this.gfx;
    const c = s.look.tint ?? 0x9c80f0;
    const lag = z.lag;
    const at = (a: number, b: number): [number, number] => [sx - ux * len * (a - 0.35 + lag) - uy * b, sy - uy * len * (a - 0.35 + lag) + ux * b];
    const line = (p: number[], w: number, col: number, alpha: number) => {
      // 양 끝으로 갈수록 가늘게
      const m = p.length / 2 - 1;
      for (let k = 0; k < m; k++) {
        const thick = p === z!.fork ? 0.6 * (1 - k / m) + 0.2 : 0.45 + 0.75 * Math.sin(((k + 0.5) / m) * Math.PI);
        const [x1, y1] = at(p[k * 2], p[k * 2 + 1]);
        const [x2, y2] = at(p[k * 2 + 2], p[k * 2 + 3]);
        g.lineStyle(w * thick, col, alpha).lineBetween(x1, y1, x2, y2);
      }
    };
    const flick = z.t > 0.045 ? 1 : 0.72;   // 모양이 바뀌는 순간만 번쩍
    for (const p of [z.pts, z.fork]) {
      line(p, 7, c, 0.09 * flick);
      line(p, 2.4, c, 0.5 * flick);
      line(p, 1, 0xd8ccff, 0.8 * flick);
    }
  }
}
