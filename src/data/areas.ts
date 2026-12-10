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
  subbosses: { id: MonsterId; landmark: string }[];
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
function fieldMap(seed: number, mirror: boolean, size = 160): FieldMapSpec {
  return {
    width: size,
    height: size,
    seed,
    landmarks: BASE_LANDMARKS.map((l) => (mirror ? { ...l, fx: l.fy, fy: l.fx } : { ...l })),
    routes: BASE_ROUTES,
    pathWidth: { min: 6, max: 9 },
    connectorWidth: { min: 5, max: 7 },
    sideTrailWidth: { min: 3.5, max: 5 },
    clearingCount: 26,
    clearingRadius: { min: 7, max: 11 },
    sideTrailCount: 14,
    sideTrailLength: { min: 10, max: 22 },
    scatterDensity: 0.006,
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
    packWeights: { ghoul: 4, wolf: 3, skeleton: 2, archer: 2, cultist: 2, bloater: 2, troll: 1, shaman: 1 },
    subbosses: ['butcher', 'wolfLord', 'witch'], boss: 'forestHorror', essence: '타락한 숲의 정수',
  },
  {
    act: 2, theme: 'swamp', fieldName: '썩은 늪', townName: '썩은 나루터', seed: 2477, mirror: true,
    packWeights: { bogGhoul: 4, plagueRat: 3, spitter: 2, bogWitch: 2, plagueCorpse: 3, bogGiant: 1, insectShaman: 1 },
    subbosses: ['giantToad', 'plagueLord', 'swampQueen'], boss: 'rotMother', essence: '썩은 늪의 정수',
  },
  {
    act: 3, theme: 'desert', fieldName: '저주받은 사막', townName: '모래 무덤 마을', seed: 3613, mirror: false,
    packWeights: { mummy: 4, scarab: 3, sandArcher: 2, sandPriest: 2, bloatedMummy: 2, sandGolem: 1, tombShaman: 1 },
    subbosses: ['mummyKing', 'giantScarab', 'sandWitch'], boss: 'tombLord', essence: '저주받은 사막의 정수',
  },
  {
    act: 4, theme: 'snow', fieldName: '얼어붙은 봉우리', townName: '눈보라 요새', seed: 4789, mirror: true,
    packWeights: { frozenGhoul: 4, snowWolf: 3, iceArcher: 2, frostWitch: 2, frozenCorpse: 2, yeti: 1, iceShaman: 1 },
    subbosses: ['yetiKing', 'frostWolf', 'frostQueen'], boss: 'iceHeart', essence: '얼어붙은 봉우리의 정수',
  },
  {
    act: 5, theme: 'hell', fieldName: '지옥', townName: '최후의 보루', seed: 5923, mirror: false,
    packWeights: { imp: 4, hellGhoul: 3, demonArcher: 2, flamePriest: 2, burningCorpse: 2, demon: 1, hellShaman: 1 },
    subbosses: ['gatekeeper', 'fireLord', 'demonWitch'], boss: 'fallenKing', essence: '지옥의 정수',
  },
];

const TOWN_NPCS: NpcData[] = [
  { id: 'stash', name: '창고', x: 4, y: 4 },
  { id: 'general', name: '잡화상 오른', x: 9.5, y: 3.5 },
  { id: 'weapon', name: '무기상 브란', x: 3.5, y: 9.5 },
  { id: 'armor', name: '방어구상 헤일', x: 6, y: 3 },
  { id: 'smith', name: '대장장이 고르', x: 3, y: 6.5 },
  { id: 'waypoint', name: '웨이포인트', x: 10, y: 10 },
  { id: 'gate', name: '필드로 나가기', x: 12.3, y: 12.3 },
];

export const AREAS: Record<AreaId, FieldAreaData | TownAreaData> = {};

for (const a of ACTS) {
  const townId = `act${a.act}Town`;
  const fieldId = `act${a.act}Field`;
  const npcs = TOWN_NPCS.map((n) => (n.id === 'gate' ? { ...n, name: `${a.fieldName}(으)로` } : { ...n }));
  if (a.act === 5) npcs.push({ id: 'riftAltar', name: '균열 제단', x: 10.5, y: 6.5 });
  AREAS[townId] = {
    id: townId, kind: 'town', act: a.act, name: a.townName, subtitle: `제${a.act}장 · 마을`, theme: a.theme,
    field: fieldId, width: 14, height: 14, spawn: { x: 7, y: 7.5 }, npcs,
  };
  AREAS[fieldId] = {
    id: fieldId, kind: 'field', act: a.act, name: a.fieldName, subtitle: `제${a.act}장`, theme: a.theme,
    town: townId, next: a.act < 5 ? `act${a.act + 1}Town` : null,
    map: fieldMap(a.seed, a.mirror),
    spawn: { pointCount: 26, maxMonsters: 90, packWeights: a.packWeights },
    subbosses: a.subbosses.map((id, i) => ({ id, landmark: ['lairA', 'lairB', 'lairC'][i] })),
    boss: { id: a.boss, landmark: 'altar' },
    subbossRespawn: { min: 180, max: 300 },
    essence: { id: `essence${a.act}`, name: a.essence },
  };
}

/** 균열 (카우방): 5액트 마을의 균열 제단에서 보스의 정수 5종을 바쳐 입장 */
AREAS.rift = {
  id: 'rift', kind: 'field', act: 5, name: '균열', subtitle: '뒤틀린 차원', theme: 'rift',
  town: 'act5Town', next: null,
  map: {
    ...fieldMap(7777, false, 110),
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
    pointCount: 40,
    maxMonsters: 150,
    packWeights: { fleshMass: 3, eyeStalk: 2, imp: 3, hellGhoul: 2, demon: 1, flamePriest: 1, burningCorpse: 2 },
    packMul: 2,
    respawnMul: 0.4,
  },
  subbosses: [],
  boss: null,
  subbossRespawn: { min: 180, max: 300 },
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
