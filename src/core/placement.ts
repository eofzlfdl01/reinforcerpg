// 입장할 때마다 바뀌는 배치: 몹 무리 지점, 준보스 위치. 순수 로직.
// 화면(아이소메트릭) 기준 방향: 맵 (0,0) 모서리가 12시, (1,1)이 6시, (1,0)이 3시, (0,1)이 9시.
// 보스 제단은 12시 쪽에 고정, 준보스는 3시·6시·9시 구역에 하나씩 무작위로 (유저 결정).
// [ONLINE] 파티에서는 서버(호스트)가 배치를 정해 모두에게 알려야 한다.

import { isWalkable, type Grid } from './collision';
import { randInt, type Rng } from './rng';
import type { Vec2 } from './vec';

export type Clock = 3 | 6 | 9 | 12;

/** 맵 중심에서 본 화면 방향 (몇 시 쪽인지) */
export function clockOf(x: number, y: number, cx: number, cy: number): Clock {
  const sx = x - cx - (y - cy);
  const sy = x - cx + (y - cy);
  if (Math.abs(sx) >= Math.abs(sy)) return sx > 0 ? 3 : 9;
  return sy > 0 ? 6 : 12;
}

/** start에서 걸어서 갈 수 있는 칸 (1 = 갈 수 있음) */
export function reachableFrom(g: Grid, start: Vec2): Uint8Array {
  const W = g.width;
  const seen = new Uint8Array(W * g.height);
  const sx = Math.floor(start.x);
  const sy = Math.floor(start.y);
  if (!isWalkable(g, sx + 0.5, sy + 0.5)) return seen;
  const queue = [sy * W + sx];
  seen[queue[0]] = 1;
  for (let qi = 0; qi < queue.length; qi++) {
    const i = queue[qi];
    const x = i % W;
    const y = (i - x) / W;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= g.height) continue;
      const ni = ny * W + nx;
      if (seen[ni] || !isWalkable(g, nx + 0.5, ny + 0.5)) continue;
      seen[ni] = 1;
      queue.push(ni);
    }
  }
  return seen;
}

/** 주변 r칸이 모두 걸을 수 있는지 (싸울 공간) */
function roomy(g: Grid, x: number, y: number, r: number): boolean {
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r && !isWalkable(g, x + dx, y + dy)) return false;
  return true;
}

export interface Avoid {
  pos: Vec2;
  dist: number;
}

/**
 * clock 구역 안에서 무작위 지점: 맵 바깥쪽(중심에서 minCenterFrac×크기 이상), 걸어서 갈 수 있고,
 * 주변이 넓고, avoid 지점들과 떨어진 곳. 못 찾으면 조건을 조금씩 풀어서 다시 찾는다.
 */
export function pickSpotInClock(g: Grid, clock: Clock, rng: Rng, reach: Uint8Array, avoid: Avoid[], minCenterFrac = 0.22): Vec2 | null {
  const W = g.width;
  const H = g.height;
  const cx = W / 2;
  const cy = H / 2;
  for (const relax of [1, 0.75, 0.5, 0.25]) {
    for (let t = 0; t < 4000; t++) {
      const x = randInt(rng, 4, W - 5) + 0.5;
      const y = randInt(rng, 4, H - 5) + 0.5;
      if (!reach[Math.floor(y) * W + Math.floor(x)]) continue;
      if (clockOf(x, y, cx, cy) !== clock) continue;
      if (Math.hypot(x - cx, y - cy) < minCenterFrac * W * relax) continue;
      if (avoid.some((a) => Math.hypot(a.pos.x - x, a.pos.y - y) < a.dist * relax)) continue;
      if (!roomy(g, x, y, relax >= 0.5 ? 3 : 1)) continue;
      return { x, y };
    }
  }
  return null;
}

/** 몹 무리 지점: 입장할 때마다 새로 뽑는다 (시작점·피할 곳과 떨어지게, 서로 떨어지게) */
export function pickSpawnPoints(g: Grid, count: number, rng: Rng, reach: Uint8Array, start: Vec2, minFromStart: number, avoid: Avoid[]): Vec2[] {
  const W = g.width;
  const cells: number[] = [];
  for (let i = 0; i < reach.length; i++) if (reach[i]) cells.push(i);
  const out: Vec2[] = [];
  let tries = 0;
  while (out.length < count && tries++ < count * 60 && cells.length) {
    const c = cells[randInt(rng, 0, cells.length - 1)];
    const pt = { x: (c % W) + 0.5, y: Math.floor(c / W) + 0.5 };
    if (Math.hypot(pt.x - start.x, pt.y - start.y) < minFromStart) continue;
    if (avoid.some((a) => Math.hypot(a.pos.x - pt.x, a.pos.y - pt.y) < a.dist)) continue;
    if (out.some((s) => (s.x - pt.x) ** 2 + (s.y - pt.y) ** 2 < 30)) continue;
    out.push(pt);
  }
  return out;
}
