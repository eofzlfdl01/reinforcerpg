import { describe, expect, it } from 'vitest';
import { armorMultiplier, computeDamage } from '../src/core/combat';
import { levelPenaltyMul, rollMonsterDrops } from '../src/core/drops';
import { generateFieldMap, TILE_GROUND } from '../src/core/mapgen';
import { SeededRng } from '../src/core/rng';
import { AREAS, type FieldAreaData } from '../src/data/areas';

const ACT1_FIELD = AREAS.act1Field as FieldAreaData;

const fixed = (v: number) => ({ next: () => v });

describe('전투 공식', () => {
  it('방어 감쇠: 방어 0이면 1, 방어가 높을수록 감소, 한 방이 셀수록 덜 막힘', () => {
    expect(armorMultiplier(10, 0)).toBe(1);
    expect(armorMultiplier(50, 50)).toBeCloseTo(0.5);
    expect(armorMultiplier(200, 50)).toBeGreaterThan(armorMultiplier(20, 50));
  });

  it('무기 강화 방어 무시: 같은 방어에 더 많이 들어간다', () => {
    const atk = { weaponMin: 10, weaponMax: 10, enhanceMul: 1, flatBonus: 0, statBonusPct: 0, optionPct: 0, skillMul: 1, armorPen: 0, physical: true, crushingChance: 0 };
    const a = computeDamage(atk, { defense: 20 }, fixed(0.5)).amount;
    const b = computeDamage({ ...atk, armorPen: 0.36 }, { defense: 20 }, fixed(0.5)).amount;
    expect(b).toBeGreaterThan(a);
  });

  it('강타는 물리도 마법도 터진다 (장갑 강화가 모든 직업에 쓸모 있게)', () => {
    const atk = { weaponMin: 10, weaponMax: 10, enhanceMul: 1, flatBonus: 0, statBonusPct: 0, optionPct: 0, skillMul: 1, armorPen: 0, physical: false, crushingChance: 1 };
    for (const physical of [true, false]) {
      const r = computeDamage({ ...atk, physical }, { defense: 0 }, fixed(0));
      expect(r).toEqual({ amount: 15, crushing: true });
      expect(computeDamage({ ...atk, physical, crushingChance: 0 }, { defense: 0 }, fixed(0)).crushing).toBe(false);
    }
  });

  it('강타: 피해 ×1.5', () => {
    const atk = { weaponMin: 10, weaponMax: 10, enhanceMul: 1, flatBonus: 0, statBonusPct: 0, optionPct: 0, skillMul: 1, armorPen: 0, physical: true, crushingChance: 1 };
    expect(computeDamage(atk, { defense: 0 }, fixed(0)).amount).toBe(15);
  });
});

describe('드랍', () => {
  it('레벨 차이 패널티: 5 이하면 없음, 넘은 1레벨당 15%, 최저 10%', () => {
    expect(levelPenaltyMul(10, 5)).toBe(1);
    expect(levelPenaltyMul(11, 5)).toBeCloseTo(0.85);
    expect(levelPenaltyMul(50, 1)).toBeCloseTo(0.1);
  });

  it('골드는 약 90% 확률로 드랍', () => {
    const rng = new SeededRng(1);
    let gold = 0;
    for (let i = 0; i < 5000; i++) if (rollMonsterDrops({ monsterLevel: 2, playerLevel: 1 }, rng).some((d) => d.kind === 'gold')) gold++;
    expect(gold / 5000).toBeGreaterThan(0.87);
    expect(gold / 5000).toBeLessThan(0.93);
  });
});

describe('맵 생성', () => {
  it('걸을 수 있는 칸이 모두 시작 지점과 이어져 있다', () => {
    const map = generateFieldMap({ ...ACT1_FIELD.map, startLandmark: 'gate', spawnPointCount: 30, minSpawnDistanceFromStart: 16, landmarkClearance: 10 }, new SeededRng(ACT1_FIELD.map.seed));
    const W = map.width;
    const seen = new Uint8Array(map.tiles.length);
    const start = Math.floor(map.playerStart.y) * W + Math.floor(map.playerStart.x);
    const q = [start];
    seen[start] = 1;
    while (q.length) {
      const c = q.pop()!;
      const x = c % W;
      const y = (c - x) / W;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = (y + dy) * W + x + dx;
        if (map.tiles[n] === TILE_GROUND && !seen[n]) {
          seen[n] = 1;
          q.push(n);
        }
      }
    }
    let ground = 0;
    let reached = 0;
    for (let i = 0; i < map.tiles.length; i++) {
      if (map.tiles[i] === TILE_GROUND) {
        ground++;
        if (seen[i]) reached++;
      }
    }
    expect(reached).toBe(ground);
    expect(ground).toBeGreaterThan(1500);
    expect(map.monsterSpawnPoints.length).toBeGreaterThanOrEqual(20);
    // 랜드마크(준보스 굴, 제단 등)도 모두 이어져 있다
    for (const l of Object.values(map.landmarks)) expect(seen[Math.floor(l.y) * W + Math.floor(l.x)]).toBe(1);
  });
});
