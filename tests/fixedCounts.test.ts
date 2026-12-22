import { describe, expect, it } from 'vitest';
import { affixDef, affixText, affixValue, generateItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { createCharacter } from '../src/core/character';
import { deriveStats } from '../src/core/stats';
import { AFFIXES, FIXED_COUNT_AFFIXES } from '../src/data/affixes';

describe('스킬 개수 옵션: 단계 없이 고정', () => {
  it('단계와 상관없이 같은 값이고, 두 부위면 최대, 세 부위도 최대에서 멈춘다', () => {
    const rng = new SeededRng(1);
    for (const [id, f] of Object.entries(FIXED_COUNT_AFFIXES)) {
      const d = affixDef(id);
      for (const tier of [1, 2, 3]) expect(affixValue({ id, roll: d.max, tier })).toBe(f.each);
      expect(affixText({ id, roll: d.min, tier: 3 })).toContain(`+${f.each}`);
      expect(f.each * 2).toBe(f.cap);
      const total = (n: number) => {
        const c = createCharacter('x', 'x', 'mage');
        const slots = ['ring1', 'ring2', 'amulet'] as const;
        for (let i = 0; i < n; i++) c.equipment[slots[i]] = { ...generateItem(1, 'normal', rng, i < 2 ? 'ring' : 'amulet'), affixes: [{ id, roll: d.max, tier: 3 }] };
        return (deriveStats(c).skillMods as Record<string, Record<string, number>>)[d.skill!][d.param!];
      };
      expect([total(1), total(2), total(3)]).toEqual([f.each, f.cap, f.cap]);
    }
  });

  it('지진 개수 옵션은 한 종류만 새로 붙고, 두 종류를 섞어도 +6까지', () => {
    expect(AFFIXES.filter((d) => d.skill === 'earthquake' && d.param === 'count' && !d.legacy).length).toBe(1);
    const rng = new SeededRng(2);
    const c = createCharacter('x', 'x', 'berserker');
    c.equipment.ring1 = { ...generateItem(1, 'normal', rng, 'ring'), affixes: [{ id: 'quakeCount', roll: 1, tier: 1 }] };
    c.equipment.ring2 = { ...generateItem(1, 'normal', rng, 'ring'), affixes: [{ id: 'vQuakeMore', roll: 3, tier: 3 }] };
    c.equipment.amulet = { ...generateItem(1, 'normal', rng, 'amulet'), affixes: [{ id: 'vQuakeMore', roll: 3, tier: 3 }] };
    expect(deriveStats(c).skillMods.earthquake!.count).toBe(6);
  });
});
