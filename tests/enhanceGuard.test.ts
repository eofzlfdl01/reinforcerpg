import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { rollMonsterDrops } from '../src/core/drops';
import { canGuard, canPayEnhance, enhanceCost, enhanceMul, tryEnhance, weaponGlowOf, type EnhanceGuard, type EnhanceOutcome } from '../src/core/enhance';
import { generateItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { normalizeSave, SAVE_VERSION } from '../src/core/save';
import { ENHANCE_MAX, ENHANCE_TABLE } from '../src/data/enhance';
import { RIFT_INTRUDER } from '../src/data/riftWeek';
import { RIFT } from '../src/data/spawn';

const at = (enhance: number) => ({ ...generateItem(45, 'rare', new SeededRng(1), 'weapon'), enhance });
/** 그 단계에서 n번 눌렀을 때 결과마다 몇 % */
const press = (enhance: number, guard?: EnhanceGuard, n = 8000) => {
  const rng = new SeededRng(7);
  const out: Partial<Record<EnhanceOutcome, number>> = {};
  const w = at(enhance);
  let wrong = 0;
  for (let i = 0; i < n; i++) {
    w.enhance = enhance;
    const r = tryEnhance(w, rng, guard);
    if (w.enhance !== enhance + (r === 'success' ? 1 : r === 'drop' ? -1 : 0)) wrong++; // 막으면 그 단계 그대로
    out[r] = (out[r] ?? 0) + 100 / n;
  }
  expect(wrong).toBe(0);
  return out;
};

describe('강화 확률과 막아 주는 물건 (유저 결정 12-29)', () => {
  it('성공/깨짐/하락: +7 45/0/55 · +8 35/10/55 · +9 25/20/55 · +10 15/30/55', () => {
    for (const [e, ok, gone] of [[6, 45, 0], [7, 35, 10], [8, 25, 20], [9, 15, 30]]) {
      const r = press(e);
      expect(Math.abs(r.success! - ok), `+${e + 1}`).toBeLessThan(2.5);
      expect(Math.abs((r.destroy ?? 0) - gone), `+${e + 1}`).toBeLessThan(2.5);
      expect(Math.abs(r.drop! - 55), `+${e + 1}`).toBeLessThan(2.5);
    }
    // +8 도전 전에는 깨지지 않는다
    for (const s of ENHANCE_TABLE.slice(0, 7)) expect(s.destroy).toBe(0);
  });

  it('보호 주문서는 깨짐만, 황금 강화석은 하락만 막는다. 둘 다 켜면 둘 다', () => {
    for (const e of [7, 8, 9]) {
      const p = press(e, { protect: true });
      expect([p.destroy, p.held]).toEqual([undefined, undefined]);
      expect(p.protected! > 0 && p.drop! > 0).toBe(true);
      const h = press(e, { hold: true });
      expect([h.drop, h.protected]).toEqual([undefined, undefined]);
      expect(h.held! > 0 && h.destroy! > 0).toBe(true);
      expect(Object.keys(press(e, { protect: true, hold: true })).sort()).toEqual(['held', 'protected', 'success']);
    }
  });

  it('두 물건은 +8 도전부터 +10 도전까지만 쓸 수 있다', () => {
    expect(Array.from({ length: ENHANCE_MAX + 1 }, (_, e) => canGuard(at(e)))).toEqual([...Array(7).fill(false), true, true, true, false]);
  });

  it('+10 도전도 강화석과 골드만 든다 (황금 강화석은 재료가 아님)', () => {
    const c = createCharacter('x', 'x', 'mage');
    const cost = enhanceCost(at(9))!;
    expect(cost.stones).toBe(20);
    c.stones = 20;
    c.gold = cost.gold;
    expect(canPayEnhance(c, cost)).toBe(true);
    c.gold--;
    expect(canPayEnhance(c, cost)).toBe(false);
    expect(enhanceCost(at(ENHANCE_MAX))).toBeNull();
  });

  it('+10 은 9강보다 크게 오르고 빛은 붉은색 → 황금색', () => {
    expect(enhanceMul(10)).toBe(2.5);
    expect(weaponGlowOf(9)!.color).toBe(0xff3050);
    expect(weaponGlowOf(10)!.color).toBe(0xffc030);
  });

  it('가지고 있던 주문서와 황금 강화석은 남고, 쌓이던 실패 횟수는 지워진다', () => {
    const c = createCharacter('x', 'x', 'mage');
    c.protectScrolls = 7;
    c.goldStones = 2;
    c.inventory[0] = { ...at(9), goldFails: 3 } as (typeof c.inventory)[number];
    const m = normalizeSave(JSON.parse(JSON.stringify({ version: SAVE_VERSION, characters: [c, null, null], stash: [], stashGold: 0, lastSlot: 0 }))).characters[0]!;
    expect([m.protectScrolls, m.goldStones]).toEqual([7, 2]);
    expect(m.inventory[0]!.enhance).toBe(9);
    expect('goldFails' in m.inventory[0]!).toBe(false);
  });

  it('주문서는 어려움 난입 보스만, 황금 강화석은 어려움 균열 보스만 준다 (제단 보스를 무한히 잡아도 안 나옴)', () => {
    expect(RIFT_INTRUDER.reward.protectChance).toEqual({ hard: 0.35 });
    expect(RIFT.bossGoldStoneChance).toEqual({ hard: 0.25 });
    const rng = new SeededRng(3);
    for (const rank of ['normal', 'subboss', 'boss'] as const) for (let i = 0; i < 2000; i++) {
      const kinds = rollMonsterDrops({ monsterLevel: 50, playerLevel: 50, rank }, rng).map((d) => d.kind);
      expect(kinds.includes('protect') || kinds.includes('goldStone')).toBe(false);
    }
  });
});
