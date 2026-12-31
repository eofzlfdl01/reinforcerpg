// 균열 층 (유저 결정 12-31)
import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { rollMonsterDrops, type DropContext } from '../src/core/drops';
import { clearFloor, firstPrize, floorMul, floorsIn, isLordFloor, openFloor, pickedFloor, rollCount } from '../src/core/riftFloor';
import { rollRift } from '../src/core/riftRoll';
import { SeededRng } from '../src/core/rng';
import { createEmptySave, normalizeSave } from '../src/core/save';
import { MONSTERS } from '../src/data/monsters';
import { RIFT_FLOOR } from '../src/data/riftFloor';
import { RIFT_THEMES } from '../src/data/riftThemes';
import { RIFT_INTRUDER } from '../src/data/riftWeek';
import { SAVE_CHECK } from '../src/data/saveCheck';

describe('균열 층', () => {
  it('어려움에만 있고, 1층은 층이 생기기 전 그대로, 내려갈수록 세지고 많이 준다', () => {
    expect([floorsIn('normal'), floorsIn('hard')]).toEqual([false, true]);
    for (const f of [0, 1]) expect(floorMul(f)).toEqual({ hp: 1, damage: 1, reward: 1 });
    expect(floorMul(2)).toEqual({ hp: 1.15, damage: 1.08, reward: 1.1 });
    expect(floorMul(11).reward).toBeCloseTo(2); // 유저: 10층쯤이면 두 배
    expect(floorMul(8).hp).toBeCloseTo(2.66, 2);
  });

  it('깬 층 다음까지만 고를 수 있고, 처음 깬 층만 보상을 준다 (캐릭터마다)', () => {
    const c = createCharacter('a', 'a', 'mage');
    expect([openFloor(c), pickedFloor(c)]).toEqual([1, 1]);
    const had = { gold: c.gold, stones: c.stones, protect: c.protectScrolls };
    expect(clearFloor(c, 2)).toBeNull(); // 아직 안 열린 층
    expect(clearFloor(c, 1)).toEqual({ gold: 20000, stones: 10, goldStones: 1, protect: 0 });
    expect(clearFloor(c, 1)).toBeNull();
    expect([c.gold - had.gold, c.stones - had.stones, c.goldStones, c.protectScrolls - had.protect]).toEqual([20000, 10, 1, 0]);
    expect([openFloor(c), pickedFloor(c)]).toEqual([2, 2]);
    c.riftPick = 1;
    expect(pickedFloor(c)).toBe(1);
    c.riftPick = 99;
    expect(pickedFloor(c)).toBe(2);
    for (let f = 2; f <= 5; f++) expect(clearFloor(c, f)).toEqual(firstPrize(f));
    expect(firstPrize(5)).toEqual({ gold: 100000, stones: 50, goldStones: 1, protect: 1 });
    expect(c.protectScrolls - had.protect).toBe(1);
  });

  it('5층마다 군주가 지키고, 땅은 균열 전용 몹이 나오는 곳', () => {
    expect([0, 1, 4, 5, 6, 10, 15].map(isLordFloor)).toEqual([false, false, false, true, false, true, true]);
    expect(RIFT_FLOOR.lord).toBe(RIFT_INTRUDER.id);
    expect(MONSTERS[RIFT_FLOOR.lord].name).toBe('균열의 군주');
    const rng = new SeededRng(2);
    let last = rollRift(rng);
    for (let i = 0; i < 20; i++) expect((last = rollRift(rng, last, RIFT_FLOOR.lordTheme)).theme).toBe(RIFT_FLOOR.lordTheme);
    expect(RIFT_THEMES[RIFT_FLOOR.lordTheme]).toBeTruthy();
  });

  it('보상 배율: 골드·강화석·유니크·세트만 늘고 노말·레어는 그대로', () => {
    const run = (more: number) => {
      const rng = new SeededRng(7);
      const t = { gold: 0, stone: 0, unique: 0, set: 0, plain: 0 };
      const ctx: DropContext = { monsterLevel: 50, playerLevel: 50, itemRateMul: 2, rareMul: 1.6, goldMul: 1.5 * more, stoneRateMul: 1.2 * more, uniqueMul: 3 * more, setMul: more };
      for (let i = 0; i < 60000; i++)
        for (const d of rollMonsterDrops(ctx, rng)) {
          if (d.kind === 'gold') t.gold += d.amount;
          else if (d.kind === 'stone') t.stone++;
          else if (d.kind === 'item') t[d.item.grade === 'unique' ? 'unique' : d.item.grade === 'set' ? 'set' : 'plain']++;
        }
      return t;
    };
    const [a, b] = [run(1), run(2)];
    for (const k of ['gold', 'stone', 'unique', 'set'] as const) {
      expect(b[k] / a[k], k).toBeGreaterThan(1.6);
      expect(b[k] / a[k], k).toBeLessThan(2.4);
    }
    expect(b.plain / a.plain).toBeGreaterThan(0.93);
    expect(b.plain / a.plain).toBeLessThan(1.05);
    const rng = new SeededRng(1);
    let n = 0;
    for (let i = 0; i < 20000; i++) n += rollCount(rng, 1.4);
    expect(n / 20000).toBeCloseTo(1.4, 1);
  });

  it('저장: 층이 그대로 남고, 말이 안 되는 층은 깎는다', () => {
    const load = (o: object) => normalizeSave(JSON.parse(JSON.stringify({ ...createEmptySave(), characters: [{ ...createCharacter('a', 'a', 'mage'), ...o }, null, null] }))).characters[0]!;
    expect(load({ riftCleared: 7, riftPick: 3 })).toMatchObject({ riftCleared: 7, riftPick: 3 });
    expect(load({ riftCleared: 9999 }).riftCleared).toBe(SAVE_CHECK.maxRiftFloor);
    expect(openFloor(load({}))).toBe(1);
  });
});
