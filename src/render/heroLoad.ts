// 사람 모델 그림 묶음 불러오기·다듬기.
// 폰 메모리를 아끼려고 정면 초상화(선택창·상태창)는 모든 직업을 처음에 불러오고,
// 필드 그림(몸 4벌·투구·무기·보조·부위 이름표)은 지금 캐릭터 직업 것만 필드에 들어갈 때 불러온다.
// 입은 갑옷·바지·장갑·신발의 모습이 서로 다르면 부위마다 골라 한 장으로 합친 몸 그림을 만든다 (계산 = core/heroMix.ts).

import Phaser from 'phaser';
import { lowHalf, topHalf } from '../core/heroHalf';
import { BOW } from '../data/bow';
import { HERO_PARTS, type HeroLooks, type HeroPart, mixFrame, type MixFrame, type MixSource, PART_NO, partOfColor, sameLook } from '../core/heroMix';
import { HERO_SHEETS, heroBodyKey, PART_SCALE } from '../data/art';

const partKey = (cls: string, look: number, portrait: boolean) => `hero_${cls}_${portrait ? 'p_' : ''}part${look}`;
/** 부위 이름표: 그림을 한 번 읽어 점마다 번호 하나로 줄여 둠 (그림은 바로 버림 — 폰 메모리) */
const labels = new Map<string, Uint8Array>();

function queueLabels(scene: Phaser.Scene, cls: string, look: number, portrait: boolean): void {
  const key = partKey(cls, look, portrait);
  if (labels.has(key) || scene.textures.exists(key)) return;
  scene.load.image(key, `${import.meta.env.BASE_URL}art/heroes/${key}.png?v=${__ASSET_V__}`);
}

/** 그 직업의 그림 묶음을 불러오기 목록에 넣는다 (이미 있으면 건너뜀). portrait = 정면 초상화 */
export function queueHeroAtlases(scene: Phaser.Scene, cls: string, portrait: boolean): void {
  const h = HERO_SHEETS[cls];
  if (!h) return;
  const base = import.meta.env.BASE_URL + 'art/';
  const V = '?v=' + __ASSET_V__;
  const pre = portrait ? 'p_' : '';
  const add = (tag: string) => {
    const key = `hero_${cls}_${pre}${tag}`;
    if (scene.textures.exists(key)) return;
    scene.load.atlas(key, `${base}${h.atlas}_${pre}${tag}.png${V}`, `${base}${h.atlas}_${pre}${tag}.json${V}`);
  };
  if (h.looks) {
    // 0 = 방어구 없는 모습 (투구 그림은 없음)
    for (let L = 0; L <= h.looks; L++) {
      add(`body${L}`);
      if (h.helms && L > 0) add(`helm${L}`);
      if (!portrait) queueLabels(scene, cls, L, false);
    }
  } else add('body');
  for (let t = 1; t <= h.tiers; t++) add(`w${t}`);
  if (h.offhand) {
    if (h.offTiers) for (let t = 1; t <= h.offTiers; t++) add(`off${t}`);
    else add('off');
  }
}

/** 정면 초상화의 부위 이름표 (부위별 모습·강화 빛): 그 캐릭터가 입은 모습 것만. looks 없으면 네 벌 다 (가방: 갈아입을 수 있어서) */
export function queuePortraitParts(scene: Phaser.Scene, cls: string, looks?: HeroLooks): void {
  if (!HERO_SHEETS[cls]?.looks) return;
  for (const L of new Set(looks ? HERO_PARTS.map((p) => looks[p]) : [0, 1, 2, 3])) queueLabels(scene, cls, L, true);
}

/** 그림 → 점마다 색 (한 번 쓰고 버림) */
function pixels(scene: Phaser.Scene, key: string): { px: Uint8ClampedArray; w: number } {
  const img = scene.textures.get(key).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, img.width, img.height).data;
  c.width = c.height = 0;
  return { px, w: img.width };
}

function labelsOf(scene: Phaser.Scene, cls: string, look: number, portrait: boolean): Uint8Array | null {
  const key = partKey(cls, look, portrait);
  const hit = labels.get(key);
  if (hit) return hit;
  if (!scene.textures.exists(key)) return null;
  const { px } = pixels(scene, key);
  const lab = new Uint8Array(px.length / 4);
  for (let i = 0; i < lab.length; i++) lab[i] = partOfColor(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
  labels.set(key, lab);
  scene.textures.remove(key);
  return lab;
}

/** 필드에 들어올 때 그 직업의 이름표를 미리 읽어 둔다 (첫 장비 교체가 멈칫하지 않게, 이름표 그림이 메모리에 안 남게). 다른 직업의 필드 이름표는 버림 */
export function readLabels(scene: Phaser.Scene, cls: string): void {
  for (let L = 0; L <= (HERO_SHEETS[cls]?.looks ?? -1); L++) for (const portrait of [false, true]) labelsOf(scene, cls, L, portrait);
  for (const k of labels.keys()) if (!k.includes('_p_') && !k.startsWith(`hero_${cls}_`)) labels.delete(k);
}

type Sss = { x: number; y: number; w: number; h: number };
/** 원래 칸 안의 자리 (칸 밖으로 나간 자리는 음수도 됨) */
export function spotOf(fr: Phaser.Textures.Frame): Sss {
  return (fr.customData as { spriteSourceSize?: Sss }).spriteSourceSize ?? { x: 0, y: 0, w: fr.cutWidth, h: fr.cutHeight };
}

/** 부위마다 고른 모습으로 장면들을 합친다. 이름표가 아직 없으면 null */
function mixAll(scene: Phaser.Scene, cls: string, looks: HeroLooks, portrait: boolean, only?: string | string[]): Map<string, MixFrame> | null {
  const src: MixSource[] = [];
  const used = [...new Set(HERO_PARTS.map((p) => looks[p]))];
  for (const L of used) {
    const key = heroBodyKey(cls, L, portrait);
    const lab = scene.textures.exists(key) ? labelsOf(scene, cls, L, portrait) : null;
    if (!lab) return null;
    const { px, w } = pixels(scene, key);
    if (lab.length * 4 !== px.length) return null;
    const tex = scene.textures.get(key);
    src[L] = {
      px, lab, stride: w,
      rect: (n) => {
        if (!tex.has(n)) return null;
        const f = tex.get(n);
        const s = spotOf(f);
        return { x: f.cutX, y: f.cutY, w: f.cutWidth, h: f.cutHeight, ox: s.x, oy: s.y };
      },
    };
  }
  const out = new Map<string, MixFrame>();
  for (const n of only ? [only].flat() : scene.textures.get(heroBodyKey(cls, used[0], portrait)).getFrameNames()) {
    const f = mixFrame(src, looks, n, portrait ? 2 : 1);
    if (f) out.set(n, f);
  }
  return out;
}

/** 장면들을 한 장에 줄지어 놓고 묶음 그림으로 등록. cell = 원래 칸 크기 */
function sheet(scene: Phaser.Scene, key: string, items: { name: string; w: number; h: number; ox: number; oy: number; px: Uint8ClampedArray }[], cell: { w: number; h: number }): void {
  const wide = items.length > 1 ? 2048 : items[0].w;
  const list = [...items].sort((a, b) => b.h - a.h);
  let x = 0;
  let y = 0;
  let row = 0;
  const at = list.map((q) => {
    if (x + q.w > wide) {
      y += row;
      x = row = 0;
    }
    const p = { q, x, y };
    x += q.w;
    row = Math.max(row, q.h);
    return p;
  });
  const ct = scene.textures.createCanvas(key, wide, y + row);
  if (!ct) return;
  const g = ct.getContext();
  for (const p of at) g.putImageData(new ImageData(p.q.px as Uint8ClampedArray<ArrayBuffer>, p.q.w, p.q.h), p.x, p.y);
  ct.refresh();
  for (const p of at) {
    const f = ct.add(p.q.name, 0, p.x, p.y, p.q.w, p.q.h);
    if (!f) continue;
    f.setTrim(cell.w, cell.h, p.q.ox, p.q.oy, p.q.w, p.q.h);
    f.customData = { spriteSourceSize: { x: p.q.ox, y: p.q.oy, w: p.q.w, h: p.q.h } };
  }
}

/** 강화 빛이 갑옷의 명암대로 보이게: 밝은 곳일수록 진하게 (0~1) */
export const shineAlpha = (r: number, g: number, b: number): number => Math.min(1, 0.1 + ((r * 0.3 + g * 0.59 + b * 0.11) / 255) * 2);

/** 강화 빛용 부위 그림: 흰색, 투명도 = 그 자리 갑옷의 밝기 (색 덩어리가 아니라 쇠에 비친 빛처럼). half = 절반 크기 (초상화) */
export function shineOf(f: MixFrame, part: HeroPart, half: boolean): { w: number; h: number; ox: number; oy: number; px: Uint8ClampedArray } {
  const no = PART_NO[part];
  const k = half ? 2 : 1;
  // 그 부위가 있는 네모만 (그림이 작아야 만들기도 빠르고 폰 메모리도 덜 씀)
  let x0 = f.w, x1 = -1, y0 = f.h, y1 = -1;
  for (let y = 0, i = 0; y < f.h; y++)
    for (let x = 0; x < f.w; x++, i++)
      if (f.lab[i] === no) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        y1 = y;
      }
  if (x1 < 0) x0 = x1 = y0 = y1 = 0; // 안 보이는 장면 = 빈 점 하나
  const ox = Math.floor((f.ox + x0) / k);
  const oy = Math.floor((f.oy + y0) / k);
  const w = Math.floor((f.ox + x1) / k) + 1 - ox;
  const h = Math.floor((f.oy + y1) / k) + 1 - oy;
  const px = new Uint8ClampedArray(w * h * 4);
  const sum = new Float32Array(w * h);
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const i = y * f.w + x;
      if (f.lab[i] !== no) continue;
      sum[(Math.floor((y + f.oy) / k) - oy) * w + Math.floor((x + f.ox) / k) - ox] += f.px[i * 4 + 3] * shineAlpha(f.px[i * 4], f.px[i * 4 + 1], f.px[i * 4 + 2]);
    }
  for (let i = 0; i < sum.length; i++) {
    px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = 255;
    px[i * 4 + 3] = sum[i] / (k * k);
  }
  return { w, h, ox, oy, px };
}

/** 지금 쓰는 합친 그림들 (자리 이름 → 텍스처 키들). 갈아입으면 앞의 것은 치운다 */
const inUse = new Map<string, Set<string>>();

export interface HeroSkin {
  /** 몸 그림 텍스처 */
  body: string;
  /** 부위별 강화 빛 그림 (만들어 달라고 한 것만) */
  parts: Partial<Record<HeroPart, string>>;
  /** 윗몸·다리를 따로 떼어 놓은 그림 (걸으면서 쏘는 직업만). 장면 이름은 halfNames */
  half?: string;
  looks: HeroLooks;
}

/** 윗몸·다리 그림의 장면 이름 → 원래 장면. top = 쏘는 장면의 윗몸 (hip 없음), low = 걷는 장면의 다리, stand = 서서 쏠 때의 다리 */
export function halfNames(cls: string): { name: string; from: string; hip: readonly [number, number] | null }[] {
  const A = HERO_SHEETS[cls]?.anims;
  if (!A) return [];
  const out: ReturnType<typeof halfNames> = [];
  for (const d of ['f', 'b'] as const) {
    for (let i = 0; i < A.attack.n; i++) out.push({ name: `top_${d}_${i}`, from: `attack_${d}_${i}`, hip: null });
    for (let i = 0; i < A.walk.n; i++) out.push({ name: `low_${d}_${i}`, from: `walk_${d}_${i}`, hip: BOW.hip[d].walk[i] });
    out.push({ name: `stand_${d}`, from: `attack_${d}_0`, hip: BOW.hip[d].aim });
  }
  return out;
}

/**
 * 입은 방어구대로의 몸 그림. 네 부위가 같은 모습이면 원래 그림을 그대로 쓴다.
 * shine = 강화 빛이 필요한 부위, only = 이 장면만 (단상처럼 서 있기만 할 때), use = 쓰는 곳 이름 (dropSkins 로 치움)
 */
export function heroSkin(scene: Phaser.Scene, cls: string, looks: HeroLooks, use: string, opt: { portrait?: boolean; shine?: HeroPart[]; only?: string; half?: boolean } = {}): HeroSkin {
  const portrait = !!opt.portrait;
  const same = sameLook(looks);
  const id = `hero_${cls}_${portrait ? 'p_' : ''}mix${HERO_PARTS.map((p) => looks[p]).join('')}${opt.only ? '_1' : ''}`;
  const T = scene.textures;
  const body = same === null ? id : heroBodyKey(cls, same, portrait);
  const shine = (opt.shine ?? []).filter((p) => !T.exists(`${id}_${p}`));
  const keys = inUse.get(use) ?? new Set<string>();
  inUse.set(use, keys);
  const half = opt.half ? `${id}_half` : undefined;
  const cut = half && !T.exists(half) ? halfNames(cls) : [];
  if (!T.exists(body) || shine.length || cut.length) {
    const S = HERO_SHEETS[cls];
    // 윗몸·다리만 필요하면 그 장면들만
    const all = !T.exists(body) || shine.length > 0;
    const frames = S?.looks ? mixAll(scene, cls, looks, portrait, all ? opt.only : [...new Set(cut.map((q) => q.from))]) : null;
    // 이름표를 못 읽었으면 예전처럼 갑옷 모습 한 벌로 (빛 없음)
    if (!frames?.size || !S) return { body: heroBodyKey(cls, looks.armor, portrait), parts: {}, looks };
    const cell = portrait && S.portrait ? { w: S.portrait.frameW, h: S.portrait.frameH } : { w: S.frameW, h: S.frameH };
    if (!T.exists(body)) sheet(scene, body, [...frames].map(([name, f]) => ({ name, ...f })), cell);
    const k = portrait ? PART_SCALE : 1;
    if (half && cut.length)
      sheet(
        scene,
        half,
        cut.flatMap((q) => {
          const f = frames.get(q.from);
          return f ? [{ name: q.name, ...(q.hip ? lowHalf(f, q.hip) : topHalf(f)) }] : [];
        }),
        cell,
      );
    for (const p of shine) sheet(scene, `${id}_${p}`, [...frames].map(([name, f]) => ({ name, ...shineOf(f, p, portrait) })), { w: cell.w * k, h: cell.h * k });
  }
  if (same === null) keys.add(body);
  const parts: HeroSkin['parts'] = {};
  for (const p of opt.shine ?? []) {
    parts[p] = `${id}_${p}`;
    keys.add(`${id}_${p}`);
  }
  if (half) keys.add(half);
  return { body, parts, half, looks };
}

/** 이 자리에서 더는 안 쓰는 합친 그림을 치운다. keep = 아직 쓰는 것 */
export function dropSkins(scene: Phaser.Scene, use: string, keep: string[] = []): void {
  const keys = inUse.get(use);
  if (!keys) return;
  for (const k of [...keys]) {
    if (keep.includes(k)) continue;
    keys.delete(k);
    if (![...inUse.values()].some((s) => s.has(k)) && scene.textures.exists(k)) scene.textures.remove(k);
  }
}

/** 초상화 한 장면만 (가방·상태창 그림을 만들 때). 이름표가 없으면 null */
export function heroStill(scene: Phaser.Scene, cls: string, looks: HeroLooks, frame: string): MixFrame | null {
  return mixAll(scene, cls, looks, true, frame)?.get(frame) ?? null;
}
