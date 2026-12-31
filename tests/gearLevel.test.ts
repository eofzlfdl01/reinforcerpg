// 장비는 5레벨마다, 40부터 레벨은 천천히 (유저 결정 12-31)
import { describe, expect, it } from 'vitest';
import { expToNext } from '../src/core/character';
import { dropLevel, gearStep, wearLevel } from '../src/core/gearLevel';
import { generateShopStock, gamble } from '../src/core/economy';
import { generateItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { ACT_LEVELS, DIFFICULTY } from '../src/data/difficulty';
import { JEWEL_SLOTS } from '../src/data/items';

/** 그 몹이 떨어뜨리는 장비의 요구 레벨 */
const req = (mob: number, me: number, rift = false) =>
  generateItem(dropLevel(mob, me, rift), 'rare', new SeededRng(1), 'weapon').reqLevel;

describe('장비 레벨은 5 단위', () => {
  it('장마다 한 단계씩, 어려움은 30부터 45까지', () => {
    const steps = (d: 'normal' | 'hard', me: number) => ACT_LEVELS[d].map((a) => [...new Set([req(a.min, me), req(a.max, me)])]);
    expect(steps('normal', 20)).toEqual([[1, 5], [5, 10], [10, 15], [15, 20], [25]]);
    expect(steps('hard', 40)).toEqual([[30], [30, 35], [35, 40], [40], [45]]);
    expect(req(DIFFICULTY.normal.riftLevel, 28, true)).toBe(30);
  });

  it('어려움 균열은 내 레벨에 맞는 단계, 50 장비는 50 레벨부터', () => {
    expect([36, 40, 44, 45, 49, 50].map((me) => req(50, me, true))).toEqual([35, 40, 40, 45, 45, 50]);
    // 어려움 5장 보스(51)도 50 전에는 45
    expect([42, 49, 50].map((me) => req(51, me))).toEqual([45, 45, 50]);
  });

  it('단계가 오를 때마다 무기가 세지고, 50 장비는 전과 똑같다', () => {
    const avg = (lv: number | ReturnType<typeof dropLevel>) => {
      let s = 0;
      for (let i = 1; i <= 300; i++) {
        const w = generateItem(lv, 'rare', new SeededRng(i), 'weapon', 'mage');
        s += w.damage!.min + w.damage!.max;
      }
      return s / 600;
    };
    const p = [5, 10, 15, 20, 25, 30, 35, 40, 45].map((m) => avg(dropLevel(m, 40)));
    p.push(avg(dropLevel(50, 50, true)));
    for (let i = 1; i < p.length; i++) expect(p[i]).toBeGreaterThan(p[i - 1] * 1.05);
    expect(p[p.length - 1]).toBe(avg(50));
  });

  it('장신구는 전처럼 요구 레벨이 없고 몹 레벨 그대로 나온다', () => {
    for (const slot of JEWEL_SLOTS) {
      const it2 = generateItem(dropLevel(50, 42, true), 'unique', new SeededRng(3), slot);
      expect([it2.reqLevel, it2.itemLevel]).toEqual([1, 50]);
    }
  });

  it('상점과 운명의 상자 물건은 바로 낄 수 있다', () => {
    for (let lv = 1; lv <= 50; lv++) {
      const rng = new SeededRng(lv);
      for (const it2 of [...generateShopStock('weapon', lv, rng), ...generateShopStock('armor', lv, rng), gamble('weapon', lv, rng)]) {
        expect(it2.reqLevel).toBeLessThanOrEqual(lv);
      }
      expect(gearStep(wearLevel(lv, lv).gear)).toBe(gearStep(lv));
    }
  });
});

describe('레벨업', () => {
  it('40 전은 그대로, 40부터 점점 느려진다', () => {
    const base = (l: number) => Math.round(60 * l ** 1.86);
    expect(expToNext(39)).toBe(base(39));
    expect(expToNext(40) / base(40)).toBeCloseTo(1.3, 3);
    expect(expToNext(49) / base(49)).toBeCloseTo(5.8, 2);
  });
});
