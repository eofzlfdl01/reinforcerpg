import { describe, expect, it } from 'vitest';
import { generateFieldMap } from '../src/core/mapgen';
import { packPower, riftArea, riftRollOk, rollRift, type RiftRoll } from '../src/core/riftRoll';
import { SeededRng } from '../src/core/rng';
import { AREAS, type FieldAreaData } from '../src/data/areas';
import { MOB_SHEETS } from '../src/data/mobArt';
import { MONSTERS, type MonsterId } from '../src/data/monsters';
import { RIFT_GUESTS, RIFT_MAPS, RIFT_THEMES, type RiftThemeId } from '../src/data/riftThemes';
import { SPAWN } from '../src/data/spawn';
import { fieldMobs, mobTexturesOf } from '../src/render/mobLoad';

const base = AREAS.rift as FieldAreaData;
/** 나올 수 있는 모든 몹 구성 */
const mobRolls: RiftRoll[] = (Object.keys(RIFT_THEMES) as RiftThemeId[]).flatMap((theme) =>
  RIFT_THEMES[theme].sides.flatMap((side) => (RIFT_THEMES[theme].guest ? RIFT_GUESTS : [undefined]).map((guest) => ({ theme, map: 'open', seed: RIFT_MAPS.open.seeds[0], side, guest }))),
);
const maps = Object.entries(RIFT_MAPS).flatMap(([map, m]) => [...m.seeds.map((seed) => ({ map, seed, flip: false })), ...m.flipped.map((seed) => ({ map, seed, flip: true }))]);

describe('매판 바뀌는 균열', () => {
  it('어느 균열이든 마릿수·전체 체력·피해·경험치가 기본 균열과 같다', () => {
    const want = packPower(base.spawn);
    for (const r of mobRolls) {
      const a = riftArea(base, r);
      const p = packPower(a.spawn);
      const mul = a.rift!.mul!;
      const id = `${r.theme} ${r.side} ${r.guest ?? ''}`;
      expect(p.n / want.n, id).toBeCloseTo(1, 5);
      expect((p.hp * mul.hp) / want.hp, id).toBeCloseTo(1, 5);
      expect((p.dps * mul.damage) / want.dps, id).toBeCloseTo(1, 5);
      expect((p.exp * mul.exp) / want.exp, id).toBeCloseTo(1, 5);
      // 한 마리 한 마리의 느낌이 확 달라질 만큼 고치지는 않는다
      for (const [k, x] of Object.entries(mul)) expect(x > 0.85 && x < 1.25, `${id} ${k} ${x.toFixed(2)}`).toBe(true);
    }
  });

  it('나오는 몹은 모두 움직이는 그림이 있고 미리 불러온다, 치료하거나 불러내는 몹은 없다', () => {
    for (const r of mobRolls) {
      const s = riftArea(base, r).spawn;
      const ids = [...Object.keys(s.packWeights), ...Object.keys(s.escort!.weights)] as MonsterId[];
      const loaded = mobTexturesOf(fieldMobs(s, [], false));
      for (const id of ids) {
        const m = MONSTERS[id];
        expect(!!MOB_SHEETS[m.texture] && loaded.includes(m.texture), id).toBe(true);
        expect(!m.heal && !m.summon, id).toBe(true);
      }
      for (const id of Object.keys(s.packWeights)) expect(!!MONSTERS[id].ranged, id).toBe(false);
    }
  });

  it('맵은 모두 걸어서 다 돌 수 있고, 넓이와 도는 거리가 비슷하다', () => {
    for (const m of maps) {
      const a = riftArea(base, { theme: 'fire', side: 'hellhound', ...m });
      const id = `${m.map} ${m.seed} ${m.flip}`;
      const f = generateFieldMap(
        { ...a.map, startLandmark: 'gate', poolChance: RIFT_THEMES.fire.look.poolChance, spawnPointCount: a.spawn.pointCount, minSpawnDistanceFromStart: SPAWN.minDistanceFromPlayer, landmarkClearance: SPAWN.landmarkClearance },
        new SeededRng(a.map.seed),
      );
      expect(f.monsterSpawnPoints.length, id).toBe(55);
      expect(!!f.landmarks.waypoint && !!f.landmarks.c, id).toBe(true);
      const W = f.width;
      const at = (p: { x: number; y: number }) => Math.floor(p.y) * W + Math.floor(p.x);
      const far = (from: { x: number; y: number }) => {
        const d = new Int32Array(f.tiles.length).fill(-1);
        const q = [at(from)];
        d[q[0]] = 0;
        for (let i = 0; i < q.length; i++) for (const e of [1, -1, W, -W]) if (f.tiles[q[i] + e] && d[q[i] + e] < 0) d[q.push(q[i] + e) && q[i] + e] = d[q[i]] + 1;
        return d;
      };
      // 가까운 무리부터 차례로 모두 들르는 거리
      let cur = f.playerStart;
      let tour = 0;
      const left = [...f.monsterSpawnPoints];
      while (left.length) {
        const d = far(cur);
        left.sort((p, q) => d[at(p)] - d[at(q)]);
        cur = left.shift()!;
        expect(d[at(cur)], id).toBeGreaterThan(-1);
        tour += d[at(cur)];
      }
      const walk = f.tiles.reduce((s, t) => s + t, 0);
      expect(walk > 3300 && walk < 3950, `${id} 넓이 ${walk}`).toBe(true);
      expect(tour > 550 && tour < 655, `${id} 거리 ${tour}`).toBe(true);
    }
  }, 60000);

  it('연달아 같은 땅·같은 맵 모양이 나오지 않고, 여러 판이면 모두 나온다', () => {
    const rng = new SeededRng(11);
    const seen = new Set<string>();
    let last: RiftRoll | null = null;
    for (let i = 0; i < 400; i++) {
      const r = rollRift(rng, last);
      expect(riftRollOk(r)).toBe(true);
      if (last) expect(r.theme !== last.theme && r.map !== last.map).toBe(true);
      seen.add(r.theme).add(r.map);
      last = r;
    }
    expect(seen.size).toBe(Object.keys(RIFT_THEMES).length + Object.keys(RIFT_MAPS).length);
    expect(riftRollOk({ ...last!, map: 'gone' })).toBe(false);
  });
});
