// 강화석: 균열이 필드보다 많고, 어느 층이든 같고, 레벨이 많이 높으면 확 준다 (유저 결정 2027-01-02)
import { describe, expect, it } from 'vitest';
import { rollMonsterDrops, type DropContext } from '../src/core/drops';
import { bossBonus, intruderBonus, stoneRate } from '../src/core/riftBonus';
import { SeededRng } from '../src/core/rng';
import { ACT_LEVELS, DIFFICULTY, type Difficulty } from '../src/data/difficulty';
import { AREAS, type FieldAreaData } from '../src/data/areas';
import { RIFT_INTRUDER } from '../src/data/riftWeek';

const RIFT_RULE = (AREAS.rift as FieldAreaData).rift!;
const N = 150;

const stones = (ctx: DropContext, times: number, rng: SeededRng) => {
  let n = 0;
  for (let i = 0; i < times; i++) for (const d of rollMonsterDrops(ctx, rng)) if (d.kind === 'stone') n += d.count;
  return n;
};

/** 균열 한 판 (몹 660마리 + 보스 + 덤 + 가끔 난입) 평균 */
function riftRun(d: Difficulty, floor: number, me: number): number {
  const rng = new SeededRng(11);
  const level = DIFFICULTY[d].riftLevel;
  const ctx: DropContext = { monsterLevel: level, playerLevel: me, rift: true, stoneRateMul: stoneRate(d, RIFT_RULE), potionMul: 0 };
  return (stones(ctx, 660 * N, rng) + stones({ ...ctx, rank: 'boss' }, N, rng)) / N + bossBonus(d, floor, me, level).stones + RIFT_INTRUDER.chance * intruderBonus(d, floor, me, level).stones;
}

/** 필드 한 바퀴 (보스까지 가며 잡는 몹 + 준보스 셋 + 보스) 평균. 몹 수는 봇이 안 쓰러지고 간 바퀴의 가운데 값 */
function fieldLap(d: Difficulty, act: number, me: number, mobs: number): number {
  const rng = new SeededRng(12);
  const { min, max } = ACT_LEVELS[d][act - 1];
  const ctx: DropContext = { monsterLevel: Math.round((min + max) / 2), playerLevel: me, stoneRateMul: stoneRate(d), potionMul: 0 };
  return (stones(ctx, mobs * N, rng) + stones({ ...ctx, rank: 'subboss', monsterLevel: max + 1 }, 3 * N, rng) + stones({ ...ctx, rank: 'boss', monsterLevel: max + 2 }, N, rng)) / N;
}

describe('강화석이 나오는 곳', () => {
  it('어려움 균열 15개쯤, 어느 층이든 같다', () => {
    expect(Math.abs(riftRun('hard', 1, 50) - 15)).toBeLessThan(1);
    expect(riftRun('hard', 12, 50)).toBe(riftRun('hard', 1, 50));
  });

  it('어려움 필드 한 바퀴는 10개쯤이라 균열보다 적고, 일반 필드는 그대로', () => {
    for (const [act, me] of [[1, 31], [5, 50]]) expect(Math.abs(fieldLap('hard', act, me, 900) - 10), `${act}장`).toBeLessThan(1);
    expect(DIFFICULTY.normal.fieldStoneMul).toBe(1);
    expect(fieldLap('normal', 5, 27, 680)).toBeGreaterThan(28);
  });

  it('50레벨이 일반 균열을 돌면 얼마 안 나온다: 보스 덤도 레벨 차이만큼', () => {
    expect(riftRun('normal', 0, 50)).toBeLessThan(6);
    expect(riftRun('normal', 0, 32)).toBeGreaterThan(30); // 알맞은 레벨은 그대로
    const [low, high] = [bossBonus('normal', 0, 32, 30), bossBonus('normal', 0, 50, 30)];
    expect([low.uniques, low.stones]).toEqual([2, 10]);
    expect([high.uniques, high.stones]).toEqual([0.2, 1]);
  });

  it('깊은 층일수록 느는 것은 유니크·세트·황금 강화석·보호 주문서', () => {
    const [a, b] = [bossBonus('hard', 1, 50, 50), bossBonus('hard', 11, 50, 50)];
    for (const k of ['uniques', 'sets', 'goldStones'] as const) expect(b[k] / a[k], k).toBeCloseTo(2);
    expect(intruderBonus('hard', 11, 50, 50).protect / intruderBonus('hard', 1, 50, 50).protect).toBeCloseTo(2);
  });
});
