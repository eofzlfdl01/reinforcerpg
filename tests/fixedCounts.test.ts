import { describe, expect, it } from 'vitest';
import { affixDef, affixText, affixValue, generateItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { createCharacter } from '../src/core/character';
import { deriveStats } from '../src/core/stats';
import { skillValues } from '../src/core/skillcalc';
import { AFFIXES, FIXED_COUNT_AFFIXES } from '../src/data/affixes';

describe('스킬 개수 옵션: 단계 없이 고정', () => {
  it('단계와 상관없이 같은 값이고, 두 부위면 최대, 세 부위도 최대에서 멈춘다', () => {
    const rng = new SeededRng(1);
    for (const [id, f] of Object.entries(FIXED_COUNT_AFFIXES)) {
      const d = affixDef(id);
      for (const tier of [1, 2, 3]) expect(affixValue({ id, roll: d.max, tier })).toBe(f.each);
      expect(affixText({ id, roll: d.min, tier: 3 })).toContain(`+${f.each}`);
      if (id !== 'vGolemMore') expect(f.each * 2).toBe(f.cap); // 골렘은 하나면 끝
      const total = (n: number) => {
        const c = createCharacter('x', 'x', 'mage');
        const slots = ['ring1', 'ring2', 'amulet'] as const;
        for (let i = 0; i < n; i++) c.equipment[slots[i]] = { ...generateItem(1, 'normal', rng, i < 2 ? 'ring' : 'amulet'), affixes: [{ id, roll: d.max, tier: 3 }] };
        return (deriveStats(c).skillMods as Record<string, Record<string, number>>)[d.skill!][d.param!];
      };
      expect([total(1), total(2), total(3)]).toEqual([f.each, f.cap, f.cap]);
    }
  });

  it('강령술사 최대 군단: 해골 10 · 해골 마법사 7 · 골렘 2', () => {
    const n = (id: 'raiseSkeleton' | 'skeletonMage' | 'boneGolem', a: string) => skillValues(id, 10, { [id]: { count: FIXED_COUNT_AFFIXES[a].cap } }).p.count;
    expect([n('raiseSkeleton', 'vSkelMore'), n('skeletonMage', 'vMageMore'), n('boneGolem', 'vGolemMore')].map(Math.round)).toEqual([10, 7, 2]);
  });

  it('지진 여진 옵션은 한 종류만 새로 붙고, 두 종류를 섞어도 +2까지', () => {
    expect(AFFIXES.filter((d) => d.skill === 'earthquake' && d.param === 'aftershock' && !d.legacy).length).toBe(1);
    const rng = new SeededRng(2);
    const c = createCharacter('x', 'x', 'berserker');
    c.equipment.ring1 = { ...generateItem(1, 'normal', rng, 'ring'), affixes: [{ id: 'quakeCount', roll: 1, tier: 1 }] };
    c.equipment.ring2 = { ...generateItem(1, 'normal', rng, 'ring'), affixes: [{ id: 'vQuakeMore', roll: 3, tier: 3 }] };
    c.equipment.amulet = { ...generateItem(1, 'normal', rng, 'amulet'), affixes: [{ id: 'vQuakeMore', roll: 3, tier: 3 }] };
    expect(deriveStats(c).skillMods.earthquake!.aftershock).toBe(2);
  });
});
