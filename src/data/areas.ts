// 지역(마을·필드) 데이터 (설계서 7장). 액트 5개 = 마을 + 필드, 그리고 균열.
// 위치는 맵 크기에 대한 비율(0~1). 쿼터뷰에서 x+y가 작을수록 화면 위쪽, x-y가 클수록 화면 오른쪽.

import { josa } from '../core/josa';
import type { MonsterId } from './monsters';
import type { RiftThemeId } from './riftThemes';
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
  /** 걸을 수 있는 곳을 길 뼈대(spine) 주변 띠로 제한 (맵 크기 비율, 0이면 제한 없음) */
  spine?: string[];
  band?: number;
  /** 구역 사이 좁은 길목 (공터·샛길이 이 근처를 넓히지 않게) */
  chokes?: string[];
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
    /** 무리에 섞여 다니는 다른 몹 (균열: 근거리 무리 + 원거리 몇 마리) */
    escort?: { weights: Partial<Record<MonsterId, number>>; chance: number; count: { min: number; max: number } };
  };
  /** landmark가 null이면 입장할 때마다 3·6·9시 구역 중 한 곳에 무작위 */
  subbosses: { id: MonsterId; landmark: string | null }[];
  boss: { id: MonsterId; landmark: string } | null;
  subbossRespawn: { min: number; max: number };
  essence: { id: string; name: string } | null;
  /** 균열: 드랍률 배율, 몹 레벨 고정. theme·mul 은 들어갈 때 뽑은 균열에만 (core/riftRoll.ts): 일반 몹의 힘 맞추기 배율 */
  rift?: { itemRateMul: number; stoneRateMul: number; theme?: RiftThemeId; mul?: { hp: number; damage: number; exp: number } };
  /** 주간 보스 결투장: 몹·상자·장 진행이 없고 보스 하나만 (data/weeklyBoss.ts) */
  arena?: boolean;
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
  /** build = art 그림만 (천막 말고 집·수레 같은 것) */
  kind: 'tent' | 'crate' | 'campfire' | 'torch' | 'deadTree' | 'rock' | 'tree' | 'stump' | 'build';
  x: number;
  y: number;
  block?: boolean;
  /** 그 마을만의 그림. 막는 칸은 data/townArt.ts 에 */
  art?: string;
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
  /** 가운데 모닥불 그림 */
  hearth: string;
  /** 울타리 그림 (<이름>_fence_0·1). 없으면 기본 나무 울타리 */
  fence?: string;
}

/** 명예의 단상 (균열 주간 순위): 마을 뒤쪽 가운데. 1·2·3등 자리, 모든 마을이 같음 */
export const PODIUM = [{ x: 2.5, y: 2.5 }, { x: 1.5, y: 4.5 }, { x: 4.5, y: 1.5 }];
const PODIUM_DECOS: TownDeco[] = [
  { kind: 'build', art: 'plaza', x: 3, y: 3 },
  { kind: 'build', art: 'banner', x: 0.5, y: 1.7 }, { kind: 'build', art: 'banner', x: 1.7, y: 0.5 },
  { kind: 'torch', art: 'brazier', x: 1.5, y: 6.5 }, { kind: 'torch', art: 'brazier', x: 6.5, y: 1.5 },
];

// ───────── 필드 맵 틀 ─────────

/** 필드 한 변 (칸) */
const FIELD_SIZE = 200;
/** 길 위의 자리: t = 입구(0.9)에서 제단(0.12)까지 얼마나 올라왔는지, side = 가운데 선에서 오른쪽(+)·왼쪽(−)으로 몇 칸 */
const spot = (id: string, t: number, side: number, radius: number): Landmark => {
  const d = side / Math.SQRT2 / FIELD_SIZE;
  return { id, fx: t + d, fy: t - d, radius };
};

/**
 * 필드 틀 (유저 결정: 디아블로2처럼 한 방향으로 올라가는 구조, 12-31: 똑바로만 가지 않게 완만한 S자. 갈림길·막다른 길 없음)
 * 화면 아래 입구 → 1구역 → 준보스 길목(오른쪽) → [웨이포인트] 2구역 → 준보스 길목(왼쪽) → [웨이포인트2] 3구역 → 준보스(오른쪽) → 보스 제단 → 출구.
 * 구역이 올라갈수록 몹 레벨이 오른다 (WorldScene.zoneLevel). 쿼터뷰에서 x+y가 작을수록 화면 위쪽.
 */
const BEND = 26;
const BASE_LANDMARKS: Landmark[] = [
  spot('gate', 0.9, 0, 6),
  // 1구역
  spot('z1a', 0.8, BEND * 0.4 + 13, 10),
  spot('z1b', 0.77, BEND * 0.5 - 13, 10),
  spot('sb1', 0.67, BEND, 6),
  // 2구역
  spot('waypoint', 0.615, BEND * 0.56, 5),
  spot('z2a', 0.56, BEND * 0.12 + 13, 10),
  spot('z2b', 0.53, -BEND * 0.12 - 13, 10),
  spot('sb2', 0.42, -BEND, 6),
  // 3구역
  spot('waypoint2', 0.365, -BEND * 0.58, 5),
  spot('z3a', 0.32, -BEND * 0.2 + 13, 10),
  spot('z3b', 0.29, -BEND * 0.1 - 13, 10),
  // 유저: 보스끼리 겹침·웨이포인트 바로 옆에 나옴 → 3구역 준보스는 제단에서 30칸, 웨이포인트2에서 40칸 넘게
  spot('sb3', 0.225, BEND * 0.65, 6),
  // 유저: 웨이포인트·제단·다음 장 문이 너무 붙어 있음 → 제단 가운데, 웨이포인트 왼쪽·문 오른쪽으로 약 11칸씩
  { id: 'waypoint3', fx: 0.105, fy: 0.175, radius: 5 },
  { id: 'altar', fx: 0.12, fy: 0.12, radius: 9 },
  { id: 'exit', fx: 0.14, fy: 0.07, radius: 6 },
];

const BASE_ROUTES = [
  ['gate', 'z1a', 'sb1', 'waypoint', 'z2a', 'sb2', 'waypoint2', 'z3a', 'sb3', 'altar', 'exit'],
  ['gate', 'z1b', 'sb1'],
  ['waypoint', 'z2b', 'sb2'],
  ['waypoint2', 'z3b', 'sb3'],
  ['sb3', 'waypoint3', 'altar'],
  ['z1a', 'z1b'],
  ['z2a', 'z2b'],
  ['z3a', 'z3b'],
];

/** 구역 경계 (입구에서 몇 번째 준보스 길목을 지났는지): 몹 레벨 단계 */
export const FIELD_ZONES = { bounds: ['sb1', 'sb2'], count: 3 };

/** 액트마다 같은 틀을 뒤집어 다른 모양으로 (mirror = 좌우 반전) */
function fieldMap(seed: number, mirror: boolean, size = FIELD_SIZE): FieldMapSpec {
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
    clearingRadius: { min: 10, max: 15 },
    sideTrailCount: 0,
    sideTrailLength: { min: 14, max: 30 },
    scatterDensity: 0.012,
    decorDensity: 0.05,
    band: 0.1,
    spine: ['gate', 'sb1', 'sb2', 'sb3', 'altar'],
    chokes: ['sb1', 'sb2'],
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
    packWeights: { ghoul: 4, wolf: 3, skeleton: 2, archer: 1, cultist: 1, bloater: 1, troll: 1, shaman: 1, crow: 2 }, // 유저: 초반 원거리가 너무 많음 (궁수·광신도 2 → 1)
    subbosses: ['butcher', 'wolfLord', 'witch'], boss: 'forestHorror', essence: '타락한 숲의 정수',
  },
  {
    act: 2, theme: 'swamp', fieldName: '썩은 늪', townName: '썩은 나루터', seed: 2477, mirror: true,
    packWeights: { bogGhoul: 4, plagueRat: 3, spitter: 2, bogWitch: 2, plagueCorpse: 1, bogGiant: 1, insectShaman: 1, leech: 2 },
    subbosses: ['giantToad', 'plagueLord', 'rotMother'], boss: 'swampQueen', essence: '썩은 늪의 정수',
  },
  {
    act: 3, theme: 'desert', fieldName: '저주받은 사막', townName: '모래 무덤 마을', seed: 3613, mirror: false,
    packWeights: { mummy: 4, scarab: 3, sandArcher: 2, sandPriest: 2, bloatedMummy: 1, sandGolem: 1, tombShaman: 1, jackalWarrior: 2 },
    subbosses: ['mummyKing', 'giantScarab', 'sandWitch'], boss: 'tombLord', essence: '저주받은 사막의 정수',
  },
  {
    act: 4, theme: 'snow', fieldName: '얼어붙은 봉우리', townName: '눈보라 요새', seed: 4789, mirror: true,
    packWeights: { frozenGhoul: 4, snowWolf: 3, iceArcher: 2, frostWitch: 2, frozenCorpse: 1, yeti: 1, iceShaman: 1, iceSpirit: 2 },
    subbosses: ['yetiKing', 'frostWolf', 'iceHeart'], boss: 'frostQueen', essence: '얼어붙은 봉우리의 정수',
  },
  {
    act: 5, theme: 'hell', fieldName: '지옥', townName: '최후의 보루', seed: 5923, mirror: false,
    packWeights: { imp: 4, hellGhoul: 3, demonArcher: 2, flamePriest: 2, burningCorpse: 1, demon: 1, hellShaman: 1, hellhound: 2 },
    subbosses: ['gatekeeper', 'fireLord', 'demonWitch'], boss: 'fallenKing', essence: '지옥의 정수',
  },
];

/** 액트별 마을: NPC 이름·모습·위치, 장식이 모두 다르다. 출구(아래)와 웨이포인트(오른쪽 위)는 멀리 떨어뜨린다 */
const TOWNS: Record<number, { npcs: NpcData[]; decos: TownDeco[]; hearth: string; fence?: string }> = {
  1: {
    npcs: [
      { id: 'stash', name: '창고', x: 7.4, y: 8.4 },
      { id: 'general', name: '잡화상 오른', x: 15.6, y: 11.4, tint: 0x9aa0c0 },
      { id: 'weapon', name: '무기상 브란', x: 9.6, y: 16.8, tint: 0xc09070 },
      { id: 'armor', name: '방어구상 헤일', x: 12.9, y: 7.4, tint: 0x90a890 },
      { id: 'smith', name: '대장장이 고르', x: 6.6, y: 13.5, tint: 0xc07050, scale: 1.15 },
      { id: 'waypoint', name: '웨이포인트', x: 16.5, y: 7.5 },
      { id: 'gate', name: '', x: 17.3, y: 17.3 },
    ],
    hearth: 'forest_cauldron',
    decos: [
      { kind: 'build', art: 'forest_hut', x: 12.7, y: 1.2 },
      { kind: 'build', art: 'forest_tent', x: 1.5, y: 10.5 }, { kind: 'build', art: 'forest_tent', x: 1.5, y: 16.4 },
      { kind: 'build', art: 'forest_wagon', x: 17.3, y: 11.5 }, { kind: 'build', art: 'forest_woodpile', x: 1.4, y: 13.4 },
      { kind: 'build', art: 'supplies', x: 15.5, y: 8.5 }, { kind: 'build', art: 'supplies', x: 4.6, y: 17.5 },
      { kind: 'torch', art: 'forest_lantern', x: 15.4, y: 2.8 }, { kind: 'torch', art: 'forest_lantern', x: 3.6, y: 13.4 },
      { kind: 'torch', art: 'forest_lantern', x: 13, y: 17.6 }, { kind: 'torch', art: 'forest_lantern', x: 17.6, y: 14.6 },
      { kind: 'stump', x: 17, y: 1.2 }, { kind: 'stump', x: 7.5, y: 17.6 },
    ],
  },
  2: {
    npcs: [
      { id: 'stash', name: '창고', x: 9.6, y: 16.8 },
      { id: 'general', name: '늪지기 메라', x: 7.4, y: 8.4, tint: 0x80a070 },
      { id: 'weapon', name: '작살장이 투르', x: 15.6, y: 11.8, tint: 0x709070, scale: 1.1 },
      { id: 'armor', name: '가죽장이 올가', x: 6.4, y: 13.3, tint: 0xa09060 },
      { id: 'smith', name: '녹슨 망치 브롬', x: 13, y: 7.6, tint: 0x8a6a50, scale: 1.2 },
      { id: 'waypoint', name: '웨이포인트', x: 17, y: 8.5 },
      { id: 'gate', name: '', x: 17.3, y: 17.3 },
    ],
    hearth: 'swamp_fire',
    fence: 'swamp',
    decos: [
      { kind: 'build', art: 'swamp_hut', x: 13, y: 1.4 },
      { kind: 'build', art: 'swamp_dock', x: 2, y: 10 },
      { kind: 'build', art: 'swamp_boat', x: 1.8, y: 12.8 }, { kind: 'build', art: 'swamp_nets', x: 9.6, y: 1.5 },
      { kind: 'build', art: 'swamp_hut', x: 1.6, y: 16.3 },
      { kind: 'build', art: 'swamp_stakes', x: 17.2, y: 1.4 }, { kind: 'build', art: 'swamp_stakes', x: 17.5, y: 12.6 },
      { kind: 'build', art: 'supplies', x: 13, y: 8.6 }, { kind: 'build', art: 'supplies', x: 4.6, y: 17.5 },
      { kind: 'torch', art: 'swamp_lantern', x: 15.4, y: 3.2 }, { kind: 'torch', art: 'swamp_lantern', x: 4, y: 14.4 },
      { kind: 'torch', art: 'swamp_lantern', x: 13.4, y: 17.6 }, { kind: 'torch', art: 'swamp_lantern', x: 17.6, y: 14.6 },
      { kind: 'deadTree', x: 0.8, y: 0.8, block: true }, { kind: 'deadTree', x: 7, y: 17.8, block: true },
    ],
  },
  3: {
    npcs: [
      { id: 'stash', name: '창고', x: 12.8, y: 7.2 },
      { id: 'general', name: '향신료 상인 아잠', x: 7.4, y: 8.4, tint: 0xd0a060 },
      { id: 'weapon', name: '검무사 카림', x: 9.8, y: 16.8, tint: 0xc0c0d0 },
      { id: 'armor', name: '직조공 레일라', x: 15, y: 11.4, tint: 0xd08080 },
      { id: 'smith', name: '청동장이 하산', x: 6.8, y: 13.6, tint: 0xc08040, scale: 1.15 },
      { id: 'waypoint', name: '웨이포인트', x: 17, y: 7.5 },
      { id: 'gate', name: '', x: 17.3, y: 17.3 },
    ],
    hearth: 'desert_fire',
    fence: 'desert',
    decos: [
      { kind: 'build', art: 'desert_house', x: 12.8, y: 1.4 },
      { kind: 'build', art: 'desert_stall', x: 2, y: 10 },
      { kind: 'build', art: 'desert_ruin', x: 17, y: 1.6 }, { kind: 'build', art: 'desert_ruin', x: 1.6, y: 13.2 },
      { kind: 'build', art: 'desert_house', x: 1.6, y: 16.5 },
      { kind: 'build', art: 'desert_well', x: 17.2, y: 11 },
      { kind: 'build', art: 'desert_jars', x: 9.5, y: 1.5 }, { kind: 'build', art: 'desert_jars', x: 4.8, y: 17.6 },
      { kind: 'build', art: 'desert_rug', x: 8.9, y: 9.2 }, { kind: 'build', art: 'desert_rug', x: 13.6, y: 11.9 },
      { kind: 'torch', art: 'desert_lamp', x: 15.2, y: 3.2 }, { kind: 'torch', art: 'desert_lamp', x: 4, y: 15 },
      { kind: 'torch', art: 'desert_lamp', x: 13.2, y: 17.5 }, { kind: 'torch', art: 'desert_lamp', x: 17.6, y: 14.8 },
      { kind: 'tree', x: 18.2, y: 4.5, block: true }, { kind: 'tree', x: 7, y: 17.8, block: true },
    ],
  },
  4: {
    npcs: [
      { id: 'stash', name: '창고', x: 9.6, y: 16.8 },
      { id: 'general', name: '약초꾼 잉가', x: 15.6, y: 11.6, tint: 0xa0c0b0 },
      { id: 'weapon', name: '사냥꾼 비요른', x: 7.8, y: 8.2, tint: 0x9a8070, scale: 1.15 },
      { id: 'armor', name: '모피장이 시그리드', x: 12.9, y: 7.4, tint: 0xe0e0e8 },
      { id: 'smith', name: '서리 대장장이 울프', x: 6.6, y: 13.5, tint: 0x8090b0, scale: 1.2 },
      { id: 'waypoint', name: '웨이포인트', x: 17, y: 7.5 },
      { id: 'gate', name: '', x: 17.3, y: 17.3 },
    ],
    hearth: 'snow_fire',
    fence: 'snow',
    decos: [
      { kind: 'build', art: 'snow_cabin', x: 13, y: 1.4 },
      { kind: 'build', art: 'snow_tent', x: 1.7, y: 10 }, { kind: 'build', art: 'snow_tent', x: 1.7, y: 16.6 },
      { kind: 'build', art: 'snow_furs', x: 9.7, y: 1.6 }, { kind: 'build', art: 'snow_sled', x: 1.8, y: 13.2 },
      { kind: 'build', art: 'snow_wall', x: 17, y: 1.5 },
      { kind: 'build', art: 'forest_woodpile', x: 17.4, y: 11.6 }, { kind: 'build', art: 'supplies', x: 15.3, y: 5.4 }, { kind: 'build', art: 'supplies', x: 4.6, y: 17.5 },
      { kind: 'torch', art: 'snow_torch', x: 15.4, y: 3.4 }, { kind: 'torch', art: 'snow_torch', x: 4, y: 14.6 },
      { kind: 'torch', art: 'snow_torch', x: 13.2, y: 17.5 }, { kind: 'torch', art: 'snow_torch', x: 17.6, y: 14.4 },
      { kind: 'tree', x: 18.2, y: 4, block: true }, { kind: 'tree', x: 7, y: 17.8, block: true },
    ],
  },
  5: {
    npcs: [
      { id: 'stash', name: '창고', x: 12.6, y: 6.8 },
      { id: 'general', name: '타락한 수녀 엘리스', x: 7.2, y: 8.6, tint: 0x6a6a7a },
      { id: 'weapon', name: '기사단장 발레리우스', x: 15.6, y: 11.6, tint: 0xb0b0c0, scale: 1.2 },
      { id: 'armor', name: '성갑 장인 오르만', x: 9.6, y: 16.8, tint: 0xc0a070 },
      { id: 'smith', name: '지옥불 대장장이 가르', x: 6.6, y: 13.5, tint: 0xd05030, scale: 1.25 },
      { id: 'waypoint', name: '웨이포인트', x: 17, y: 7.5 },
      { id: 'riftAltar', name: '균열 문', x: 9.5, y: 2 },
      { id: 'gate', name: '', x: 17.3, y: 17.3 },
    ],
    hearth: 'hell_fire',
    fence: 'hell',
    decos: [
      { kind: 'build', art: 'hell_church', x: 14.6, y: 1.3 },
      { kind: 'build', art: 'hell_tent', x: 1.7, y: 10 },
      { kind: 'build', art: 'hell_cage', x: 1.5, y: 13.2 }, { kind: 'build', art: 'hell_cage', x: 17.8, y: 3.4 },
      { kind: 'build', art: 'hell_chains', x: 1.4, y: 16.8 }, { kind: 'build', art: 'hell_chains', x: 17.5, y: 11.6 },
      { kind: 'build', art: 'supplies', x: 4.6, y: 17.5 },
      { kind: 'build', art: 'hell_crack_0', x: 15, y: 5.6 }, { kind: 'build', art: 'hell_crack_1', x: 5, y: 15.6 }, { kind: 'build', art: 'hell_crack_2', x: 15.4, y: 15.8 },
      { kind: 'torch', art: 'hell_brazier', x: 12.5, y: 3.5 }, { kind: 'torch', art: 'hell_brazier', x: 16.5, y: 3.5 },
      { kind: 'torch', art: 'hell_brazier', x: 3.4, y: 14.4 }, { kind: 'torch', art: 'hell_brazier', x: 13.4, y: 17.5 }, { kind: 'torch', art: 'hell_brazier', x: 17.5, y: 14.5 },
    ],
  },
};

/** 상인 옆 일하는 도구: 화덕·무기 걸이·갑옷 걸이 */
const tools = (npcs: NpcData[]): TownDeco[] =>
  npcs.flatMap((n): TownDeco[] =>
    n.id === 'smith' ? [{ kind: 'build', art: 'forge', x: n.x - 1.2, y: n.y - 1 }]
    : n.id === 'weapon' ? [{ kind: 'build', art: 'weapon_rack', x: n.x - 1.5, y: n.y - 0.4 }]
    : n.id === 'armor' ? [{ kind: 'build', art: 'armor_stand', x: n.x + 1.2, y: n.y - 0.6 }]
    : [],
  );

export const AREAS: Record<AreaId, FieldAreaData | TownAreaData> = {};

for (const a of ACTS) {
  const townId = `act${a.act}Town`;
  const fieldId = `act${a.act}Field`;
  const town = TOWNS[a.act];
  const npcs = town.npcs.map((n) => (n.id === 'gate' ? { ...n, name: josa(`${a.fieldName}(으)로 나가기`) } : { ...n }));
  AREAS[townId] = {
    id: townId, kind: 'town', act: a.act, name: a.townName, subtitle: `제${a.act}장 · 마을`, theme: a.theme,
    field: fieldId, width: 19, height: 19, spawn: { x: 12, y: 12.5 }, npcs, decos: [...PODIUM_DECOS, ...tools(npcs), ...town.decos], hearth: town.hearth, fence: town.fence,
  };
  AREAS[fieldId] = {
    id: fieldId, kind: 'field', act: a.act, name: a.fieldName, subtitle: `제${a.act}장`, theme: a.theme,
    town: townId, next: a.act < 5 ? `act${a.act + 1}Town` : null,
    map: fieldMap(a.seed, a.mirror),
    // 필드는 리젠 없음: 한 번 들어와서 잡은 몹은 다시 안 생긴다. 다시 들어오면 몹·준보스 위치가 새로 정해진다.
    spawn: { pointCount: 170, maxMonsters: 0, packWeights: a.packWeights, packMul: 1.9, respawnMul: 1e9 },
    // 준보스는 구역 끝 길목에 하나씩 (찾으러 다닐 필요 없게)
    subbosses: a.subbosses.map((id, i) => ({ id, landmark: `sb${i + 1}` })),
    boss: { id: a.boss, landmark: 'altar' },
    subbossRespawn: { min: 1e9, max: 1e9 },
    essence: { id: `essence${a.act}`, name: a.essence },
  };
}

/** 균열 (카우방). 실제로 들어가는 균열은 매판 땅·맵·몹이 바뀐다 (core/riftRoll.ts). 여기 적힌 몹·무리는 마릿수·전체 체력·피해의 기준 */
AREAS.rift = {
  id: 'rift', kind: 'field', act: 5, name: '균열', subtitle: '뒤틀린 차원', theme: 'rift',
  town: 'act5Town', next: null,
  map: {
    ...fieldMap(7777, false, 68), // 유저: 모바일인데 한 판이 너무 길다 → 94 → 68 (무리 110 → 55개, 빽빽함은 비슷하게)
    band: 0,
    chokes: [],
    landmarks: [
      { id: 'gate', fx: 0.85, fy: 0.85, radius: 6 },
      { id: 'waypoint', fx: 0.5, fy: 0.5, radius: 10 },
      { id: 'a', fx: 0.2, fy: 0.75, radius: 10 },
      { id: 'b', fx: 0.75, fy: 0.2, radius: 10 },
      { id: 'c', fx: 0.2, fy: 0.2, radius: 12 },
    ],
    routes: [['gate', 'waypoint', 'c'], ['waypoint', 'a', 'c'], ['waypoint', 'b', 'c'], ['gate', 'a'], ['gate', 'b']],
    clearingCount: 16,
    clearingRadius: { min: 8, max: 11 },
    sideTrailCount: 18,
  },
  spawn: {
    // 유저: "와.. 엄청 많다" 싶게 + 원거리·자폭은 적게 + 작은 몹은 없게 → 큰 근거리 무리가 몰려오고, 원거리는 무리에 몇 마리씩 섞임.
    // 전부 잡으면 균열의 군주 (data/spawn.ts RIFT)
    pointCount: 55, // 유저: 한 판 약 24분 → 12분 (무리 크기는 그대로)
    maxMonsters: 0,
    packWeights: { hellGhoul: 6, demon: 3, yeti: 2, bogGiant: 1, fleshMass: 1 },
    packMul: 4.0, // 유저: 균열 몹 더 많아도 좋음 (3.2 → 4)
    escort: { weights: { flamePriest: 2, archer: 1 }, chance: 0.45, count: { min: 1, max: 2 } },
    /** 균열은 다시 생기지 않는다 (처음에 많이) */
    respawnMul: 1e9,
  },
  // 균열의 군주: 처음엔 없다. 모든 무리를 잡으면 플레이어 앞에 나타난다 (WorldScene.updateRift)
  subbosses: [{ id: 'riftLord', landmark: 'c' }],
  boss: null,
  subbossRespawn: { min: 1e9, max: 1e9 },
  essence: null,
  rift: { itemRateMul: 2, stoneRateMul: 1.2 }, // 유저: 강화석이 거의 무한 → 2 → 1.2배
};

/** 주간 보스 결투장: 가운데 둥근 터와 아래쪽 입구. 들어갈 때 그 주 보스의 이름과 땅으로 바뀐다 (core/weeklyBoss.ts weeklyArea) */
AREAS.weekly = {
  id: 'weekly', kind: 'field', act: 5, name: '주간 보스', subtitle: '주간 보스', theme: 'hell',
  town: 'act5Town', next: null,
  map: {
    ...fieldMap(9191, false, 52),
    band: 0,
    chokes: [],
    landmarks: [
      { id: 'gate', fx: 0.68, fy: 0.68, radius: 5 },
      { id: 'waypoint', fx: 0.48, fy: 0.48, radius: 6 },
      { id: 'altar', fx: 0.48, fy: 0.48, radius: 13 },
    ],
    routes: [['gate', 'altar']],
    clearingCount: 4,
    clearingRadius: { min: 4, max: 6 },
    connectorWidth: { min: 5, max: 7 },
    sideTrailCount: 0,
  },
  spawn: { pointCount: 0, maxMonsters: 0, packWeights: {} },
  subbosses: [],
  boss: null,
  subbossRespawn: { min: 1e9, max: 1e9 },
  essence: null,
  arena: true,
};

export const ACT_COUNT = ACTS.length;

/** 웨이포인트 목록: 각 마을 + 필드 2구역 입구 + 3구역 입구 + 보스 제단 (landmark = 필드의 도착 지점) */
/** short = 이동 창에서 장 이름 옆에 보이는 짧은 이름 */
export const WAYPOINTS: { id: string; name: string; short: string; area: AreaId; act: number; landmark?: string }[] = ACTS.flatMap((a) => [
  { id: `wp_act${a.act}Town`, name: a.townName, short: a.townName, area: `act${a.act}Town`, act: a.act },
  { id: `wp_act${a.act}Field`, name: `${a.fieldName} 2구역`, short: '2구역', area: `act${a.act}Field`, act: a.act, landmark: 'waypoint' },
  { id: `wp_act${a.act}Field_2`, name: `${a.fieldName} 3구역`, short: '3구역', area: `act${a.act}Field`, act: a.act, landmark: 'waypoint2' },
  { id: `wp_act${a.act}Field_3`, name: `${a.fieldName} 보스 제단`, short: '보스 제단', area: `act${a.act}Field`, act: a.act, landmark: 'waypoint3' },
]);

/** 보스의 정수 5종 (균열 입장 재료) */
export const ESSENCE_IDS = ACTS.map((a) => `essence${a.act}`);
export const ESSENCE_NAMES: Record<string, string> = Object.fromEntries(ACTS.map((a) => [`essence${a.act}`, a.essence]));
