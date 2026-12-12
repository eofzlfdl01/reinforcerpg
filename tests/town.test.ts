import { describe, expect, it } from 'vitest';
import { createCharacter, respecStats } from '../src/core/character';
import { buyPrice, sellPrice } from '../src/core/economy';
import { enhanceCost, enhanceMul, tryEnhance, tryRefine } from '../src/core/enhance';
import { generateItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { createEmptySave, normalizeSave } from '../src/core/save';
import { PLAYER_BASE } from '../src/data/player';

const fixed = (v: number) => ({ next: () => v });

describe('강화', () => {
  it('+1은 항상 성공, 단계별 배율이 오른다', () => {
    const it = generateItem(5, 'normal', new SeededRng(1), 'weapon');
    expect(tryEnhance(it, fixed(0.999), false)).toBe('success');
    expect(it.enhance).toBe(1);
    expect(enhanceMul(9)).toBeGreaterThan(enhanceMul(5));
  });

  it('+4 실패는 1단계 하락, +7 이상은 파괴될 수 있고 보호 주문서가 막는다', () => {
    const it = generateItem(5, 'normal', new SeededRng(2), 'weapon');
    it.enhance = 3;
    expect(tryEnhance(it, fixed(0.99), false)).toBe('drop');
    expect(it.enhance).toBe(2);
    it.enhance = 7;
    expect(tryEnhance(it, fixed(0.01 + 0.99 * 0), false)).toBe('success');
    it.enhance = 7;
    // 성공 판정 실패(0.99) → 파괴 판정 (0.99 < 0.3 아님) → 하락
    expect(tryEnhance(it, fixed(0.99), false)).toBe('drop');
    it.enhance = 7;
    let n = 0;
    const seq = { next: () => [0.99, 0.1][n++ % 2] };
    expect(tryEnhance(it, seq, false)).toBe('destroy');
    it.enhance = 7;
    n = 0;
    expect(tryEnhance(it, seq, true)).toBe('protected');
    expect(it.enhance).toBe(6);
  });

  it('강화 비용은 단계가 높을수록 비싸다', () => {
    const it = generateItem(10, 'rare', new SeededRng(3), 'armor');
    const c1 = enhanceCost(it)!;
    it.enhance = 8;
    const c9 = enhanceCost(it)!;
    expect(c9.gold).toBeGreaterThan(c1.gold);
    expect(c9.stones).toBe(5);
  });
});

describe('재련', () => {
  it('단계별 확률(Ⅰ→Ⅱ 90% … Ⅳ→Ⅴ 30%), 성공해야만 횟수 소모', () => {
    const it = generateItem(10, 'rare', new SeededRng(4));
    it.affixes[0].tier = 1;
    const left = it.refineLeft;
    expect(tryRefine(it, 0, fixed(0.95))).toBe('fail');
    expect(it.affixes[0].tier).toBe(1);
    expect(it.refineLeft).toBe(left);
    expect(tryRefine(it, 0, fixed(0.5))).toBe('success');
    expect(it.affixes[0].tier).toBe(2);
    expect(it.refineLeft).toBe(left - 1);
    const u = generateItem(10, 'unique', new SeededRng(5));
    u.affixes[0].tier = 4;
    expect(tryRefine(u, 0, fixed(0.35))).toBe('fail');
    expect(tryRefine(u, 0, fixed(0.25))).toBe('success');
    expect(u.affixes[0].tier).toBe(5); // 최대 V
  });
});

describe('상점·저장', () => {
  it('파는 값은 사는 값보다 싸다', () => {
    const it = generateItem(10, 'rare', new SeededRng(6));
    expect(sellPrice(it)).toBeLessThan(buyPrice(it));
  });

  it('스탯 초기화는 분배한 포인트를 돌려준다', () => {
    const c = createCharacter('t');
    c.stats.str += 10;
    c.stats.vit += 5;
    respecStats(c);
    expect(c.statPoints).toBe(15);
    expect(c.stats.str).toBe(PLAYER_BASE.stats.str);
  });

  it('저장 데이터를 불러오면 빠진 값이 채워진다', () => {
    const save = createEmptySave();
    const c = createCharacter('테스트');
    const partial = JSON.parse(JSON.stringify({ ...c, essences: undefined, waypoints: undefined }));
    const loaded = normalizeSave({ characters: [partial], stash: [] });
    expect(loaded.characters[0]!.name).toBe('테스트');
    expect(loaded.characters[0]!.waypoints).toEqual([]);
    expect(loaded.stash.length).toBe(save.stash.length);
    expect(loaded.characters.length).toBe(3);
  });
});
