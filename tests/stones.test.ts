// 곳마다 주는 것 (유저 결정 2027-01-02): 처음 깨는 장은 다 주고, 보스를 잡은 장은 장비·골드·강화석이 3분의 1.
// 강화석은 균열이 이미 깬 필드보다 많고, 깊은 층일수록 조금 더, 레벨이 많이 높으면 확 준다
import { describe, expect, it } from 'vitest';
import { againDrops, rollMonsterDrops, type DropContext, type DropResult } from '../src/core/drops';
import { bossBonus, intruderBonus, stoneRate } from '../src/core/riftBonus';
import { SeededRng } from '../src/core/rng';
import { ACT_LEVELS, DIFFICULTY, FIELD_AGAIN, type Difficulty } from '../src/data/difficulty';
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
  const ctx: DropContext = { monsterLevel: level, playerLevel: me, rift: true, stoneRateMul: stoneRate(d, RIFT_RULE, floor), potionMul: 0 };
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
  it('어려움 균열 1층 15개쯤, 5층 17 · 10층 20', () => {
    for (const [floor, n] of [[1, 15], [5, 17], [10, 20]]) expect(Math.abs(riftRun('hard', floor, 50) - n), `${floor}층`).toBeLessThan(1);
  });

  it('필드는 처음 깰 때 다 주고 (어려움 37개쯤), 이미 깬 장은 균열 1층보다 적다', () => {
    for (const [act, me] of [[1, 31], [5, 50]]) {
      const lap = fieldLap('hard', act, me, 900);
      expect(Math.abs(lap - 37), `${act}장`).toBeLessThan(2);
      expect(lap * FIELD_AGAIN.mul).toBeLessThan(riftRun('hard', 1, 50));
    }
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

describe('보스를 이미 잡은 장', () => {
  const roll = (again: boolean, rank: 'normal' | 'subboss' | 'boss', times: number) => {
    const rng = new SeededRng(21);
    const n = { gold: 0, item: 0, stone: 0, potion: 0, empty: 0 };
    for (let i = 0; i < times; i++) {
      const rolled = rollMonsterDrops({ monsterLevel: 47, playerLevel: 50, rank, guaranteedRare: rank === 'normal' && i % 40 === 0 }, rng);
      const drops: DropResult[] = again ? againDrops(rolled, rng, rank === 'boss') : rolled;
      for (const d of drops) {
        if (d.kind === 'gold') n.gold += d.amount;
        else if (d.kind === 'item' || d.kind === 'stone' || d.kind === 'potion') n[d.kind]++;
      }
      if (!drops.some((d) => d.kind === 'item')) n.empty++;
    }
    return n;
  };

  it('장비·골드·강화석은 3분의 1, 물약은 그대로 (몹·준보스)', () => {
    for (const [rank, times] of [['normal', 60000], ['subboss', 6000]] as const) {
      const [a, b] = [roll(false, rank, times), roll(true, rank, times)];
      for (const k of ['gold', 'item', 'stone'] as const) expect(b[k] / a[k], `${rank} ${k}`).toBeCloseTo(1 / 3, 1);
      expect(b.potion / a.potion, rank).toBeCloseTo(1, 1);
    }
  });

  it('보스는 빈손이 아니다: 장비가 적어도 하나', () => {
    const [a, b] = [roll(false, 'boss', 3000), roll(true, 'boss', 3000)];
    expect(b.empty).toBe(0);
    expect(b.item / a.item).toBeLessThan(0.4);
  });
});
