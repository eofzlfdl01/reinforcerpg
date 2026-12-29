// 등급 순서 (유저 12-29): 세트와 유니크는 비슷하고, 레어는 그보다 안 좋다
import { describe, expect, it } from 'vitest';
import { affixMax, affixValue, generateItem, type Item } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { createEmptySave, normalizeSave, SAVE_VERSION } from '../src/core/save';
import { createCharacter } from '../src/core/character';
import { GRADE_BASE_MUL, JEWEL_BASE } from '../src/data/items';
import { SETS } from '../src/data/sets';

const load = (items: Item[], version: number): Item[] => {
  const s = createEmptySave();
  s.stash.splice(0, items.length, ...items.map((i) => JSON.parse(JSON.stringify(i)) as Item));
  const c = createCharacter('a', '시험', 'berserker');
  s.characters[0] = c;
  return normalizeSave({ ...JSON.parse(JSON.stringify(s)), version }).stash.slice(0, items.length) as Item[];
};

describe('세트 ≒ 유니크 > 레어', () => {
  it('세트에 붙는 모든 옵션의 최고가 유니크와 같고 레어보다 높다', () => {
    const ids = new Set(SETS.flatMap((s) => s.pieces.flatMap((p) => p.affixes ?? [])));
    for (const id of ids) {
      const top = (grade: 'rare' | 'set' | 'unique') => affixMax({ grade, itemLevel: 50 }, { id, tier: 1, roll: 0.01 })!;
      expect(top('set'), id).toBe(top('unique'));
      expect(top('rare'), id).toBeLessThan(top('set'));
    }
  });

  it('방어력 배율과 장신구 기본 옵션도 같다', () => {
    expect(GRADE_BASE_MUL.set).toBe(GRADE_BASE_MUL.unique);
    for (const d of Object.values(JEWEL_BASE)) {
      expect(d.range.set).toEqual(d.range.unique);
      expect(d.range.rare[1]).toBeLessThan(d.range.set[1]);
    }
  });

  it('새로 나오는 세트는 품질을 갖고, 스탯이 10~18', () => {
    const rng = new SeededRng(5);
    const v: number[] = [];
    for (let i = 0; i < 4000; i++) {
      const it2 = generateItem(50, 'set', rng);
      expect(it2.quality).toBeGreaterThanOrEqual(0);
      v.push(...it2.affixes.filter((a) => ['str', 'dex', 'int', 'vit'].includes(a.id)).map(affixValue));
    }
    expect(Math.min(...v)).toBe(10);
    expect(Math.max(...v)).toBeGreaterThanOrEqual(17);
    expect(Math.max(...v)).toBeLessThanOrEqual(18);
  });

  it('가지고 있던 세트도 한 번만 오르고, 몇 번을 불러와도 같다. 유니크와 레어는 그대로', () => {
    const rng = new SeededRng(9);
    // 예전 세트: 품질 없음, 방어력 1.15배
    const old = (['helm', 'armor', 'gloves'] as const).map((slot) => {
      const it2 = generateItem(50, 'set', rng, slot);
      const mul = 1 + 0.3 * it2.quality!;
      return { ...it2, quality: undefined, defense: Math.round((it2.defense! * 1.15) / 1.3), affixes: it2.affixes.map((a) => ({ ...a, roll: a.roll / mul })) } as Item;
    });
    const ring = { ...generateItem(50, 'set', rng, 'ring'), quality: 1 } as Item;
    ring.implicit = { ...ring.implicit!, value: 13 };
    const others = [generateItem(50, 'unique', rng, 'helm'), generateItem(50, 'rare', rng, 'helm')];
    const all = [...old, ring, ...others];
    const a = load(all, 10);
    expect(load(all, 10)).toEqual(a);
    expect(load(a, SAVE_VERSION)).toEqual(a);
    old.forEach((o, i) => {
      const q = a[i].quality!;
      expect(q).toBeGreaterThanOrEqual(0);
      expect(q).toBeLessThanOrEqual(1);
      expect(a[i].defense).toBe(Math.round((o.defense! * 1.3) / 1.15));
      a[i].affixes.forEach((x, k) => expect(x.roll).toBeCloseTo(o.affixes[k].roll * (1 + 0.3 * q), 6));
    });
    expect(a[3].implicit?.value).toBe(20);
    expect(a[4].affixes).toEqual(others[0].affixes);
    expect(a[5].affixes).toEqual(others[1].affixes);
  });
});
