import { describe, expect, it } from 'vitest';
import { fullSetLevel, fullSetOf } from '../src/core/enhance';
import { generateItem, type Item } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { sumAffixes } from '../src/core/stats';
import { FULL_SET_SLOTS } from '../src/data/enhance';

const gear = (lv: number[]): Item[] => FULL_SET_SLOTS.map((s, i) => ({ ...generateItem(40, 'normal', new SeededRng(i + 1), s), affixes: [], enhance: lv[i] }));

describe('풀세트 강화', () => {
  it('가장 낮은 부위가 기준: 다 +8 이고 두 개가 +9 면 +8 효과', () => {
    expect(fullSetOf(fullSetLevel(gear([9, 8, 9, 8, 8, 8])))!.from).toBe(8);
    expect(fullSetOf(fullSetLevel(gear([10, 9, 9, 10, 9, 9])))!.from).toBe(9);
    expect(fullSetOf(fullSetLevel(gear([10, 10, 10, 10, 10, 10])))!.from).toBe(10);
  });
  it('하나라도 +7 이거나 빈 부위가 있으면 없다', () => {
    expect(fullSetOf(fullSetLevel(gear([10, 10, 10, 10, 10, 7])))).toBeNull();
    expect(fullSetOf(fullSetLevel(gear([9, 9, 9, 9, 9, 9]).slice(1)))).toBeNull();
  });
  it('능력치: 단계끼리 겹치지 않고 하나만, 부위별 강화 효과와 더해진다', () => {
    const t = (n: number) => sumAffixes(gear(Array(6).fill(n))).totals;
    expect([t(7).finalDmg ?? 0, t(7).finalTaken ?? 0]).toEqual([0, 5.5 * 3]);
    expect([t(8).finalDmg, t(8).finalTaken]).toEqual([3 + 3, 8 * 3 + 3]);
    expect([t(9).finalDmg, t(9).finalTaken]).toEqual([10 + 6, 11 * 3 + 6]);
    expect([t(10).finalDmg, t(10).finalTaken]).toEqual([10 + 10, 15 * 3 + 10]);
  });
});
