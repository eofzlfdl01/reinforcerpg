// 몬스터 데이터 (설계서 8장). 1액트: 일반 몹 7종 + 준보스 3 + 보스 1.
// 아래 수치는 1레벨 기준. 레벨이 오르면 MONSTER_SCALING 만큼 강해진다.

export type MonsterId =
  | 'ghoul' | 'wolf' | 'skeleton' | 'archer' | 'cultist' | 'bloater' | 'troll' | 'shaman'
  | 'butcher' | 'wolfLord' | 'witch'
  | 'forestHorror';

export type MonsterArchetype = 'melee' | 'fast' | 'ranged' | 'magic' | 'tank' | 'mutant' | 'summoner';
export type MonsterRank = 'normal' | 'subboss' | 'boss';
export type Element = 'physical' | 'fire' | 'cold' | 'light' | 'poison';
export type ProjectileKind = 'arrow' | 'darkBolt' | 'poisonBolt';

export type BossPatternId = 'slam' | 'charge' | 'leapAt' | 'summon' | 'pools' | 'volley' | 'ring' | 'rootLine';

export interface MonsterData {
  id: MonsterId;
  name: string;
  archetype: MonsterArchetype;
  rank: MonsterRank;
  /** 그림 (src/render/textures.ts 의 몬스터 텍스처 이름) */
  texture: string;
  scale: number;
  tint?: number;
  hp: number;
  defense: number;
  damage: { min: number; max: number };
  element: Element;
  moveSpeed: number;
  wanderSpeedMul: number;
  attackRange: number;
  attackInterval: number;
  attackWindup: number;
  aggroRange: number;
  leashRange: number;
  radius: number;
  knockbackResist: number;
  packSize: { min: number; max: number };
  exp: number;
  /** 원거리: 이 거리를 유지하며 투사체를 쏜다 */
  ranged?: { preferDist: number; projectile: ProjectileKind; speed: number };
  /** 마법형: 가끔 플레이어 발밑에 독 웅덩이 (경고 후 발동) */
  pool?: { chance: number; radius: number; warn: number; duration: number; dpsMul: number };
  /** 소환사: 주기적으로 졸개 소환 */
  summon?: { id: MonsterId; count: number; interval: number; max: number };
  /** 뮤턴트: 죽으면 잠시 후 폭발 */
  deathBurst?: { radius: number; delay: number; damageMul: number };
  /** 준보스·보스 패턴 */
  patterns?: { id: BossPatternId; weight: number }[];
  /** 패턴 사이 쉬는 시간 (초) */
  patternInterval?: number;
}

const base = {
  element: 'physical' as Element,
  wanderSpeedMul: 0.4,
  aggroRange: 9,
  leashRange: 26,
  knockbackResist: 0,
  rank: 'normal' as MonsterRank,
  scale: 1,
};

export const MONSTERS: Record<MonsterId, MonsterData> = {
  // ───────── 일반 몹 ─────────
  ghoul: {
    ...base, id: 'ghoul', name: '구울', archetype: 'melee', texture: 'mon_ghoul',
    hp: 28, defense: 6, damage: { min: 4, max: 7 }, moveSpeed: 2.3,
    attackRange: 0.95, attackInterval: 1.3, attackWindup: 0.35, radius: 0.34, knockbackResist: 0.2,
    packSize: { min: 3, max: 5 }, exp: 12,
  },
  wolf: {
    ...base, id: 'wolf', name: '굶주린 늑대', archetype: 'fast', texture: 'mon_wolf',
    hp: 16, defense: 2, damage: { min: 2, max: 4 }, moveSpeed: 4.4, wanderSpeedMul: 0.35, aggroRange: 10, leashRange: 30,
    attackRange: 0.85, attackInterval: 0.9, attackWindup: 0.2, radius: 0.3,
    packSize: { min: 4, max: 7 }, exp: 6,
  },
  skeleton: {
    ...base, id: 'skeleton', name: '해골 전사', archetype: 'melee', texture: 'mon_skeleton',
    hp: 20, defense: 8, damage: { min: 3, max: 6 }, moveSpeed: 2.6,
    attackRange: 0.95, attackInterval: 1.1, attackWindup: 0.3, radius: 0.3,
    packSize: { min: 3, max: 4 }, exp: 8,
  },
  archer: {
    ...base, id: 'archer', name: '해골 궁수', archetype: 'ranged', texture: 'mon_archer',
    hp: 18, defense: 4, damage: { min: 3, max: 6 }, moveSpeed: 2.4, aggroRange: 11,
    attackRange: 8, attackInterval: 1.8, attackWindup: 0.45, radius: 0.3,
    packSize: { min: 3, max: 4 }, exp: 10,
    ranged: { preferDist: 6, projectile: 'arrow', speed: 11 },
  },
  cultist: {
    ...base, id: 'cultist', name: '타락한 사제', archetype: 'magic', texture: 'mon_cultist', element: 'poison',
    hp: 22, defense: 3, damage: { min: 5, max: 8 }, moveSpeed: 2.2, aggroRange: 11,
    attackRange: 7, attackInterval: 2.2, attackWindup: 0.6, radius: 0.3,
    packSize: { min: 2, max: 3 }, exp: 14,
    ranged: { preferDist: 5.5, projectile: 'poisonBolt', speed: 6.5 },
    pool: { chance: 0.35, radius: 1.4, warn: 0.9, duration: 3.5, dpsMul: 0.5 },
  },
  bloater: {
    ...base, id: 'bloater', name: '부푼 시체', archetype: 'mutant', texture: 'mon_bloater', element: 'poison',
    hp: 34, defense: 2, damage: { min: 3, max: 5 }, moveSpeed: 1.6,
    attackRange: 0.9, attackInterval: 1.6, attackWindup: 0.45, radius: 0.4, knockbackResist: 0.3,
    packSize: { min: 2, max: 4 }, exp: 12,
    deathBurst: { radius: 1.9, delay: 0.55, damageMul: 2.2 },
  },
  troll: {
    ...base, id: 'troll', name: '무덤 트롤', archetype: 'tank', texture: 'mon_troll', scale: 1.15,
    hp: 75, defense: 14, damage: { min: 7, max: 12 }, moveSpeed: 1.5,
    attackRange: 1.1, attackInterval: 1.8, attackWindup: 0.6, radius: 0.48, knockbackResist: 0.85,
    packSize: { min: 1, max: 2 }, exp: 30,
  },
  shaman: {
    ...base, id: 'shaman', name: '뼈 주술사', archetype: 'summoner', texture: 'mon_shaman', element: 'fire',
    hp: 24, defense: 3, damage: { min: 4, max: 7 }, moveSpeed: 2.3, aggroRange: 11,
    attackRange: 7, attackInterval: 2.6, attackWindup: 0.6, radius: 0.3,
    packSize: { min: 1, max: 2 }, exp: 20,
    ranged: { preferDist: 7, projectile: 'darkBolt', speed: 7 },
    summon: { id: 'skeleton', count: 2, interval: 7, max: 5 },
  },

  // ───────── 준보스 ─────────
  butcher: {
    ...base, id: 'butcher', name: '피투성이 도살자', archetype: 'melee', rank: 'subboss', texture: 'mon_ghoul', scale: 1.9, tint: 0xd07060,
    hp: 360, defense: 18, damage: { min: 10, max: 16 }, moveSpeed: 2.4, aggroRange: 10, leashRange: 22,
    attackRange: 1.4, attackInterval: 1.3, attackWindup: 0.45, radius: 0.7, knockbackResist: 0.95,
    packSize: { min: 1, max: 1 }, exp: 260,
    patterns: [{ id: 'charge', weight: 3 }, { id: 'slam', weight: 3 }, { id: 'summon', weight: 1 }],
    patternInterval: 3.2,
  },
  wolfLord: {
    ...base, id: 'wolfLord', name: '늑대 군주 스콜', archetype: 'fast', rank: 'subboss', texture: 'mon_wolf', scale: 2.0, tint: 0x9090b0,
    hp: 300, defense: 12, damage: { min: 8, max: 13 }, moveSpeed: 4.2, aggroRange: 11, leashRange: 22,
    attackRange: 1.3, attackInterval: 0.9, attackWindup: 0.3, radius: 0.65, knockbackResist: 0.95,
    packSize: { min: 1, max: 1 }, exp: 260,
    patterns: [{ id: 'leapAt', weight: 3 }, { id: 'summon', weight: 2 }, { id: 'slam', weight: 1 }],
    patternInterval: 3.0,
  },
  witch: {
    ...base, id: 'witch', name: '썩은 마녀 모르가', archetype: 'magic', rank: 'subboss', texture: 'mon_cultist', scale: 1.8, tint: 0x80c070, element: 'poison',
    hp: 270, defense: 8, damage: { min: 9, max: 14 }, moveSpeed: 2.3, aggroRange: 11, leashRange: 22,
    attackRange: 7, attackInterval: 1.6, attackWindup: 0.5, radius: 0.6, knockbackResist: 0.95,
    packSize: { min: 1, max: 1 }, exp: 260,
    ranged: { preferDist: 5, projectile: 'poisonBolt', speed: 7 },
    patterns: [{ id: 'pools', weight: 3 }, { id: 'volley', weight: 3 }, { id: 'summon', weight: 1 }],
    patternInterval: 2.8,
  },

  // ───────── 보스 ─────────
  forestHorror: {
    ...base, id: 'forestHorror', name: '숲의 타락자', archetype: 'tank', rank: 'boss', texture: 'mon_horror', scale: 1.6, element: 'poison',
    hp: 1000, defense: 24, damage: { min: 14, max: 22 }, moveSpeed: 1.8, aggroRange: 16, leashRange: 40,
    attackRange: 1.8, attackInterval: 1.6, attackWindup: 0.6, radius: 1.0, knockbackResist: 1,
    packSize: { min: 1, max: 1 }, exp: 900,
    patterns: [{ id: 'slam', weight: 2 }, { id: 'rootLine', weight: 3 }, { id: 'ring', weight: 2 }, { id: 'summon', weight: 1 }, { id: 'pools', weight: 1 }],
    patternInterval: 2.4,
  },
};

/** 몹 레벨당 강해지는 비율 (1레벨 대비, 레벨-1 마다 더함) */
export const MONSTER_SCALING = {
  hp: 0.32,
  damage: 0.2,
  defense: 0.25,
  exp: 0.35,
};

/** 준보스·보스 패턴 수치 */
export const BOSS_PATTERNS = {
  /** 주변 내려찍기: 자기 주변 원형 */
  slam: { radius: 2.6, warn: 0.9, damageMul: 2.0 },
  /** 돌진: 플레이어 방향 직선 */
  charge: { length: 9, width: 1.3, warn: 0.8, speed: 15, damageMul: 1.8 },
  /** 도약: 플레이어 위치로 뛰어듦 */
  leapAt: { radius: 2.0, warn: 1.0, damageMul: 2.0 },
  /** 졸개 소환 */
  summon: { warn: 0.7, minions: { butcher: 'ghoul', wolfLord: 'wolf', witch: 'skeleton', forestHorror: 'bloater' } as Partial<Record<MonsterId, MonsterId>>, count: 3 },
  /** 독 웅덩이 여러 개 */
  pools: { count: 4, spread: 3, radius: 1.5, warn: 1.0, duration: 4, dpsMul: 0.45 },
  /** 부채꼴 투사체 */
  volley: { count: 5, spreadDeg: 50, projectile: 'poisonBolt' as ProjectileKind, speed: 8 },
  /** 사방 투사체 */
  ring: { count: 14, projectile: 'darkBolt' as ProjectileKind, speed: 6 },
  /** 땅에서 뿌리가 솟는 직선 연쇄 */
  rootLine: { count: 8, spacing: 1.4, radius: 1.1, warn: 0.75, step: 0.08, damageMul: 1.6 },
};

export const PROJECTILES: Record<ProjectileKind, { texture: string; radius: number; glow: number; life: number }> = {
  arrow: { texture: 'proj_arrow', radius: 0.25, glow: 0, life: 1.6 },
  darkBolt: { texture: 'proj_orb', radius: 0.3, glow: 0xa050ff, life: 2.5 },
  poisonBolt: { texture: 'proj_orb', radius: 0.3, glow: 0x70e050, life: 2.5 },
};
