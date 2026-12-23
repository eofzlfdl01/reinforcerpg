import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { canDestroy, canPayEnhance, enhanceChance, enhanceCost, enhanceMul, tryEnhance, weaponGlowOf } from '../src/core/enhance';
import { generateItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { normalizeSave, SAVE_VERSION } from '../src/core/save';
import { ENHANCE_MAX } from '../src/data/enhance';
import { RIFT } from '../src/data/spawn';

const nine = () => ({ ...generateItem(45, 'rare', new SeededRng(1), 'weapon'), enhance: 9 });
const fixed = (v: number) => ({ next: () => v });

describe('황금 +10', () => {
  it('실패해도 +9 그대로이고, 실패할 때마다 확률이 5%씩 오른다', () => {
    const w = nine();
    expect(canDestroy(w)).toBe(false);
    for (let i = 0; i < 16; i++) {
      expect(enhanceChance(w)).toBeCloseTo(0.2 + i * 0.05);
      expect(tryEnhance(w, fixed(0.9999), false)).toBe('fail');
      expect(w.enhance).toBe(9);
    }
    // 16번 실패하면 100%
    expect(enhanceChance(w)).toBe(1);
    expect(tryEnhance(w, fixed(0.9999), false)).toBe('success');
    expect(w.enhance).toBe(ENHANCE_MAX);
    expect(w.goldFails).toBeUndefined();
    expect(enhanceCost(w)).toBeNull();
  });
  it('황금 강화석이 있어야 하고, +9 까지는 필요 없다', () => {
    const c = createCharacter('x', 'x', 'mage');
    c.stones = 999;
    c.gold = 1e9;
    const w = nine();
    expect(enhanceCost(w)).toMatchObject({ stones: 20, goldStones: 1 });
    expect(canPayEnhance(c, enhanceCost(w)!)).toBe(false);
    c.goldStones = 1;
    expect(canPayEnhance(c, enhanceCost(w)!)).toBe(true);
    expect(enhanceCost({ ...w, enhance: 8 })!.goldStones).toBe(0);
  });
  it('평균 3~4번이면 성공한다', () => {
    const rng = new SeededRng(4);
    let n = 0;
    for (let i = 0; i < 5000; i++) for (const w = nine(); w.enhance < 10; n++) tryEnhance(w, rng, false);
    expect(n / 5000).toBeGreaterThan(3);
    expect(n / 5000).toBeLessThan(4);
  });
  it('세기는 조금만 오르고 빛은 붉은색 → 황금색', () => {
    expect(enhanceMul(10)).toBe(2.25);
    expect(weaponGlowOf(9)!.color).toBe(0xff3050);
    expect(weaponGlowOf(10)!.color).toBe(0xffc030);
  });
  it('쌓인 확률과 황금 강화석은 저장에 남고, 어려움에서만 나온다', () => {
    const c = createCharacter('x', 'x', 'mage');
    c.goldStones = 2;
    c.inventory[0] = { ...nine(), goldFails: 3 };
    const m = normalizeSave(JSON.parse(JSON.stringify({ version: SAVE_VERSION, characters: [c, null, null], stash: [], stashGold: 0, lastSlot: 0 }))).characters[0]!;
    expect(m.goldStones).toBe(2);
    expect(m.inventory[0]!.goldFails).toBe(3);
    expect(Object.keys(RIFT.lordGoldStoneChance)).toEqual(['hard']);
  });
});
