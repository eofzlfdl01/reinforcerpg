// 입은 방어구를 부위마다 따로 보여주기 (유저 결정 12-28: 갑옷만 입어도 온몸이 바뀌고 바지까지 반짝이던 것 → 갑옷·바지·장갑·신발이 제각각).
// 같은 자세의 몸 그림 네 벌(0 = 안 입음, 1~3 = 방어구 모습)에서 부위마다 제 모습 것만 골라 한 장으로 합친다.
// 부위 번호표는 tools/blender/hero_parts.py 가 만든 <몸 그림>_part. 이음매: 겹치면 더 두꺼운 쪽이 앞, 빈틈은 옆 색으로 메우고, 맞닿은 자리에 옅은 그늘.
// 화면과 상관없는 순수 계산이라 시험할 수 있다 (tests/heroMix.test.ts). 그림으로 만드는 건 render/heroLoad.ts

export const PART_NO = { armor: 1, gloves: 2, pants: 3, boots: 4 } as const;
/** 머리: 모습은 갑옷을 따라가지만 강화 빛은 안 받음 (빛은 투구가 따로) */
export const HEAD_NO = 5;
export type HeroPart = keyof typeof PART_NO;
export const HERO_PARTS: HeroPart[] = ['armor', 'gloves', 'pants', 'boots'];
/** 부위마다 모습 번호 (0 = 안 입음, 1~3). 머리는 갑옷을 따라간다 */
export type HeroLooks = Record<HeroPart, number>;

/** 한 장면: 묶음 그림 안의 자리(x, y)와 원래 칸 안의 자리(ox, oy), 크기 */
export interface MixRect {
  x: number;
  y: number;
  w: number;
  h: number;
  ox: number;
  oy: number;
}
/** 몸 그림 한 벌: 색(RGBA)·부위 번호·묶음 폭 */
export interface MixSource {
  px: Uint8ClampedArray;
  lab: Uint8Array;
  stride: number;
  rect(frame: string): MixRect | null;
}
export interface MixFrame {
  ox: number;
  oy: number;
  w: number;
  h: number;
  px: Uint8ClampedArray;
  lab: Uint8Array;
}

/** 부위 번호표 그림의 색 → 번호 (빨강 = 갑옷, 초록 = 장갑, 파랑 = 바지, 노랑 = 신발, 보라 = 머리) */
export function partOfColor(r: number, g: number, b: number): number {
  if (b > 127) return r > 127 ? HEAD_NO : PART_NO.pants;
  if (r > 127) return g > 127 ? PART_NO.boots : PART_NO.armor;
  return g > 127 ? PART_NO.gloves : 0;
}

/** 네 부위가 모두 같은 모습이면 그 번호 (합칠 필요 없음), 아니면 null */
export function sameLook(k: HeroLooks): number | null {
  return k.armor === k.gloves && k.armor === k.pants && k.armor === k.boots ? k.armor : null;
}

/** 쓰는 모습 하나: 번호, 그림, 그 장면의 자리 */
type Src = { l: number; s: MixSource; r: MixRect };
/** 빈틈을 메울 때 살펴보는 거리 (게임 그림 기준, 초상화는 두 배) */
const REACH = 4;
/** 이보다 작은 (점 개수) 외딴 덩어리는 부스러기 */
const SCRAP = 30;
/** 맞닿은 자리 그늘: 닿은 점, 그 다음 점 */
const SEAM = [0.5, 0.78];
/** 새로 드러난 바깥 테두리는 다른 곳처럼 어둡게 */
const EDGE = 0.3;

/** 한 장면 합치기. src[모습 번호], size = 1 (게임) / 2 (초상화) */
export function mixFrame(src: (MixSource | null | undefined)[], looks: HeroLooks, frame: string, size = 1): MixFrame | null {
  const want = [-1, looks.armor, looks.gloves, looks.pants, looks.boots, looks.armor];
  const used = [...new Set([looks.armor, looks.gloves, looks.pants, looks.boots])].sort((a, b) => b - a); // 두꺼운 모습 먼저
  const S: Src[] = [];
  for (const l of used) {
    const s = src[l];
    const r = s?.rect(frame);
    if (s && r) S.push({ l, s, r });
  }
  if (!S.length) return null;
  const x0 = Math.min(...S.map((q) => q.r.ox)) - 1;
  const y0 = Math.min(...S.map((q) => q.r.oy)) - 1;
  const w = Math.max(...S.map((q) => q.r.ox + q.r.w)) + 1 - x0;
  const h = Math.max(...S.map((q) => q.r.oy + q.r.h)) + 1 - y0;
  const n = w * h;
  const px = new Uint8ClampedArray(n * 4);
  const lab = new Uint8Array(n);
  const from = new Int8Array(n).fill(-1); // 어느 모습에서 왔나 (-1 = 없음, 9 = 메운 곳)
  // 메울 자리: 1 = 모든 그림에 몸이 있음, 2 = 갑옷·바지 그림에서 제 손에 가려진 자리 (손이 얇아지면 드러남)
  const gap = new Uint8Array(n);
  const at = (q: Src, x: number, y: number) => {
    const u = x + x0 - q.r.ox;
    const v = y + y0 - q.r.oy;
    return u < 0 || v < 0 || u >= q.r.w || v >= q.r.h ? -1 : (q.r.y + v) * q.s.stride + q.r.x + u;
  };
  const armor = S.find((q) => q.l === looks.armor);
  const pants = S.find((q) => q.l === looks.pants);
  const boots = S.find((q) => q.l === looks.boots);
  const thin = S[S.length - 1];
  const some = new Uint8Array(n); // 몇 그림에 몸이 있나
  const hid = new Uint8Array(n); // 갑옷·바지 그림에서 손에 가려졌나
  for (const q of S) {
    const mine = q === armor || q === pants;
    const P = q.s.px;
    const N = q.s.lab;
    for (let v = 0; v < q.r.h; v++) {
      let j = (q.r.y + v) * q.s.stride + q.r.x;
      let i = (v + q.r.oy - y0) * w + q.r.ox - x0;
      for (let u = 0; u < q.r.w; u++, i++, j++) {
        const a = P[j * 4 + 3];
        if (!a) continue;
        const p = N[j];
        if (a > 127) {
          some[i]++;
          if (mine && p === PART_NO.gloves) hid[i] = 1;
        }
        if (!p || want[p] !== q.l) continue;
        const o = i * 4;
        if (from[i] < 0) {
          px[o] = P[j * 4];
          px[o + 1] = P[j * 4 + 1];
          px[o + 2] = P[j * 4 + 2];
          px[o + 3] = a;
          lab[i] = p;
          from[i] = q.l;
        } else if (px[o + 3] < 255) {
          // 반투명한 가장자리 밑에 다른 부위가 있으면 겹쳐 보이게
          const t = px[o + 3] / 255;
          const b = (a / 255) * (1 - t);
          for (let k = 0; k < 3; k++) px[o + k] = (px[o + k] * t + P[j * 4 + k] * b) / (t + b);
          px[o + 3] = (t + b) * 255;
          if (b > t) {
            lab[i] = p;
            from[i] = q.l;
          }
        }
      }
    }
  }
  const made: number[] = []; // 새로 채운 점 (부스러기인지 볼 것)
  // 아무도 제 몫이라 하지 않은 자리
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (from[i] >= 0 || !some[i]) continue;
      gap[i] = some[i] === S.length ? 1 : hid[i] ? 2 : 0;
      const take = (q: Src, j: number, p: number) => {
        for (let k = 0; k < 4; k++) px[i * 4 + k] = q.s.px[j * 4 + k];
        lab[i] = p;
        from[i] = q.l;
        made.push(i);
      };
      // 신발 자리인데 그 신발의 그림에서는 긴 자락에 가려져 있음 → 얇은 모습의 발로
      if (boots && boots !== thin) {
        const jb = at(boots, x, y);
        const jt = at(thin, x, y);
        if (jb >= 0 && jt >= 0 && boots.s.lab[jb] === PART_NO.pants && thin.s.lab[jt] === PART_NO.boots && thin.s.px[jt * 4 + 3] > 127) {
          take(thin, jt, PART_NO.boots);
          continue;
        }
      }
      // 허리띠 자리: 갑옷 쪽 그림은 여기를 바지로, 바지 쪽 그림은 갑옷(허리띠)으로 봄 → 바지의 허리띠를 보여줌
      if (armor && pants && armor !== pants) {
        const ja = at(armor, x, y);
        const jp = at(pants, x, y);
        if (ja >= 0 && jp >= 0 && armor.s.lab[ja] === PART_NO.pants && pants.s.lab[jp] === PART_NO.armor && pants.s.px[jp * 4 + 3] > 127 && armor.s.px[ja * 4 + 3] > 127) {
          take(pants, jp, PART_NO.pants);
        }
      }
    }
  fillGaps(px, lab, from, gap, w, h, REACH * size, made);
  dropScraps(px, lab, from, w, h, made, SCRAP * size * size);
  seams(px, lab, from, w, h, S, at, size);
  return { ox: x0, oy: y0, w, h, px, lab };
}

/** 어느 그림도 제 몫이라 하지 않은 틈을 옆 색으로 메운다 (손이 얇아져 드러난 자리처럼) */
function fillGaps(px: Uint8ClampedArray, lab: Uint8Array, from: Int8Array, gap: Uint8Array, w: number, h: number, reach: number, made: number[]): void {
  let todo: number[] = [];
  const hit = (x: number, y: number, dx: number, dy: number) => {
    for (let k = 1; k <= reach; k++) {
      const u = x + dx * k;
      const v = y + dy * k;
      if (u < 0 || v < 0 || u >= w || v >= h) return 0;
      if (from[v * w + u] >= 0) return 1;
    }
    return 0;
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (from[i] >= 0 || !gap[i]) continue;
      // 손에 가려졌던 자리는 몸 안쪽일 때만 (세 쪽 넘게 막혀 있을 때)
      if (gap[i] === 1 || hit(x, y, 1, 0) + hit(x, y, -1, 0) + hit(x, y, 0, 1) + hit(x, y, 0, -1) >= 3) todo.push(i);
    }
  for (let pass = 0; todo.length && pass < 40; pass++) {
    const next: number[] = [];
    const put: number[] = [];
    for (const i of todo) {
      const x = i % w;
      const y = (i / w) | 0;
      let r = 0, g = 0, b = 0, t = 0, best = 0, bw = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const u = x + dx;
          const v = y + dy;
          if ((!dx && !dy) || u < 0 || v < 0 || u >= w || v >= h) continue;
          const j = v * w + u;
          if (from[j] < 0 || px[j * 4 + 3] < 128) continue;
          // 손 색이 몸으로 번지지 않게, 까만 테두리 색이 퍼지지 않게
          const lit = px[j * 4] + px[j * 4 + 1] + px[j * 4 + 2] > 40 ? 1 : 0.3;
          const k = (lab[j] === PART_NO.gloves ? 0.05 : 1) * lit;
          r += px[j * 4] * k;
          g += px[j * 4 + 1] * k;
          b += px[j * 4 + 2] * k;
          t += k;
          if (k > bw) {
            bw = k;
            best = lab[j];
          }
        }
      if (t > 0) put.push(i, r / t, g / t, b / t, best);
      else next.push(i);
    }
    if (!put.length) break;
    for (let k = 0; k < put.length; k += 5) {
      const i = put[k];
      px[i * 4] = put[k + 1];
      px[i * 4 + 1] = put[k + 2];
      px[i * 4 + 2] = put[k + 3];
      px[i * 4 + 3] = 255;
      lab[i] = put[k + 4];
      from[i] = 9;
      made.push(i);
    }
    todo = next;
  }
}

/** 새로 채운 점이 몸과 떨어져 허공에 뜬 부스러기면 지운다 */
function dropScraps(px: Uint8ClampedArray, lab: Uint8Array, from: Int8Array, w: number, h: number, made: number[], limit: number): void {
  if (!made.length) return;
  let body = 0;
  for (let i = 0; i < w * h; i++) if (from[i] >= 0) body++;
  limit = Math.min(limit, body * 0.1);
  const seen = new Uint8Array(w * h);
  for (const s of made) {
    if (seen[s] || from[s] < 0) continue;
    const all = [s];
    seen[s] = 1;
    let big = false;
    for (let k = 0; k < all.length && !big; k++) {
      const x = all[k] % w;
      const y = (all[k] / w) | 0;
      for (let v = Math.max(0, y - 1); v <= Math.min(h - 1, y + 1); v++)
        for (let u = Math.max(0, x - 1); u <= Math.min(w - 1, x + 1); u++) {
          const j = v * w + u;
          if (from[j] < 0) continue;
          if (seen[j]) {
            if (seen[j] === 2) big = true; // 이미 큰 덩어리로 안 곳에 닿음
            continue;
          }
          seen[j] = 1;
          all.push(j);
        }
      if (all.length > limit) big = true;
    }
    for (const i of all) {
      if (big) seen[i] = 2;
      else {
        from[i] = -1;
        lab[i] = px[i * 4 + 3] = 0;
      }
    }
  }
}

/** 다른 모습끼리 맞닿은 곳에 옅은 그늘, 새로 드러난 바깥 테두리는 어둡게 → 오려 붙인 티가 안 나게 */
function seams(px: Uint8ClampedArray, lab: Uint8Array, from: Int8Array, w: number, h: number, S: Src[], at: (q: Src, x: number, y: number) => number, size: number): void {
  const mul = new Float32Array(w * h).fill(1);
  const by: (Src | undefined)[] = [];
  for (const q of S) by[q.l] = q;
  const D = [1, -1, w, -w];
  const over = [0, 3, 4, 1, 2, 3]; // 번호별 높이: 장갑 > 갑옷 > 신발 > 바지. 높은 쪽이 낮은 쪽에 그늘을 드리움
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (from[i] < 0) continue;
      const f = from[i];
      const p = lab[i];
      const q = by[f];
      for (let d = 0; d < 4; d++) {
        const j = i + D[d];
        if (px[j * 4 + 3] < 40) {
          // 제 그림에서는 안쪽이던 점이 바깥이 됨
          const k = q ? at(q, x + (d === 0 ? 1 : d === 1 ? -1 : 0), y + (d === 2 ? 1 : d === 3 ? -1 : 0)) : -1;
          if (!q || (k >= 0 && q.s.px[k * 4 + 3] > 127)) mul[i] = Math.min(mul[i], EDGE);
        } else if (from[j] !== f && lab[j] !== p && over[lab[j]] >= over[p]) {
          mul[i] = Math.min(mul[i], SEAM[0]);
          for (let k = 1; k <= size; k++) {
            const m = i - D[d] * k;
            if (m >= 0 && m < w * h && lab[m] === p) mul[m] = Math.min(mul[m], SEAM[1]);
          }
        }
      }
    }
  for (let i = 0; i < w * h; i++)
    if (mul[i] < 1) {
      px[i * 4] *= mul[i];
      px[i * 4 + 1] *= mul[i];
      px[i * 4 + 2] *= mul[i];
    }
}
