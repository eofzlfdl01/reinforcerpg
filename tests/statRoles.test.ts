import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { summaryLines } from '../src/core/compare';
import { generateItem, itemRequirement, makeBaseItem, type Item } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { createEmptySave, normalizeSave, SAVE_VERSION } from '../src/core/save';
import { deriveStats } from '../src/core/stats';
import { CLASS_IDS, PACE } from '../src/data/classes';
import { SETS } from '../src/data/sets';
import { SKILL_BALANCE } from '../src/data/skills';

// 유저 결정 12-30: 물리 공격 = 힘, 마법 공격 = 지능, 공속·이속 = 민첩, 체력·방어 = 활력. 활도 힘
describe('스탯이 하는 일', () => {
  const at = (cls: (typeof CLASS_IDS)[number], add: Partial<Record<'str' | 'dex' | 'int' | 'vit', number>>) => {
    const c = createCharacter('t', '시험', cls);
    for (const [k, v] of Object.entries(add)) c.stats[k as 'str'] += v;
    return deriveStats(c);
  };

  it('다섯 직업 모두 스탯마다 정해진 것만 오른다', () => {
    for (const cls of CLASS_IDS) {
      const b = at(cls, {});
      const [s, d, i, v] = [at(cls, { str: 50 }), at(cls, { dex: 50 }), at(cls, { int: 50 }), at(cls, { vit: 50 })];
      expect(s.physStatPct - b.physStatPct).toBe(50);
      expect(i.magStatPct - b.magStatPct).toBe(50);
      expect(d.atkSpdPct - b.atkSpdPct).toBeCloseTo(25, 5); // 민첩 1 = 0.5% (유저 결정 2027-01-02)
      expect(d.moveSpeed / b.moveSpeed).toBeCloseTo((1 + (15 + 50) / 1000) / (1 + 15 / 1000), 5);
      expect(v.defense - b.defense).toBe(50);
      expect(v.maxHp).toBeGreaterThan(b.maxHp);
      expect([d.defense, d.physStatPct, d.magStatPct]).toEqual([b.defense, b.physStatPct, b.magStatPct]);
      expect([s.atkSpdPct, s.defense]).toEqual([b.atkSpdPct, b.defense]);
    }
  });

  it('활과 화살통은 힘으로 들고, 궁수 세트에도 힘이 붙는다', () => {
    const rng = new SeededRng(1);
    for (const id of ['bow5', 'quiver5']) expect(itemRequirement(makeBaseItem(id, rng))?.stat).toBe('str');
    expect(JSON.stringify(SETS.find((s) => s.id === 'hunter'))).not.toContain('"dex"');
  });

  it('공격 속도가 끝까지 차면 최대라고 보인다', () => {
    const line = (dex: number) => summaryLines(at('archer', { dex })).find((l) => l.label === '공격 속도')!;
    expect(line(0).suffix).toBe('%');
    expect(line(400)).toMatchObject({ value: (PACE.max / PACE.base - 1) * 100, suffix: '% (최대)' });
  });

  it('블리자드는 한 번에 한 장만', () => {
    expect(SKILL_BALANCE.limits.zoneMax.blizzard).toBe(1);
  });
});

describe('저장 14: 궁수의 민첩 → 힘', () => {
  const withStat = (id: string, slot: 'helm' | 'ring', n = 0): Item => {
    const it = generateItem(50, 'rare', new SeededRng(7 + n), slot);
    it.affixes = [{ id, tier: 1, roll: 12 }, { id: 'hpPct', tier: 1, roll: 10 }];
    return it;
  };
  const save = () => {
    const s = createEmptySave();
    const a = { ...createCharacter('궁', 'a', 'archer'), level: 50 };
    a.stats = { str: 20, dex: 35 + 147, int: 15, vit: 18 + 93 };
    a.equipment.helm = withStat('dex', 'helm');
    a.inventory[0] = { ...withStat('dex', 'ring', 1), affixes: [{ id: 'dex', tier: 1, roll: 9 }, { id: 'str', tier: 1, roll: 8 }] };
    const b = { ...createCharacter('광', 'b', 'berserker'), level: 50 };
    b.stats = { ...b.stats, dex: 40 };
    b.equipment.helm = withStat('dex', 'helm', 2);
    s.characters[0] = a;
    s.characters[1] = b;
    s.stash[0] = generateItem(50, 'rare', new SeededRng(3), 'weapon', 'archer');
    s.stash[0].affixes = [{ id: 'dex', tier: 1, roll: 11 }];
    s.stash[1] = withStat('dex', 'ring', 3);
    return JSON.parse(JSON.stringify({ ...s, version: 13 }));
  };

  it('궁수가 찍은 것과 장비의 민첩이 힘으로 가고, 다른 직업은 그대로다', () => {
    const s = normalizeSave(save());
    const [a, b] = [s.characters[0]!, s.characters[1]!];
    expect(a.stats).toEqual({ str: 35 + 147, dex: 20, int: 15, vit: 18 + 93 });
    expect(a.equipment.helm!.affixes.map((x) => x.id)).toEqual(['str', 'hpPct']);
    expect(a.inventory[0]!.affixes.map((x) => x.id)).toEqual(['dex', 'str']);
    expect(b.stats.dex).toBe(40);
    expect(b.equipment.helm!.affixes[0].id).toBe('dex');
    expect(s.stash[0]!.affixes[0].id).toBe('str');
    expect(s.stash[1]!.affixes[0].id).toBe('dex');
  });

  it('한 번만 바꾼다', () => {
    const once = normalizeSave(save());
    const again = normalizeSave(JSON.parse(JSON.stringify({ ...once, version: SAVE_VERSION })));
    expect(again.characters[0]!.stats).toEqual(once.characters[0]!.stats);
  });
});
