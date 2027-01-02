// 등급 순서 (유저 12-30): 레어 < 세트 < 유니크. 레어 Ⅰ·Ⅱ, 세트 Ⅱ, 유니크 Ⅱ·Ⅲ
import { describe, expect, it } from 'vitest';
import { affixDef, affixMax, affixValue, generateItem, rollOf, type Item } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { createEmptySave, normalizeSave, SAVE_VERSION } from '../src/core/save';
import { createCharacter } from '../src/core/character';
import { POTION_AFFIXES, RANGES_V11 } from '../src/data/affixes';
import { GRADE_BASE_MUL, JEWEL_BASE } from '../src/data/items';
import { ANY_POTION, SETS } from '../src/data/sets';

const load = (items: Item[], version: number): Item[] => {
  const s = createEmptySave();
  s.stash.splice(0, items.length, ...items.map((i) => JSON.parse(JSON.stringify(i)) as Item));
  const c = createCharacter('a', '시험', 'berserker');
  s.characters[0] = c;
  return normalizeSave({ ...JSON.parse(JSON.stringify(s)), version }).stash.slice(0, items.length) as Item[];
};

describe('레어 < 세트 < 유니크', () => {
  it('세트에 붙는 모든 옵션의 최고가 레어보다 높고 유니크보다 낮다', () => {
    const ids = new Set(SETS.flatMap((s) => s.pieces.flatMap((p) => (p.affixes ?? []).flatMap((id) => (id === ANY_POTION ? POTION_AFFIXES : [id])))));
    for (const id of ids) {
      const top = (grade: 'rare' | 'set' | 'unique') => affixMax({ grade, itemLevel: 50 }, { id, tier: 1, roll: 0.01 })!;
      expect(top('rare'), id).toBeLessThan(top('set'));
      expect(top('set'), id).toBeLessThan(top('unique'));
    }
  });

  it('단계: 레어 Ⅰ·Ⅱ, 세트 Ⅱ, 유니크 Ⅱ·Ⅲ', () => {
    const rng = new SeededRng(3);
    const seen: Record<string, Set<number>> = { rare: new Set(), set: new Set(), unique: new Set() };
    for (const g of ['rare', 'set', 'unique'] as const) for (let i = 0; i < 1500; i++) for (const a of generateItem(30, g, rng).affixes) if (affixDef(a.id).stat !== 'skillLevel') seen[g].add(a.tier);
    expect([...seen.rare].sort()).toEqual([1, 2]);
    expect([...seen.set]).toEqual([2]);
    expect([...seen.unique].sort()).toEqual([2, 3]);
  });

  it('방어력 배율과 장신구 기본 옵션도 가운데', () => {
    expect(GRADE_BASE_MUL.set).toBeGreaterThan(GRADE_BASE_MUL.rare);
    expect(GRADE_BASE_MUL.set).toBeLessThan(GRADE_BASE_MUL.unique);
    for (const d of Object.values(JEWEL_BASE)) {
      expect(d.range.rare[1]).toBeLessThan(d.range.set[1]);
      expect(d.range.set[1]).toBeLessThan(d.range.unique[1]);
    }
  });

  it('50레벨 스탯: 레어 6~12, 세트 9~16, 유니크 9~20', () => {
    const rng = new SeededRng(5);
    for (const [g, lo, hi] of [['rare', 6, 12], ['set', 9, 16], ['unique', 9, 20]] as const) {
      const v: number[] = [];
      for (let i = 0; i < 4000; i++) v.push(...generateItem(50, g, rng).affixes.filter((a) => ['str', 'dex', 'int', 'vit'].includes(a.id)).map(affixValue));
      expect(Math.min(...v), g).toBe(lo);
      expect(Math.max(...v), g).toBeGreaterThanOrEqual(hi - 1);
      expect(Math.max(...v), g).toBeLessThanOrEqual(hi);
    }
  });

  // 저장 버전 11에서 나올 수 있던 굴림 (예전 범위, 운 0 또는 1)
  const v11 = (id: string, lv: number, luck: number): number => {
    const o = RANGES_V11[id];
    const m = o.perLevel > 0 ? 0.25 + 0.75 * Math.min(1, lv / 45) : 1;
    return ((o.min + (o.max - o.min) * luck) * m + o.perLevel * lv) * o.mul;
  };
  it('가지고 있던 아이템도 한 번만 새 규칙으로: 운은 그대로, 단계는 등급에 맞게', () => {
    const base = { unique: generateItem(30, 'unique', new SeededRng(1), 'helm'), set: generateItem(30, 'set', new SeededRng(1), 'helm'), rare: generateItem(30, 'rare', new SeededRng(1), 'helm') };
    // 정해진 숫자로만 나오는 회복 옵션은 tests/recovery.test.ts
    for (const id of Object.keys(RANGES_V11).filter((k) => !affixDef(k).steps)) for (const luck of [0, 1]) {
      const d = affixDef(id);
      const mk = (g: 'rare' | 'set' | 'unique', tier: number): Item => ({ ...base[g], quality: g === 'rare' ? undefined : 1, defense: 20, affixes: [{ id, tier, roll: v11(id, 30, luck) * (g === 'rare' ? 1 : 1.3) }] }) as Item;
      const list = [mk('unique', 1), mk('unique', 3), mk('set', 3), mk('rare', 3), mk('rare', 1)];
      const a = load(list, 11);
      expect(a.map((x) => x.affixes[0].tier), id).toEqual([2, 3, 2, 2, 1]);
      a.forEach((x, k) => expect(x.affixes[0].roll, id).toBeCloseTo(rollOf(d, 30, luck ? d.max : d.min) * (k < 3 ? 1.3 : 1), 6));
      expect(a.map((x) => x.defense)).toEqual([20, 20, 18, 20, 20]);
      expect(load(a, SAVE_VERSION)).toEqual(a);
    }
  });

  it('+2 스킬 레벨(Ⅱ)과 +1(Ⅰ)은 그대로', () => {
    const it2 = generateItem(50, 'unique', new SeededRng(1), 'helm');
    const affixes = [{ id: 'skillLevel', tier: 1, roll: 1, skill: 'whirlwind' as const }];
    expect(load([{ ...it2, affixes }], 11)[0].affixes[0].tier).toBe(1);
  });

  it('버전 10의 세트: 품질이 생기고, 몇 번을 불러와도 같다. 방어력은 그때도 가운데라 그대로', () => {
    const rng = new SeededRng(9);
    const old = (['helm', 'armor', 'gloves'] as const).map((slot) => ({ ...generateItem(50, 'set', rng, slot), quality: undefined }) as Item);
    const ring = { ...generateItem(50, 'set', rng, 'ring'), quality: 1 } as Item;
    ring.implicit = { ...ring.implicit!, value: 13 };
    const a = load([...old, ring], 10);
    expect(load([...old, ring], 10)).toEqual(a);
    expect(load(a, SAVE_VERSION)).toEqual(a);
    old.forEach((o, i) => {
      expect(a[i].quality).toBeGreaterThanOrEqual(0);
      expect(a[i].quality).toBeLessThanOrEqual(1);
      expect(a[i].defense).toBe(o.defense);
    });
    expect(a[3].implicit?.value).toBe(25);
  });
});
