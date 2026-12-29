// 지형 충돌 (원 vs 막힌 칸). 순수 로직.

import { TILE_GROUND } from './mapgen';
import type { Vec2 } from './vec';

export interface Grid {
  width: number;
  height: number;
  tiles: Uint8Array;
}

export function isWalkable(g: Grid, x: number, y: number): boolean {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= g.width || ty >= g.height) return false;
  return g.tiles[ty * g.width + tx] === TILE_GROUND;
}

function blockedCell(g: Grid, tx: number, ty: number): boolean {
  if (tx < 0 || ty < 0 || tx >= g.width || ty >= g.height) return true;
  return g.tiles[ty * g.width + tx] !== TILE_GROUND;
}

/** 원을 막힌 칸 밖으로 밀어낸다 (pos를 직접 수정) */
function pushOut(g: Grid, pos: Vec2, r: number): void {
  const minX = Math.floor(pos.x - r);
  const maxX = Math.floor(pos.x + r);
  const minY = Math.floor(pos.y - r);
  const maxY = Math.floor(pos.y + r);
  for (let ty = minY; ty <= maxY; ty++) {
    for (let tx = minX; tx <= maxX; tx++) {
      if (!blockedCell(g, tx, ty)) continue;
      const cx = Math.max(tx, Math.min(pos.x, tx + 1));
      const cy = Math.max(ty, Math.min(pos.y, ty + 1));
      const dx = pos.x - cx;
      const dy = pos.y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2);
        pos.x += (dx / d) * (r - d);
        pos.y += (dy / d) * (r - d);
      } else {
        // 중심이 칸 안에 들어간 경우: 가장 가까운 면으로 밀기
        const left = pos.x - tx;
        const right = tx + 1 - pos.x;
        const top = pos.y - ty;
        const bottom = ty + 1 - pos.y;
        const m = Math.min(left, right, top, bottom);
        if (m === left) pos.x = tx - r;
        else if (m === right) pos.x = tx + 1 + r;
        else if (m === top) pos.y = ty - r;
        else pos.y = ty + 1 + r;
      }
    }
  }
}

/**
 * 몸이 부딪혀 밀려날 때: 벽 속으로는 안 들어가고 벽을 따라 미끄러진다 (pos를 직접 수정).
 * 벽 속에 끼면 때릴 수도 나올 수도 없어서, 균열에서 다 잡아도 보스가 안 나왔다
 */
export function shove(g: Grid, pos: Vec2, dx: number, dy: number): void {
  if (isWalkable(g, pos.x + dx, pos.y + dy)) {
    pos.x += dx;
    pos.y += dy;
  } else if (isWalkable(g, pos.x + dx, pos.y)) pos.x += dx;
  else if (isWalkable(g, pos.x, pos.y + dy)) pos.y += dy;
}

/** 원을 (dx, dy)만큼 이동하면서 벽에 미끄러지게 처리 */
export function moveWithCollision(g: Grid, pos: Vec2, dx: number, dy: number, r: number): void {
  // 큰 이동은 나눠서 (벽 통과 방지)
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / (r * 0.8)));
  const sx = dx / steps;
  const sy = dy / steps;
  for (let i = 0; i < steps; i++) {
    const ox = pos.x;
    const oy = pos.y;
    const onGround = isWalkable(g, ox, oy);
    pos.x += sx;
    pushOut(g, pos, r);
    pos.y += sy;
    pushOut(g, pos, r);
    // 좁은 틈에서는 여러 벽이 서로 밀어내다가 벽 속으로 들어갈 수 있다 → 되돌리고 벽을 따라 미끄러지기만
    if (onGround && !isWalkable(g, pos.x, pos.y)) {
      pos.x = ox;
      pos.y = oy;
      shove(g, pos, sx, sy);
    }
  }
}
