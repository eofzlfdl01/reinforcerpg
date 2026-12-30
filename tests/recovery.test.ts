// 회복 옵션과 물약 (유저 결정 12-30): 장신구에서만, 0.5씩 끊어서, 물약은 10개로 버티게

import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { rollMonsterDrops } from '../src/core/drops';
import { affixDef, affixMax, affixText, affixValue, generateItem, rollOf, type Item } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { createEmptySave, normalizeSave, SAVE_VERSION } from '../src/core/save';
import { deriveStats } from '../src/core/stats';
import { SETS } from '../src/data/sets';

const HIT = ['lifeSteal', 'manaSteal'];
const KILL = ['jLifeOnKill', 'jManaOnKill'];
const ALL = [...HIT, ...KILL, 'mLifeSteal'];
const VALUES = {
  rare: { hit: [0.5, 1], kill: [1, 2, 3, 4] },
  set: { hit: [1, 1.5], kill: [2, 3, 4, 5, 6] },
  unique: { hit: [1, 1.5, 2, 2.5], kill: [3, 4, 5, 6, 7, 8] },
};

describe('회복 옵션', () => {
  it('등급마다 정해진 숫자로만, 아이템 레벨과 상관없이 나온다', () => {
    const rng = new SeededRng(11);
    for (const grade of ['rare', 'set', 'unique'] as const) {
      const seen: Record<string, Set<number>> = { hit: new Set(), kill: new Set() };
      for (let i = 0; i < 12000; i++) {
        for (const a of generateItem(i % 2 ? 50 : 1, grade, rng, i % 3 ? 'ring' : 'amulet').affixes) {
          if (HIT.includes(a.id)) seen.hit.add(affixValue(a));
          if (KILL.includes(a.id)) seen.kill.add(affixValue(a));
        }
      }
      const sorted = (s: Set<number>) => [...s].sort((a, b) => a - b);
      expect(sorted(seen.hit), grade).toEqual(VALUES[grade].hit);
      expect(sorted(seen.kill), grade).toEqual(VALUES[grade].kill);
    }
  });

  it('반지·목걸이에서만 나온다 (무기·방어구·세트 장갑에는 없음)', () => {
    const rng = new SeededRng(12);
    for (const slot of ['weapon', 'offhand', 'helm', 'armor', 'pants', 'gloves', 'belt', 'boots'] as const) {
      for (const grade of ['normal', 'rare', 'set', 'unique'] as const) for (let i = 0; i < 400; i++) expect(generateItem(50, grade, rng, slot).affixes.some((a) => ALL.includes(a.id)), slot).toBe(false);
    }
    for (const s of SETS) for (const p of s.pieces) if (p.affixes?.some((id) => ALL.includes(id))) expect(['ring', 'amulet']).toContain(p.slot);
  });

  it('유니크에는 종류마다 20%쯤, 같은 종류는 한 번만', () => {
    const rng = new SeededRng(13);
    const n = 20000;
    for (const [slot, ids] of [['ring', [...HIT, ...KILL]], ['amulet', HIT]] as const) {
      const got: Record<string, number> = {};
      for (let i = 0; i < n; i++) {
        const mine = generateItem(50, 'unique', rng, slot).affixes.map((a) => a.id).filter((id) => ALL.includes(id));
        expect(new Set(mine).size).toBe(mine.length);
        for (const id of mine) got[id] = (got[id] ?? 0) + 1;
      }
      for (const id of ids) {
        expect(got[id] / n, slot + id).toBeGreaterThan(0.17);
        expect(got[id] / n, slot + id).toBeLessThan(0.23);
      }
    }
  });

  it('설명과 최고 값', () => {
    const a = { id: 'lifeSteal', tier: 2, roll: 1.5 };
    expect(affixText(a)).toBe('타격 시 초당 체력 1.5% 회복');
    expect(affixMax({ grade: 'unique', itemLevel: 3 }, a)).toBe(2.5);
    expect(affixMax({ grade: 'rare', itemLevel: 50 }, { ...a, roll: 0.5 })).toBe(1);
  });

  it('셋을 끼면 더해진다', () => {
    const c = createCharacter('t');
    const rng = new SeededRng(3);
    for (const k of ['ring1', 'ring2', 'amulet'] as const) c.equipment[k] = { ...generateItem(50, 'unique', rng, k === 'amulet' ? 'amulet' : 'ring'), affixes: [{ id: 'lifeSteal', tier: 2, roll: 1.5 }] };
    expect(deriveStats(c).hitLifePct).toBeCloseTo(4.5, 6);
  });
});

describe('가지고 있던 아이템', () => {
  const load = (items: Item[], version: number) => {
    const c = createCharacter('t');
    c.inventory.fill(null);
    items.forEach((x, i) => (c.inventory[i] = x));
    return normalizeSave(JSON.parse(JSON.stringify({ ...createEmptySave(), version, characters: [c, null, null] }))).characters[0]!.inventory.slice(0, items.length) as Item[];
  };
  const make = (slot: 'ring' | 'weapon' | 'gloves', grade: 'normal' | 'rare' | 'unique', id: string, luck: number, tier: number): Item => {
    const it = generateItem(50, grade, new SeededRng(5), slot);
    const d = affixDef(id);
    const q = grade === 'unique' ? 1 + 0.3 * (it.quality ?? 0) : 1;
    return { ...it, affixes: [{ id, tier, roll: rollOf(d, 50, d.min + (d.max - d.min) * luck) * q }] };
  };

  it('장신구의 흡수는 같은 운의 새 숫자로 (한 번만)', () => {
    const old = [make('ring', 'unique', 'lifeSteal', 0, 2), make('ring', 'unique', 'lifeSteal', 1, 3), make('ring', 'rare', 'manaSteal', 0, 1), make('ring', 'rare', 'jLifeOnKill', 1, 2)];
    const got = load(old, 13);
    expect(got.map((x) => affixValue(x.affixes[0]))).toEqual([1, 2.5, 0.5, 4]);
    expect(load(got, SAVE_VERSION)).toEqual(got);
  });

  it('무기·장갑의 흡수는 다른 옵션이 된다', () => {
    const got = load([make('weapon', 'rare', 'mLifeSteal', 1, 2), make('weapon', 'normal', 'mLifeSteal', 0.5, 1), make('gloves', 'rare', 'lifeSteal', 0, 2)], 13);
    expect(got.map((x) => x.affixes[0].id)).toEqual(['dmgPct', 'atkPct', 'hpPct']);
    const best = affixDef('dmgPct');
    expect(got[0].affixes[0].roll).toBeCloseTo(rollOf(best, 50, best.max), 5);
    for (const x of got) expect(affixValue(x.affixes[0])).toBeGreaterThan(0);
  });
});

describe('물약', () => {
  it('어려움·균열에서는 거의 안 떨어진다', () => {
    const count = (potionMul?: number) => {
      const rng = new SeededRng(8);
      let n = 0;
      for (let i = 0; i < 20000; i++) n += rollMonsterDrops({ monsterLevel: 50, playerLevel: 50, potionMul }, rng).filter((d) => d.kind === 'potion').length;
      return n / 20000;
    };
    expect(count()).toBeCloseTo(0.05, 2);
    expect(count(0.1)).toBeLessThan(0.008);
  });
});
