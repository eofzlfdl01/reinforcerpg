import { describe, expect, it } from 'vitest';
import { addToInventory, createCharacter } from '../src/core/character';
import { bulkCounts, bulkIndexes, sortInventory, takeItems } from '../src/core/inventory';
import { generateItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';

describe('가방 정리', () => {
  it('정렬: 등급 높은 순, 빈칸은 뒤로, 아이템 수는 그대로', () => {
    const c = createCharacter('t', 't');
    const rng = new SeededRng(5);
    const grades = ['normal', 'unique', 'rare', 'normal', 'set', 'rare'] as const;
    grades.forEach((g, i) => {
      c.inventory[i * 3] = generateItem(10, g, rng);
    });
    sortInventory(c);
    const got = c.inventory.filter(Boolean).map((it) => it!.grade);
    expect(got).toEqual(['set', 'unique', 'rare', 'rare', 'normal', 'normal']);
    expect(c.inventory.slice(0, 6).every(Boolean)).toBe(true);
  });

  it('일괄 처리는 잠금·강화·재련한 아이템을 빼고 고른 등급만', () => {
    const c = createCharacter('t', 't');
    const rng = new SeededRng(9);
    for (let i = 0; i < 6; i++) addToInventory(c, generateItem(10, 'normal', rng));
    addToInventory(c, generateItem(10, 'rare', rng));
    c.inventory[0]!.locked = true;
    c.inventory[1]!.enhance = 3;
    c.inventory[2]!.refineLeft = c.inventory[2]!.refineMax - 1;
    expect(bulkCounts(c).normal).toBe(3);
    const idx = bulkIndexes(c, ['normal']);
    expect(idx).toEqual([3, 4, 5]);
    expect(takeItems(c, idx).length).toBe(3);
    expect(c.inventory.filter(Boolean).length).toBe(4);
    expect(bulkIndexes(c, ['normal'])).toEqual([]);
    expect(bulkIndexes(c, ['rare']).length).toBe(1);
  });
});
