import { describe, expect, it } from 'vitest';
import { canEquip, createCharacter } from '../src/core/character';
import { generateItem, makeBaseItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { normalizeSave } from '../src/core/save';
import { deriveStats } from '../src/core/stats';
import { CLASS_IDS, CLASSES } from '../src/data/classes';
import { CLASS_GEAR, ITEM_BASES, baseKind } from '../src/data/items';

describe('직업당 무기 한 종류', () => {
  it('직업마다 시작 무기가 자기 종류이고, 다른 직업 무기는 못 낀다', () => {
    const rng = new SeededRng(1);
    for (const cls of CLASS_IDS) {
      const c = createCharacter('g', 'g', cls);
      c.level = 50;
      expect(CLASS_GEAR[cls].weapon).toContain(baseKind(c.equipment.weapon!.baseId));
      for (const other of CLASS_IDS) {
        const w = makeBaseItem(`${CLASS_GEAR[other].weapon[0]}1`, rng);
        expect(canEquip(c, w, deriveStats(c)).ok, `${CLASSES[cls].name} ← ${w.baseId}`).toBe(other === cls);
      }
    }
  });

  it('예전 무기는 떨어지지 않고, 무기는 절반 넘게 내 직업 것으로 떨어진다 (50% + 나머지 중 일부)', () => {
    const rng = new SeededRng(5);
    let own = 0;
    for (let i = 0; i < 300; i++) {
      const it = generateItem(30, 'rare', rng, 'weapon', 'paladin');
      expect(ITEM_BASES.find((b) => b.id === it.baseId)?.legacy).toBeFalsy();
      if (baseKind(it.baseId) === 'mace') own++;
    }
    expect(own / 300).toBeGreaterThan(0.4);
  });

  it('불러올 때 예전 무기는 같은 단계 새 무기로 바뀌고 (한손 → 철퇴, 양손 → 양손 도끼), 못 쓰는 무기는 가방으로', () => {
    const rng = new SeededRng(2);
    const c = createCharacter('m', 'm', 'berserker');
    const oldAxe = makeBaseItem('axe3', rng);
    oldAxe.enhance = 5;
    const oldMaul = makeBaseItem('maul4', rng);
    c.inventory[0] = oldAxe;
    c.equipment.weapon = oldMaul;
    c.equipment.offhand = makeBaseItem('shield2', rng); // 광전사는 보조를 못 낌 → 가방으로
    const save = normalizeSave(JSON.parse(JSON.stringify({ version: 1, characters: [c, null, null], stash: [], stashGold: 0, lastSlot: 0 })));
    const m = save.characters[0]!;
    expect(m.equipment.weapon!.baseId).toBe('greataxe4');
    expect(m.inventory[0]!.baseId).toBe('mace3');
    expect(m.inventory[0]!.enhance).toBe(5);
    expect(m.equipment.offhand).toBeNull();
    expect(m.inventory.some((it) => it?.baseId === 'shield2')).toBe(true);
  });
});
