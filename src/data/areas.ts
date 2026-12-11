// 지역(마을·필드) 데이터 (설계서 7장). 액트 5개 = 마을 + 필드, 그리고 균열.
// 위치는 맵 크기에 대한 비율(0~1). 쿼터뷰에서 x+y가 작을수록 화면 위쪽, x-y가 클수록 화면 오른쪽.

import type { MonsterId } from './monsters';
import type { ThemeId } from './themes';

export type AreaId = string;

export interface Landmark {
  id: string;
  fx: number;
  fy: number;
  radius: number;
}

export interface FieldMapSpec {
  width: number;
  height: number;
  seed: number;
  landmarks: Landmark[];
  routes: string[][];
  pathWidth: { min: number; max: number };
  connectorWidth: { min: number; max: number };
  sideTrailWidth: { min: number; max: number };
  clearingCount: number;
  clearingRadius: { min: number; max: number };
  sideTrailCount: number;
  sideTrailLength: { min: number; max: number };
  scatterDensity: number;
  decorDensity: number;
}

export interface FieldAreaData {
  id: AreaId;
  kind: 'field';
  act: number;
  name: string;
  subtitle: string;
  theme: ThemeId;
  town: AreaId;
  /** 보스를 잡으면 열리는 다음 액트 마을 (없으면 마지막 액트) */
  next: AreaId | null;
  map: FieldMapSpec;
  spawn: {
    pointCount: number;
    maxMonsters: number;
    packWeights: Partial<Record<MonsterId, number>>;
    /** 무리 크기 배율 (균열 3배 밀도) */
    packMul?: number;
    /** 리젠 간격 배율 */
    respawnMul?: number;
  };
  /** landmark가 null이면 입장할 때마다 3·6·9시 구역 중 한 곳에 무작위 */
  subbosses: { id: MonsterId; landmark: string | null }[];
  boss: { id: MonsterId; landmark: string } | null;
  subbossRespawn: { min: number; max: number };
  essence: { id: string; name: string } | null;
  /** 균열: 드랍률 배율, 몹 레벨 고정 */
  rift?: { itemRateMul: number; stoneRateMul: number; protectChance: number };
}

export interface NpcData {
  id: 'stash' | 'general' | 'weapon' | 'armor' | 'smith' | 'waypoint' | 'gate' | 'portal' | 'riftAltar';
  name: string;
  x: number;
  y: number;
  /** NPC 모습: 옷 색, 크기 */
  tint?: number;
  scale?: number;
}

/** 마을 장식 (천막·무덤·바위 등). block = 지나갈 수 없음 */
export interface TownDeco {
  kind: 'tent' | 'crate' | 'campfire' | 'torch' | 'deadTree' | 'rock' | 'tree' | 'stump';
  x: number;
  y: number;
  block?: boolean;
}

export interface TownAreaData {
  id: AreaId;
  kind: 'town';
  act: number;
  name: string;
  subtitle: string;
  theme: ThemeId;
  field: AreaId;
  width: number;
  height: number;
  spawn: { x: number; y: number };
  npcs: NpcData[];
  decos: TownDeco[];
}

// ───────── 필드 맵 틀 ─────────

const BASE_LANDMARKS: Landmark[] = [
  { id: 'gate', fx: 0.86, fy: 0.86, radius: 6 },
  { id: 'waypoint', fx: 0.52, fy: 0.5, radius: 7 },
  { id: 'lairA', fx: 0.2, fy: 0.78, radius: 9 },
  { id: 'lairB', fx: 0.8, fy: 0.22, radius: 9 },
  { id: 'lairC', fx: 0.86, fy: 0.55, radius: 9 },
  { id: 'altar', fx: 0.16, fy: 0.16, radius: 12 },
  { id: 'exit', fx: 0.07, fy: 0.07, radius: 4 },
  { id: 'mid1', fx: 0.68, fy: 0.74, radius: 6 },
  { id: 'mid2', fx: 0.36, fy: 0.62, radius: 6 },
  { id: 'mid3', fx: 0.6, fy: 0.3, radius: 6 },
  { id: 'mid4', fx: 0.3, fy: 0.34, radius: 6 },
];

const BASE_ROUTES = [
  ['gate', 'mid1', 'waypoint', 'mid4', 'altar', 'exit'],
  ['mid1', 'lairC'],
  ['waypoint', 'mid2', 'lairA'],
  ['waypoint', 'mid3', 'lairB'],
  ['lairA', 'mid4'],
  ['lairC', 'mid3'],
];

/** 액트마다 같은 틀을 뒤집어 다른 모양으로 (mirror = 좌우 반전) */
function fieldMap(seed: number, mirror: boolean, size = 200): FieldMapSpec {
  return {
    width: size,
    height: size,
    seed,
    landmarks: BASE_LANDMARKS.map((l) => (mirror ? { ...l, fx: l.fy, fy: l.fx } : { ...l })),
    routes: BASE_ROUTES,
    // 벽 사이 복도가 아니라 넓은 들판 + 섬처럼 흩어진 장애물
    pathWidth: { min: 11, max: 16 },
    connectorWidth: { min: 9, max: 13 },
    sideTrailWidth: { min: 6, max: 9 },
    clearingCount: 44,
    clearingRadius: { min: 12, max: 19 },
    sideTrailCount: 18,
    sideTrailLength: { min: 14, max: 30 },
    scatterDensity: 0.012,
    decorDensity: 0.05,
  };
}

interface ActDef {
  act: number;
  theme: ThemeId;
  fieldName: string;
  townName: string;
  seed: number;
  mirror: boolean;
  packWeights: Partial<Record<MonsterId, number>>;
  subbosses: MonsterId[];
  boss: MonsterId;
  essence: string;
}

const ACTS: ActDef[] = [
  {
    act: 1, theme: 'forest', fieldName: '타락한 숲', townName: '잿빛 야영지', seed: 1337, mirror: false,
    packWeights: { ghoul: 4, wolf: 3, skeleton: 2, archer: 2, cultist: 2, bloater: 1, troll: 1, shaman: 1 },
    subbosses: ['butcher', 'wolfLord', 'witch'], boss: 'forestHorror', essence: '타락한 숲의 정수',
  },
  {
    act: 2, theme: 'swamp', fieldName: '썩은 늪', townName: '썩은 나루터', seed: 2477, mirror: true,
    packWeights: { bogGhoul: 4, plagueRat: 3, spitter: 2, bogWitch: 2, plagueCorpse: 1, bogGiant: 1, insectShaman: 1 },
    subbosses: ['giantToad', 'plagueLord', 'swampQueen'], boss: 'rotMother', essence: '썩은 늪의 정수',
  },
  {
    act: 3, theme: 'desert', fieldName: '저주받은 사막', townName: '모래 무덤 마을', seed: 3613, mirror: false,
    packWeights: { mummy: 4, scarab: 3, sandArcher: 2, sandPriest: 2, bloatedMummy: 1, sandGolem: 1, tombShaman: 1 },
    subbosses: ['mummyKing', 'giantScarab', 'sandWitch'], boss: 'tombLord', essence: '저주받은 사막의 정수',
  },
  {
    act: 4, theme: 'snow', fieldName: '얼어붙은 봉우리', townName: '눈보라 요새', seed: 4789, mirror: true,
    packWeights: { frozenGhoul: 4, snowWolf: 3, iceArcher: 2, frostWitch: 2, frozenCorpse: 1, yeti: 1, iceShaman: 1 },
    subbosses: ['yetiKing', 'frostWolf', 'frostQueen'], boss: 'iceHeart', essence: '얼어붙은 봉우리의 정수',
  },
  {
    act: 5, theme: 'hell', fieldName: '지옥', townName: '최후의 보루', seed: 5923, mirror: false,
    packWeights: { imp: 4, hellGhoul: 3, demonArcher: 2, flamePriest: 2, burningCorpse: 1, demon: 1, hellShaman: 1 },
    subbosses: ['gatekeeper', 'fireLord', 'demonWitch'], boss: 'fallenKing', essence: '지옥의 정수',
  },
];

/** 액트별 마을: NPC 이름·모습·위치, 장식이 모두 다르다. 출구(아래)와 웨이포인트(오른쪽 위)는 멀리 떨어뜨린다 */
const TOWNS: Record<number, { npcs: NpcData[]; decos: TownDeco[] }> = {
  1: {
    npcs: [
      { id: 'stash', name: '창고', x: 4, y: 4 },
      { id: 'general', name: '잡화상 오른', x: 9, y: 4.5, tint: 0x9aa0c0 },
      { id: 'weapon', name: '무기상 브란', x: 3.5, y: 9.5, tint: 0xc09070 },
      { id: 'armor', name: '방어구상 헤일', x: 6, y: 2.5, tint: 0x90a890 },
      { id: 'smith', name: '대장장이 고르', x: 2.5, y: 6.5, tint: 0xc07050, scale: 1.15 },
      { id: 'waypoint', name: '웨이포인트', x: 11.5, y: 2.5 },
      { id: 'gate', name: '', x: 12.3, y: 12.3 },
    ],
    decos: [
      { kind: 'tent', x: 1.5, y: 1.5, block: true }, { kind: 'tent', x: 8, y: 12.5, block: true }, { kind: 'tent', x: 1.5, y: 12, block: true },
      { kind: 'torch', x: 0.6, y: 6 }, { kind: 'torch', x: 13.4, y: 6 }, { kind: 'torch', x: 6, y: 0.6 }, { kind: 'torch', x: 6, y: 13.4 },
      { kind: 'crate', x: 10, y: 7 }, { kind: 'crate', x: 5, y: 11 }, { kind: 'stump', x: 12, y: 9 },
    ],
  },
  2: {
    npcs: [
      { id: 'stash', name: '창고', x: 10, y: 3 },
      { id: 'general', name: '늪지기 메라', x: 3, y: 3.5, tint: 0x80a070 },
      { id: 'weapon', name: '작살장이 투르', x: 9.5, y: 9.5, tint: 0x709070, scale: 1.1 },
      { id: 'armor', name: '가죽장이 올가', x: 2.5, y: 8, tint: 0xa09060 },
      { id: 'smith', name: '녹슨 망치 브롬', x: 6, y: 2, tint: 0x8a6a50, scale: 1.2 },
      { id: 'waypoint', name: '웨이포인트', x: 12, y: 3.5 },
      { id: 'gate', name: '', x: 12.3, y: 12.3 },
    ],
    decos: [
      { kind: 'tent', x: 1.5, y: 12.5, block: true }, { kind: 'tent', x: 12.5, y: 7.5, block: true },
      { kind: 'deadTree', x: 0.8, y: 0.8, block: true }, { kind: 'deadTree', x: 7, y: 12.8, block: true }, { kind: 'tree', x: 13, y: 0.8, block: true },
      { kind: 'torch', x: 5, y: 6 }, { kind: 'torch', x: 9, y: 6 }, { kind: 'crate', x: 4, y: 11 }, { kind: 'stump', x: 11, y: 11 },
    ],
  },
  3: {
    npcs: [
      { id: 'stash', name: '창고', x: 7, y: 2.5 },
      { id: 'general', name: '향신료 상인 아잠', x: 2.5, y: 5, tint: 0xd0a060 },
      { id: 'weapon', name: '검무사 카림', x: 4, y: 10, tint: 0xc0c0d0 },
      { id: 'armor', name: '직조공 레일라', x: 9.5, y: 5.5, tint: 0xd08080 },
      { id: 'smith', name: '청동장이 하산', x: 2.5, y: 2.5, tint: 0xc08040, scale: 1.15 },
      { id: 'waypoint', name: '웨이포인트', x: 12, y: 2.5 },
      { id: 'gate', name: '', x: 12.3, y: 12.3 },
    ],
    decos: [
      { kind: 'deadTree', x: 1, y: 8, block: true }, { kind: 'deadTree', x: 6, y: 12.6, block: true }, { kind: 'deadTree', x: 13, y: 8.5, block: true },
      { kind: 'rock', x: 10, y: 10, block: true }, { kind: 'tree', x: 1, y: 13, block: true }, { kind: 'tent', x: 9.5, y: 12.5, block: true },
      { kind: 'torch', x: 5, y: 7 }, { kind: 'torch', x: 9, y: 8 }, { kind: 'crate', x: 11, y: 5 },
    ],
  },
  4: {
    npcs: [
      { id: 'stash', name: '창고', x: 2.5, y: 10.5 },
      { id: 'general', name: '약초꾼 잉가', x: 9.5, y: 6, tint: 0xa0c0b0 },
      { id: 'weapon', name: '사냥꾼 비요른', x: 3, y: 3, tint: 0x9a8070, scale: 1.15 },
      { id: 'armor', name: '모피장이 시그리드', x: 6.5, y: 2.5, tint: 0xe0e0e8 },
      { id: 'smith', name: '서리 대장장이 울프', x: 2.5, y: 6.5, tint: 0x8090b0, scale: 1.2 },
      { id: 'waypoint', name: '웨이포인트', x: 12, y: 2.5 },
      { id: 'gate', name: '', x: 12.3, y: 12.3 },
    ],
    decos: [
      { kind: 'tent', x: 1.2, y: 1.2, block: true }, { kind: 'tent', x: 7, y: 12.6, block: true }, { kind: 'tent', x: 12.6, y: 7.5, block: true },
      { kind: 'tree', x: 0.8, y: 13, block: true }, { kind: 'tree', x: 13, y: 0.8, block: true },
      { kind: 'torch', x: 5, y: 5 }, { kind: 'torch', x: 9, y: 9 }, { kind: 'crate', x: 5, y: 10 },
    ],
  },
  5: {
    npcs: [
      { id: 'stash', name: '창고', x: 6.5, y: 10.5 },
      { id: 'general', name: '타락한 수녀 엘리스', x: 3, y: 3, tint: 0x6a6a7a },
      { id: 'weapon', name: '기사단장 발레리우스', x: 9.5, y: 8.5, tint: 0xb0b0c0, scale: 1.2 },
      { id: 'armor', name: '성갑 장인 오르만', x: 2.5, y: 8, tint: 0xc0a070 },
      { id: 'smith', name: '지옥불 대장장이 가르', x: 6.5, y: 2.5, tint: 0xd05030, scale: 1.25 },
      { id: 'waypoint', name: '웨이포인트', x: 12, y: 2.5 },
      { id: 'riftAltar', name: '균열 제단', x: 10, y: 4.5 },
      { id: 'gate', name: '', x: 12.3, y: 12.3 },
    ],
    decos: [
      { kind: 'deadTree', x: 1, y: 1, block: true }, { kind: 'deadTree', x: 1, y: 12.8, block: true }, { kind: 'deadTree', x: 12.8, y: 7, block: true },
      { kind: 'rock', x: 4.5, y: 12.6, block: true }, { kind: 'rock', x: 8.5, y: 0.8, block: true },
      { kind: 'torch', x: 5, y: 6 }, { kind: 'torch', x: 8, y: 6 }, { kind: 'torch', x: 0.6, y: 6 }, { kind: 'torch', x: 13.4, y: 10 },
    ],
  },
};

export const AREAS: Record<AreaId, FieldAreaData | TownAreaData> = {};

for (const a of ACTS) {
  const townId = `act${a.act}Town`;
  const fieldId = `act${a.act}Field`;
  const town = TOWNS[a.act];
  const npcs = town.npcs.map((n) => (n.id === 'gate' ? { ...n, name: `${a.fieldName}(으)로 나가기` } : { ...n }));
  AREAS[townId] = {
    id: townId, kind: 'town', act: a.act, name: a.townName, subtitle: `제${a.act}장 · 마을`, theme: a.theme,
    field: fieldId, width: 14, height: 14, spawn: { x: 7, y: 7.5 }, npcs, decos: town.decos,
  };
  AREAS[fieldId] = {
    id: fieldId, kind: 'field', act: a.act, name: a.fieldName, subtitle: `제${a.act}장`, theme: a.theme,
    town: townId, next: a.act < 5 ? `act${a.act + 1}Town` : null,
    map: fieldMap(a.seed, a.mirror),
    // 필드는 리젠 없음: 한 번 들어와서 잡은 몹은 다시 안 생긴다. 다시 들어오면 몹·준보스 위치가 새로 정해진다.
    spawn: { pointCount: 170, maxMonsters: 0, packWeights: a.packWeights, packMul: 1.9, respawnMul: 1e9 },
    subbosses: a.subbosses.map((id) => ({ id, landmark: null })),
    boss: { id: a.boss, landmark: 'altar' },
    subbossRespawn: { min: 1e9, max: 1e9 },
    essence: { id: `essence${a.act}`, name: a.essence },
  };
}

/** 균열 (카우방): 5액트 마을의 균열 제단에서 보스의 정수 5종을 바쳐 입장 */
AREAS.rift = {
  id: 'rift', kind: 'field', act: 5, name: '균열', subtitle: '뒤틀린 차원', theme: 'rift',
  town: 'act5Town', next: null,
  map: {
    ...fieldMap(7777, false, 150),
    landmarks: [
      { id: 'gate', fx: 0.85, fy: 0.85, radius: 6 },
      { id: 'waypoint', fx: 0.5, fy: 0.5, radius: 10 },
      { id: 'a', fx: 0.2, fy: 0.75, radius: 10 },
      { id: 'b', fx: 0.75, fy: 0.2, radius: 10 },
      { id: 'c', fx: 0.2, fy: 0.2, radius: 12 },
    ],
    routes: [['gate', 'waypoint', 'c'], ['waypoint', 'a', 'c'], ['waypoint', 'b', 'c'], ['gate', 'a'], ['gate', 'b']],
    clearingCount: 30,
    clearingRadius: { min: 9, max: 13 },
  },
  spawn: {
    pointCount: 120,
    maxMonsters: 0,
    packWeights: { fleshMass: 2, eyeStalk: 2, imp: 4, hellGhoul: 3, demon: 1, flamePriest: 2, burningCorpse: 1 },
    packMul: 2,
    /** 균열은 다시 생기지 않는다 (처음에 많이) */
    respawnMul: 1e9,
  },
  // 균열의 군주: 가장 먼 곳에 미리 서 있다. 가까이 가지 않으면 싸우지 않아도 된다
  subbosses: [{ id: 'riftLord', landmark: 'c' }],
  boss: null,
  subbossRespawn: { min: 1e9, max: 1e9 },
  essence: null,
  rift: { itemRateMul: 2, stoneRateMul: 2, protectChance: 0.006 },
};

export const ACT_COUNT = ACTS.length;

/** 웨이포인트 목록 (설계서: 각 마을 + 필드 중간 1개) */
export const WAYPOINTS: { id: string; name: string; area: AreaId; act: number }[] = ACTS.flatMap((a) => [
  { id: `wp_act${a.act}Town`, name: a.townName, area: `act${a.act}Town`, act: a.act },
  { id: `wp_act${a.act}Field`, name: `${a.fieldName} 중심부`, area: `act${a.act}Field`, act: a.act },
]);

/** 보스의 정수 5종 (균열 입장 재료) */
export const ESSENCE_IDS = ACTS.map((a) => `essence${a.act}`);
export const ESSENCE_NAMES: Record<string, string> = Object.fromEntries(ACTS.map((a) => [`essence${a.act}`, a.essence]));
