// 지역(마을·필드) 데이터 (설계서 7장). 1액트: 잿빛 야영지(마을) + 타락한 숲(필드)
// 위치는 맵 크기에 대한 비율(0~1). 쿼터뷰에서 x+y가 작을수록 화면 위쪽, x-y가 클수록 화면 오른쪽.

import type { MonsterId } from './monsters';

export type AreaId = 'act1Town' | 'act1Field';

export interface Landmark {
  id: string;
  fx: number;
  fy: number;
  /** 주변 공터 반지름 (칸) */
  radius: number;
}

export interface FieldAreaData {
  id: AreaId;
  kind: 'field';
  act: number;
  name: string;
  subtitle: string;
  town: AreaId;
  map: {
    width: number;
    height: number;
    seed: number;
    landmarks: Landmark[];
    /** 길로 이을 순서 (랜드마크 id) */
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
  };
  /** 마을 입구에서 가까우면 min, 먼 곳은 max */
  monsterLevel: { min: number; max: number };
  spawn: {
    pointCount: number;
    maxMonsters: number;
    packWeights: Partial<Record<MonsterId, number>>;
  };
  subbosses: { id: MonsterId; landmark: string; level: number }[];
  boss: { id: MonsterId; landmark: string; level: number };
  /** 준보스 리젠 (초) */
  subbossRespawn: { min: number; max: number };
  /** 보스의 정수 이름 */
  essence: { id: string; name: string };
}

export interface NpcData {
  id: 'stash' | 'general' | 'weapon' | 'armor' | 'smith' | 'waypoint' | 'gate' | 'portal';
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
  field: AreaId;
  width: number;
  height: number;
  spawn: { x: number; y: number };
  npcs: NpcData[];
}

export const ACT1_FIELD: FieldAreaData = {
  id: 'act1Field',
  kind: 'field',
  act: 1,
  name: '타락한 숲',
  subtitle: '제1장',
  town: 'act1Town',
  map: {
    width: 160,
    height: 160,
    seed: 1337,
    landmarks: [
      { id: 'gate', fx: 0.86, fy: 0.86, radius: 6 }, // 마을 입구 (화면 아래)
      { id: 'waypoint', fx: 0.52, fy: 0.5, radius: 7 }, // 중앙 웨이포인트
      { id: 'lairA', fx: 0.2, fy: 0.78, radius: 9 }, // 준보스 1 (왼쪽)
      { id: 'lairB', fx: 0.8, fy: 0.22, radius: 9 }, // 준보스 2 (오른쪽)
      { id: 'lairC', fx: 0.86, fy: 0.55, radius: 9 }, // 준보스 3 (오른쪽 아래)
      { id: 'altar', fx: 0.16, fy: 0.16, radius: 12 }, // 보스 제단 (화면 위)
      { id: 'exit', fx: 0.07, fy: 0.07, radius: 4 }, // 다음 액트로 가는 길
      { id: 'mid1', fx: 0.68, fy: 0.74, radius: 6 },
      { id: 'mid2', fx: 0.36, fy: 0.62, radius: 6 },
      { id: 'mid3', fx: 0.6, fy: 0.3, radius: 6 },
      { id: 'mid4', fx: 0.3, fy: 0.34, radius: 6 },
    ],
    routes: [
      ['gate', 'mid1', 'waypoint', 'mid4', 'altar', 'exit'],
      ['mid1', 'lairC'],
      ['waypoint', 'mid2', 'lairA'],
      ['waypoint', 'mid3', 'lairB'],
      ['lairA', 'mid4'],
      ['lairC', 'mid3'],
    ],
    pathWidth: { min: 6, max: 9 },
    connectorWidth: { min: 5, max: 7 },
    sideTrailWidth: { min: 3.5, max: 5 },
    clearingCount: 26,
    clearingRadius: { min: 7, max: 11 },
    sideTrailCount: 14,
    sideTrailLength: { min: 10, max: 22 },
    scatterDensity: 0.006,
    decorDensity: 0.05,
  },
  monsterLevel: { min: 1, max: 7 },
  spawn: {
    pointCount: 26,
    maxMonsters: 90,
    packWeights: { ghoul: 4, wolf: 3, skeleton: 2, archer: 2, cultist: 2, bloater: 2, troll: 1, shaman: 1 },
  },
  subbosses: [
    { id: 'butcher', landmark: 'lairA', level: 7 },
    { id: 'wolfLord', landmark: 'lairB', level: 7 },
    { id: 'witch', landmark: 'lairC', level: 7 },
  ],
  boss: { id: 'forestHorror', landmark: 'altar', level: 9 },
  subbossRespawn: { min: 180, max: 300 },
  essence: { id: 'essence1', name: '타락한 숲의 정수' },
};

export const ACT1_TOWN: TownAreaData = {
  id: 'act1Town',
  kind: 'town',
  act: 1,
  name: '잿빛 야영지',
  subtitle: '제1장 · 마을',
  field: 'act1Field',
  width: 14,
  height: 14,
  spawn: { x: 7, y: 7.5 },
  npcs: [
    { id: 'stash', name: '창고', x: 4, y: 4 },
    { id: 'general', name: '잡화상 오른', x: 9.5, y: 3.5 },
    { id: 'weapon', name: '무기상 브란', x: 3.5, y: 9.5 },
    { id: 'armor', name: '방어구상 헤일', x: 6, y: 3 },
    { id: 'smith', name: '대장장이 고르', x: 3, y: 6.5 },
    { id: 'waypoint', name: '웨이포인트', x: 10, y: 10 },
    { id: 'gate', name: '숲으로 나가기', x: 12.3, y: 12.3 },
  ],
};

export const AREAS: Record<AreaId, FieldAreaData | TownAreaData> = {
  act1Town: ACT1_TOWN,
  act1Field: ACT1_FIELD,
};

/** 웨이포인트 목록 (설계서: 각 마을 + 필드 중간 1개) */
export const WAYPOINTS: { id: string; name: string; area: AreaId; landmark?: string }[] = [
  { id: 'wp_act1Town', name: '잿빛 야영지', area: 'act1Town' },
  { id: 'wp_act1Field', name: '타락한 숲 중심부', area: 'act1Field', landmark: 'waypoint' },
];
