import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { guideDone } from '../src/core/guide';
import { affixValue, generateItem, type Item } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { normalizeSave, SAVE_VERSION } from '../src/core/save';
import { ARMOR_BASE_MUL } from '../src/data/items';

const item = (id: string, roll: number, tier: number): Item => ({ ...generateItem(43, 'rare', new SeededRng(1), 'gloves'), itemLevel: 43, defense: 30, affixes: [{ id, tier, roll }] }) as Item;
const load = (it: Item, version: number) => normalizeSave(JSON.parse(JSON.stringify({ version, characters: [null, null, null], stash: [it], stashGold: 0, lastSlot: 0 }))).stash[0]!;

describe('방어·체력 옵션 줄이기', () => {
  it('50레벨 레어의 고정 방어 옵션은 50을 넘지 않는다', () => {
    const rng = new SeededRng(2);
    let max = 0;
    for (let i = 0; i < 4000; i++) for (const a of generateItem(50, 'rare', rng).affixes) if (a.id === 'defFlat') max = Math.max(max, affixValue(a));
    expect(max).toBeGreaterThan(30);
    expect(max).toBeLessThan(50);
  });
  it('가지고 있던 +87 은 약 +30 으로, 본체는 1.35배로 — 한 번만', () => {
    const old = item('defFlat', 62, 2);
    expect(affixValue(old.affixes[0])).toBe(87);
    const now = load(old, 3);
    expect(affixValue(now.affixes[0])).toBeGreaterThan(26);
    expect(affixValue(now.affixes[0])).toBeLessThan(33);
    expect(now.defense).toBe(Math.round(30 * ARMOR_BASE_MUL));
    const again = load(now, SAVE_VERSION);
    expect([again.defense, again.affixes[0].roll]).toEqual([now.defense, now.affixes[0].roll]);
  });
  it('다른 옵션은 그대로', () => {
    expect(load(item('resFire', 9, 1), 3).affixes[0].roll).toBe(9);
  });
  it('+9 미리 보기 안내는 새 캐릭터만', () => {
    const c = createCharacter('x', 'x', 'mage');
    expect(guideDone(c, 'preview9')).toBe(false);
    c.guide = ['equip', 'skill', 'enhance', 'waypoint'];
    expect(guideDone(c, 'preview9')).toBe(true);
  });
});
