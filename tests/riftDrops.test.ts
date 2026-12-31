// 어려움 균열 드랍 (유저 12-31): 노말·레어 무기와 방어구만 절반, 장신구·세트·유니크는 그대로
import { describe, expect, it } from 'vitest';
import { rollMonsterDrops, type DropContext } from '../src/core/drops';
import { SeededRng } from '../src/core/rng';
import { DIFFICULTY } from '../src/data/difficulty';
import { DROPS } from '../src/data/drops';
import { JEWEL_SLOTS } from '../src/data/items';
import { RIFT } from '../src/data/spawn';

const count = (plainGearMul: number, rank: DropContext['rank'], n: number): Record<string, number> => {
  const rng = new SeededRng(31);
  const t: Record<string, number> = { plainGear: 0, plainJewel: 0, high: 0, gold: 0 };
  for (let i = 0; i < n; i++) {
    for (const d of rollMonsterDrops({ monsterLevel: 50, playerLevel: 50, rank, itemRateMul: 2, rareMul: 1.6, uniqueMul: 1.1, plainGearMul, guaranteedRare: i % 60 === 0 }, rng)) {
      if (d.kind === 'gold') t.gold++;
      if (d.kind !== 'item') continue;
      const plain = d.item.grade === 'normal' || d.item.grade === 'rare';
      t[!plain ? 'high' : JEWEL_SLOTS.includes(d.item.slot) ? 'plainJewel' : 'plainGear']++;
    }
  }
  return t;
};

describe('어려움 균열은 노말·레어 무기와 방어구만 절반', () => {
  it('난이도 표: 어려움 균열만 절반', () => {
    expect(DIFFICULTY.hard.riftPlainGearMul).toBe(0.5);
    expect(DIFFICULTY.normal.riftPlainGearMul).toBe(1);
  });

  it('무기·방어구만 줄고 장신구·세트·유니크·골드는 그대로', () => {
    for (const [rank, n] of [['normal', 24000], ['boss', 700]] as const) {
      const all = count(1, rank, n);
      const half = count(DIFFICULTY.hard.riftPlainGearMul, rank, n);
      expect(half.plainGear / all.plainGear, rank).toBeGreaterThan(0.45);
      expect(half.plainGear / all.plainGear, rank).toBeLessThan(0.55);
      for (const k of ['plainJewel', 'high', 'gold']) {
        expect(half[k] / all[k], `${rank} ${k}`).toBeGreaterThan(0.75);
        expect(half[k] / all[k], `${rank} ${k}`).toBeLessThan(1.3);
      }
    }
  });

  it('세트는 유니크보다 덜 나온다', () => {
    expect(DROPS.gradeWeights.set).toBeLessThan(DROPS.gradeWeights.unique);
    // 균열 보스의 덤 세트는 황금 강화석만큼 (유저 결정)
    expect(RIFT.bossSetChance).toBe(RIFT.bossGoldStoneChance.hard);
  });
});
