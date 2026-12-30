// 플레이어 스킬 이펙트 (유저: 화염벽·메테오·블리자드·화살비… 아이콘만큼 안 나온다 → 전부 새로).
// 그림은 public/art/fx, 크기·색 표는 data/skillFx.ts. 여기서는 "언제 어디에 어떻게 움직이는지"만.
// 그림 객체는 모두 재사용한다(풀링). 피해·판정과는 상관없다.

import Phaser from 'phaser';
import { BLENDER_PREFIX } from '../data/art';
import { ECHO } from '../data/awakenings';
import type { Element } from '../data/monsters';
import { ARROW_RAIN, BLAST, BONE_WHIRL, BUFF_LOOK, BURN, ECHO_LOOK, FUSE_COLOR, FX_SHEETS, GRASP_LOOK, MARKS, type BuffLook, WARD_LOOK } from '../data/skillFx';
import { graceRig, orbRig } from './awakenFx';
import { Settings } from '../game/settings';
import type { Effects } from './effects';
import { ISO_UNIT, isoX, isoY } from './iso';
import { LAYER } from './layers';
import type { Lighting } from './lighting';

type Img = Phaser.GameObjects.Image;

interface Item {
  img: Img;
  t: number;
  life: number;
  /** k = 0 → 1 진행 */
  step: (k: number, img: Img, dt: number) => void;
  end?: () => void;
}

/** 바닥에 납작하게 누운 문양 (돌아가므로 껍데기로 세로를 누른다) */
interface Flat {
  holder: Phaser.GameObjects.Container;
  img: Img;
}

/** 캐릭터 그림 한 겹 (잔상용) */
export interface BodyLayer {
  key: string;
  frame: string | number;
  x: number;
  y: number;
  flip: boolean;
  ox: number;
  oy: number;
  scaleX: number;
  scaleY: number;
  rot: number;
  depth: number;
}

/** 바닥에 계속되는 스킬(화염벽·불타는 땅·눈보라·화살비)의 그림 묶음 */
export interface ZoneLook {
  update(dt: number, fade: number): void;
  free(): void;
}

export interface MarkTarget {
  alive: boolean;
  asleep: boolean;
  isFeared: boolean;
  curse: { t: number; dmgTakenPct: number; weakPct: number; siphonPct: number };
  screenPos(): { sx: number; sy: number };
  bodyHeight(): number;
}

const ADD = Phaser.BlendModes.ADD;
const NORMAL = Phaser.BlendModes.NORMAL;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const easeOut = (k: number) => 1 - (1 - k) * (1 - k);
const low = () => Settings.quality === 'low';

export class SkillFx {
  private items: Item[] = [];
  private pool: Img[] = [];
  private flatPool: Flat[] = [];
  private flats: { f: Flat; t: number; life: number; step: (k: number, f: Flat, dt: number) => void }[] = [];
  private lights: { sx: number; sy: number; r: number; t: number; life: number }[] = [];
  /** 켜둔 스킬 모습 */
  private buffs = new Map<string, BuffRig>();
  private marks: Img[] = [];
  clock = 0;
  /** 원소 융합: 둘레를 도는 구슬 (배워 둔 마지막 스킬의 속성) */
  orbs: Element[] = [];
  /** 방금 생긴 폭발 자국 */
  private chars: { sx: number; sy: number; t: number }[] = [];

  constructor(private scene: Phaser.Scene, readonly fx: Effects) {}

  // ───────────── 그림 빌리기 ─────────────

  take(key: string, frame?: number): Img {
    const i = this.pool.pop() ?? this.scene.add.image(0, 0, '__WHITE');
    return i.setTexture(key, frame).setVisible(true).setActive(true).setAlpha(1).setScale(1).setRotation(0).setOrigin(0.5, 0.5).clearTint().setBlendMode(NORMAL).setFlip(false, false);
  }

  give(i: Img): void {
    i.setVisible(false);
    this.pool.push(i);
  }

  takeFlat(key: string): Flat {
    let f = this.flatPool.pop();
    if (!f) {
      const img = this.scene.add.image(0, 0, key);
      f = { img, holder: this.scene.add.container(0, 0, [img]).setScale(1, 0.5) };
    }
    f.img.setTexture(key).setAlpha(1).setScale(1).setRotation(0).clearTint().setBlendMode(ADD);
    f.holder.setVisible(true);
    return f;
  }

  giveFlat(f: Flat): void {
    f.holder.setVisible(false);
    this.flatPool.push(f);
  }

  play(img: Img, life: number, step: Item['step'], end?: () => void): Img {
    step(0, img, 0);
    this.items.push({ img, t: 0, life, step, end });
    return img;
  }

  has(key: string): boolean {
    return this.scene.textures.exists(key);
  }

  light(sx: number, sy: number, r: number, life: number): void {
    this.lights.push({ sx, sy, r, t: 0, life });
  }

  // ───────────── 한 번 터지는 것 ─────────────

  /** 불길 폭발. radiusWorld = 피해 범위. powder = 화약 (번쩍하고 잿빛 연기, 조각이 튐) */
  boom(sx: number, sy: number, radiusWorld: number, o: { depth?: number; powder?: boolean; frost?: boolean } = {}): void {
    const frost = !!o.frost && this.has('fx_frostblast');
    const key = o.powder ? 'fx_powder' : frost ? 'fx_frostblast' : 'fx_blast';
    if (!this.has(key)) return;
    const B = BLAST;
    const n = FX_SHEETS[frost ? 'fx_blast' : key].n;
    const first = Math.floor(Math.random() * B.kinds) * n;
    const shown = radiusWorld <= B.full ? radiusWorld : B.full + (radiusWorld - B.full) * B.more;
    const scale = (shown * ISO_UNIT * B.size) / B.unit;
    const img = this.take(key, first).setOrigin(0.5, B.foot).setPosition(sx, sy).setDepth(o.depth ?? sy).setFlipX(Math.random() < 0.5).setScale(scale); // 몹과 앞뒤 순서를 맞춤
    const life = B.at[n - 1] + 0.1;
    this.play(img, life, (k, i) => {
      const t = k * life;
      let f = 0;
      while (f < n - 1 && t >= B.at[f + 1]) f++;
      i.setFrame(first + f);
    });
    if (!frost) this.char(sx, sy, radiusWorld * B.charSize, o.powder);
    if (o.powder) this.debris(sx, sy, shown * B.size);
    else if (!frost) this.cinders(sx, sy, shown * B.size);
    this.groundGlow(sx, sy, radiusWorld * 0.9 * B.charSize, frost ? 0x3888d8 : 0xa83c10, o.powder ? 0.16 : 0.3);
    this.light(sx, sy - 20, 110 + radiusWorld * 80, o.powder ? 0.8 : 0.42);
  }

  /** 폭발 자리: 그을음과, 그 위에서 식어가는 붉은 금 */
  private char(sx: number, sy: number, radiusWorld: number, sootOnly = false): void {
    const d = radiusWorld * ISO_UNIT * 2.1;
    this.chars = this.chars.filter((c) => this.clock - c.t < BLAST.charGap);
    if (this.chars.some((c) => Math.hypot(c.sx - sx, (c.sy - sy) * 2) < d * 0.3)) return;
    this.chars.push({ sx, sy, t: this.clock });
    const rot = Math.random() < 0.5;
    const soot = this.take('fx_char').setPosition(sx, sy).setDepth(LAYER.decal + 1).setFlip(rot, !rot).setDisplaySize(d, d * 0.5);
    const dark = BLAST.charAlpha * (sootOnly ? BLAST.powderChar : 1);
    this.play(soot, BLAST.charLife, (k, i) => i.setAlpha(dark * (k < 0.02 ? k * 50 : Math.min(1, (1 - k) * 2))));
    if (sootOnly || !this.has('fx_charglow')) return;
    const glow = this.take('fx_charglow').setPosition(sx, sy).setDepth(LAYER.decal + 11).setFlip(rot, !rot).setBlendMode(ADD).setDisplaySize(d, d * 0.5);
    this.play(glow, BLAST.glowLife, (k, i) => i.setAlpha((1 - k) ** 1.6 * (0.86 + Math.sin(k * 38) * 0.14)));
  }

  /** 화약 폭발에서 튀는 나무·쇳조각 */
  private debris(sx: number, sy: number, radiusWorld: number): void {
    const n = low() ? BLAST.debris / 2 : BLAST.debris;
    for (let q = 0; q < n; q++) {
      const a = rnd(0, Math.PI * 2);
      const far = radiusWorld * ISO_UNIT * rnd(0.7, 1.7);
      const up = rnd(24, 62);
      const s = rnd(0.22, 0.42);
      const spin = rnd(-16, 16);
      const img = this.take('fx_shard').setTint(q % 3 ? 0x5a4028 : 0x8a8480);
      const ey = sy + Math.sin(a) * far * 0.5;
      this.play(img, rnd(0.4, 0.7), (k, i) => {
        const go = 1 - (1 - k) ** 1.6;
        const y = sy - 8 * (1 - k) + (ey - sy) * go;
        i.setPosition(sx + Math.cos(a) * far * go, y - Math.sin(k * Math.PI) * up).setDepth(y).setRotation(spin * k).setScale(s * 0.7, s * 1.2).setAlpha(k > 0.8 ? (1 - k) * 5 : 1);
      });
    }
  }

  /** 화살이 날아가며 흘리는 것. ux, uy = 날아가는 쪽 */
  drip(kind: 'ember' | 'frost' | 'fuse' | 'bone', sx: number, sy: number, ux: number, uy: number, depth: number): void {
    if (kind === 'bone') {
      this.shardOff(`fx_boneshard_${Math.floor(Math.random() * 3)}`, sx, sy, 0.4);
      return;
    }
    if (kind === 'ember') {
      // 촉에서 떨어져 나와 뒤로 밀리다 가라앉는 불티 (제자리에 서면 촛불이 줄지어 선 것 같음)
      const img = this.take('fx_ember').setBlendMode(ADD).setDepth(depth);
      const s = rnd(0.14, 0.34);
      const v = rnd(20, 70);
      const vy = rnd(-20, 12);
      const y0 = sy + rnd(-4, 4);
      this.play(img, rnd(0.18, 0.42), (k, i) => i.setPosition(sx + ux * v * k, y0 + uy * v * k + vy * k + 20 * k * k).setRotation(Math.atan2(uy, ux) + Math.PI / 2).setScale(s * 0.6 * (1 - k * 0.5), s * 1.3 * (1 - k * 0.4)).setTint(k < 0.35 ? 0xffa848 : 0xe04c14).setAlpha(1 - k * k));
      return;
    }
    if (kind === 'frost') {
      const img = this.take('fx_shard').setBlendMode(ADD).setTint(Math.random() < 0.5 ? 0x9cd4ff : 0xe0f4ff).setDepth(depth).setRotation(rnd(0, 6.28));
      const s = rnd(0.14, 0.28);
      const dx = rnd(-7, 7);
      this.play(img, rnd(0.3, 0.55), (k, i) => i.setPosition(sx + dx * k, sy + 16 * k * k).setScale(s * (1 - k * 0.6)).setAlpha(0.85 * (1 - k)));
      return;
    }
    // 심지: 뒤로 튀는 불티
    const img = this.take('fx_ember').setBlendMode(ADD).setTint(Math.random() < 0.4 ? 0xffe0a0 : 0xff9030).setDepth(depth);
    const side = rnd(-0.7, 0.7);
    const v = rnd(18, 40);
    const s = rnd(0.16, 0.3);
    this.play(img, rnd(0.14, 0.28), (k, i) => i.setPosition(sx - (ux - uy * side) * v * k, sy - (uy + ux * side) * v * k - 6 * k + 18 * k * k).setScale(s * (1 - k * 0.6)).setAlpha(1 - k * k));
  }

  /** 포물선으로 튀어 떨어지는 불티 */
  private cinders(sx: number, sy: number, radiusWorld: number): void {
    const C = BLAST.cinders;
    const n = Math.min(C.max, Math.round(C.base + radiusWorld * C.perRadius)) * (low() ? 0.5 : 1);
    for (let q = 0; q < n; q++) {
      const a = rnd(0, Math.PI * 2);
      const far = radiusWorld * ISO_UNIT * rnd(0.55, 1.35);
      const up = rnd(26, 74) * (0.75 + radiusWorld * 0.25);
      const s = rnd(0.35, 0.7);
      const img = this.take('fx_ember').setBlendMode(ADD).setDepth(LAYER.glowOverDark);
      let px = sx;
      let py = sy - 8;
      this.play(img, rnd(0.32, 0.62), (k, i) => {
        const go = 1 - (1 - k) ** 1.8;
        const x = sx + Math.cos(a) * far * go;
        const y = sy - 8 * (1 - k) + Math.sin(a) * far * 0.5 * go - Math.sin(Math.min(1, k * 1.02) * Math.PI) * up;
        if (k > 0) i.setRotation(Math.atan2(y - py, x - px) + Math.PI / 2);
        px = x;
        py = y;
        i.setPosition(x, y).setScale(s * 0.45 * (1 - k * 0.6), s * (1.25 - k * 0.7)).setTint(k < 0.25 ? 0xffd890 : k < 0.6 ? 0xff8a30 : 0xd03c10).setAlpha(k > 0.75 ? (1 - k) * 4 : 1);
      });
    }
  }

  /** 불붙은 몹에서 피어오르는 가는 불꽃 하나 */
  wisp(sx: number, sy: number, depth: number): void {
    const img = this.take('fx_ember').setBlendMode(ADD).setDepth(depth);
    const s = rnd(0.32, 0.6);
    const sway = rnd(-7, 7);
    const up = rnd(20, 38);
    this.play(img, rnd(0.35, 0.6), (k, i) => {
      i.setPosition(sx + Math.sin(k * 5) * sway, sy - up * k).setScale(s * 0.42 * (1 - k * 0.7), s * 1.5 * (1 - k * 0.5)).setRotation(Math.cos(k * 5) * sway * 0.03);
      i.setTint(k < 0.25 ? 0xff9a38 : k < 0.6 ? 0xff5a14 : 0xb8280a).setAlpha(Math.min(1, k * 8) * (1 - k * k));
    });
  }

  /** 얼음이 솟아 깨짐 */
  iceBurst(sx: number, sy: number, radiusWorld: number): void {
    const n = low() ? 2 : radiusWorld > 1 ? 5 : 3;
    const R = radiusWorld * ISO_UNIT * 0.55;
    for (let i = 0; i < n; i++) {
      const key = `${BLENDER_PREFIX}fx_icewall_${i % 2}`;
      if (!this.has(key)) break;
      const a = (i / n) * Math.PI * 2 + rnd(-0.3, 0.3);
      const y = sy + Math.sin(a) * R * 0.5 + 6;
      const s = rnd(0.24, 0.34) * (radiusWorld > 1 ? 1.35 : 1);
      this.rise(key, sx + Math.cos(a) * R, y, s, 0.42, 0.82, Math.cos(a) * 0.25);
    }
    this.fx.elementBurst(sx, sy - 24, 'cold', low() ? 6 : 12);
    this.puff(sx, sy - 14, 0xb8e0ff, 0.8 + radiusWorld * 0.35, 0.55);
    this.groundGlow(sx, sy, radiusWorld * 0.9, 0x70b8ff, 0.4);
    this.light(sx, sy - 20, 110, 0.35);
  }

  /** 땅에서 솟았다가 가라앉음 (뼈 가시·얼음) */
  rise(key: string, sx: number, sy: number, scale: number, life: number, originY: number, lean = 0): void {
    const img = this.take(key).setOrigin(0.5, originY).setPosition(sx, sy).setDepth(sy).setFlipX(Math.random() < 0.5).setRotation(lean);
    this.play(img, life, (k, i) => {
      const up = k < 0.18 ? 1 + Math.sin((k / 0.18) * Math.PI) * 0.16 : 1;
      const h = k < 0.14 ? easeOut(k / 0.14) : k > 0.72 ? Math.max(0, 1 - (k - 0.72) / 0.28) : 1;
      i.setScale(scale, scale * h * up).setAlpha(k > 0.8 ? 1 - (k - 0.8) * 3 : 1);
    });
  }

  /** 죽음의 손아귀: 둘레에서 해골 손들이 솟아 가운데로 끌고 가 움켜쥔다. hold = 끌어당기기 시작한 뒤 붙잡고 있는 시간 */
  grasp(sx: number, sy: number, radiusWorld: number, hold: number): void {
    const G = GRASP_LOOK;
    const R = radiusWorld * ISO_UNIT;
    const life = G.grab + hold + 0.3;
    // 바닥이 검게 갈라지고 틈으로 옅은 초록빛
    const d = R * 2.1;
    const dark = this.take('fx_char').setPosition(sx, sy).setDepth(LAYER.decal + 1).setDisplaySize(d, d * 0.5);
    this.play(dark, life + 0.6, (k, i) => i.setAlpha(0.75 * Math.min(1, k * 9, (1 - k) * 4)));
    const crack = this.take('fx_charglow').setPosition(sx, sy).setDepth(LAYER.decal + 11).setBlendMode(ADD).setTintFill(G.color).setDisplaySize(d, d * 0.5);
    this.play(crack, life, (k, i) => i.setAlpha(0.8 * Math.min(1, k * 7, (1 - k) * 4) * (0.85 + Math.sin(k * 40) * 0.15)));
    this.groundGlow(sx, sy, radiusWorld * 0.8, G.color, 0.5);
    this.light(sx, sy - 20, R * 1.5, life * 0.8);
    this.ringPuffs(sx, sy, radiusWorld * 0.8, 0x4c4438, 8, 0.45);
    const hand = (x0: number, y0: number, x1: number, y1: number, scale: number, wait: number, slide: boolean) => {
      const S = FX_SHEETS.fx_bonehand;
      const row = Math.floor(Math.random() * 2) * S.n;
      const img = this.take('fx_bonehand', row).setOrigin(0.5, 1 - 20 / S.h).setScale(scale).setFlipX(x1 === x0 ? Math.random() < 0.5 : x1 < x0).setVisible(false);
      let dust = 0;
      this.play(img, wait + life, (k, i, dt) => {
        const t = k * (wait + life) - wait;
        if (t < 0) return;
        i.setVisible(true);
        // 0~4 솟으며 편다 → 5·6 움켜쥔다 → 7~9 쥔 채 가라앉는다
        const left = life - t;
        const f = t < G.grab ? Math.min(4, Math.floor((t / G.grab) * 5)) : left < 0.24 ? 7 + Math.min(2, Math.floor((1 - left / 0.24) * 3)) : t < G.grab + 0.06 ? 5 : 6;
        const p = slide ? easeOut(Math.max(0, Math.min(1, (t - G.grab) / G.pull))) : 0;
        const x = x0 + (x1 - x0) * p;
        const y = y0 + (y1 - y0) * p;
        const shake = f === 6 ? Math.sin(t * 34 + x0) * 0.9 : 0;
        i.setFrame(row + f).setPosition(x + shake, y).setDepth(y + 1);
        dust -= dt;
        if (p > 0 && p < 0.9 && dust <= 0) {
          dust = 0.07;
          this.puff(x, y - 4, 0x5a5040, 0.32, 0.35, 0, -10, 0.45);
        }
      });
    };
    const n = low() ? G.ringLow : G.ring;
    for (let i = 0; i < n; i++) {
      const a = ((i + rnd(-0.25, 0.25)) / n) * Math.PI * 2;
      const r0 = R * rnd(0.72, 0.95);
      const r1 = R * rnd(0.2, 0.32);
      hand(sx + Math.cos(a) * r0, sy + Math.sin(a) * r0 * 0.5, sx + Math.cos(a) * r1, sy + Math.sin(a) * r1 * 0.5, G.scale * rnd(0.85, 1.1), rnd(0, 0.05), true);
    }
    for (let i = 0; i < (low() ? 2 : G.mid); i++) {
      const a = ((i + 0.5) / G.mid) * Math.PI * 2 + rnd(-0.3, 0.3);
      hand(sx + Math.cos(a) * R * 0.14, sy + Math.sin(a) * R * 0.07, sx, sy, G.scale * rnd(1.1, 1.3), G.pull * 0.7, false);
    }
  }

  /** 하늘에서 내려오는 빛기둥 */
  pillar(sx: number, sy: number, tint: number, width: number, life = 0.45, height = 340): void {
    if (!this.has('fx_pillar')) return;
    for (const [w, a, col] of [[1.9, 0.55, tint], [1, 1, 0xffffff]] as const) {
      const img = this.take('fx_pillar').setOrigin(0.5, 0.985).setPosition(sx, sy + 4).setBlendMode(ADD).setTint(col).setDepth(LAYER.glowOverDark);
      this.play(img, life, (k, i) => {
        // 위에서 꽂히듯 내려와 가늘어지며 사라짐
        const drop = Math.min(1, k / 0.16);
        const thin = k < 0.16 ? 0.45 + 0.55 * drop : 1 - Math.pow((k - 0.16) / 0.84, 1.6);
        i.setDisplaySize(width * w * Math.max(0.03, thin), height).setAlpha(a * (k < 0.5 ? 1 : (1 - k) * 2));
        i.y = sy + 4 - (1 - easeOut(drop)) * 60;
      });
    }
    this.groundGlow(sx, sy, width / 55, tint, life);
    this.light(sx, sy - 30, 130, life);
  }

  /** 칼자국: 화면 각도 rot 로 길게 베인 빛 */
  cut(sx: number, sy: number, rot: number, len: number, tint: number, life = 0.2, flip = false, core = 0xffffff): void {
    if (!this.has('fx_cut')) return;
    for (const [w, h, a, col] of [[1, 0.46, 0.9, tint], [0.86, 0.2, 1, core]] as const) {
      const img = this.take('fx_cut').setPosition(sx, sy).setRotation(rot).setFlipY(flip).setBlendMode(ADD).setTint(col).setDepth(LAYER.glowOverDark);
      this.play(img, life, (k, i) => i.setDisplaySize(len * w * (0.35 + 0.65 * easeOut(Math.min(1, k * 3.2))), len * h * (1 - k * 0.7)).setAlpha(a * (1 - k * k)));
    }
  }

  /** 두 점을 잇는 곧은 빛줄기 */
  streak(x1: number, y1: number, x2: number, y2: number, tint: number, width: number, life = 0.22): void {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 4) return;
    const rot = Math.atan2(y2 - y1, x2 - x1);
    for (const [w, col] of [[1, tint], [0.35, 0xffffff]] as const) {
      const img = this.take('fx_glow').setPosition((x1 + x2) / 2, (y1 + y2) / 2).setRotation(rot).setBlendMode(ADD).setTint(col).setDepth(LAYER.glowOverDark);
      this.play(img, life, (k, i) => i.setDisplaySize(len * 1.15, width * w * 2.4 * (1 - k)).setAlpha(1 - k));
    }
  }

  /** 바닥 문양이 새겨졌다 사라짐 */
  sigil(sx: number, sy: number, key: string, radiusWorld: number, tint: number, life = 0.7, spin = 1, alpha = 0.9): void {
    const f = this.takeFlat(key);
    const d = radiusWorld * ISO_UNIT * 2.15;
    // 넓은 문양은 옅게 (몹을 가리지 않게)
    const top = radiusWorld > 2.4 ? Math.min(alpha, 0.55) : alpha;
    f.holder.setPosition(sx, sy).setDepth(LAYER.decal + 12);
    f.img.setTint(tint);
    const step = (k: number, q: Flat, dt: number) => {
      const g = easeOut(Math.min(1, k * 4));
      q.img.setDisplaySize(d * (0.55 + 0.45 * g), d * (0.55 + 0.45 * g)).setAlpha(top * (k < 0.55 ? g : Math.max(0, 1 - (k - 0.55) / 0.45)));
      q.img.rotation += spin * dt;
    };
    step(0, f, 0);
    this.flats.push({ f, t: 0, life, step });
  }

  /** 바닥에 번지는 빛 */
  groundGlow(sx: number, sy: number, radiusWorld: number, tint: number, life: number): void {
    const d = radiusWorld * ISO_UNIT * 2.6;
    const img = this.take('fx_glow').setPosition(sx, sy).setBlendMode(ADD).setTint(tint).setDepth(LAYER.decal + 11);
    this.play(img, life, (k, i) => i.setDisplaySize(d * (0.5 + 0.5 * easeOut(Math.min(1, k * 3))), d * 0.5 * (0.5 + 0.5 * easeOut(Math.min(1, k * 3)))).setAlpha(0.85 * (1 - k)));
  }

  /** 연기·냉기 뭉치 */
  puff(sx: number, sy: number, tint: number, scale: number, life: number, vx = 0, vy = -14, alpha = 0.55): void {
    if (!this.has('fx_puff')) return;
    const img = this.take('fx_puff', Math.floor(Math.random() * 4)).setPosition(sx, sy).setTint(tint).setRotation(rnd(0, 6)).setDepth(sy + 30);
    const sp = rnd(-0.8, 0.8);
    this.play(img, life, (k, i, dt) => {
      i.x += vx * dt;
      i.y += vy * dt;
      i.rotation += sp * dt;
      i.setScale(scale * (0.55 + 0.75 * easeOut(k)), scale * (0.45 + 0.6 * easeOut(k))).setAlpha(alpha * (1 - k));
    });
  }

  /** 타원으로 밀려나는 먼지·냉기 벽 */
  ringPuffs(sx: number, sy: number, radiusWorld: number, tint: number, n: number, life = 0.5): void {
    const c = low() ? Math.ceil(n / 2) : n;
    for (let i = 0; i < c; i++) {
      const a = (i / c) * Math.PI * 2 + rnd(-0.2, 0.2);
      const v = (radiusWorld * ISO_UNIT * 0.8) / life;
      this.puff(sx + Math.cos(a) * 14, sy + Math.sin(a) * 7 - 6, tint, rnd(0.45, 0.75), life * rnd(0.85, 1.15), Math.cos(a) * v, Math.sin(a) * v * 0.5, 0.5);
    }
  }

  /** 위로 떠오르며 커졌다 사라지는 그림 (공포의 해골 등) */
  apparition(key: string, sx: number, sy: number, tint: number, scale: number, life: number): void {
    const img = this.take(key).setPosition(sx, sy).setTint(tint).setBlendMode(ADD).setDepth(LAYER.glowOverDark);
    this.play(img, life, (k, i) => {
      i.y = sy - 46 * easeOut(k);
      i.setScale(scale * (0.5 + 0.7 * easeOut(k)) * (1 + Math.sin(k * 50) * 0.02)).setAlpha(k < 0.15 ? k * 6 : (1 - k) * 1.05);
    });
  }

  /** 몸 잔상 */
  echo(layers: BodyLayer[], tint: number, life: number, alpha = 0.5, fill = true, dx = 0, dy = 0): void {
    for (const L of layers) {
      const img = this.take('__WHITE');
      img.setTexture(L.key, L.frame).setOrigin(L.ox, L.oy).setPosition(L.x + dx, L.y + dy).setScale(L.scaleX, L.scaleY).setRotation(L.rot).setFlipX(L.flip).setBlendMode(ADD).setDepth(L.depth - 1 + dy);
      if (fill) img.setTintFill(tint);
      else img.setTint(tint);
      this.play(img, life, (k, i) => i.setAlpha(alpha * (1 - k)));
    }
  }

  /** 심장 박동: 몸 그림이 붉게 달아오르며 살짝 부풀었다 식는다 (쿵-쿵 두 번). 몸이 움직이면 같이 움직임 */
  heartbeat(color: number, alpha: number, swell: number, sx: number, sy: number): void {
    const n = this.bodyOf().length;
    for (let q = 0; q < n; q++) {
      const img = this.take('__WHITE').setBlendMode(ADD).setTintFill(color).setAlpha(0);
      this.play(img, 0.7, (k, i) => {
        const L = this.bodyOf()[q];
        if (!L) return void i.setAlpha(0);
        const b = Math.max(Math.exp(-(((k - 0.14) / 0.1) ** 2)), 0.6 * Math.exp(-(((k - 0.5) / 0.16) ** 2)));
        i.setTexture(L.key, L.frame).setOrigin(L.ox, L.oy).setPosition(L.x, L.y).setScale(L.scaleX * (1 + swell * b), L.scaleY * (1 + swell * b)).setRotation(L.rot).setFlipX(L.flip).setDepth(L.depth - 0.5).setAlpha(alpha * b);
      });
    }
    this.light(sx, sy - 34, 90, 0.35);
  }

  /** 날아가는 방패 모양 빛 (방패치기·방패 돌진) */
  shieldRam(sx: number, sy: number, dx: number, dy: number, life: number, scale = 0.62, tint = 0xbfd8ff): void {
    const img = this.take('fx_shield').setPosition(sx, sy).setTint(tint).setBlendMode(ADD).setDepth(LAYER.glowOverDark);
    this.play(img, life, (k, i) => {
      const e = easeOut(Math.min(1, k * 2.2));
      i.setPosition(sx + dx * e, sy + dy * e).setScale(scale * (0.7 + 0.45 * e)).setAlpha(k < 0.5 ? 1 : (1 - k) * 2);
    });
  }

  /** 조준 고리가 조여들며 찍힘 */
  lockOn(sx: number, sy: number, tint: number, size = 54): void {
    const img = this.take('fx_reticle').setPosition(sx, sy).setTint(tint).setBlendMode(ADD).setDepth(LAYER.glowOverDark);
    this.play(img, 0.3, (k, i) => i.setDisplaySize(size * (1.7 - 0.8 * easeOut(k)), size * (1.7 - 0.8 * easeOut(k))).setRotation(k * 0.9).setAlpha(k < 0.6 ? 0.55 : (1 - k) * 1.35));
  }

  /** 위에서 비스듬히 떨어지는 물건 (고드름·화살). 바닥에 닿으면 onLand */
  fall(key: string, sx: number, sy: number, o: { h: number; dx: number; dur: number; scale: number; rot: number; stick?: number; originX?: number; originY?: number; tint?: number; onLand?: () => void }): void {
    const img = this.take(key).setOrigin(o.originX ?? 0.5, o.originY ?? 0.95).setRotation(o.rot).setScale(o.scale).setDepth(sy + 1);
    if (o.tint) img.setTintFill(o.tint).setBlendMode(ADD);
    const total = o.dur + (o.stick ?? 0);
    let landed = false;
    this.play(img, total, (k, i) => {
      const t = k * total;
      const q = Math.min(1, t / o.dur);
      i.setPosition(sx + o.dx * (1 - q), sy - o.h * (1 - q));
      i.setAlpha(q < 1 ? Math.min(1, q * 5) : Math.min(1, ((total - t) / Math.max(0.01, o.stick ?? 0.01)) * 2.5));
      if (q >= 1 && !landed) {
        landed = true;
        o.onLand?.();
      }
    }, () => {
      if (!landed) o.onLand?.();
    });
  }

  /** 운석: 불꼬리를 달고 비스듬히 떨어진다 */
  meteor(sx: number, sy: number, delay: number, size: number, fuse?: Element): void {
    const ice = fuse === 'cold' && this.has('fx_frostcomet');
    const dx = 190;
    const h = 460;
    const rot = Math.atan2(h, -dx);
    const S = FX_SHEETS.fx_firecomet;
    const tail = this.take(ice ? 'fx_frostcomet' : 'fx_firecomet', 0).setOrigin(0.82, 0.5).setAlpha(0.95).setRotation(rot).setDepth(LAYER.glowOverDark);
    this.play(tail, delay, (k, i) => {
      const q = Math.pow(k, 1.7);
      i.setPosition(sx + dx * (1 - q), sy - h * (1 - q)).setFrame(Math.floor(this.clock * S.fps) % S.n).setScale(size * 2.5, size * 2.3);
    });
    const rock = this.take(ice ? 'fx_icemeteor' : 'fx_meteor').setDepth(LAYER.glowOverDark + 1);
    let arc = 0;
    this.play(rock, delay, (k, i, dt) => {
      const q = Math.pow(k, 1.7);
      i.setPosition(sx + dx * (1 - q), sy - h * (1 - q)).setScale(size * 0.42).setRotation(Math.sin(k * 9) * 0.12);
      if (dt > 0) this.light(i.x, i.y, 130, 0.05);
      if (ice) {
        if (Math.random() < 0.7) this.frostMote(i.x + rnd(-20, 20), i.y + rnd(-20, 12));
      } else if (Math.random() < 0.6) this.wisp(i.x + rnd(-16, 16), i.y - 10, LAYER.glowOverDark);
      // 번개를 두른 운석: 바위 둘레를 번개가 휘감는다
      arc -= dt;
      if (fuse === 'light' && dt > 0 && arc <= 0) {
        arc = low() ? 0.07 : 0.035;
        const R = 46 * size;
        const a = rnd(0, 6.283);
        const b = a + rnd(1.3, 2.4);
        this.fx.lightning(i.x + Math.cos(a) * R, i.y + Math.sin(a) * R, i.x + Math.cos(b) * R, i.y + Math.sin(b) * R, FUSE_COLOR.light, 0);
      }
    });
  }

  // ───────────── 원소 융합 (마법사 각성기) ─────────────

  /** 땅을 기는 짧은 번개 하나 */
  groundArc(x: number, y: number, r: number): void {
    const a = rnd(0, 6.283);
    const q = rnd(0.1, 0.7) * r;
    const x1 = x + Math.cos(a) * q;
    const y1 = y + Math.sin(a) * q;
    const b = rnd(0, 6.283);
    const len = rnd(0.7, 1.5);
    this.fx.lightning(isoX(x1, y1), isoY(x1, y1) - 4, isoX(x1 + Math.cos(b) * len, y1 + Math.sin(b) * len), isoY(x1 + Math.cos(b) * len, y1 + Math.sin(b) * len) - 4, FUSE_COLOR.light, 1);
  }

  /** 운석이 땅에 닿는 순간: 냉기 = 푸른 폭발과 둘레에 솟는 얼음, 번개 = 땅으로 뻗는 번개와 벼락 몇 줄기 */
  fuseImpact(x: number, y: number, r: number, el: Element): void {
    const sx = isoX(x, y);
    const sy = isoY(x, y);
    if (el === 'cold') {
      this.boom(sx, sy, r, { frost: true });
      const n = low() ? 5 : 10;
      for (let i = 0; i < n; i++) {
        const key = `${BLENDER_PREFIX}fx_icewall_${i % 2}`;
        if (!this.has(key)) break;
        const a = (i / n) * Math.PI * 2 + rnd(-0.2, 0.2);
        const q = r * rnd(0.62, 0.86);
        this.rise(key, isoX(x + Math.cos(a) * q, y + Math.sin(a) * q), isoY(x + Math.cos(a) * q, y + Math.sin(a) * q) + 6, rnd(0.34, 0.5), rnd(0.75, 0.95), 0.82, (Math.cos(a) - Math.sin(a)) * 0.2);
      }
      this.fx.shockwave(sx, sy, r, 0x8fd0ff, 0.4);
      this.fx.elementBurst(sx, sy - 24, 'cold', 18);
      this.ringPuffs(sx, sy, r, 0xcfe8ff, 12, 0.6);
      return;
    }
    this.boom(sx, sy, r);
    this.fx.shockwave(sx, sy, r * 1.05, 0x9098ff, 0.35);
    const n = low() ? 5 : 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-0.25, 0.25);
      const q = r * rnd(0.85, 1.15);
      this.fx.lightning(sx, sy - 14, isoX(x + Math.cos(a) * q, y + Math.sin(a) * q), isoY(x + Math.cos(a) * q, y + Math.sin(a) * q) - 4, FUSE_COLOR.light);
    }
    for (let i = 0; i < 3; i++) this.fx.lightning(sx + rnd(-80, 80), sy - 300, sx + rnd(-24, 24), sy - 6, FUSE_COLOR.light);
    this.light(sx, sy - 30, 260, 0.35);
  }

  /** 불타는 눈보라의 불우박 하나 */
  private fireHail(px: number, py: number): void {
    const S = FX_SHEETS.fx_firecomet;
    const h = 260;
    const dx = 74;
    const s = rnd(0.55, 0.85);
    const img = this.take('fx_firecomet', 0).setOrigin(0.82, 0.5).setRotation(Math.atan2(h, -dx)).setDepth(py + 1);
    this.play(img, rnd(0.22, 0.3), (k, i) => i.setPosition(px + dx * (1 - k), py - h * (1 - k)).setFrame(Math.floor((this.clock + px) * S.fps) % S.n).setScale(s * 1.2, s).setAlpha(Math.min(1, k * 6)), () => {
      this.fx.elementBurst(px, py - 6, 'fire', low() ? 2 : 4);
      this.flamePop(px, py, rnd(0.6, 0.95), rnd(0.4, 0.65));
    });
  }

  /** 눈보라를 타고 한 바퀴의 일부를 도는 불길 */
  private rideFlame(sx: number, sy: number, q: number, a0: number): void {
    const S = FX_SHEETS.fx_burn;
    const row = Math.floor(Math.random() * BURN.kinds) * S.n;
    const off = Math.random() * S.n;
    const life = rnd(0.45, 0.7);
    const up = rnd(0, 46);
    const s = rnd(0.5, 0.9);
    const img = this.take('fx_burn', row).setOrigin(0.5, BURN.foot).setBlendMode(ADD);
    this.play(img, life, (k, i) => {
      const a = a0 + 3.2 * k * life * 1.4;
      const y = sy + Math.sin(a) * q * 0.5;
      // 바람에 눕혀진다
      i.setFrame(row + (Math.floor(k * life * S.fps + off) % S.n)).setPosition(sx + Math.cos(a) * q, y - up).setDepth(y).setRotation(Math.sin(a) * 0.7).setScale(s, s * 1.15).setAlpha(0.9 * Math.min(1, k * 6, (1 - k) * 3));
    });
  }

  /** 땅에서 잠깐 피었다 지는 불꽃 */
  flamePop(sx: number, sy: number, scale: number, life: number, key = 'fx_burn'): void {
    const S = FX_SHEETS.fx_burn;
    const row = Math.floor(Math.random() * BURN.kinds) * S.n;
    const off = Math.random() * S.n;
    const img = this.take(key, row).setOrigin(0.5, BURN.foot).setPosition(sx, sy).setDepth(sy).setFlipX(Math.random() < 0.5);
    this.play(img, life, (k, i) => {
      const up = easeOut(Math.min(1, k / 0.2));
      i.setFrame(row + (Math.floor(k * life * S.fps + off) % S.n)).setScale(scale * (0.6 + 0.4 * up), scale * up * (1 - 0.6 * k * k)).setAlpha(Math.min(1, (1 - k) * 2.6));
    });
  }

  /** 얼음 운석에서 떨어져 나오는 서리 알갱이 */
  private frostMote(sx: number, sy: number): void {
    const img = this.take('fx_ember').setBlendMode(ADD).setDepth(LAYER.glowOverDark);
    const s = rnd(0.3, 0.6);
    const vx = rnd(10, 40);
    this.play(img, rnd(0.3, 0.5), (k, i) => i.setPosition(sx + vx * k, sy - 34 * k).setScale(s * (1 - k * 0.6)).setTint(k < 0.4 ? 0xc8ecff : 0x68b0f0).setAlpha(1 - k * k));
  }

  /** 두 속성이 손끝에서 한 점으로 감겨 들어가 번쩍인다 */
  fuseCast(sx: number, sy: number, a: Element, b: Element): void {
    const life = 0.3;
    [a, b].forEach((el, q) => {
      const col = FUSE_COLOR[el] ?? 0xffffff;
      for (let n = 0; n < 3; n++) {
        const img = this.take('fx_glow').setBlendMode(ADD).setTint(n ? col : 0xffffff).setDepth(LAYER.glowOverDark);
        this.play(img, life, (k, i) => {
          const kk = Math.max(0, k - n * 0.05);
          const R = 52 * (1 - easeOut(kk));
          const w = q * Math.PI + kk * 7.5;
          const s = (n ? 34 - n * 6 : 15) * (1 - kk * 0.3);
          i.setPosition(sx + Math.cos(w) * R, sy + Math.sin(w) * R * 0.6).setDisplaySize(s, s).setAlpha(Math.min(1, k * 8) * (n ? 0.75 : 1));
        });
      }
    });
    const flash = this.take('fx_glow').setBlendMode(ADD).setTint(0xffffff).setPosition(sx, sy).setDepth(LAYER.glowOverDark).setAlpha(0);
    this.play(flash, life + 0.16, (k, i) => {
      const q = Math.max(0, (k * (life + 0.16) - life * 0.8) / 0.22);
      const s = 24 + 74 * easeOut(Math.min(1, q));
      i.setDisplaySize(s, s).setAlpha(q > 0 ? Math.max(0, 0.85 * (1 - q)) : 0);
    });
    this.light(sx, sy, 130, 0.4);
  }

  /** 덫이 덥석 물림 */
  trapSnap(sx: number, sy: number): void {
    const img = this.take('fx_trap_shut').setOrigin(0.5, 1 - 46 / 104).setPosition(sx, sy).setDepth(sy + 2);
    this.play(img, 0.5, (k, i) => i.setScale(0.62 * (k < 0.12 ? 0.8 + k * 3 : 1.16 - Math.min(0.16, (k - 0.12) * 1.2))).setAlpha(k < 0.6 ? 1 : (1 - k) * 2.5));
    this.fx.sparkBurst(sx, sy - 16, 12);
  }

  /** 날아가는 것이 맞은 자리 (폭발 없는 것) */
  private impactN = 0;
  impact(kind: string | undefined, sx: number, sy: number): void {
    if (!kind || this.impactN >= (low() ? 2 : 4)) return;
    this.impactN++;
    if (kind === 'fire') this.boom(sx, sy, 0.55);
    else if (kind === 'ice') this.iceBurst(sx, sy, 0.5);
    else if (kind === 'blood') this.cut(sx, sy - 32, rnd(-0.7, 0.7), 58, 0xc01810, 0.16, false, 0xff7858);
    else if (kind === 'spark') this.fx.elementBurst(sx, sy - 28, 'light', 5);
    else if (kind === 'wind') {
      this.cut(sx, sy - 32, rnd(-0.6, 0.6), 50, 0xb8e0a0, 0.14);
      this.fx.sparkBurst(sx, sy - 30, 3);
    } else if (kind === 'bone') {
      this.fx.dustBurst(sx, sy - 24, 3);
      for (let i = 0; i < 3; i++) this.shardOff(`fx_boneshard_${i}`, sx, sy - 28);
    }
  }

  /** 조각이 튀어 떨어짐 */
  private shardOff(key: string, sx: number, sy: number, force = 1): void {
    const img = this.take(key).setPosition(sx, sy).setScale(rnd(0.16, 0.26)).setDepth(sy + 60);
    const vx = rnd(-90, 90) * force;
    let vy = rnd(-150, -60) * force;
    const sp = rnd(-12, 12);
    this.play(img, 0.45, (k, i, dt) => {
      vy += 620 * dt;
      i.x += vx * dt;
      i.y += vy * dt;
      i.rotation += sp * dt;
      i.setAlpha(k > 0.6 ? (1 - k) * 2.5 : 1);
    });
  }

  // ───────────── 바닥에 계속되는 것 ─────────────

  /** 제자리에서 타는 불꽃 하나 */
  private flame(x: number, y: number, scale: number, key = 'fx_burn'): { set(fade: number, grow: number): void; free(): void } {
    const S = FX_SHEETS.fx_burn;
    const row = Math.floor(Math.random() * BURN.kinds) * S.n;
    const off = Math.random() * S.n;
    const speed = rnd(0.85, 1.2);
    const img = this.take(key, row).setOrigin(0.5, BURN.foot).setPosition(isoX(x, y), isoY(x, y)).setDepth(isoY(x, y)).setFlipX(Math.random() < 0.5);
    return {
      set: (fade, grow) => img.setFrame(row + (Math.floor(this.clock * S.fps * speed + off) % S.n)).setScale(scale * (0.6 + 0.4 * grow), scale * grow * (0.45 + 0.55 * fade)).setAlpha(Math.min(1, fade * 1.6)),
      free: () => this.give(img),
    };
  }

  private wardAt = -9;
  private bolts = 0;

  /** 응징의 오라: (sx, sy) 내 발밑, (tx, ty) 때린 적의 몸. 방패는 맞은 쪽을 보고 섬 */
  retaliate(sx: number, sy: number, depth: number, tx: number, ty: number): void {
    const W = WARD_LOOK;
    const gx = tx - sx;
    const gy = (ty - sy) * 2;
    const g = Math.hypot(gx, gy) || 1;
    const ux = gx / g;
    const uy = gy / g;
    const x = sx + ux * W.out;
    const y = sy - W.height + uy * W.out * 0.5;
    if (this.clock - this.wardAt >= W.gap) {
      this.wardAt = this.clock;
      // 옆에서 맞으면 방패도 옆모습 (폭이 좁음)
      const wide = 0.45 + 0.55 * Math.abs(uy);
      const img = this.take('fx_ward').setPosition(x, y).setTint(W.color).setBlendMode(ADD).setDepth(depth + (uy > 0 ? 0.4 : -0.4));
      this.play(img, W.life, (k, i) => {
        const pop = k < 0.14 ? 0.8 + 0.28 * (k / 0.14) : 1.08 - 0.08 * Math.min(1, (k - 0.14) / 0.2);
        i.setDisplaySize(W.size * wide * pop, W.size * pop).setAlpha(k < 0.35 ? 1 : 1 - (k - 0.35) / 0.65);
      });
      this.light(x, y, 70, W.life);
    }
    if (this.bolts >= (low() ? 3 : W.bolts)) return;
    this.bolts++;
    const len = Math.hypot(tx - x, ty - y);
    const bolt = this.take('fx_streak').setOrigin(1, 0.5).setTint(W.color).setBlendMode(ADD).setDepth(LAYER.glowOverDark).setRotation(Math.atan2(ty - y, tx - x));
    this.play(bolt, W.fly, (k, i) => i.setPosition(x + (tx - x) * k, y + (ty - y) * k).setDisplaySize(Math.max(6, Math.min(W.len, len * k)), W.width).setAlpha(0.95), () => {
      this.bolts--;
      this.fx.sparkBurst(tx, ty, low() ? 2 : 4);
      const f = this.take('fx_glow').setPosition(tx, ty).setTint(W.color).setBlendMode(ADD).setDepth(LAYER.glowOverDark);
      this.play(f, 0.14, (k, i) => i.setDisplaySize(34 + 26 * k, 34 + 26 * k).setAlpha(0.6 * (1 - k)));
    });
  }

  /** 땅에서 피었다 지는 금빛 불꽃 하나 */
  holyFlame(sx: number, sy: number, depth: number, scale: number, life: number, alpha = 0.9): void {
    const S = FX_SHEETS.fx_holyburn;
    const row = Math.floor(Math.random() * BURN.kinds) * S.n;
    const off = Math.random() * S.n;
    const img = this.take('fx_holyburn', row).setBlendMode(ADD).setOrigin(0.5, BURN.foot).setPosition(sx, sy).setDepth(depth).setFlipX(Math.random() < 0.5);
    this.play(img, life, (k, i) => {
      const up = easeOut(Math.min(1, k / 0.22));
      const out = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
      i.setFrame(row + (Math.floor(k * life * S.fps + off) % S.n)).setScale(scale * (0.55 + 0.45 * up) * (0.7 + 0.3 * out), scale * up * (0.35 + 0.65 * out)).setAlpha(alpha * Math.min(1, k * 9) * Math.min(1, out * 1.7));
    });
  }

  /** 바닥에서 계속 달아 있는 붉은 금 (그을음과 함께) */
  private embers(x: number, y: number, r: number, tint?: number): { set(fade: number): void; free(): void } {
    const d = r * ISO_UNIT * 2.1;
    const flip = Math.random() < 0.5;
    const seed = Math.random() * 9;
    const at = (key: string, depth: number) => this.take(key).setPosition(isoX(x, y), isoY(x, y)).setDepth(depth).setFlip(flip, !flip).setDisplaySize(d, d * 0.5);
    const soot = at('fx_char', LAYER.decal + 1);
    const glow = at('fx_charglow', LAYER.decal + 7).setBlendMode(ADD);
    if (tint) glow.setTintFill(tint);
    return {
      set: (fade) => {
        soot.setAlpha(BLAST.charAlpha * fade);
        glow.setAlpha(BURN.crack * fade * (0.8 + Math.sin(this.clock * 5 + seed) * 0.13 + Math.sin(this.clock * 11.3 + seed * 2) * 0.07));
      },
      free: () => {
        this.give(soot);
        this.give(glow);
      },
    };
  }

  /** 화염벽: 선을 따라 타는 불 */
  fireWall(x1: number, y1: number, x2: number, y2: number): ZoneLook {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const G = BURN.wall;
    const gap = low() ? G.gap * 1.5 : G.gap;
    const n = Math.max(4, Math.round(len / gap));
    const nx = -(y2 - y1) / len;
    const ny = (x2 - x1) / len;
    const fl: { f: ReturnType<SkillFx['flame']>; at: number }[] = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const side = i % 2 ? G.jitter : -G.jitter;
      fl.push({ f: this.flame(x1 + (x2 - x1) * k + nx * side + rnd(-0.08, 0.08), y1 + (y2 - y1) * k + ny * side + rnd(-0.08, 0.08), rnd(G.scale[0], G.scale[1])), at: Math.abs(k - 0.5) * 0.5 });
    }
    // 바닥 불빛 (겹친 동그라미가 벌집처럼 보이던 것 → 부드러운 빛 몇 개)
    const glows: Img[] = [];
    const g = Math.max(2, Math.round(len / 1.6));
    const cracks: ReturnType<SkillFx['embers']>[] = [];
    for (let i = 0; i <= g; i++) {
      const x = x1 + ((x2 - x1) * i) / g;
      const y = y1 + ((y2 - y1) * i) / g;
      glows.push(this.take('fx_glow').setPosition(isoX(x, y), isoY(x, y)).setTint(0xff5a14).setBlendMode(ADD).setDepth(LAYER.decal + 6).setDisplaySize(170, 85));
      if (i < g) cracks.push(this.embers(x + (x2 - x1) / g / 2, y + (y2 - y1) / g / 2, 0.85));
    }
    let t = 0;
    return {
      update: (dt, fade) => {
        t += dt;
        // 가운데부터 양쪽으로 번져 올라옴
        for (const q of fl) q.f.set(fade, easeOut(Math.max(0, Math.min(1, (t - q.at) / 0.28))));
        for (const q of cracks) q.set(fade * Math.min(1, t * 4));
        glows.forEach((q, i) => q.setAlpha(BURN.glow * fade * Math.min(1, t * 4) * (0.85 + Math.sin(this.clock * 11 + i * 2) * 0.15)));
      },
      free: () => {
        for (const q of fl) q.f.free();
        for (const q of cracks) q.free();
        for (const q of glows) this.give(q);
      },
    };
  }

  /** 불타는 땅: 달아 있는 바닥에 낮은 불 몇 개 */
  burning(x: number, y: number, r: number, fuse?: Element): ZoneLook {
    const ice = fuse === 'cold' && this.has('fx_frostburn');
    const G = BURN.ground;
    const n = Math.max(4, Math.round(r * (low() ? G.perRadius * 0.6 : G.perRadius)));
    const fl: { f: ReturnType<SkillFx['flame']>; at: number }[] = [];
    for (let i = 0; i < n; i++) {
      const a = i * 2.4;
      const d = Math.sqrt((i + 0.5) / n) * r * 0.92;
      fl.push({ f: this.flame(x + Math.cos(a) * d, y + Math.sin(a) * d, rnd(G.scale[0], G.scale[1]), ice ? 'fx_frostburn' : 'fx_burn'), at: d * 0.08 });
    }
    const crack = this.embers(x, y, r, ice ? 0x58b0ff : undefined);
    const w = r * ISO_UNIT * 2.7;
    const glow = this.take('fx_glow').setPosition(isoX(x, y), isoY(x, y)).setTint(ice ? 0x2c88ff : 0xff4a10).setBlendMode(ADD).setDepth(LAYER.decal + 6).setDisplaySize(w, w / 2);
    let t = 0;
    let arc = 0.1;
    return {
      update: (dt, fade) => {
        t += dt;
        for (const q of fl) q.f.set(fade, easeOut(Math.max(0, Math.min(1, (t - q.at) / 0.3))));
        crack.set(fade * Math.min(1, t * 3));
        glow.setAlpha(BURN.glow * fade * (0.85 + Math.sin(this.clock * 9) * 0.15));
        // 번개를 두른 운석이 떨어진 자리: 땅에 남은 번개가 이따금 기어다닌다
        arc -= dt;
        if (fuse === 'light' && arc <= 0 && fade > 0.4) {
          arc = (low() ? 0.3 : 0.14) * rnd(0.6, 1.4);
          this.groundArc(x, y, r * 0.9);
        }
      },
      free: () => {
        for (const q of fl) q.f.free();
        crack.free();
        this.give(glow);
      },
    };
  }

  /** 블리자드: 도는 눈보라 + 쏟아지는 고드름 */
  blizzard(x: number, y: number, r: number, fuse?: Element): ZoneLook {
    const hot = fuse === 'fire';
    const storm = fuse === 'light';
    const sx = isoX(x, y);
    const sy = isoY(x, y);
    const d = r * ISO_UNIT * 2.2;
    // 바닥 서리 + 바닥 바람 + 허리 높이 바람 + 머리 위 바람
    const frost = this.take('fx_glow').setPosition(sx, sy).setTint(hot ? 0xff6a24 : storm ? 0x8a90ff : 0x9ccfff).setDepth(LAYER.decal + 5).setDisplaySize(d * 1.2, d * 0.6);
    const winds = ([[0, 1, 2.4, 0.75, LAYER.decal + 8], [26, 0.86, -3.4, 0.4, sy + 200], [74, 0.7, 4.4, 0.3, sy + 201]] as const).slice(0, low() ? 2 : 3).map(([h, k, sp, a, dep], w) => {
      const f = this.takeFlat('fx_swirl');
      f.holder.setPosition(sx, sy - h).setDepth(dep);
      // 불타는 눈보라: 붉은 바람과 흰 바람이 엇갈려 돈다
      f.img.setTint(hot ? [0xff4a08, 0xbfe4ff, 0xff7a1c][w] : storm ? 0xa8b4ff : 0xbfe4ff).setDisplaySize(d * k, d * k);
      return { f, sp, a };
    });
    let t = 0;
    let next = 0;
    let mist = 0;
    let bolt = 0.15;
    let flame = 0;
    return {
      update: (dt, fade) => {
        t += dt;
        const on = Math.min(1, t * 3.5) * fade;
        frost.setAlpha((hot ? 0.42 : 0.3) * on);
        for (const w of winds) {
          w.f.img.rotation += w.sp * dt;
          w.f.img.setAlpha(w.a * on);
        }
        next -= dt;
        while (next <= 0 && fade > 0.6) {
          next += (low() ? 0.13 : 0.055) * (3 / r);
          const a = rnd(0, 6.283);
          const q = Math.sqrt(Math.random()) * r * 0.95;
          const px = isoX(x + Math.cos(a) * q, y + Math.sin(a) * q);
          const py = isoY(x + Math.cos(a) * q, y + Math.sin(a) * q);
          if (hot && Math.random() < 0.55) {
            this.fireHail(px, py);
            continue;
          }
          this.fall('fx_icicle', px, py, {
            h: 260, dx: 74, dur: rnd(0.2, 0.28), scale: rnd(0.4, 0.62), rot: 0.27,
            onLand: () => this.fx.elementBurst(px, py - 6, 'cold', low() ? 2 : 4),
          });
        }
        bolt -= dt;
        if (storm && bolt <= 0 && fade > 0.4) {
          bolt = (low() ? 0.34 : 0.17) * rnd(0.6, 1.4);
          const a = rnd(0, 6.283);
          const q = Math.sqrt(Math.random()) * r * 0.9;
          const bx = isoX(x + Math.cos(a) * q, y + Math.sin(a) * q);
          const by = isoY(x + Math.cos(a) * q, y + Math.sin(a) * q);
          this.fx.lightning(bx + rnd(-50, 50), by - 230, bx, by, FUSE_COLOR.light);
          this.groundGlow(bx, by, 0.7, 0x7080ff, 0.22);
          this.light(bx, by - 30, 150, 0.16);
          if (Math.random() < 0.5) this.groundArc(x, y, r * 0.9);
        }
        // 바람을 타고 도는 불길
        flame -= dt;
        if (hot && flame <= 0 && fade > 0.4) {
          flame = low() ? 0.12 : 0.05;
          this.rideFlame(sx, sy, rnd(0.35, 0.98) * r * ISO_UNIT, rnd(0, 6.283));
        }
        mist -= dt;
        if (mist <= 0 && fade > 0.4) {
          mist = low() ? 0.2 : 0.09;
          const a = this.clock * 3 + rnd(0, 6.283);
          const q = rnd(0.4, 0.95) * r * ISO_UNIT;
          this.puff(sx + Math.cos(a) * q, sy + Math.sin(a) * q * 0.5 - rnd(0, 50), hot && Math.random() < 0.4 ? 0xb8543a : storm ? 0xb8c0f0 : 0xd8eeff, rnd(0.5, 0.9), 0.6, -Math.sin(a) * 150, Math.cos(a) * 70, 0.32);
        }
      },
      free: () => {
        this.give(frost);
        for (const w of winds) this.giveFlat(w.f);
      },
    };
  }

  /** 뼈 폭풍: 뼈 조각이 나를 따라다니며 둘레를 돈다. 옅은 바람 두 겹 + 가끔 이는 뼛가루 */
  boneWhirl(r: number): { update(dt: number, fade: number, x: number, y: number): void; free(): void } {
    const B = BONE_WHIRL;
    const n = low() ? B.nLow : B.n;
    const bones = Array.from({ length: n }, (_, i) => {
      const q = (i + 0.5) / n;
      const rib = i % 5 === 4;
      return {
        im: this.take(rib ? 'fx_bone_rib' : `fx_boneshard_${i % 3}`).setTint(B.tint),
        k: B.ring[0] + (B.ring[1] - B.ring[0]) * Math.sqrt(q), a: i * 2.4, h: rnd(B.height[0], B.height[1]), s: rnd(B.scale[0], B.scale[1]), rib, bob: rnd(0, 6),
      };
    });
    const winds = ([[0, 1, 2.6], [44, 0.74, 3.6]] as const).slice(0, low() ? 1 : 2).map(([h, k, sp]) => {
      const f = this.takeFlat('fx_swirl');
      const d = r * ISO_UNIT * 2.1 * k;
      f.img.setTint(B.wind.color).setDisplaySize(d, d);
      return { f, h, sp };
    });
    let t = 0;
    let dust = 0;
    return {
      update: (dt, fade, x, y) => {
        t += dt;
        const cx = isoX(x, y);
        const cy = isoY(x, y);
        for (const w of winds) {
          w.f.holder.setPosition(cx, cy - w.h).setDepth(w.h ? cy + 40 : LAYER.decal + 8);
          w.f.img.rotation += w.sp * dt;
          w.f.img.setAlpha(B.wind.alpha * fade);
        }
        for (const b of bones) {
          b.a += (B.spin * dt) / (0.45 + b.k * 0.75);
          const R = r * b.k * (0.55 + 0.45 * fade);
          const px = x + Math.cos(b.a) * R;
          const py = y + Math.sin(b.a) * R;
          const foot = isoY(px, py);
          // 나아가는 쪽을 보고 날아간다 (갈비뼈만 구름)
          const rot = b.rib ? t * 7 + b.bob : Math.atan2((Math.cos(b.a) - Math.sin(b.a)) / 2, -Math.sin(b.a) - Math.cos(b.a)) + Math.sin(t * 5 + b.bob) * 0.35;
          b.im.setPosition(isoX(px, py), foot - b.h - Math.sin(t * 3 + b.bob) * 6).setDepth(foot + 2).setRotation(rot).setScale(b.s * (b.rib ? 0.8 : 1)).setAlpha(B.alpha * fade * (foot < cy ? 0.75 : 1));
        }
        dust -= dt;
        if (dust <= 0 && fade > 0.5) {
          dust = low() ? 0.22 : 0.11;
          const a = rnd(0, 6.283);
          const q = rnd(0.5, 1) * r * ISO_UNIT;
          this.puff(cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.5 - rnd(0, 14), 0x8a7c62, rnd(0.35, 0.6), 0.5, -Math.sin(a) * 120, Math.cos(a) * 60 - 10, 0.2);
        }
      },
      free: () => {
        for (const b of bones) this.give(b.im);
        for (const w of winds) this.giveFlat(w.f);
      },
    };
  }

  /** 화살비: 화살이 비스듬히 쏟아져 땅에 박힌다 */
  arrowRain(x: number, y: number, r: number, echo = false): ZoneLook {
    const w = r * ISO_UNIT * 2.3;
    const shade = this.take('fx_glow').setPosition(isoX(x, y), isoY(x, y)).setTint(0x000000).setDepth(LAYER.decal + 5).setDisplaySize(w, w / 2);
    let t = 0;
    let next = 0;
    return {
      update: (dt, fade) => {
        t += dt;
        shade.setAlpha(0.45 * Math.min(1, t * 4) * fade);
        next -= dt;
        while (next <= 0 && fade > 0.35) {
          next += ((low() ? ARROW_RAIN.everyLow : ARROW_RAIN.every) * (3.4 / r)) / (echo ? 1.6 : 1);
          const ghost = echo && Math.random() < ECHO.rain;
          const a = rnd(0, 6.283);
          const q = Math.sqrt(Math.random()) * r * 0.97;
          const px = isoX(x + Math.cos(a) * q, y + Math.sin(a) * q);
          const py = isoY(x + Math.cos(a) * q, y + Math.sin(a) * q);
          this.fall('fx_arrow', px, py + 4, {
            h: 330, dx: -118, dur: rnd(0.16, 0.22), scale: rnd(ARROW_RAIN.scale[0], ARROW_RAIN.scale[1]), rot: Math.atan2(330, 118) + rnd(-0.07, 0.07), stick: ghost ? 0.35 : ARROW_RAIN.stick, originX: 0.93, originY: 0.5, tint: ghost ? ECHO_LOOK.arrow : undefined,
            onLand: () => {
              if (Math.random() < 0.3) this.fx.dustBurst(px, py, 1);
            },
          });
        }
      },
      free: () => this.give(shade),
    };
  }

  // ───────────── 켜둔 스킬 ─────────────

  /** 켜둔 스킬 모습을 캐릭터에 붙인다 (매 프레임). ids = 지금 켜져 있는 것 */
  syncBuffs(ids: readonly string[], dt: number, sx: number, sy: number, depth: number, radii: Record<string, number> = {}, body?: () => BodyLayer[]): void {
    if (body) this.bodyOf = body;
    for (const [id, rig] of this.buffs) {
      if (ids.includes(id)) continue;
      rig.free();
      this.buffs.delete(id);
    }
    for (const id of ids) {
      const L = BUFF_LOOK[id];
      if (!L) continue;
      let rig = this.buffs.get(id);
      if (!rig) this.buffs.set(id, (rig = this.makeRig(L, radii[id])));
      rig.update(dt, sx, sy, depth);
    }
  }

  /** 지금 몸 그림들 (광폭화처럼 몸을 겹쳐 그리는 효과) */
  private bodyOf: () => BodyLayer[] = () => [];

  private makeRig(L: BuffLook, radius?: number): BuffRig {
    const parts: BuffRig[] = [];
    const o = L.orbit;
    if (o) {
      const n = low() ? Math.max(2, o.n - 2) : o.n;
      const imgs = Array.from({ length: n }, (_, i) => {
        const im = this.take(o.tex[i % o.tex.length]).setBlendMode(o.add ? ADD : NORMAL);
        if (o.tint) im.setTint(o.tint);
        return im;
      });
      parts.push({
        update: (_dt, sx, sy, depth) => imgs.forEach((im, i) => {
          const a = this.clock * o.spin + (i / n) * Math.PI * 2;
          const s = Math.sin(a);
          im.setPosition(sx + Math.cos(a) * o.rx, sy - o.h + s * o.ry + Math.sin(this.clock * 2.6 + i) * 3)
            .setDepth(depth + (s > 0 ? 0.3 : -0.3))
            .setScale(o.scale * (0.92 + 0.14 * s) * (o.roll ? 1 : o.glide ? 0.55 + 0.45 * Math.abs(s) : 0.35 + 0.65 * Math.abs(Math.sin(a) * 0.85 + 0.15)), o.scale * (0.92 + 0.14 * s))
            .setRotation(o.roll ? this.clock * o.roll + i : 0)
            .setAlpha((o.alpha ?? 1) * (o.glide ? 0.65 + 0.35 * s : s > 0 ? 1 : 0.7));
        }),
        free: () => imgs.forEach((im) => this.give(im)),
      });
    }
    const fl = L.floor;
    if (fl) {
      const f = this.takeFlat(fl.tex);
      const d = fl.r * ISO_UNIT * 2;
      f.img.setTint(L.color).setDisplaySize(d, d);
      parts.push({
        update: (dt, sx, sy) => {
          f.holder.setPosition(sx, sy).setDepth(LAYER.shadow + 3);
          f.img.rotation += fl.spin * dt;
          f.img.setAlpha(fl.alpha * (0.82 + Math.sin(this.clock * 2.4) * 0.18));
        },
        free: () => this.giveFlat(f),
      });
    }
    const fi = L.fire;
    if (fi) {
      const R = (radius ?? 3) * ISO_UNIT;
      const glow = this.take('fx_glow').setBlendMode(ADD).setTint(L.color).setDisplaySize(R * 2, R);
      let t = 0;
      let wait = 0;
      parts.push({
        update: (dt, sx, sy, depth) => {
          t += dt;
          const open = easeOut(Math.min(1, t / 0.45));   // 켤 때 가운데서 바깥으로 번짐
          glow.setPosition(sx, sy).setDepth(LAYER.shadow + 3).setAlpha(fi.glow * open * (0.85 + Math.sin(this.clock * 6) * 0.1 + Math.sin(this.clock * 13.7) * 0.05));
          if (dt <= 0) return;
          wait -= dt * (t < 0.45 ? 3 : 1);
          if (wait > 0) return;
          wait += fi.every * (low() ? 1.9 : 1) * rnd(0.6, 1.4) * Math.min(1, 3 / (radius ?? 3));   // 범위가 넓으면 불꽃도 많이
          const a = rnd(0, Math.PI * 2);
          const d = Math.sqrt(rnd(0.12, 0.92)) * R * open;   // 발밑은 비움 (캐릭터를 가리지 않게)
          this.holyFlame(sx + Math.cos(a) * d, sy + Math.sin(a) * d * 0.5, depth + Math.sin(a) * d * 0.5, rnd(...fi.scale), rnd(...fi.life), fi.alpha);
        },
        free: () => this.give(glow),
      });
    }
    const ry = L.ray;
    if (ry) {
      const im = this.take('fx_pillar').setOrigin(0.5, 0.985).setBlendMode(ADD).setTint(ry.color);
      parts.push({
        update: (_dt, sx, sy, depth) => im.setPosition(sx, sy + 8).setDepth(depth - 0.4).setDisplaySize(ry.w * (1 + Math.sin(this.clock * 1.7) * 0.08), ry.h).setAlpha(ry.alpha * (0.8 + Math.sin(this.clock * 2.3) * 0.2)),
        free: () => this.give(im),
      });
    }
    const mo = L.motes;
    if (mo) {
      let t = 0;
      parts.push({
        update: (dt, sx, sy) => {
          t -= dt;
          if (t > 0 || dt <= 0) return;
          t = mo.every * (low() ? 2.2 : 1);
          this.fx.auraMote(sx, sy - 8 - Math.random() * 26, mo.rx, mo.colors[Math.floor(Math.random() * mo.colors.length)]);
        },
        free: () => {},
      });
    }
    const be = L.beat;
    if (be) {
      let t = 0;
      parts.push({
        update: (dt, sx, sy) => {
          t -= dt;
          if (t > 0 || dt <= 0) return;
          t = be.every;
          this.heartbeat(be.color, be.alpha, be.swell, sx, sy);
        },
        free: () => {},
      });
    }
    const tr = L.trail;
    if (tr) {
      let t = 0;
      let px = NaN;
      let py = NaN;
      parts.push({
        update: (dt, sx, sy) => {
          t -= dt;
          if (t > 0 || dt <= 0) return;
          t = tr.every * (low() ? 1.6 : 1);
          if (Math.hypot(sx - px, sy - py) > 6) this.echo(this.bodyOf(), tr.color, tr.life, tr.alpha, false);
          px = sx;
          py = sy;
        },
        free: () => {},
      });
    }
    if (L.grace) parts.push(graceRig(this, radius ?? 4, L.color));
    if (L.orbs) parts.push(orbRig(this, this.orbs));
    const pu = L.pulse;
    if (pu) {
      let t = 0.4;
      parts.push({
        update: (dt, sx, sy) => {
          t -= dt;
          if (t > 0) return;
          t = pu.every;
          this.fx.shockwave(sx, sy, pu.r, pu.color, 0.7);
        },
        free: () => {},
      });
    }
    return { update: (dt, sx, sy, d) => parts.forEach((p) => p.update(dt, sx, sy, d)), free: () => parts.forEach((p) => p.free()) };
  }

  // ───────────── 저주·공포 표시 ─────────────

  syncMarks(list: readonly MarkTarget[]): void {
    let n = 0;
    const max = low() ? MARKS.maxLow : MARKS.max;
    const cam = this.scene.cameras.main.worldView;
    for (const m of list) {
      if (n >= max) break;
      if (!m.alive || m.asleep) continue;
      const keys: string[] = [];
      if (m.isFeared) keys.push('fx_mark_fear');
      if (m.curse.t > 0 && (m.curse.weakPct || m.curse.dmgTakenPct)) keys.push('fx_mark_weaken');
      if (m.curse.t > 0 && m.curse.siphonPct) keys.push('fx_mark_siphon');
      if (!keys.length) continue;
      const { sx, sy } = m.screenPos();
      if (sx < cam.x - 40 || sx > cam.right + 40 || sy < cam.y - 40 || sy > cam.bottom + 160) continue;
      keys.forEach((key, i) => {
        const im = this.marks[n] ?? (this.marks[n] = this.scene.add.image(0, 0, key).setDepth(LAYER.glowOverDark));
        const bob = Math.sin(this.clock * 5 + sx * 0.05) * 2.5;
        im.setTexture(key).setVisible(true).setDisplaySize(MARKS.size, MARKS.size).setPosition(sx + (i - (keys.length - 1) / 2) * 24, sy - m.bodyHeight() - 22 + bob);
        n++;
      });
    }
    for (let i = n; i < this.marks.length; i++) this.marks[i].setVisible(false);
  }

  // ───────────── 매 프레임 ─────────────

  update(dt: number, lighting: Lighting): void {
    this.clock += dt;
    this.impactN = 0;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const q = this.items[i];
      q.t += dt;
      if (q.t >= q.life) {
        this.items.splice(i, 1);
        this.give(q.img);
        q.end?.();
        continue;
      }
      q.step(q.t / q.life, q.img, dt);
    }
    for (let i = this.flats.length - 1; i >= 0; i--) {
      const q = this.flats[i];
      q.t += dt;
      if (q.t >= q.life) {
        this.flats.splice(i, 1);
        this.giveFlat(q.f);
      } else q.step(q.t / q.life, q.f, dt);
    }
    for (let i = this.lights.length - 1; i >= 0; i--) {
      const l = this.lights[i];
      lighting.addLight(l.sx, l.sy, l.r, 0.9 * (1 - l.t / l.life));
      l.t += dt;
      if (l.t >= l.life) this.lights.splice(i, 1);
    }
  }
}

export interface BuffRig {
  update(dt: number, sx: number, sy: number, depth: number): void;
  free(): void;
}
