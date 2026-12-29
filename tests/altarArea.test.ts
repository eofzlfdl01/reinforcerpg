import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { isWalkable } from '../src/core/collision';
import { generateFieldMap } from '../src/core/mapgen';
import { reachableFrom } from '../src/core/placement';
import { SeededRng } from '../src/core/rng';
import { normalizeSave, SAVE_VERSION } from '../src/core/save';
import { AREAS } from '../src/data/areas';

describe('보스 제단 주변', () => {
  it('다섯 장 모두 웨이포인트·제단·지옥문이 서로 9칸 넘게 떨어지고, 걸어서 갈 수 있다', () => {
    let n = 0;
    for (const f of Object.values(AREAS)) {
      if (f.kind !== 'field' || f.rift || f.arena) continue;
      n++;
      const map = generateFieldMap({ ...f.map, startLandmark: 'gate', spawnPointCount: 10, minSpawnDistanceFromStart: 16, landmarkClearance: 9 }, new SeededRng(f.map.seed));
      const { altar, waypoint3, exit, gate } = map.landmarks;
      const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
      for (const v of [d(altar, waypoint3), d(altar, exit), d(waypoint3, exit)]) expect(v, f.id).toBeGreaterThan(9);
      expect(d(altar, exit), f.id).toBeLessThan(14);
      const reach = reachableFrom(map, gate);
      for (const p of [altar, waypoint3, exit]) {
        expect(reach[Math.floor(p.y) * map.width + Math.floor(p.x)], f.id).toBe(1);
        expect(isWalkable(map, p.x + 1, p.y + 1), f.id).toBe(true);
      }
    }
    expect(n).toBe(5);
  });
});

describe('처음 안내는 캐릭터마다', () => {
  const load = (version: number, level: number) => {
    const c = createCharacter('x', 'x', 'mage');
    c.level = level;
    return normalizeSave(JSON.parse(JSON.stringify({ version, characters: [c, null, null], stash: [], stashGold: 0, lastSlot: 0 }))).characters[0]!;
  };
  it('새 캐릭터는 안 본 상태, 키우던 캐릭터는 다시 안 띄운다', () => {
    expect(createCharacter('x', 'x', 'mage').tutorialDone).toBeFalsy();
    expect([load(4, 12).tutorialDone, load(4, 12).coachOff]).toEqual([true, true]);
    expect(load(4, 1).tutorialDone).toBeFalsy();
    expect(load(SAVE_VERSION, 3).coachOff).toBeFalsy();
  });
});
