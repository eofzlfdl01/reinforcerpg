import { describe, expect, it } from 'vitest';
import { createCharacter, type Character } from '../src/core/character';
import { summaryLines } from '../src/core/compare';
import { makeBaseItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { deriveStats, spellPower } from '../src/core/stats';
import { CLASS_IDS, type ClassId } from '../src/data/classes';

// 유저 결정 2027-01-02: 수호기사는 방어력도 피해가 된다 (보통 장비의 세기는 전과 같게)
const rng = new SeededRng(5);
const make = (cls: ClassId, edit?: (c: Character) => void) => {
  const c = createCharacter('a', 'a', cls);
  c.level = 50;
  edit?.(c);
  return c;
};
const shield = (enhance: number) => ({ ...makeBaseItem('shield5', rng), defense: 130, enhance });
const hit = (c: Character) => {
  const s = deriveStats(c);
  return (s.weaponMin + s.weaponMax) / 2 + s.atkFlat;
};

describe('수호기사는 방어력도 피해가 된다', () => {
  it('방패를 들면 더 아프게, 방패를 강화하면 더', () => {
    const at = (e: number | null) => hit(make('paladin', (c) => { c.equipment.offhand = e === null ? null : shield(e); }));
    expect(at(0)).toBeGreaterThan(at(null));
    expect(at(8)).toBeGreaterThan(at(0));
  });

  it('다른 직업은 방어력이 올라도 그대로', () => {
    for (const cls of CLASS_IDS.filter((x) => x !== 'paladin')) {
      expect(hit(make(cls, (c) => { c.equipment.offhand = shield(8); })), cls).toBe(hit(make(cls)));
      expect(deriveStats(make(cls)).defHitPct).toBe(0);
    }
  });

  it('심판 스킬(힘과 지능 중 높은 쪽)에도 똑같이 들어간다', () => {
    const s = deriveStats(make('paladin', (c) => { c.equipment.offhand = shield(8); }));
    expect(spellPower(s, 'divineWrath').flat).toBeCloseTo(s.atkFlat);
    expect(s.magFlat).toBeCloseTo(s.defense * 0.02 + 1);
  });

  it('갑옷이 없는 새 캐릭터도 거의 그대로 (철퇴 8 → 7.5 위), 능력치 창에 얼마나 늘었는지 보인다', () => {
    const c = createCharacter('a', 'a', 'paladin');
    expect(hit(c)).toBeGreaterThan(7.5);
    expect(hit(c)).toBeLessThan(8.1);
    expect(summaryLines(deriveStats(c)).some((l) => l.label === '방어력으로 늘어난 피해')).toBe(true);
    expect(summaryLines(deriveStats(createCharacter('b', 'b', 'archer'))).some((l) => l.label === '방어력으로 늘어난 피해')).toBe(false);
  });
});
