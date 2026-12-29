import { describe, expect, it } from 'vitest';
import { isWalkable } from '../src/core/collision';
import { rollMonsterDrops, type DropContext, type DropResult } from '../src/core/drops';
import { chestDrops, fleeDir, pickHiddenSpots, thiefDrip, thiefDrops } from '../src/core/fieldEvents';
import { generateFieldMap } from '../src/core/mapgen';
import { reachableFrom } from '../src/core/placement';
import { SeededRng } from '../src/core/rng';
import { AREAS } from '../src/data/areas';
import { CHEST, THIEF } from '../src/data/fieldEvents';

const fields = Object.values(AREAS).flatMap((a) => (a.kind === 'field' && !a.rift && !a.arena ? [a] : []));
const mapOf = (f: (typeof fields)[number]) => generateFieldMap({ ...f.map, startLandmark: 'gate', spawnPointCount: 10, minSpawnDistanceFromStart: 16, landmarkClearance: 9 }, new SeededRng(f.map.seed));

describe('숨은 상자 자리', () => {
  it('다섯 장 모두: 필요한 만큼 나오고, 걸어서 갈 수 있고, 서로·입구와 떨어진 구석', () => {
    for (const f of fields) {
      const map = mapOf(f);
      const reach = reachableFrom(map, map.landmarks.gate);
      const avoid = Object.values(map.landmarks).slice(0, 1).concat(map.landmarks.gate, map.landmarks.altar).map((pos) => ({ pos, dist: CHEST.avoid }));
      const rng = new SeededRng(7);
      const spots = pickHiddenSpots(map, CHEST.count.max, rng, reach, avoid, CHEST.apart);
      expect(spots.length, f.id).toBeGreaterThanOrEqual(CHEST.count.min);
      const walls = (p: { x: number; y: number }) => {
        let n = 0;
        for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (!isWalkable(map, p.x + x, p.y + y)) n++;
        return n;
      };
      for (const s of spots) {
        expect(reach[Math.floor(s.y) * map.width + Math.floor(s.x)], f.id).toBe(1);
        expect(walls(s), f.id).toBeGreaterThan(4);
        for (const a of avoid) expect(Math.hypot(a.pos.x - s.x, a.pos.y - s.y)).toBeGreaterThanOrEqual(CHEST.avoid);
        for (const o of spots) if (o !== s) expect(Math.hypot(o.x - s.x, o.y - s.y)).toBeGreaterThanOrEqual(CHEST.apart);
      }
    }
  });
});

describe('도둑이 도망가는 방향', () => {
  const g = { width: 20, height: 20, tiles: new Uint8Array(400).fill(1) };
  it('트인 곳에서는 쫓아오는 쪽 반대로', () => {
    const d = fleeDir(g, { x: 10, y: 10 }, { x: 7, y: 10 }, null);
    expect(d.x).toBeGreaterThan(0.9);
  });
  it('벽에 막히면 벽으로 가지 않고 옆으로 돈다', () => {
    const d = fleeDir(g, { x: 19.2, y: 10 }, { x: 16, y: 10 }, null);
    expect(isWalkable(g, 19.2 + d.x * 0.6, 10 + d.y * 0.6)).toBe(true);
    expect(Math.abs(d.y)).toBeGreaterThan(0.6);
  });
});

describe('보상은 소소하게 (유저: 보상이 너무 좋으면 안 됨)', () => {
  const ctx = (monsterLevel: number, playerLevel = monsterLevel): DropContext => ({ monsterLevel, playerLevel });
  const sum = (d: DropResult[]) => ({
    gold: d.reduce((a, x) => a + (x.kind === 'gold' ? x.amount : 0), 0),
    items: d.filter((x) => x.kind === 'item').length,
    good: d.filter((x) => x.kind === 'item' && x.item.grade !== 'normal').length,
    top: d.filter((x) => x.kind === 'item' && (x.item.grade === 'unique' || x.item.grade === 'set')).length,
    stones: d.filter((x) => x.kind === 'stone').length,
  });
  it('상자 다섯 개를 다 열고 도둑까지 잡아도, 그 장 몹 500마리에서 얻는 양의 12% 안쪽', () => {
    const rng = new SeededRng(11);
    const N = 12000; // 표본이 적으면 운에 따라 11~12.4% 로 흔들림 (실제 약 11.7%)
    const batches = 1200;
    const add = (t: ReturnType<typeof sum>, d: DropResult[]) => {
      const s = sum(d);
      for (const k of Object.keys(t) as (keyof typeof t)[]) t[k] += s[k];
    };
    const ev = sum([]);
    const mobs = sum([]);
    const L = 15;
    for (let i = 0; i < N; i++) {
      for (let k = 0; k < CHEST.count.max; k++) add(ev, chestDrops(ctx(L), rng.next() < 0.35, rng));
      if (rng.next() < THIEF.chance) {
        add(ev, thiefDrops(ctx(L), rng));
        for (let k = 0; k < 4; k++) add(ev, thiefDrip(ctx(L), rng));
      }
    }
    for (let i = 0; i < 500 * batches; i++) add(mobs, rollMonsterDrops(ctx(L), rng));
    const pct = (k: keyof typeof ev) => ev[k] / N / (mobs[k] / batches);
    console.log('사건 보상 / 몹 500마리', Object.fromEntries(Object.keys(ev).map((k) => [k, `${(pct(k as keyof typeof ev) * 100).toFixed(1)}%`])));
    for (const k of ['gold', 'items', 'stones'] as const) {
      expect(pct(k), k).toBeGreaterThan(0.03);
      expect(pct(k), k).toBeLessThan(0.12);
    }
    expect(pct('top')).toBeLessThan(0.15);
  }, 60000);
  it('레벨이 훨씬 높은 캐릭터는 앞 장 상자에서 거의 못 얻는다', () => {
    const rng = new SeededRng(3);
    let n = 0;
    for (let i = 0; i < 1000; i++) n += sum(chestDrops(ctx(3, 50), true, rng)).items;
    expect(n).toBeLessThan(160);
  });
});
