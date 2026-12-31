// 맵 생성 (순수 로직).
// 필드: 랜드마크(마을 입구, 웨이포인트, 빈터, 보스 제단 등)를 구불구불한 길로 잇고
//       공터·막다른 샛길을 더해 탐험감을 만든다.
// 마을: 울타리로 둘러싼 작은 야영지.
// 그리드 1칸 = 캐릭터 크기 1.

import { randInt, randRange, chance, type Rng } from './rng';
import type { Vec2 } from './vec';

export const TILE_FOREST = 0; // 막힘
export const TILE_GROUND = 1; // 걸을 수 있음

export type PropKind = 'tree' | 'deadTree' | 'rock' | 'stump' | 'fence' | 'tent' | 'crate' | 'campfire' | 'torch' | 'build';
export type DecorKind = 'grass' | 'bones' | 'pebbles' | 'pool';

export interface MapProp {
  kind: PropKind;
  x: number;
  y: number;
  scale: number;
  variant: number;
  /** 마을마다 다른 그림 (data/townArt.ts) */
  art?: string;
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
  groundVariant: Uint8Array;
  props: MapProp[];
  decor: MapDecor[];
  playerStart: Vec2;
  monsterSpawnPoints: Vec2[];
  /** 랜드마크 id → 실제 위치 (걸을 수 있는 칸 중심) */
  landmarks: Record<string, Vec2>;
}

export interface LandmarkSpec {
  id: string;
  fx: number;
  fy: number;
  radius: number;
}

export interface MapGenParams {
  width: number;
  height: number;
  landmarks: LandmarkSpec[];
  routes: string[][];
  /** 처음 서는 랜드마크 */
  startLandmark: string;
  pathWidth: { min: number; max: number };
  connectorWidth: { min: number; max: number };
  sideTrailWidth: { min: number; max: number };
  clearingCount: number;
  clearingRadius: { min: number; max: number };
  sideTrailCount: number;
  sideTrailLength: { min: number; max: number };
  scatterDensity: number;
  decorDensity: number;
  /** 걸을 수 있는 곳을 spine(없으면 대각선 x≈y) 주변 띠로 제한 (맵 크기 비율, 0/없음 = 제한 없음) */
  band?: number;
  /** 길의 뼈대: 이 랜드마크를 잇는 꺾은선 (필드가 S자로 굽는 모양) */
  spine?: string[];
  /** 길목 랜드마크: 공터·샛길이 이 근처를 넓히지 않는다 */
  chokes?: string[];
  /** 바닥 웅덩이(핏자국·독·용암) 비율 */
  poolChance?: number;
  spawnPointCount: number;
  minSpawnDistanceFromStart: number;
  landmarkClearance: number;
}

const BORDER = 3;

/** 점에서 선분까지 거리 */
function distToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

export function generateFieldMap(p: MapGenParams, rng: Rng): FieldMap {
  const { width: W, height: H } = p;
  const tiles = new Uint8Array(W * H);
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

  const carvePath = (a: Vec2, b: Vec2, widthMin: number, widthMax: number) => {
    let x = a.x;
    let y = a.y;
    let wobble = 0;
    let guard = 0;
    while ((x - b.x) ** 2 + (y - b.y) ** 2 > 1 && guard++ < 4000) {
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

  // 1) 랜드마크 위치
  const lm: Record<string, Vec2> = {};
  const lmSpec: Record<string, LandmarkSpec> = {};
  for (const l of p.landmarks) {
    lm[l.id] = { x: l.fx * W, y: l.fy * H };
    lmSpec[l.id] = l;
  }

  // 2) 길: 랜드마크 사이를 중간 경유점 하나를 거쳐 비틀거리며 잇는다
  for (const route of p.routes) {
    for (let i = 0; i < route.length - 1; i++) {
      const a = lm[route[i]];
      const b = lm[route[i + 1]];
      const mid = {
        x: (a.x + b.x) / 2 + randRange(rng, -1, 1) * Math.abs(b.y - a.y) * 0.25,
        y: (a.y + b.y) / 2 + randRange(rng, -1, 1) * Math.abs(b.x - a.x) * 0.25,
      };
      carvePath(a, mid, p.pathWidth.min, p.pathWidth.max);
      carvePath(mid, b, p.pathWidth.min, p.pathWidth.max);
    }
  }
  for (const l of p.landmarks) carve(lm[l.id].x, lm[l.id].y, l.radius);

  // 띠·길목 제한: 뼈대에서 너무 멀거나 길목에 가까우면 넓히지 않는다
  const bandHalf = (p.band ?? 0) * Math.max(W, H);
  const chokePts = (p.chokes ?? []).map((id) => lm[id]).filter(Boolean);
  const spine = (p.spine ?? []).map((id) => lm[id]);
  const fromSpine = (x: number, y: number) =>
    spine.length < 2 ? Math.abs(x - y) / Math.SQRT2 : Math.min(...spine.slice(1).map((b, i) => distToSegment({ x, y }, spine[i], b)));
  const allowed = (x: number, y: number, extra: number) => {
    if (bandHalf > 0 && fromSpine(x, y) > bandHalf) return false;
    return !chokePts.some((c) => (c.x - x) ** 2 + (c.y - y) ** 2 < (12 + extra) ** 2);
  };

  // 3) 공터
  let cells = groundCells();
  for (let i = 0; i < p.clearingCount; i++) {
    const c = cells[randInt(rng, 0, cells.length - 1)];
    const cx = c % W;
    const cy = Math.floor(c / W);
    const ox = cx + randRange(rng, -10, 10);
    const oy = cy + randRange(rng, -10, 10);
    if (!allowed(cx, cy, 0) || !allowed(ox, oy, 8)) continue;
    carvePath({ x: cx, y: cy }, { x: ox, y: oy }, p.connectorWidth.min, p.connectorWidth.max);
    carve(ox, oy, randRange(rng, p.clearingRadius.min, p.clearingRadius.max));
  }

  // 4) 막다른 샛길
  cells = groundCells();
  for (let i = 0; i < p.sideTrailCount; i++) {
    const c = cells[randInt(rng, 0, cells.length - 1)];
    const sx = c % W;
    const sy = Math.floor(c / W);
    const ang = randRange(rng, 0, Math.PI * 2);
    const L = randRange(rng, p.sideTrailLength.min, p.sideTrailLength.max);
    const ex = Math.max(BORDER + 4, Math.min(W - BORDER - 5, sx + Math.cos(ang) * L));
    const ey = Math.max(BORDER + 4, Math.min(H - BORDER - 5, sy + Math.sin(ang) * L));
    if (!allowed(sx, sy, 0) || !allowed(ex, ey, 6)) continue;
    carvePath({ x: sx, y: sy }, { x: ex, y: ey }, p.sideTrailWidth.min, p.sideTrailWidth.max);
    carve(ex, ey, randRange(rng, 3.5, 5));
  }

  // 5) 길 위 장애물 (랜드마크 근처엔 두지 않음)
  const props: MapProp[] = [];
  const scattered = new Uint8Array(W * H);
  const nearLandmark = (x: number, y: number, extra: number) =>
    p.landmarks.some((l) => (lm[l.id].x - x) ** 2 + (lm[l.id].y - y) ** 2 < (l.radius + extra) ** 2);
  for (let y = BORDER + 2; y < H - BORDER - 2; y++) {
    for (let x = BORDER + 2; x < W - BORDER - 2; x++) {
      if (tiles[idx(x, y)] !== TILE_GROUND) continue;
      if (!chance(rng, p.scatterDensity) || nearLandmark(x, y, 2)) continue;
      let ok = true;
      for (let dy = -2; dy <= 2 && ok; dy++) {
        for (let dx = -2; dx <= 2 && ok; dx++) {
          const n = idx(x + dx, y + dy);
          if (tiles[n] !== TILE_GROUND) ok = false; // 사방 2칸이 모두 땅인 넓은 곳에만 (좁은 길은 비워둔다)
          if (scattered[n]) ok = false;
        }
      }
      if (!ok) continue;
      tiles[idx(x, y)] = TILE_FOREST;
      scattered[idx(x, y)] = 1;
      const r = rng.next();
      props.push({ kind: r < 0.45 ? 'deadTree' : r < 0.75 ? 'rock' : 'stump', x: x + 0.5, y: y + 0.5, scale: randRange(rng, 0.85, 1.15), variant: randInt(rng, 0, 3) });
    }
  }

  // 6) 숲 가장자리 나무
  addForestEdge(tiles, W, H, scattered, props, rng);

  // 7) 바닥 장식
  const { decor, groundVariant } = addDecor(tiles, W, H, p.decorDensity, rng, p.poolChance ?? 0.08);

  // 8) 랜드마크를 걸을 수 있는 칸 중심으로 맞춤
  const landmarks: Record<string, Vec2> = {};
  for (const id of Object.keys(lm)) landmarks[id] = findNearestGround(tiles, W, H, lm[id].x, lm[id].y);
  const playerStart = landmarks[p.startLandmark];

  // 9) 몬스터 무리 지점: 시작점·랜드마크와 떨어지게, 서로 8칸 이상
  const spawnPoints: Vec2[] = [];
  cells = groundCells();
  let tries = 0;
  while (spawnPoints.length < p.spawnPointCount && tries++ < 8000) {
    const c = cells[randInt(rng, 0, cells.length - 1)];
    const pt = { x: (c % W) + 0.5, y: Math.floor(c / W) + 0.5 };
    if ((pt.x - playerStart.x) ** 2 + (pt.y - playerStart.y) ** 2 < p.minSpawnDistanceFromStart ** 2) continue;
    if (Object.values(landmarks).some((l) => (l.x - pt.x) ** 2 + (l.y - pt.y) ** 2 < p.landmarkClearance ** 2)) continue;
    if (spawnPoints.some((s) => (s.x - pt.x) ** 2 + (s.y - pt.y) ** 2 < 30)) continue;
    spawnPoints.push(pt);
  }

  return { width: W, height: H, tiles, groundVariant, props, decor, playerStart, monsterSpawnPoints: spawnPoints, landmarks };
}

function addForestEdge(tiles: Uint8Array, W: number, H: number, skip: Uint8Array, props: MapProp[], rng: Rng): void {
  const idx = (x: number, y: number) => y * W + x;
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
      if (tiles[idx(x, y)] !== TILE_FOREST || skip[idx(x, y)]) continue;
      const edge = nearGround(x, y, 1);
      if (!edge && !nearGround(x, y, 3)) continue;
      if (!chance(rng, edge ? 0.8 : 0.45)) continue;
      props.push({
        kind: chance(rng, 0.35) ? 'tree' : 'deadTree',
        x: x + 0.5 + randRange(rng, -0.25, 0.25),
        y: y + 0.5 + randRange(rng, -0.25, 0.25),
        scale: randRange(rng, 0.9, 1.35),
        variant: randInt(rng, 0, 3),
      });
    }
  }
}

function addDecor(tiles: Uint8Array, W: number, H: number, density: number, rng: Rng, poolChance = 0.08) {
  const decor: MapDecor[] = [];
  const groundVariant = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      groundVariant[y * W + x] = randInt(rng, 0, 3);
      if (tiles[y * W + x] !== TILE_GROUND || !chance(rng, density)) continue;
      const r = rng.next();
      decor.push({
        kind: r < poolChance ? 'pool' : r < poolChance + (1 - poolChance) * 0.6 ? 'grass' : r < poolChance + (1 - poolChance) * 0.8 ? 'pebbles' : 'bones',
        x: x + randRange(rng, 0.1, 0.9),
        y: y + randRange(rng, 0.1, 0.9),
        variant: randInt(rng, 0, 3),
      });
    }
  }
  return { decor, groundVariant };
}

/** 마을: 울타리로 둘러싼 야영지. NPC 자리와 장식을 배치한다 */
export function generateTownMap(
  width: number,
  height: number,
  spawn: Vec2,
  blocked: Vec2[],
  decos: { kind: PropKind; x: number; y: number; block?: boolean; art?: string }[],
  rng: Rng,
  own: { hearth?: string; fence?: string } = {},
): FieldMap {
  const W = width + 8;
  const H = height + 8;
  const ox = 4;
  const oy = 4;
  const tiles = new Uint8Array(W * H);
  for (let y = oy; y < oy + height; y++) for (let x = ox; x < ox + width; x++) tiles[y * W + x] = TILE_GROUND;
  const props: MapProp[] = [];
  const scattered = new Uint8Array(W * H);
  // 울타리
  for (let i = 0; i < width; i++) {
    props.push({ kind: 'fence', x: ox + i + 0.5, y: oy - 0.3, scale: 1, variant: 0, art: own.fence && `${own.fence}_fence_0` });
    props.push({ kind: 'fence', x: ox + i + 0.5, y: oy + height + 0.3, scale: 1, variant: 0, art: own.fence && `${own.fence}_fence_0` });
  }
  for (let i = 0; i < height; i++) {
    props.push({ kind: 'fence', x: ox - 0.3, y: oy + i + 0.5, scale: 1, variant: 1, art: own.fence && `${own.fence}_fence_1` });
    props.push({ kind: 'fence', x: ox + width + 0.3, y: oy + i + 0.5, scale: 1, variant: 1, art: own.fence && `${own.fence}_fence_1` });
  }
  // NPC·시설 자리는 막는다 (걸어서 통과 못하게)
  for (const b of blocked) {
    const tx = Math.floor(b.x + ox);
    const ty = Math.floor(b.y + oy);
    tiles[ty * W + tx] = TILE_FOREST;
    scattered[ty * W + tx] = 1;
  }
  // 장식: 천막, 상자, 횃불, 모닥불
  props.push({ kind: 'campfire', x: ox + spawn.x, y: oy + spawn.y - 1.5, scale: 1, variant: 0, art: own.hearth });
  tiles[Math.floor(oy + spawn.y - 1.5) * W + Math.floor(ox + spawn.x)] = TILE_FOREST;
  // 모닥불 칸은 숲이 아니다 (가장자리 나무가 모닥불 위에 심어지던 문제)
  scattered[Math.floor(oy + spawn.y - 1.5) * W + Math.floor(ox + spawn.x)] = 1;
  for (const d of decos) {
    props.push({ kind: d.kind, x: ox + d.x, y: oy + d.y, scale: d.kind === 'tent' || d.art ? 1 : randRange(rng, 0.85, 1.1), variant: randInt(rng, 0, 1), art: d.art });
    if (d.block) {
      tiles[Math.floor(oy + d.y) * W + Math.floor(ox + d.x)] = TILE_FOREST;
      scattered[Math.floor(oy + d.y) * W + Math.floor(ox + d.x)] = 1;
    }
  }
  // 앞쪽(화면 아래) 울타리 밖 3칸은 비움: 키 큰 나무가 출구·웨이포인트를 가리던 것
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ((x >= ox + width && x < ox + width + 3) || (y >= oy + height && y < oy + height + 3)) scattered[y * W + x] = 1;
  addForestEdge(tiles, W, H, scattered, props, rng);
  const { decor, groundVariant } = addDecor(tiles, W, H, 0.04, rng);
  return {
    width: W,
    height: H,
    tiles,
    groundVariant,
    props,
    decor: decor.filter((d) => d.kind !== 'pool' && d.kind !== 'bones'),
    playerStart: { x: ox + spawn.x, y: oy + spawn.y },
    monsterSpawnPoints: [],
    landmarks: { origin: { x: ox, y: oy } },
  };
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
