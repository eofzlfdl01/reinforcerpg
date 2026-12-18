import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { enhanceBonus } from '../src/core/enhance';
import { makeBaseItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { sumAffixes } from '../src/core/stats';

describe('강화 완성 옵션 (+8 맛보기 · +9 확실하게)', () => {
  it('+7 까지는 없고, +8 은 작게, +9 는 크게 붙는다', () => {
    const rng = new SeededRng(3);
    const w = makeBaseItem('greataxe3', rng);
    w.enhance = 7;
    expect(enhanceBonus(w)).toBeNull();
    w.enhance = 8;
    const b8 = enhanceBonus(w)!;
    w.enhance = 9;
    const b9 = enhanceBonus(w)!;
    expect(b8.stat).toBe('finalDmg');
    expect(b9.value).toBeGreaterThan(b8.value);
    expect(b9.full).toBe(true);
  });

  it('입으면 능력치에 더해진다 (갑옷 +9 = 최대 체력 %)', () => {
    const rng = new SeededRng(4);
    const c = createCharacter('t', 't', 'paladin');
    const armor = makeBaseItem('armor2', rng);
    const before = sumAffixes([armor], 'paladin').totals.finalTaken ?? 0;
    armor.enhance = 9;
    const after = sumAffixes([armor], 'paladin').totals.finalTaken ?? 0;
    expect(after - before).toBe(enhanceBonus(armor)!.value);
    expect(c.className).toBe('paladin');
  });
});
