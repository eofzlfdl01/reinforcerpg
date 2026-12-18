import { describe, expect, it } from 'vitest';
import { actProgress, addToInventory, createCharacter, equipFromInventory, wpKey } from '../src/core/character';
import { generateFieldMap, generateTownMap, TILE_GROUND } from '../src/core/mapgen';
import { generateItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { deriveStats } from '../src/core/stats';
import { AREAS, type FieldAreaData } from '../src/data/areas';
import { MONSTERS } from '../src/data/monsters';
import { SETS } from '../src/data/sets';

describe('세트 아이템', () => {
  it('세트 등급은 세트 부위 이름과 setId를 가진다', () => {
    const it = generateItem(20, 'set', new SeededRng(9));
    expect(it.setId).toBeTruthy();
    const set = SETS.find((s) => s.id === it.setId)!;
    expect(set.pieces.some((p) => p.name === it.name && p.slot === it.slot)).toBe(true);
  });

  it('3세트를 입으면 세트 효과가 붙는다', () => {
    const c = createCharacter('t');
    const rng = new SeededRng(10);
    const hunter = SETS.find((s) => s.id === 'hunter')!;
    let made = 0;
    for (let i = 0; i < 900 && made < 3; i++) {
      const it = generateItem(1, 'set', rng, hunter.pieces[made].slot);
      if (it.setId !== 'hunter') continue;
      it.reqLevel = 1;
      addToInventory(c, it);
      equipFromInventory(c, c.inventory.indexOf(it));
      made++;
    }
    expect(made).toBe(3);
    const s = deriveStats(c);
    expect(s.atkSpdPct).toBeGreaterThanOrEqual(12);
  });
});

describe('액트·난이도', () => {
  it('모든 필드 몬스터·보스가 정의되어 있다', () => {
    for (const a of Object.values(AREAS)) {
      if (a.kind !== 'field') continue;
      for (const id of Object.keys(a.spawn.packWeights)) expect(MONSTERS[id], id).toBeTruthy();
      for (const sb of a.subbosses) expect(MONSTERS[sb.id], sb.id).toBeTruthy();
      if (a.boss) expect(MONSTERS[a.boss.id]).toBeTruthy();
      for (const m of Object.values(MONSTERS)) if (m.summon) expect(MONSTERS[m.summon.id], m.summon.id).toBeTruthy();
    }
  });

  it('모든 액트 맵의 랜드마크가 이어져 있다', () => {
    for (const a of Object.values(AREAS)) {
      if (a.kind !== 'field') continue;
      const f = a as FieldAreaData;
      const map = generateFieldMap({ ...f.map, startLandmark: 'gate', spawnPointCount: 20, minSpawnDistanceFromStart: 16, landmarkClearance: 10 }, new SeededRng(f.map.seed));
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
      for (const [id, l] of Object.entries(map.landmarks)) expect(seen[Math.floor(l.y) * W + Math.floor(l.x)], `${a.id}:${id}`).toBe(1);
    }
  });

  it('진행 상황과 웨이포인트는 난이도마다 따로', () => {
    const c = createCharacter('t');
    actProgress(c, 1).bossKilled = true;
    c.difficulty = 'hard';
    expect(actProgress(c, 1).bossKilled).toBe(false);
    expect(wpKey(c, 'wp_act1Town')).toBe('hard:wp_act1Town');
  });
});

describe('마을 지도', () => {
  it('모닥불 위에 숲 가장자리 나무가 심어지지 않는다', () => {
    for (const a of Object.values(AREAS)) {
      if (a.kind !== 'town') continue;
      const blocked = a.npcs.filter((n) => n.id !== 'gate' && n.id !== 'waypoint').map((n) => ({ x: n.x, y: n.y }));
      const map = generateTownMap(a.width, a.height, a.spawn, blocked, a.decos, new SeededRng(a.act * 101));
      const fire = map.props.find((p) => p.kind === 'campfire')!;
      const near = map.props.filter((p) => (p.kind === 'tree' || p.kind === 'deadTree') && Math.hypot(p.x - fire.x, p.y - fire.y) < 1.5);
      expect(near, a.id).toEqual([]);
    }
  });
});
