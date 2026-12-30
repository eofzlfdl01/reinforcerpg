import { describe, expect, it } from 'vitest';
import { generateFieldMap } from '../src/core/mapgen';
import { clockOf, pickSpawnPoints, pickSpotInClock, reachableFrom, type Clock } from '../src/core/placement';
import { SeededRng } from '../src/core/rng';
import { PackCount, Spawner } from '../src/core/spawner';
import { AREAS, type FieldAreaData } from '../src/data/areas';
import { MONSTERS } from '../src/data/monsters';
import { SPAWN } from '../src/data/spawn';

describe('입장할 때마다 바뀌는 배치', () => {
  it('제단은 12시, 입구는 6시 쪽', () => {
    expect(clockOf(30, 30, 100, 100)).toBe(12);
    expect(clockOf(170, 170, 100, 100)).toBe(6);
    expect(clockOf(170, 30, 100, 100)).toBe(3);
    expect(clockOf(30, 170, 100, 100)).toBe(9);
  });

  it('모든 액트에서 준보스 3마리가 3·6·9시 구역에 하나씩, 걸어서 갈 수 있고 입구·제단과 떨어진 곳에', () => {
    for (const a of Object.values(AREAS)) {
      if (a.kind !== 'field' || a.rift || a.arena) continue;
      const f = a as FieldAreaData;
      const map = generateFieldMap({ ...f.map, startLandmark: 'gate', spawnPointCount: 10, minSpawnDistanceFromStart: 16, landmarkClearance: 10 }, new SeededRng(f.map.seed));
      const reach = reachableFrom(map, map.landmarks.gate);
      const lm = map.landmarks;
      const S = SPAWN.subboss;
      for (let run = 0; run < 5; run++) {
        const rng = new SeededRng(100 + run);
        const picked: { x: number; y: number }[] = [];
        for (const clock of [3, 6, 9] as Clock[]) {
          const p = pickSpotInClock(map, clock, rng, reach, [
            { pos: lm.gate, dist: S.fromGate },
            { pos: lm.altar, dist: S.fromAltar },
            ...picked.map((q) => ({ pos: q, dist: S.apart })),
          ], S.minCenterFrac);
          expect(p, `${f.id} ${clock}시`).not.toBeNull();
          expect(clockOf(p!.x, p!.y, map.width / 2, map.height / 2)).toBe(clock);
          expect(reach[Math.floor(p!.y) * map.width + Math.floor(p!.x)]).toBe(1);
          expect(Math.hypot(p!.x - lm.gate.x, p!.y - lm.gate.y)).toBeGreaterThanOrEqual(S.fromGate * 0.5);
          picked.push(p!);
        }
      }
    }
  });

  it('몹 무리 지점은 입장마다 달라진다', () => {
    const f = AREAS.act1Field as FieldAreaData;
    const map = generateFieldMap({ ...f.map, startLandmark: 'gate', spawnPointCount: 10, minSpawnDistanceFromStart: 16, landmarkClearance: 10 }, new SeededRng(f.map.seed));
    const reach = reachableFrom(map, map.landmarks.gate);
    const a = pickSpawnPoints(map, 50, new SeededRng(1), reach, map.playerStart, 16, []);
    const b = pickSpawnPoints(map, 50, new SeededRng(2), reach, map.playerStart, 16, []);
    expect(a.length).toBe(50);
    expect(a.map((p) => `${p.x},${p.y}`).join()).not.toBe(b.map((p) => `${p.x},${p.y}`).join());
  });

  it('필드는 리젠 없음: 전멸한 무리는 다시 안 생기고, 멀어졌다 오면 남은 수만큼만', () => {
    const f = AREAS.act1Field as FieldAreaData;
    const map = { width: 100, height: 100, tiles: new Uint8Array(100 * 100).fill(1) };
    const sp = new Spawner([{ x: 50, y: 50 }], map, new SeededRng(3), f.spawn.packWeights, 1, f.spawn.respawnMul);
    const first = sp.update(0, { x: 50, y: 60 }, () => 0);
    expect(first.spawn.length).toBe(1);
    const id = first.spawn[0].monsterId;
    // 2마리 남기고 멀어짐 → 치움
    const away = sp.update(1, { x: 50, y: 99 + 100 }, () => 2, () => false, () => ({ id, n: 2 }));
    expect(away.despawn).toEqual([0]);
    // 다시 오면 같은 몹 2마리
    const back = sp.update(2, { x: 50, y: 60 }, () => 0);
    expect(back.spawn[0].monsterId).toBe(id);
    expect(back.spawn[0].positions.length).toBe(2);
    // 전멸 → 아주 오래 지나도 안 생김
    sp.update(3, { x: 50, y: 60 }, () => 0);
    expect(sp.update(100000, { x: 50, y: 90 }, () => 0).spawn.length).toBe(0);
  });

  it('여러 발 쏘는 몹은 한 무리에 3마리까지, 나머지는 그 장의 근거리 몹. 한 발씩 쏘는 몹 무리는 그대로', () => {
    const map = { width: 100, height: 100, tiles: new Uint8Array(100 * 100).fill(1) };
    for (const [area, multi, single] of [['act3Field', 'sandArcher', 'sandPriest'], ['act5Field', 'demonArcher', 'flamePriest']] as const) {
      const f = AREAS[area] as FieldAreaData;
      let packs = 0;
      let plain = 0;
      for (let s = 0; s < 400; s++) {
        const sp = new Spawner([{ x: 50, y: 50 }], map, new SeededRng(s), f.spawn.packWeights, f.spawn.packMul, f.spawn.respawnMul);
        const r = sp.update(0, { x: 50, y: 70 }, () => 0).spawn[0];
        expect(r.monsterId).not.toBe(multi);
        if (r.monsterId === single) {
          plain++;
          expect(r.mix).toBeUndefined();
        }
        if (!r.mix) continue;
        packs++;
        expect(r.mix.monsterId).toBe(multi);
        expect(r.mix.positions.length).toBe(SPAWN.multiShotMax);
        // 무리 크기는 전과 같음 (3~4마리 × 1.9)
        expect([6, 8]).toContain(r.positions.length + r.mix.positions.length);
        const d = MONSTERS[r.monsterId];
        expect(!d.ranged && !d.deathBurst && !d.summon && d.archetype !== 'tank', r.monsterId).toBe(true);
        // 둘을 잡고 멀어졌다 오면 남은 그대로 (궁수 2 + 근거리 2)
        const pc = new PackCount(1);
        for (const id of [multi, r.monsterId, multi, r.monsterId]) pc.add(0, id);
        sp.update(1, { x: 50, y: 199 }, () => pc.n[0], () => false, () => pc.kept(0));
        const back = sp.update(2, { x: 50, y: 70 }, () => 0).spawn[0];
        expect([back.monsterId, back.positions.length, back.mix?.monsterId, back.mix?.positions.length]).toEqual([r.monsterId, 2, multi, 2]);
      }
      expect(packs).toBeGreaterThan(20);
      expect(plain).toBeGreaterThan(20);
    }
  });

  it('여러 발 쏘는 몹만 남은 무리는 그 수만큼만 다시 생긴다', () => {
    const pc = new PackCount(2);
    pc.add(0, 'demonArcher');
    pc.add(0, 'demonArcher');
    expect(pc.kept(0)).toEqual({ id: 'demonArcher', n: 2 });
    expect(pc.kept(1)).toBeNull();
  });
});
