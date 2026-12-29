import { describe, expect, it } from 'vitest';
import { createCharacter, respecStats } from '../src/core/character';
import { buyPrice, sellPrice } from '../src/core/economy';
import { enhanceCost, enhanceMul, tryEnhance } from '../src/core/enhance';
import { generateItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { createEmptySave, normalizeSave } from '../src/core/save';
import { PLAYER_BASE } from '../src/data/player';

const fixed = (v: number) => ({ next: () => v });

describe('강화', () => {
  it('+1은 항상 성공, 단계별 배율이 오른다', () => {
    const it = generateItem(5, 'normal', new SeededRng(1), 'weapon');
    expect(tryEnhance(it, fixed(0.999))).toBe('success');
    expect(it.enhance).toBe(1);
    expect(enhanceMul(9)).toBeGreaterThan(enhanceMul(5));
  });

  it('+3 까지는 실패해도 그대로, +4 도전부터 실패하면 1단계 하락', () => {
    const it = generateItem(5, 'normal', new SeededRng(2), 'weapon');
    it.enhance = 2;
    expect(tryEnhance(it, fixed(0.99))).toBe('fail');
    expect(it.enhance).toBe(2);
    it.enhance = 3;
    expect(tryEnhance(it, fixed(0.99))).toBe('drop');
    expect(it.enhance).toBe(2);
  });

  it('강화 비용은 단계가 높을수록 비싸다', () => {
    const it = generateItem(10, 'rare', new SeededRng(3), 'armor');
    const c1 = enhanceCost(it)!;
    it.enhance = 8;
    const c9 = enhanceCost(it)!;
    expect(c9.gold).toBeGreaterThan(c1.gold);
    expect(c9.stones).toBe(8);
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
    expect(loaded.stash.length).toBe(100); // 창고가 나뉘기 전 저장
    expect(save.stash.length).toBe(25);
    expect(loaded.characters.length).toBe(3);
  });
});
