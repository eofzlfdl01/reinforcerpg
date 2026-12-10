// 필드 맵 생성 (순수 로직). 구불구불한 길 + 공터 + 막다른 샛길.
// 그리드 1칸 = 캐릭터 크기 1.

import { randInt, randRange, chance, type Rng } from './rng';
import type { Vec2 } from './vec';

export const TILE_FOREST = 0; // 막힘 (나무가 빽빽함)
export const TILE_GROUND = 1; // 걸을 수 있음

export type PropKind = 'tree' | 'deadTree' | 'rock' | 'stump';
export type DecorKind = 'grass' | 'bones' | 'pebbles' | 'blood';

export interface MapProp {
  kind: PropKind;
  x: number; // 월드 좌표 (칸 중심 + 약간의 흔들림)
  y: number;
  scale: number;
  variant: number;
}

export interface MapDecor {
  kind: DecorKind;
  x: number;
  y: number;
  variant: number;
}

export interface FieldMap {
  width: number;
  height: number;
  tiles: Uint8Array;
  /** 바닥 색 변형 0~3 */
  groundVariant: Uint8Array;
  props: MapProp[];
  decor: MapDecor[];
  playerStart: Vec2;
  monsterSpawnPoints: Vec2[];
}

export interface MapGenParams {
  width: number;
  height: number;
  waypointCount: number;
  pathWidth: { min: number; max: number };
  connectorWidth: { min: number; max: number };
  sideTrailWidth: { min: number; max: number };
  clearingCount: number;
  clearingRadius: { min: number; max: number };
  sideTrailCount: number;
  sideTrailLength: { min: number; max: number };
  scatterDensity: number;
  decorDensity: number;
  spawnPointCount: number;
  minSpawnDistanceFromStart: number;
}

const BORDER = 3;

export function generateFieldMap(p: MapGenParams, rng: Rng): FieldMap {
  const { width: W, height: H } = p;
  const tiles = new Uint8Array(W * H); // 전부 숲으로 시작
  const idx = (x: number, y: number) => y * W + x;
  const inside = (x: number, y: number) => x >= BORDER && y >= BORDER && x < W - BORDER && y < H - BORDER;

  const carve = (cx: number, cy: number, r: number) => {
    const r2 = r * r;
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if (!inside(x, y)) continue;
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        if (dx * dx + dy * dy <= r2) tiles[idx(x, y)] = TILE_GROUND;
      }
    }
  };

  // 비틀거리며 a에서 b로 가는 길 파기
  const carvePath = (a: Vec2, b: Vec2, widthMin: number, widthMax: number) => {
    let x = a.x;
    let y = a.y;
    let wobble = 0;
    let guard = 0;
    while ((x - b.x) ** 2 + (y - b.y) ** 2 > 1 && guard++ < 2000) {
      const ang = Math.atan2(b.y - y, b.x - x);
      wobble += randRange(rng, -0.5, 0.5);
      wobble = Math.max(-1.1, Math.min(1.1, wobble));
      x += Math.cos(ang + wobble) * 0.7;
      y += Math.sin(ang + wobble) * 0.7;
      x = Math.max(BORDER + 1, Math.min(W - BORDER - 2, x));
      y = Math.max(BORDER + 1, Math.min(H - BORDER - 2, y));
      carve(x, y, randRange(rng, widthMin, widthMax) / 2 + 0.3);
    }
  };

  const groundCells = () => {
    const list: number[] = [];
    for (let i = 0; i < tiles.length; i++) if (tiles[i] === TILE_GROUND) list.push(i);
    return list;
  };

  // 1) 지그재그로 맵을 훑는 경유 지점 → 주 도로
  const rows = 3;
  const perRow = Math.max(2, Math.ceil(p.waypointCount / rows));
  const waypoints: Vec2[] = [];
  for (let r = 0; r < rows; r++) {
    const bandY = H - BORDER - 8 - ((H - 2 * BORDER - 16) * r) / (rows - 1);
    for (let i = 0; i < perRow; i++) {
      const t = i / (perRow - 1);
      const tx = r % 2 === 0 ? t : 1 - t;
      waypoints.push({
        x: BORDER + 8 + tx * (W - 2 * BORDER - 16) + randRange(rng, -4, 4),
        y: bandY + randRange(rng, -6, 6),
      });
    }
  }
  for (let i = 0; i < waypoints.length - 1; i++) {
    carvePath(waypoints[i], waypoints[i + 1], p.pathWidth.min, p.pathWidth.max);
  }
  for (const w of waypoints) carve(w.x, w.y, randRange(rng, 6, 8));

  // 2) 다른 줄을 잇는 지름길
  if (waypoints.length > 4) {
    carvePath(waypoints[1], waypoints[waypoints.length - 2], p.connectorWidth.min, p.connectorWidth.max);
  }

  // 3) 길에서 살짝 비켜난 공터
  let cells = groundCells();
  for (let i = 0; i < p.clearingCount; i++) {
    const c = cells[randInt(rng, 0, cells.length - 1)];
    const cx = c % W;
    const cy = Math.floor(c / W);
    const ox = cx + randRange(rng, -8, 8);
    const oy = cy + randRange(rng, -8, 8);
    carvePath({ x: cx, y: cy }, { x: ox, y: oy }, p.connectorWidth.min, p.connectorWidth.max);
    carve(ox, oy, randRange(rng, p.clearingRadius.min, p.clearingRadius.max));
  }

  // 4) 막다른 샛길 (끝에 작은 공터)
  cells = groundCells();
  for (let i = 0; i < p.sideTrailCount; i++) {
    const c = cells[randInt(rng, 0, cells.length - 1)];
    const sx = c % W;
    const sy = Math.floor(c / W);
    const ang = randRange(rng, 0, Math.PI * 2);
    const L = randRange(rng, p.sideTrailLength.min, p.sideTrailLength.max);
    const ex = Math.max(BORDER + 3, Math.min(W - BORDER - 4, sx + Math.cos(ang) * L));
    const ey = Math.max(BORDER + 3, Math.min(H - BORDER - 4, sy + Math.sin(ang) * L));
    carvePath({ x: sx, y: sy }, { x: ex, y: ey }, p.sideTrailWidth.min, p.sideTrailWidth.max);
    carve(ex, ey, randRange(rng, 3.5, 5));
  }

  // 5) 길 위에 흩어진 장애물. 서로 붙지 않고 주변 8칸이 비어있을 때만 → 길이 막히지 않음
  const props: MapProp[] = [];
  const scattered = new Uint8Array(W * H);
  for (let y = BORDER + 2; y < H - BORDER - 2; y++) {
    for (let x = BORDER + 2; x < W - BORDER - 2; x++) {
      if (tiles[idx(x, y)] !== TILE_GROUND) continue;
      if (!chance(rng, p.scatterDensity)) continue;
      let ok = true;
      for (let dy = -2; dy <= 2 && ok; dy++) {
        for (let dx = -2; dx <= 2 && ok; dx++) {
          const n = idx(x + dx, y + dy);
          if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && tiles[n] !== TILE_GROUND) ok = false;
          if (scattered[n]) ok = false;
        }
      }
      if (!ok) continue;
      tiles[idx(x, y)] = TILE_FOREST;
      scattered[idx(x, y)] = 1;
      const r = rng.next();
      props.push({
        kind: r < 0.45 ? 'deadTree' : r < 0.75 ? 'rock' : 'stump',
        x: x + 0.5,
        y: y + 0.5,
        scale: randRange(rng, 0.85, 1.15),
        variant: randInt(rng, 0, 3),
      });
    }
  }

  // 6) 숲 가장자리 나무 (걸을 수 있는 칸 근처의 숲 칸)
  const nearGround = (x: number, y: number, r: number) => {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        if (tiles[idx(nx, ny)] === TILE_GROUND) return true;
      }
    }
    return false;
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (tiles[idx(x, y)] !== TILE_FOREST || scattered[idx(x, y)]) continue;
      const edge = nearGround(x, y, 1);
      if (!edge && !nearGround(x, y, 3)) continue;
      if (!chance(rng, edge ? 0.8 : 0.45)) continue;
      props.push({
        kind: chance(rng, 0.65) ? 'tree' : 'deadTree',
        x: x + 0.5 + randRange(rng, -0.25, 0.25),
        y: y + 0.5 + randRange(rng, -0.25, 0.25),
        scale: randRange(rng, 0.9, 1.35),
        variant: randInt(rng, 0, 3),
      });
    }
  }

  // 7) 바닥 장식 + 바닥 색 변형
  const decor: MapDecor[] = [];
  const groundVariant = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      groundVariant[idx(x, y)] = randInt(rng, 0, 3);
      if (tiles[idx(x, y)] !== TILE_GROUND || !chance(rng, p.decorDensity)) continue;
      const r = rng.next();
      decor.push({
        kind: r < 0.55 ? 'grass' : r < 0.75 ? 'pebbles' : r < 0.92 ? 'bones' : 'blood',
        x: x + randRange(rng, 0.1, 0.9),
        y: y + randRange(rng, 0.1, 0.9),
        variant: randInt(rng, 0, 3),
      });
    }
  }

  // 8) 시작 지점 + 몬스터 무리 지점 (서로 8칸 이상 떨어지게)
  const playerStart = findNearestGround(tiles, W, H, waypoints[0].x, waypoints[0].y);
  const spawnPoints: Vec2[] = [];
  cells = groundCells();
  let tries = 0;
  while (spawnPoints.length < p.spawnPointCount && tries++ < 5000) {
    const c = cells[randInt(rng, 0, cells.length - 1)];
    const pt = { x: (c % W) + 0.5, y: Math.floor(c / W) + 0.5 };
    if ((pt.x - playerStart.x) ** 2 + (pt.y - playerStart.y) ** 2 < p.minSpawnDistanceFromStart ** 2) continue;
    if (spawnPoints.some((s) => (s.x - pt.x) ** 2 + (s.y - pt.y) ** 2 < 64)) continue;
    spawnPoints.push(pt);
  }

  return { width: W, height: H, tiles, groundVariant, props, decor, playerStart, monsterSpawnPoints: spawnPoints };
}

export function findNearestGround(tiles: Uint8Array, W: number, H: number, fx: number, fy: number): Vec2 {
  const sx = Math.floor(fx);
  const sy = Math.floor(fy);
  for (let r = 0; r < Math.max(W, H); r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = sx + dx;
        const y = sy + dy;
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        if (tiles[y * W + x] === TILE_GROUND) return { x: x + 0.5, y: y + 0.5 };
      }
    }
  }
  return { x: fx, y: fy };
}
