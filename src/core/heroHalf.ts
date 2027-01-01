// 윗몸과 다리를 따로 움직이기 (유저 결정 2027-01-01: 궁수가 걸으면서 쏠 때 활 당기는 동작이 안 보이고 화살만 나감).
// 몸 그림 한 장을 부위 번호표로 나눠 걷는 장면에서는 다리만, 쏘는 장면에서는 윗몸만 떼어 낸다. 게임이 둘을 엉덩이에 맞춰 겹친다.
// 화면과 상관없는 순수 계산 (tests/heroHalf.test.ts). 그림으로 만드는 건 render/heroLoad.ts, 겹치는 건 entities/Player.ts

import { BOW } from '../data/bow';
import { type MixFrame, PART_NO } from './heroMix';

const isLeg = (p: number): boolean => p === PART_NO.pants || p === PART_NO.boots;
/** 다리가 팔에 가려졌던 자리를 메울 때 살펴보는 거리, 허리띠 밑으로 더 그려 두는 높이 (게임 그림 기준 점) */
const REACH = 24;
const UNDER = 7;
/** 허리띠로 치는 자리: 엉덩이에서 옆으로, 위로 (이보다 위에 있는 다리 조각은 팔·화살통이 비친 것이라 버린다) */
const BELT = 15;
const ABOVE = 8;
/** 이보다 작은 외딴 조각은 버린다 */
const SCRAP = 90;

/** 윗몸만: 갑옷·장갑·머리 */
export function topHalf(f: MixFrame): MixFrame {
  const px = new Uint8ClampedArray(f.px);
  const lab = new Uint8Array(f.lab);
  for (let i = 0; i < lab.length; i++) if (isLeg(lab[i])) lab[i] = px[i * 4 + 3] = 0;
  return { ...f, px, lab };
}

/** 다리만: 바지·신발. 앞을 지나던 팔과 손이 빠진 구멍은 옆 색으로 메우고, 허리띠 밑으로 조금 더 그려 둔다. hip = 그림 칸 안의 엉덩이 자리 */
export function lowHalf(f: MixFrame, hip: readonly [number, number]): MixFrame {
  const { w, h } = f;
  const hx = hip[0] - f.ox;
  const top = hip[1] - f.oy - ABOVE;
  const px = new Uint8ClampedArray(w * h * 4);
  const lab = new Uint8Array(w * h);
  const leg = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) leg[i] = i >= top * w && isLeg(f.lab[i]) && f.px[i * 4 + 3] > 0 ? 1 : 0;
  // 다리 번호가 붙은 손끝 (손 바로 옆의 살빛)은 다리가 아니다
  const skin = new Uint8Array(w * h);
  for (let y = 2; y < h - 2; y++)
    for (let x = 2; x < w - 2; x++) {
      const i = y * w + x;
      if (!leg[i] || f.px[i * 4] < 62 || f.px[i * 4] < f.px[i * 4 + 2] * 1.5) continue;
      for (let k = -2; k <= 2 && !skin[i]; k++) if (f.lab[i + k] === PART_NO.gloves || f.lab[i + k * w] === PART_NO.gloves) skin[i] = 1;
    }
  for (let i = 0; i < w * h; i++) if (skin[i]) leg[i] = 0;
  dropSmall(leg, w, h);
  for (let i = 0; i < w * h; i++)
    if (leg[i]) {
      px.set(f.px.subarray(i * 4, i * 4 + 4), i * 4);
      lab[i] = f.lab[i];
    }
  const see = (x: number, y: number, dx: number, dy: number, n: number): boolean => {
    for (let k = 1; k <= n; k++) {
      const u = x + dx * k;
      const v = y + dy * k;
      if (u < 0 || v < 0 || u >= w || v >= h) return false;
      if (leg[v * w + u]) return true;
    }
    return false;
  };
  // 메울 자리: 원래 몸(팔·손·윗옷)이 있던 점 중 다리 사이에 낀 것, 그리고 허리띠 바로 밑이 될 점
  let todo: number[] = [];
  for (let y = Math.max(0, top); y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (leg[i] || f.px[i * 4 + 3] < 128) continue;
      const l = see(x, y, -1, 0, REACH);
      const r = see(x, y, 1, 0, REACH);
      const u = see(x, y, 0, -1, REACH);
      const d = see(x, y, 0, 1, REACH);
      // 벌린 두 다리 사이로 드리운 윗옷 자락도 바지로 (허리띠에서 다리가 떨어져 보이지 않게)
      if ((u && d) || (l && r && (u || d || y < top + ABOVE * 2.5)) || (Math.abs(x - hx) <= BELT && see(x, y, 0, 1, UNDER)) || skin[i]) todo.push(i);
    }
  // 바지의 평균 색: 번져 들어가는 색이 튀지 않게 섞는다
  const mean = [0, 0, 0, 0];
  for (let i = 0; i < w * h; i++)
    if (lab[i] === PART_NO.pants && px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2] > 40) {
      for (let c = 0; c < 3; c++) mean[c] += px[i * 4 + c];
      mean[3]++;
    }
  for (let c = 0; c < 3; c++) mean[c] /= mean[3] || 1;
  // 가까운 다리 색부터 번져 들어간다. 까만 테두리 색은 더 번질 밝은 색이 없을 때만
  let dark = false;
  for (let pass = 0; todo.length && pass < 90; pass++) {
    const next: number[] = [];
    const put: [number, number, number, number, number][] = [];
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
          if (!lab[j] || px[j * 4 + 3] < 128) continue;
          const k = px[j * 4] + px[j * 4 + 1] + px[j * 4 + 2] > 40 ? 1 : dark ? 0.2 : 0;
          r += px[j * 4] * k;
          g += px[j * 4 + 1] * k;
          b += px[j * 4 + 2] * k;
          t += k;
          if (k > bw) {
            bw = k;
            best = lab[j];
          }
        }
      if (t > 0) put.push([i, (r / t + mean[0]) / 2, (g / t + mean[1]) / 2, (b / t + mean[2]) / 2, best]);
      else next.push(i);
    }
    if (!put.length) {
      if (dark) break;
      dark = true;
    }
    for (const [i, r, g, b, p] of put) {
      px.set([r, g, b, 255], i * 4);
      lab[i] = p;
    }
    todo = next;
  }
  return { ...f, px, lab };
}

/** 작은 조각 지우기 (팔 위로 살짝 보이던 바지 끝처럼) */
function dropSmall(on: Uint8Array, w: number, h: number): void {
  const seen = new Uint8Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (!on[s] || seen[s]) continue;
    const all = [s];
    seen[s] = 1;
    for (let k = 0; k < all.length; k++) {
      const x = all[k] % w;
      const y = (all[k] / w) | 0;
      for (let v = Math.max(0, y - 1); v <= Math.min(h - 1, y + 1); v++)
        for (let u = Math.max(0, x - 1); u <= Math.min(w - 1, x + 1); u++) {
          const j = v * w + u;
          if (on[j] && !seen[j]) {
            seen[j] = 1;
            all.push(j);
          }
        }
    }
    if (all.length < SCRAP) for (const i of all) on[i] = 0;
  }
}

/** 활 자세 한 순간: 쏘는 장면 번호, 몸 기울기(라디안, - = 뒤로 젖힘), 밀림(점), 시위를 당긴 정도(0~1), 시위에 화살이 있나 */
export interface BowPose {
  frame: number;
  lean: number;
  push: number;
  pull: number;
  arrow: boolean;
}

const smooth = (k: number): number => {
  const t = Math.min(1, Math.max(0, k));
  return t * t * (3 - 2 * t);
};

/** since = 쏜 뒤 흐른 시간(초), draw = 다음 화살을 당긴 정도 (0~1, null = 아직 안 당김) */
export function bowPose(since: number, draw: number | null): BowPose {
  const B = BOW;
  if (draw !== null) {
    const k = smooth(draw);
    const frame = k < 0.35 ? 1 : k < 0.75 ? 2 : 3;
    return { frame, lean: -B.back * k, push: -B.drawBack * k, pull: B.pull[frame], arrow: true };
  }
  // 놓는 순간: 젖혔던 몸이 앞으로 튕기고, 천천히 제자리로
  if (since < B.hold) return { frame: 3, lean: -B.back, push: -B.drawBack, pull: 1, arrow: true };
  const t = since - B.hold;
  const snap = smooth(t / B.snap);
  const calm = Math.exp(-Math.max(0, t - B.snap) / B.calm);
  return { frame: t < B.snap * 2 ? 4 : 5, lean: -B.back * (1 - snap) + B.fore * snap * calm, push: -B.drawBack * (1 - snap) + B.kick * snap * calm, pull: 0, arrow: false };
}
