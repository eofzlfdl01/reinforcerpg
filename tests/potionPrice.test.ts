// 물약값과 어려움 균열 강화석 (유저 결정 12-31)
import { describe, expect, it } from 'vitest';
import { potionPrice } from '../src/core/economy';
import { DIFFICULTY } from '../src/data/difficulty';

describe('골드 쓸 곳', () => {
  it('물약은 레벨이 오를수록 비싸고, 처음에는 그대로 싸다', () => {
    expect([1, 10, 20, 30, 40, 50].map(potionPrice)).toEqual([25, 25, 80, 390, 1230, 3000]);
    for (let l = 2; l <= 50; l++) expect(potionPrice(l)).toBeGreaterThanOrEqual(potionPrice(l - 1));
  });
  it('강화석은 어려움 균열에서만 절반', () => {
    expect([DIFFICULTY.normal.riftStoneMul, DIFFICULTY.hard.riftStoneMul]).toEqual([1, 0.5]);
  });
});
