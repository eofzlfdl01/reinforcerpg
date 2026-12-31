import { describe, expect, it } from 'vitest';
import { compareEquip } from '../src/core/compare';
import { canEquip, createCharacter } from '../src/core/character';
import { affixDef, generateItem, jewelQuality, jewelRange, makeBaseItem, type Item } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { createEmptySave, normalizeSave } from '../src/core/save';
import { sealSave } from '../src/core/saveSeal';
import { deriveStats } from '../src/core/stats';
import { AFFIXES } from '../src/data/affixes';
import { JEWEL_BASE, OLD_JEWEL_BASE } from '../src/data/items';
import { ANY_POTION, SETS } from '../src/data/sets';

const JEWELS = ['belt', 'amulet', 'ring'] as const;
const reload = (items: Item[]): (Item | null)[] => {
  const c = createCharacter('a');
  c.inventory.fill(null);
  items.forEach((it, i) => (c.inventory[i] = it));
  return normalizeSave(JSON.parse(JSON.stringify(sealSave({ ...createEmptySave(), characters: [c, null, null] })))).characters[0]!.inventory;
};

describe('장신구 기본 옵션 (12-29)', () => {
  it('등급이 범위를, 품질이 값을 정한다. 레벨과는 상관없고 최고는 유니크에서만', () => {
    const rng = new SeededRng(4);
    for (const slot of JEWELS) {
      const top: Record<string, number> = {};
      for (const grade of ['normal', 'rare', 'set', 'unique'] as const) {
        const [lo, hi] = JEWEL_BASE[slot].range[grade];
        for (const lv of [1, 50]) {
          const vals = Array.from({ length: 1500 }, () => generateItem(lv, grade, rng, slot));
          // 하나씩 expect 하면 느려서 (올리는 서버에서 5초를 넘김) 한 번에
          const odd = vals.find(({ implicit: m, quality: q }) => m!.stat !== JEWEL_BASE[slot].stat || m!.value !== Math.round(lo + (hi - lo) * q!) || !m!.text.includes(`+${m!.value}%`));
          expect(odd, `${slot} ${grade}`).toBeUndefined();
          const nums = vals.map((it) => it.implicit!.value);
          expect(Math.min(...nums)).toBe(lo);
          expect(Math.max(...nums)).toBeGreaterThanOrEqual(hi - Math.ceil((hi - lo) * 0.05));
          // 높은 값일수록 드물다: 절반은 아래쪽 1/4 근처
          const mid = [...nums].sort((a, b) => a - b)[750];
          expect(mid).toBeLessThanOrEqual(lo + (hi - lo) * 0.35);
          top[grade] = hi;
        }
      }
      expect(top.unique).toBeGreaterThan(top.rare);
    }
    expect(JEWEL_BASE.amulet.range.unique[1]).toBe(50);
    expect(JEWEL_BASE.belt.range.unique).toEqual([10, 30]);
  });

  it('보이는 품질은 장신구에만: 최하 0%, 최고 100% (12-31)', () => {
    const rng = new SeededRng(5);
    for (const slot of JEWELS) {
      const it = generateItem(50, 'unique', rng, slot);
      const [lo, hi] = JEWEL_BASE[slot].range.unique;
      const at = (value: number) => jewelQuality({ ...it, implicit: { ...it.implicit!, value } });
      expect([at(lo), at((lo + hi) / 2), at(hi)]).toEqual([0, 0.5, 1]);
    }
    for (const slot of ['weapon', 'offhand', 'gloves', 'armor'] as const) for (const g of ['rare', 'set', 'unique'] as const) expect(jewelQuality(generateItem(50, g, rng, slot))).toBeNull();
  });

  it('저장하고 다시 불러와도 굴린 값이 그대로, 손댄 값은 범위 안으로', () => {
    const rng = new SeededRng(9);
    const items = JEWELS.flatMap((s) => (['normal', 'rare', 'set', 'unique'] as const).map((g) => generateItem(20, g, rng, s)));
    items.push(makeBaseItem('belt1', rng));
    reload(items).slice(0, items.length).forEach((it, i) => {
      expect(it!.implicit).toEqual(items[i].implicit);
      expect(it!.quality).toBeCloseTo(items[i].quality!, 8);
    });
    const bad = generateItem(20, 'unique', rng, 'amulet');
    bad.implicit!.value = 9000;
    expect(reload([bad])[0]!.implicit!.value).toBe(50);
  });

  it('장신구는 요구 레벨이 없다: 50레벨짜리도 1레벨이 끼고, 예전 것도 풀린다. 다른 장비는 그대로 있다', () => {
    const c = createCharacter('a');
    const rng = new SeededRng(3);
    for (const slot of JEWELS) for (const g of ['normal', 'rare', 'set', 'unique'] as const) {
      const it = generateItem(50, g, rng, slot);
      expect(canEquip(c, it, deriveStats(c)).ok).toBe(true);
      expect(reload([{ ...it, reqLevel: 44 }])[0]!.reqLevel).toBe(1);
    }
    const helm = generateItem(50, 'rare', rng, 'helm');
    expect(helm.reqLevel).toBeGreaterThanOrEqual(40);
    expect(reload([helm])[0]!.reqLevel).toBe(helm.reqLevel);
  });

  it('예전에 얻은 장신구는 예전 기본 옵션 그대로', () => {
    for (const slot of JEWELS) for (let tier = 1; tier <= 5; tier++) {
      const old = { ...makeBaseItem(`${slot}${tier}`, new SeededRng(1)), quality: undefined };
      const o = OLD_JEWEL_BASE[slot];
      old.implicit = { stat: o.stat, value: o.values[tier - 1], text: o.text.replace('{v}', String(o.values[tier - 1])) };
      const it = reload([old])[0]!;
      expect(it.implicit).toEqual(old.implicit);
      expect(jewelRange(it)).toBeNull();
    }
  });

  it('반지는 피해, 목걸이는 보스·정예 피해, 허리띠는 저항으로 들어간다', () => {
    const c = createCharacter('a');
    const rng = new SeededRng(2);
    const a = deriveStats(c);
    const bare = (s: 'belt' | 'amulet' | 'ring'): Item => ({ ...generateItem(1, 'unique', rng, s), affixes: [] });
    const belt = bare('belt');
    expect(compareEquip(c, belt)).toEqual([{ label: '모든 저항', before: 0, after: belt.implicit!.value, decimals: 0, suffix: '%' }]);
    const cold = { ...belt, implicit: undefined, affixes: [{ id: 'resCold', tier: 1, roll: 7 }] };
    expect(compareEquip(c, cold).map((d) => [d.label, d.after])).toEqual([['냉기 저항', 7]]);
    c.equipment.belt = belt;
    c.equipment.amulet = bare('amulet');
    c.equipment.ring1 = bare('ring');
    c.equipment.ring2 = bare('ring');
    const b = deriveStats(c);
    expect(b.resist.fire - a.resist.fire).toBe(c.equipment.belt.implicit!.value);
    expect(b.bossDmgPct).toBe(c.equipment.amulet.implicit!.value);
    expect(a.bossDmgPct).toBe(0);
    for (const k of ['physOptionPct', 'magOptionPct'] as const) expect(b[k] - a[k]).toBe(c.equipment.ring1.implicit!.value + c.equipment.ring2.implicit!.value);
  });
});

describe('추가 옵션 (12-29)', () => {
  it('받는 피해 감소와 이동 속도는 새 장비에 안 붙는다 (예전 것은 효과 유지)', () => {
    const gone = ['dmgReduce', 'moveSpd'];
    expect(AFFIXES.filter((d) => gone.includes(d.stat)).every((d) => d.legacy)).toBe(true);
    const rng = new SeededRng(6);
    for (let i = 0; i < 3000; i++) {
      const it = generateItem(45, (['rare', 'unique', 'set'] as const)[i % 3], rng);
      for (const a of it.affixes) expect(gone).not.toContain(affixDef(a.id).stat);
    }
  });

  it('세트는 모든 조각이 서로 다른 옵션 3개, 스킬 옵션은 없다', () => {
    for (const s of SETS) for (const p of s.pieces) {
      expect(new Set(p.affixes).size).toBe(3);
      for (const id of p.affixes!) if (id !== ANY_POTION) expect(affixDef(id).pool).not.toBe('unique');
    }
  });
});
