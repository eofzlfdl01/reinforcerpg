// 길찾기용 흐름장(flow field). 플레이어 위치에서 BFS로 거리를 퍼뜨리고,
// 몬스터는 거리가 줄어드는 이웃 칸으로 이동해 나무를 돌아서 쫓아온다.
// [ONLINE] 파티 플레이 시 플레이어마다 흐름장이 필요하거나, 서버에서 몹 AI를 돌려야 한다.

import { TILE_GROUND } from './mapgen';
import type { Grid } from './collision';
import type { Vec2 } from './vec';

const DIRS: [number, number][] = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];

export class FlowField {
  private dist: Int16Array;
  private queue: Int32Array;
  private targetCell = -1;

  constructor(private grid: Grid, private maxDist: number) {
    this.dist = new Int16Array(grid.width * grid.height).fill(-1);
    this.queue = new Int32Array(grid.width * grid.height);
  }

  private walk(x: number, y: number): boolean {
    const g = this.grid;
    return x >= 0 && y >= 0 && x < g.width && y < g.height && g.tiles[y * g.width + x] === TILE_GROUND;
  }

  /** 목표(플레이어)가 다른 칸으로 옮겼을 때만 다시 계산 */
  update(target: Vec2): void {
    const W = this.grid.width;
    const tx = Math.floor(target.x);
    const ty = Math.floor(target.y);
    const cell = ty * W + tx;
    if (cell === this.targetCell) return;
    this.targetCell = cell;
    this.dist.fill(-1);
    if (!this.walk(tx, ty)) return;
    let head = 0;
    let tail = 0;
    this.dist[cell] = 0;
    this.queue[tail++] = cell;
    while (head < tail) {
      const c = this.queue[head++];
      const d = this.dist[c];
      if (d >= this.maxDist) continue;
      const cx = c % W;
      const cy = (c - cx) / W;
      for (const [dx, dy] of DIRS) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (!this.walk(nx, ny)) continue;
        // 대각선은 양옆이 모두 뚫려있을 때만 (모서리 끼임 방지)
        if (dx !== 0 && dy !== 0 && (!this.walk(cx + dx, cy) || !this.walk(cx, cy + dy))) continue;
        const n = ny * W + nx;
        if (this.dist[n] !== -1) continue;
        this.dist[n] = d + 1;
        this.queue[tail++] = n;
      }
    }
  }

  /** 이 위치까지의 거리(칸 수). 도달 불가면 -1 */
  distanceAt(x: number, y: number): number {
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    if (tx < 0 || ty < 0 || tx >= this.grid.width || ty >= this.grid.height) return -1;
    return this.dist[ty * this.grid.width + tx];
  }

  /** 이 위치에서 다음으로 향할 칸의 중심 (없으면 null) */
  nextStep(x: number, y: number): Vec2 | null {
    const W = this.grid.width;
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    const here = this.distanceAt(x, y);
    if (here <= 0) return null;
    let best = here;
    let bx = 0;
    let by = 0;
    let found = false;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (!this.walk(nx, ny)) continue;
      if (dx !== 0 && dy !== 0 && (!this.walk(cx + dx, cy) || !this.walk(cx, cy + dy))) continue;
      const d = this.dist[ny * W + nx];
      if (d >= 0 && d < best) {
        best = d;
        bx = nx;
        by = ny;
        found = true;
      }
    }
    return found ? { x: bx + 0.5, y: by + 0.5 } : null;
  }
}
