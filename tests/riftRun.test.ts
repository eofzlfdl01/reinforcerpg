import { describe, expect, it } from 'vitest';
import { riftItemsToKeep, riftOnStart, type RiftRun } from '../src/core/riftRun';
import { generateItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { generateFieldMap } from '../src/core/mapgen';
import { normalizeSave } from '../src/core/save';
import { createCharacter } from '../src/core/character';
import { newRiftKey } from '../src/core/riftKey';
import { reachableFrom } from '../src/core/placement';
import { AREAS, type FieldAreaData } from '../src/data/areas';
import { RIFT, SPAWN } from '../src/data/spawn';
import { RIFT_KEY } from '../src/data/riftKey';

const rift = AREAS.rift as FieldAreaData;
const run = (o: Partial<RiftRun> = {}): RiftRun => ({ difficulty: 'hard', size: rift.map.width, x: 30, y: 30, points: [{ pos: { x: 1, y: 1 }, dead: true }, { pos: { x: 9, y: 9 }, kept: { id: 'demon', n: 3 } }], lordDead: false, lordHp: 0.4, items: [], ...o });

describe('균열 짧게 + 이어하기', () => {
  it('작아진 맵에 무리가 모두 들어가고 걸어서 갈 수 있다', () => {
    const map = generateFieldMap({ ...rift.map, startLandmark: 'gate', spawnPointCount: rift.spawn.pointCount, minSpawnDistanceFromStart: SPAWN.minDistanceFromPlayer, landmarkClearance: SPAWN.landmarkClearance }, new SeededRng(rift.map.seed));
    expect(map.monsterSpawnPoints.length).toBe(55);
    const reach = reachableFrom(map, map.landmarks.gate);
    for (const p of map.monsterSpawnPoints) expect(!!reach[Math.floor(p.y) * map.width + Math.floor(p.x)]).toBe(true);
  });

  it('켰을 때: 하던 균열은 이어하고, 죽거나 나간 균열은 마을로, 기록이 없거나 맵이 바뀌면 새 균열', () => {
    expect(riftOnStart(run(), 'hard', rift.map.width)).toBe('resume');
    expect(riftOnStart(null, 'hard', rift.map.width)).toBe('closed');
    expect(riftOnStart(undefined, 'hard', rift.map.width)).toBe('fresh');
    expect(riftOnStart(run({ size: 94 }), 'hard', rift.map.width)).toBe('fresh');
    expect(riftOnStart(run(), 'normal', rift.map.width)).toBe('fresh');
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

  it('바닥 아이템은 일반 등급을 빼고 정해진 수까지만 저장', () => {
    const rng = new SeededRng(4);
    const g = (grade: 'normal' | 'rare') => ({ drop: { kind: 'item' as const, item: generateItem(30, grade, rng) }, x: 1, y: 1, life: 50 });
    expect(riftItemsToKeep([g('normal'), g('rare')]).length).toBe(1);
    expect(riftItemsToKeep(Array.from({ length: 100 }, () => g('rare'))).length).toBe(RIFT.saveItems);
  });
});
