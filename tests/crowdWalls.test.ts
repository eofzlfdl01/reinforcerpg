import { describe, expect, it } from 'vitest';
import { isWalkable, moveWithCollision, shove, type Grid } from '../src/core/collision';
import { TILE_GROUND } from '../src/core/mapgen';
import { meleeIntent, STRIKE_REACH } from '../src/core/targeting';
import { SeededRng } from '../src/core/rng';

/** 글자 그림으로 땅 만들기: . = 땅, # = 벽 */
function grid(rows: string[]): Grid {
  const width = rows[0].length;
  const tiles = new Uint8Array(width * rows.length).fill(TILE_GROUND + 1);
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '.') tiles[y * width + x] = TILE_GROUND; }));
  return { width, height: rows.length, tiles };
}

describe('몸이 밀릴 때 벽', () => {
  const g = grid(['#####', '#...#', '#...#', '#...#', '#####']);

  it('벽 쪽으로 밀려도 벽 속으로 안 들어가고, 옆으로는 미끄러진다', () => {
    const a = { x: 1.1, y: 2.5 };
    shove(g, a, -0.5, 0);
    expect(a).toEqual({ x: 1.1, y: 2.5 });
    shove(g, a, -0.5, 0.3);
    expect(a.x).toBe(1.1);
    expect(a.y).toBeCloseTo(2.8);
    shove(g, a, 0.4, -0.3);
    expect(a.x).toBeCloseTo(1.5);
    expect(a.y).toBeCloseTo(2.5);
  });

  it('좁은 구석에 여럿이 한꺼번에 몰려도 벽 속에 끼는 몹이 없다 (균열 보스가 안 나오던 것)', () => {
    // 지도 왼쪽 끝의 막다른 두 칸
    const pocket = grid(['##########', '##########', '###..#####', '###.......', '##########', '##########']);
    const rng = new SeededRng(7);
    for (let round = 0; round < 30; round++) {
      const r = 0.32;
      const mobs = Array.from({ length: 14 }, () => ({ x: 3.5 + rng.next() * 0.02, y: 3.5 + rng.next() * 0.02 }));
      for (let f = 0; f < 90; f++) {
        for (const m of mobs) moveWithCollision(pocket, m, -0.03, (rng.next() - 0.5) * 0.04, r);
        for (let i = 0; i < mobs.length; i++)
          for (let j = i + 1; j < mobs.length; j++) {
            const a = mobs[i];
            const b = mobs[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            if (d >= r * 2 || d < 1e-4) continue;
            const push = (r * 2 - d) / 2;
            shove(pocket, a, (-dx / d) * push, (-dy / d) * push);
            shove(pocket, b, (dx / d) * push, (dy / d) * push);
          }
      }
      expect(mobs.filter((m) => !isWalkable(pocket, m.x, m.y))).toEqual([]);
    }
  });
});

describe('근접 공격을 누르고 있을 때', () => {
  const reach = 1.55;
  it('닿는 적이 있으면 조이스틱을 밀고 있어도 때린다', () => {
    expect(meleeIntent(true, 0.5, reach)).toBe('strike');
    expect(meleeIntent(false, reach * STRIKE_REACH, reach)).toBe('strike');
  });
  it('조이스틱을 밀면 멈추지 않고 걷는다 (적이 가까이 있든 없든)', () => {
    expect(meleeIntent(true, 3, reach)).toBe('walk');
    expect(meleeIntent(true, null, reach)).toBe('walk');
  });
  it('둘레에 적이 없을 때 톡 누르면 걷는 중에도 한 번 휘두르고, 적이 있으면 멈추지 않고 다가간다', () => {
    expect(meleeIntent(true, null, reach, true)).toBe('swing');
    expect(meleeIntent(true, 3, reach, true)).toBe('walk');
  });
  it('조이스틱을 놓으면 스스로 다가가고, 적이 없으면 허공에 휘두른다', () => {
    expect(meleeIntent(false, 3, reach)).toBe('approach');
    expect(meleeIntent(false, null, reach)).toBe('swing');
  });
});
