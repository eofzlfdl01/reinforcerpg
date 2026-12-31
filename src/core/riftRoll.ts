// 매판 바뀌는 균열: 땅·맵·몹 뽑기 + 어느 균열이 걸려도 힘이 같게 맞추기. 순수 로직 (데이터: data/riftThemes.ts).
// [ONLINE] 온라인에서는 서버가 뽑아서 내려준다 (좋은 판만 골라 들어가지 못하게).

import type { FieldAreaData } from '../data/areas';
import { MONSTERS, type MonsterId } from '../data/monsters';
import { RIFT_GUESTS, RIFT_MAPS, RIFT_PACK, RIFT_THEMES, type RiftThemeId } from '../data/riftThemes';
import { weightedPick, type Rng } from './rng';

export interface RiftRoll {
  theme: RiftThemeId;
  map: string;
  seed: number;
  /** 좌우로 뒤집은 맵 */
  flip?: boolean;
  side: MonsterId;
  guest?: MonsterId;
}

const pick = <T>(rng: Rng, list: T[]): T => list[Math.floor(rng.next() * list.length)];

/** last = 바로 앞에 갔던 균열: 같은 땅·같은 맵 모양이 연달아 나오지 않게. only = 땅이 정해진 층 (군주 층) */
export function rollRift(rng: Rng, last?: Pick<RiftRoll, 'theme' | 'map'> | null, only?: RiftThemeId): RiftRoll {
  const weights = Object.fromEntries(Object.entries(RIFT_THEMES).filter(([id]) => id !== last?.theme).map(([id, t]) => [id, t.weight])) as Record<RiftThemeId, number>;
  const theme = only ?? weightedPick(rng, weights);
  const T = RIFT_THEMES[theme];
  const map = pick(rng, Object.keys(RIFT_MAPS).filter((id) => id !== last?.map));
  const M = RIFT_MAPS[map];
  const i = Math.floor(rng.next() * (M.seeds.length + M.flipped.length));
  const flip = i >= M.seeds.length;
  return {
    theme, map, seed: flip ? M.flipped[i - M.seeds.length] : M.seeds[i], ...(flip ? { flip } : {}),
    side: pick(rng, T.sides), ...(T.guest ? { guest: pick(rng, RIFT_GUESTS) } : {}),
  };
}

/** 저장된 균열을 그대로 다시 만들 수 있는가 (업데이트로 땅·맵이 바뀌었으면 못 함) */
export function riftRollOk(r: RiftRoll | undefined): r is RiftRoll {
  const M = r && RIFT_MAPS[r.map];
  return !!r && !!M && !!RIFT_THEMES[r.theme] && !!MONSTERS[r.side] && (!r.guest || !!MONSTERS[r.guest]) && (r.flip ? M.flipped : M.seeds).includes(r.seed);
}

type Spawn = Pick<FieldAreaData['spawn'], 'packWeights' | 'packMul' | 'escort'>;

/** 무리 한 자리에 평균으로 나오는 마릿수·체력(방어 포함)·초당 피해·경험치 */
export function packPower(s: Spawn): { n: number; hp: number; dps: number; exp: number } {
  const sum = { n: 0, hp: 0, dps: 0, exp: 0 };
  const add = (id: MonsterId, n: number) => {
    const m = MONSTERS[id];
    sum.n += n;
    sum.hp += n * m.hp * (1 + m.defense / RIFT_PACK.refHit);
    sum.dps += (n * ((m.damage.min + m.damage.max) / 2) * (m.doubleHit ? 1.7 : 1)) / m.attackInterval;
    sum.exp += n * m.exp;
  };
  const each = (w: Partial<Record<MonsterId, number>>, f: (id: MonsterId, share: number) => void) => {
    const total = Object.values(w).reduce<number>((a, b) => a + (b ?? 0), 0);
    for (const [id, x] of Object.entries(w)) f(id, (x ?? 0) / total);
  };
  each(s.packWeights, (id, p) => add(id, ((MONSTERS[id].packSize.min + MONSTERS[id].packSize.max) / 2) * (s.packMul ?? 1) * p));
  if (s.escort) each(s.escort.weights, (id, p) => add(id, ((s.escort!.count.min + s.escort!.count.max) / 2) * s.escort!.chance * p));
  return sum;
}

/** 이번 균열의 사냥터: 기본 균열(AREAS.rift)에 땅·맵·몹을 갈아 끼운 것. 마릿수·전체 체력·피해·경험치는 기본 균열과 같다 */
export function riftArea(base: FieldAreaData, r: RiftRoll): FieldAreaData {
  const T = RIFT_THEMES[r.theme];
  const M = RIFT_MAPS[r.map];
  const W = RIFT_PACK;
  const packWeights: Partial<Record<MonsterId, number>> = {};
  const put = (id: MonsterId, w: number) => (packWeights[id] = (packWeights[id] ?? 0) + w);
  put(T.main, W.main);
  put(T.big, W.big);
  put(r.side, W.side);
  put(T.burst, W.burst);
  if (r.guest) put(r.guest, W.guest);
  const escort = base.spawn.escort && { ...base.spawn.escort, weights: Object.fromEntries(T.shots.map((id) => [id, 1])) };
  const want = packPower(base.spawn);
  const one = packPower({ packWeights, packMul: 1 }).n;
  const extra = escort ? packPower({ packWeights, packMul: 0, escort }).n : 0;
  const spawn = { ...base.spawn, packWeights, escort, packMul: (want.n - extra) / one };
  const have = packPower(spawn);
  return {
    ...base,
    name: T.name,
    map: {
      ...base.map, width: M.size, height: M.size, seed: r.seed,
      landmarks: M.landmarks.map(([id, x, y, radius]) => ({ id, fx: r.flip ? y : x, fy: r.flip ? x : y, radius })),
      routes: M.routes, pathWidth: { min: M.pathWidth[0], max: M.pathWidth[1] }, clearingCount: M.clearings, sideTrailCount: M.trails,
    },
    spawn,
    rift: { ...base.rift!, theme: r.theme, mul: { hp: want.hp / have.hp, damage: want.dps / have.dps, exp: want.exp / have.exp } },
  };
}
