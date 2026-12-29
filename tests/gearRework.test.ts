import { describe, expect, it } from 'vitest';
import { addToInventory, createCharacter, equipFromInventory } from '../src/core/character';
import { generateItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { normalizeSave } from '../src/core/save';
import { deriveStats } from '../src/core/stats';
import { SETS } from '../src/data/sets';

// 장비 개편 (바지 칸 · 허리띠 장신구 · 부위별 기본 옵션 · 세트 3/5)
describe('장비 개편', () => {
  it('바지는 방어력만 (방어구 기본 옵션 없음), 허리띠는 방어력·요구치 없이 모든 저항', () => {
    const rng = new SeededRng(3);
    const pants = generateItem(30, 'rare', rng, 'pants');
    expect(pants.defense).toBeGreaterThan(0);
    expect(pants.implicit).toBeUndefined();
    const belt = generateItem(30, 'rare', rng, 'belt');
    expect(belt.defense).toBeUndefined();
    expect(belt.implicit?.stat).toBe('allRes');
  });

  it('예전 허리띠(방어력 있음)는 불러올 때 장신구로 바뀌고, 이상한 기본 옵션은 그 단계의 예전 것으로', () => {
    const c = createCharacter('t');
    const old = generateItem(10, 'normal', new SeededRng(1), 'belt');
    old.defense = 7;
    old.implicit = undefined;
    c.equipment.belt = old;
    const ring = generateItem(10, 'normal', new SeededRng(2), 'ring');
    ring.implicit = { stat: 'mpRegen', value: 1, text: '마나 회복 +1/초' };
    c.equipment.ring1 = ring;
    const save = normalizeSave({ characters: [c] });
    const ch = save.characters[0]!;
    expect(ch.equipment.belt?.defense).toBeUndefined();
    expect(ch.equipment.belt?.implicit?.stat).toBe('potionBoost');
    expect(ch.equipment.ring1?.implicit?.stat).toBe('allRes');
    expect(ch.equipment.pants).toBeNull();
  });

  it('세트 8조각 · 3/5/8 효과 (모든 스킬 +1/+2/+4, 5세트 한 방 = 흡수), 같은 조각 2개는 1개로', async () => {
    const { setPiecesWorn } = await import('../src/data/sets');
    const c = createCharacter('t');
    c.inventory.fill(null);
    const rng = new SeededRng(21);
    const shroud = SETS.find((s) => s.id === 'shroud')!;
    expect(shroud.pieces.length).toBe(8);
    let made = 0;
    for (let i = 0; i < 20000 && made < 8; i++) {
      const it = generateItem(1, 'set', rng, shroud.pieces[made].slot);
      if (it.name !== shroud.pieces[made].name) continue;
      it.reqLevel = 1;
      it.reqVit = 0;
      addToInventory(c, it);
      equipFromInventory(c, c.inventory.indexOf(it));
      made++;
      const s = deriveStats(c);
      if (made === 3) expect(s.classSkills).toBe(1);
      if (made === 5) {
        expect(s.classSkills).toBe(2);
        expect(s.lifeStealPct).toBeGreaterThanOrEqual(3);
      }
      if (made === 8) expect(s.classSkills).toBe(4);
    }
    expect(made).toBe(8);
    const ring = { setId: 'shroud', name: shroud.pieces[6].name };
    expect(setPiecesWorn([ring, { ...ring }], 'shroud')).toBe(1);
  });
});

describe('균열 열쇠 모아 두기', () => {
  it('조건을 채울 때마다 열쇠 1개 (최대 5), 열면 1개 씀, 군주 열쇠는 최대를 넘지 않음', async () => {
    const { collectRiftKey, riftKey, riftKeyCount, useRiftKey, lordRiftKey } = await import('../src/core/riftKey');
    const c = createCharacter('t');
    const rng = new SeededRng(5);
    for (let k = 0; k < 7; k++) {
      for (const r of riftKey(c, rng)) r.have = r.need;
      collectRiftKey(c, rng);
    }
    expect(riftKeyCount(c)).toBe(5);
    expect(useRiftKey(c, rng)).toBe(true);
    // 꽉 차서 기다리던 조건이 열쇠로 바뀌어 다시 5개
    expect(riftKeyCount(c)).toBe(5);
    for (let k = 0; k < 20; k++) lordRiftKey(c, rng);
    expect(riftKeyCount(c)).toBe(5);
  });
});
