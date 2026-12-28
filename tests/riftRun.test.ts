import { describe, expect, it } from 'vitest';
import { riftItemsToKeep, riftOnStart, riftVitals, type RiftRun } from '../src/core/riftRun';
import { firstClearRiftKey, riftKeyCount } from '../src/core/riftKey';
import { Spawner } from '../src/core/spawner';
import { generateItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { rollRift } from '../src/core/riftRoll';
import { normalizeSave } from '../src/core/save';
import { createCharacter } from '../src/core/character';
import { newRiftKey } from '../src/core/riftKey';
import { RIFT } from '../src/data/spawn';
import { RIFT_KEY } from '../src/data/riftKey';

const roll = rollRift(new SeededRng(3));
const run = (o: Partial<RiftRun> = {}): RiftRun => ({ difficulty: 'hard', roll, x: 30, y: 30, points: [{ pos: { x: 1, y: 1 }, dead: true }, { pos: { x: 9, y: 9 }, kept: { id: 'demon', n: 3 } }], lordDead: false, lordHp: 0.4, items: [], ...o });

describe('균열 짧게 + 이어하기', () => {
  it('켰을 때: 하던 균열은 이어하고, 죽거나 나간 균열은 마을로, 기록이 없거나 맵이 바뀌면 새 균열', () => {
    expect(riftOnStart(run(), 'hard')).toBe('resume');
    expect(riftOnStart(null, 'hard')).toBe('closed');
    expect(riftOnStart(undefined, 'hard')).toBe('fresh');
    expect(riftOnStart(run({ roll: undefined }), 'hard')).toBe('fresh');
    expect(riftOnStart(run({ roll: { ...roll, seed: 7777 } }), 'hard')).toBe('fresh');
    expect(riftOnStart(run(), 'normal')).toBe('fresh');
  });

  it('저장했다 불러와도 하던 균열이 그대로, 옛 열쇠 조건 3개는 많이 채운 2개로', () => {
    const c = createCharacter('p', 'p', 'mage');
    c.riftRun = run();
    const k = [...newRiftKey(new SeededRng(1)), ...newRiftKey(new SeededRng(2))].slice(0, 3);
    k.forEach((r, i) => Object.assign(r, { act: i + 1, need: 1, have: i === 1 ? 0 : 1 }));
    c.riftKeys = { hard: k };
    const m = normalizeSave(JSON.parse(JSON.stringify({ version: 2, characters: [c, null, null], stash: [], stashGold: 0, lastSlot: 0 }))).characters[0]!;
    expect(m.riftRun).toEqual(run());
    expect(m.riftKeys!.hard!.map((r) => r.act)).toEqual([1, 3]);
    expect(newRiftKey(new SeededRng(5)).length).toBe(RIFT_KEY.count);
  });

  it('이어하기: 체력·마나는 떠날 때 그대로, 옛 저장이거나 이상한 값이면 가득', () => {
    expect(riftVitals(run({ hp: 40, mana: 12 }), 200, 100)).toEqual({ hp: 40, mana: 12 });
    expect(riftVitals(run({ hp: 0, mana: 0 }), 200, 100)).toEqual({ hp: 1, mana: 0 });
    expect(riftVitals(run({ hp: 9999, mana: NaN }), 200, 100)).toEqual({ hp: 200, mana: 100 });
    expect(riftVitals(run(), 200, 100)).toEqual({ hp: 200, mana: 100 });
  });

  it('5장 첫 클리어 선물 열쇠 1개 (꽉 찼으면 못 받음)', () => {
    const c = createCharacter('p', 'p', 'mage');
    expect(firstClearRiftKey(c)).toBe(true);
    expect(riftKeyCount(c)).toBe(1);
    c.riftKeyCount = { [c.difficulty]: RIFT_KEY.maxKeys };
    expect(firstClearRiftKey(c)).toBe(false);
  });

  it('남은 무리 자리: 이미 나온 무리는 몹이 있는 곳, 아직 안 나온 무리는 무리 자리', () => {
    const g = { width: 100, height: 100, tiles: new Uint8Array(100 * 100).fill(1) };
    const sp = new Spawner([{ x: 10, y: 10 }, { x: 90, y: 90 }], g, new SeededRng(1), { skeleton: 1 }, 1, 1e9);
    sp.update(0, { x: 12, y: 12 }, () => 0);
    expect(sp.remaining((i) => (i === 0 ? { x: 20, y: 21 } : null))).toEqual([{ x: 20, y: 21 }, { x: 90, y: 90 }]);
    expect(sp.remaining()).toEqual([{ x: 10, y: 10 }, { x: 90, y: 90 }]);
  });

  it('바닥 아이템은 일반 등급을 빼고 정해진 수까지만 저장', () => {
    const rng = new SeededRng(4);
    const g = (grade: 'normal' | 'rare') => ({ drop: { kind: 'item' as const, item: generateItem(30, grade, rng) }, x: 1, y: 1, life: 50 });
    expect(riftItemsToKeep([g('normal'), g('rare')]).length).toBe(1);
    expect(riftItemsToKeep(Array.from({ length: 100 }, () => g('rare'))).length).toBe(RIFT.saveItems);
  });
});
