import { describe, expect, it } from 'vitest';
import { bowPose, lowHalf, topHalf } from '../src/core/heroHalf';
import { HEAD_NO, type MixFrame, PART_NO } from '../src/core/heroMix';
import { HERO_SHEETS } from '../src/data/art';
import { BOW } from '../src/data/bow';
import { CLASS_IDS, MOVE_WHILE_CAST, PACE } from '../src/data/classes';

const { armor: A, gloves: G, pants: P, boots: B } = PART_NO;
/** 글자 그림 → 한 장면. A 갑옷, G 손(살빛), P 바지, B 신발, H 머리 */
function frame(rows: string[]): MixFrame {
  const w = rows[0].length;
  const lab = new Uint8Array(rows.flatMap((r) => [...r].map((c) => ({ A, G, P, B, H: HEAD_NO })[c] ?? 0)));
  const px = new Uint8ClampedArray(lab.length * 4);
  lab.forEach((p, i) => p && px.set(p === G ? [200, 120, 80, 255] : p === A ? [60, 60, 60, 255] : [40, 50, 30, 255], i * 4));
  return { ox: 0, oy: 0, w, h: rows.length, px, lab };
}
const draw = (f: MixFrame) => Array.from({ length: f.h }, (_, y) => Array.from({ length: f.w }, (_, x) => (f.px[(y * f.w + x) * 4 + 3] ? ' AGPBH'[f.lab[y * f.w + x]] : '.')).join(''));
// 작은 조각으로 버려지지 않을 만큼 넓은 그림
const wide = (r: string) => [...r].map((c) => c.repeat(8)).join('');

describe('윗몸과 다리 나누기', () => {
  const body = frame([...Array(6).fill('.HH.'), ...Array(10).fill('AAAA'), ...Array(6).fill('PPPP'), ...Array(6).fill('PGPP'), ...Array(6).fill('PPPP'), ...Array(4).fill('B..B')].map(wide));

  it('윗몸에는 바지와 신발이 없다', () => {
    const t = draw(topHalf(body));
    expect(t[10]).toBe(wide('AAAA'));
    expect(t[24]).toBe(wide('.G..'));
    expect(t[36]).toBe(wide('....'));
  });

  it('다리는 손이 지나던 자리가 바지 색으로 메워지고 허리띠 밑까지 이어진다', () => {
    const f = lowHalf(body, [16, 18]);
    const t = draw(f);
    expect(t[2]).toBe(wide('....'));
    expect(t[12].slice(2, 30)).toBe(wide('PPPP').slice(2, 30)); // 허리띠 밑으로 조금 더
    expect(t[24]).toBe(wide('PPPP'));
    expect(f.px[(24 * f.w + 12) * 4]).toBeLessThan(60); // 살빛이 아님
    expect(t[36]).toBe(wide('B..B'));
  });
});

describe('걸으면서 활 쏘기', () => {
  it('엉덩이 자리가 걷는 장면마다 있다', () => {
    for (const c of CLASS_IDS.filter((x) => MOVE_WHILE_CAST.includes(x))) {
      const S = HERO_SHEETS[c]!;
      expect(BOW.pull.length).toBe(S.anims.attack.n);
      for (const d of ['f', 'b'] as const) {
        expect(BOW.hip[d].walk.length).toBe(S.anims.walk.n);
        for (const [x, y] of [BOW.hip[d].aim, ...BOW.hip[d].walk]) {
          expect(Math.abs(x - S.frameW / 2)).toBeLessThan(12);
          expect(S.frameH - S.foot - y).toBeGreaterThan(40);
        }
      }
    }
  });

  it('당길수록 뒤로 젖히고 시위가 팽팽해지며, 놓으면 앞으로 튕겼다가 제자리로', () => {
    let last = 0;
    for (let k = 0; k <= 1; k += 0.1) {
      const q = bowPose(9, k);
      expect(q.arrow).toBe(true);
      expect(q.lean).toBeLessThanOrEqual(last + 1e-9);
      last = q.lean;
    }
    expect(bowPose(9, 1).pull).toBe(1);
    expect(bowPose(0, null).lean).toBeCloseTo(bowPose(9, 1).lean); // 놓는 순간까지 이어짐
    expect(bowPose(BOW.hold + BOW.snap, null).lean).toBeGreaterThan(0);
    expect(bowPose(BOW.hold + 0.02, null).arrow).toBe(false);
    expect(Math.abs(bowPose(0.5, null).lean)).toBeLessThan(0.01);
  });

  it('누르고 있으면 공격 속도와 상관없이 활을 내리지 않는다 (들었다 내렸다 하지 않게)', () => {
    for (const aps of [PACE.base, 1.3, 1.6, PACE.max]) {
      const beat = 1 / aps;
      const gap = beat - Math.min(PACE.pose, beat) - Math.min(BOW.draw, BOW.drawShare * beat);
      expect(gap, String(aps)).toBeLessThan(BOW.keep);
    }
  });

  it('쏘면서 도망쳐도 공격 속도가 최대면 걷는 몹이 따라붙는다 (유저 결정: 쏘는 순간의 걸음은 예전의 절반)', () => {
    const away = (aps: number) => {
      const beat = 1 / aps;
      const pose = Math.min(PACE.pose, beat);
      return (4.6 * (pose * BOW.walk + (beat - pose))) / beat;
    };
    expect(away(PACE.base)).toBeCloseTo(3.3, 1);
    expect(away(PACE.max)).toBeCloseTo(2.0, 1);
  });
});
