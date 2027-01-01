// 몬스터 데이터 (설계서 8장). 1액트: 일반 몹 7종 + 준보스 3 + 보스 1.
// 아래 수치는 1레벨 기준. 레벨이 오르면 MONSTER_SCALING 만큼 강해진다.

import { BOSS_NORMALS, type BossNormal } from './bossSkills';

/** 몬스터 id (아래 MONSTERS 표의 키) */
export type MonsterId = string;

export type MonsterArchetype = 'melee' | 'fast' | 'ranged' | 'magic' | 'tank' | 'mutant' | 'summoner';
export type MonsterRank = 'normal' | 'subboss' | 'boss';
export type Element = 'physical' | 'fire' | 'cold' | 'light' | 'poison';
export type ProjectileKind = 'arrow' | 'darkBolt' | 'poisonBolt' | 'fireBolt' | 'iceBolt';

export type BossPatternId = 'slam' | 'charge' | 'leapAt' | 'summon' | 'pools' | 'volley' | 'ring' | 'rootLine' | 'pull' | 'burrow' | 'blink' | 'breath' | 'meteorRain' | 'eggs'
  // 사람꼴 보스의 특별 기술 (data/bossSkills.ts)
  | 'doubleSlam' | 'rotFruit' | 'bind' | 'rootWave' | 'darkHunt' | 'boilPot' | 'creepPool' | 'bubbles' | 'returnCurse' | 'swell' | 'plagueFog' | 'venomSprings' | 'hook' | 'tripleChop' | 'sink' | 'threeQueens' | 'sandstorm' | 'wakeCoffins' | 'tripleLeap' | 'axeBack' | 'sinkFloor' | 'watcherEyes' | 'bandageNet' | 'sandBall' | 'dustDevils' | 'sweepBreath' | 'iceMirror' | 'frostStar' | 'iceBoulder' | 'frostDash' | 'heartBeat' | 'fireDash' | 'wingGale' | 'executionOrder' | 'hellGates' | 'fireTriangle' | 'soulPull' | 'freezeGround' | 'icePrison' | 'skyDrop' | 'judgment' | 'pastMe' | 'collapse' | 'swordShards' | 'lastLight';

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
  ranged?: { preferDist: number; projectile: ProjectileKind; speed: number; multi?: number };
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
  /** 치유사: 주변 동료 체력 회복 */
  heal?: { interval: number; pct: number; radius: number };
  /** 알: after초 뒤 부화 (못 깨면 졸개가 나옴) */
  hatch?: { after: number; count: number };
  /** 준보스·보스 움직임 방식 (없으면 쫓아옴) */
  movement?: BossMovement;
  /** 체력 단계: 체력이 hpPct 아래로 내려가면 움직임·패턴이 바뀐다 (높은 것부터) */
  stages?: BossStage[];
  /** 치고 빠지기: 공격 후 잠깐 물러남 (까마귀 떼) */
  hitAndRun?: number;
  /** 흡혈: 준 피해의 % 만큼 자기 체력 회복 (거머리) */
  lifeLeechPct?: number;
  /** 두 번 연달아 때림 (자칼 전사) */
  doubleHit?: boolean;
  /** 일반 공격 여러 가지 (사람꼴 보스, data/bossSkills.ts). 있으면 붙어서 때리는 대신 이 모양대로 */
  normals?: BossNormal[];
  /** 이 보스 그림 묶음을 씀 (없으면 id) */
  sheet?: string;
  /** 어려움에서만 체력·피해에 더 곱함 (박자는 일반과 같게 두고 세기만 맞출 때) */
  hardMul?: { hp: number; damage: number };
  /** 일반 필드에서만 체력에 더 곱함 (아래 NORMAL_HP. 균열·주간 보스·어려움은 그대로) */
  normalHp?: number;
  /** 어려움 필드의 보스: 기본 기술마다 피하는 법이 하나씩 달라진다 (data/hardSkills.ts). bossOf 가 붙인다 */
  more?: boolean;
  /** 어려움에서만 더 쓰는 기술 (core/bossKit.ts bossOf) */
  hard?: { id: BossPatternId; weight: number }[];
  /** 보스 체력의 %로 정하는 가짜 여왕·얼음 벽의 체력에 곱함 (체력만 늘린 주간 보스에서 벽까지 두꺼워지지 않게) */
  partHpMul?: number;
  /** 보스 기술로 생긴 것 (가짜 여왕·얼음 벽·석관): 경험치·드랍·처치 수에 안 들어감 */
  prop?: 'shade' | 'wall' | 'coffin' | 'pot' | 'bubble' | 'soul';
  /** 때리지 않고 도망만 다님 (보물 도둑, data/fieldEvents.ts) */
  flees?: boolean;
  /** 지나간 자리에 불 (지옥견): 간격 초 */
  fireTrail?: number;
  /** 틈새로 뛰어넘기 (틈새 사냥개): 이 거리 사이일 때, 재사용 초, 플레이어에게서 이만큼 떨어진 곳에 나타남 */
  riftStep?: { min: number; max: number; cooldown: number; land: number };
}

/**
 * 보스 움직임 방식 (유저 결정: 보스마다 개성)
 * chase 쫓아옴 · circle 거리를 두고 맴돌다 덮침 · blink 가까이 가면 순간이동 · stationary 제자리 · burrow 땅속으로 숨어 옮겨 다님
 */
export type BossMovement = 'chase' | 'circle' | 'blink' | 'stationary' | 'burrow';
export interface BossStage {
  hpPct: number;
  movement?: BossMovement;
  /** 패턴을 통째로 바꿈 */
  patterns?: { id: BossPatternId; weight: number }[];
  /** 지금 패턴에 더함 */
  add?: { id: BossPatternId; weight: number }[];
  /** 단계가 바뀔 때 화면 알림 */
  shout?: string;
}

/** 움직임 수치 */
export const BOSS_MOVE = {
  /** 맴돌기: 유지 거리, 도는 속도 배율 */
  circle: { dist: 4.5, speedMul: 1.1 },
  /** 순간이동형: 이보다 가까우면 순간이동 (재사용 초), 유지 거리 */
  blink: { near: 3.2, cooldown: 4.5, keep: 6 },
  /** 잠수형: 멀면 땅속으로 (재사용 초, 이 거리보다 멀 때) */
  burrow: { cooldown: 6, farDist: 3.5, /** 움직이는 보스가 땅속으로 들어가고 나오는 시간 (초) */ down: 0.45, up: 0.3 },
};

const base = {
  element: 'physical' as Element,
  wanderSpeedMul: 0.4,
  aggroRange: 12,
  leashRange: 30,
  knockbackResist: 0,
  rank: 'normal' as MonsterRank,
  scale: 1,
};

export const MONSTERS: Record<string, MonsterData> = {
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
    deathBurst: { radius: 1.6, delay: 0.7, damageMul: 1.1 },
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
/** 죽으면 터지는 몹 (뚱땡이 등): 터지는 시간을 몹마다 이만큼 늦춤 (초, 무작위). 한꺼번에 잡아도 차례로 터져 피할 틈이 생기게 (유저: 동시에 터져 끔살) */
export const DEATH_BURST_JITTER = { min: 0, max: 0.5 };

export const MONSTER_SCALING = {
  /** 유저 결정: 체력은 덜 늘리고, 방어가 버티는 수단이 되게 */
  hp: 0.18,
  damage: 0.2,
  /**
   * 방어 = 몹 데이터 방어 × (defLin × 레벨 + defQuad × 레벨²)
   * 플레이어 무기 한 방(무기 단계 × 스탯)이 레벨에 따라 대략 제곱으로 크니 방어도 같은 모양으로 (같은 레벨 장비면 약 60~70% 들어감)
   */
  defLin: 0.05,
  defQuad: 0.1,
  /**
   * 준보스·보스 방어 기본값 (유저 결정: 보스는 방어가 아니라 체력으로 버티게).
   * 몹 데이터의 방어 대신 이 값을 쓴다. 일반 몹 평균 약 5 → 준보스 1.4배, 보스 1.6배
   */
  bossDefBase: { subboss: 7, boss: 8 } as Record<string, number>,
  /** 이 레벨까지는 방어를 줄여서 시작 (1레벨 = 1/20). 유저: 2장에서 7레벨 유니크 무기 평타가 2~4 — 8레벨까지였을 때는 6~12레벨에 방어가 갑자기 6배로 뛰었음 */
  defRampLevel: 20,
  exp: 0.35,
};

/** 레벨 L 몹의 방어력 */
export function monsterDefense(base: number, level: number, rank: MonsterRank = 'normal'): number {
  if (rank !== 'normal') base = MONSTER_SCALING.bossDefBase[rank] ?? base;
  const L = Math.max(1, level);
  const ramp = Math.min(1, L / MONSTER_SCALING.defRampLevel);
  return Math.round(base * (MONSTER_SCALING.defLin * L + MONSTER_SCALING.defQuad * L * L) * ramp);
}

/** 준보스·보스: 맞은 뒤 이 시간(초) 동안은 멀리 끌려와도 집으로 안 돌아감 (유저 결정: 때리는 중에 자꾸 초기화돼서 귀찮음) */
export const BOSS_ENGAGE_SEC = 6;

/** 준보스·보스 패턴 수치 */
export const BOSS_PATTERNS = {
  /** 주변 내려찍기: 자기 주변 원형 */
  slam: { radius: 2.6, warn: 0.9, damageMul: 2.0 },
  /** 돌진: 플레이어 방향 직선 */
  charge: { length: 9, width: 1.3, warn: 0.8, speed: 15, damageMul: 1.8 },
  /** 도약: 플레이어 위치로 뛰어듦 */
  leapAt: { radius: 2.0, warn: 1.0, damageMul: 2.0 },
  /** 졸개 소환 */
  summon: { warn: 0.7, minions: {
      butcher: 'ghoul', wolfLord: 'wolf', witch: 'skeleton', forestHorror: 'bloater',
      giantToad: 'swarm', plagueLord: 'plagueCorpse', swampQueen: 'bogGhoul', rotMother: 'plagueCorpse',
      mummyKing: 'mummy', giantScarab: 'scarab', sandWitch: 'sandArcher', tombLord: 'mummy',
      yetiKing: 'frozenGhoul', frostWolf: 'snowWolf', frostQueen: 'iceArcher', iceHeart: 'frozenCorpse',
      gatekeeper: 'hellGhoul', fireLord: 'imp', demonWitch: 'imp', fallenKing: 'demon', riftLord: 'fleshMass',
      // 알에서 나오는 졸개
      plagueLord_egg: 'plagueRat', rotMother_egg: 'bogGhoul', fallenKing_egg: 'imp',
    } as Record<MonsterId, MonsterId>, count: 3 },
  /** 독 웅덩이 여러 개 */
  pools: { count: 4, spread: 3, radius: 1.5, warn: 1.0, duration: 4, dpsMul: 0.45 },
  /** 부채꼴 투사체 */
  volley: { count: 5, spreadDeg: 50, projectile: 'poisonBolt' as ProjectileKind, speed: 8 },
  /** 사방 투사체 */
  ring: { count: 14, projectile: 'darkBolt' as ProjectileKind, speed: 6 },
  /** 땅에서 뿌리가 솟는 직선 연쇄 */
  rootLine: { count: 8, spacing: 1.4, radius: 1.1, warn: 0.75, step: 0.08, damageMul: 1.6 },
  /** 끌어당기기 (갈고리·혀·붕대): 직선에 맞으면 보스 앞으로 끌려감 */
  pull: { length: 8, width: 1.2, warn: 0.75, damageMul: 1.2 },
  /** 땅속으로 사라졌다가 발밑에서 솟구침 */
  burrow: { radius: 2.2, warn: 1.2, damageMul: 2.0 },
  /** 순간이동 후 부채꼴 투사체 */
  blink: { dist: 4.5, warn: 0.45 },
  /** 부채꼴 숨결 (냉기면 느려짐) */
  breath: { length: 6, spreadDeg: 60, warn: 1.15, damageMul: 1.5, slowPct: 40, slowDur: 2.5 },
  /** 하늘에서 떨어지는 바위·운석 여러 개 */
  meteorRain: { count: 6, spread: 4, radius: 1.4, warn: 0.9, step: 0.18, damageMul: 1.5 },
  /** 알 낳기: 일정 시간 안에 못 깨면 부화 */
  eggs: { count: 3, dist: 2.5, warn: 0.6 },
  /** 체력 이 비율 아래로 떨어지면 격노 (2페이즈): 빨라지고 패턴 간격 짧아짐 */
  enrage: { hpPct: 0.5, speedMul: 1.25, patternMul: 0.6 },
};

/** 원거리 몹 거리 벌리기: 한 번에 time초까지 물러나고, 그 뒤 cooldown초 동안은 안 물러남 (유저 결정: 너무 도망다님) */
export const RANGED_RETREAT = { time: 1.0, cooldown: 3.5 };

/** 몹이 쏘는 것. 그림은 data/skillFx.ts 것을 같이 씀 (tests/art.test.ts 가 없는 그림을 잡아냄) */
export const PROJECTILES: Record<ProjectileKind, { texture: string; scale: number; tint?: number; radius: number; glow: number; life: number }> = {
  arrow: { texture: 'fx_arrow', scale: 0.46, tint: 0xfff0e0, radius: 0.25, glow: 0, life: 1.6 },
  darkBolt: { texture: 'fx_wisp', scale: 1, tint: 0xc890ff, radius: 0.3, glow: 0xa050ff, life: 2.5 },
  poisonBolt: { texture: 'fx_wisp', scale: 1, tint: 0xa8f070, radius: 0.3, glow: 0x70e050, life: 2.5 },
  fireBolt: { texture: 'fx_firecomet', scale: 0.8, tint: 0xffffff, radius: 0.3, glow: 0xff7020, life: 2.5 },
  iceBolt: { texture: 'fx_frostbolt', scale: 0.46, tint: 0xffffff, radius: 0.3, glow: 0x80c0ff, life: 2.5 },
};

// ───────────────────────── 2~5액트 · 균열 몬스터 ─────────────────────────
// 같은 행동 유형을 쓰되 그림·색·원소를 바꾼 변형. 수치는 1레벨 기준이라 레벨 배율로 강해진다.

function variant(base: MonsterId, id: string, name: string, o: Partial<MonsterData>): MonsterData {
  return { ...MONSTERS[base], ...o, id, name };
}

const ADD: MonsterData[] = [
  // 2액트 썩은 늪 (독)
  variant('ghoul', 'bogGhoul', '늪 구울', { tint: 0x8ab070, element: 'physical' }),
  variant('wolf', 'plagueRat', '역병 쥐 떼', { texture: 'mon_insect', scale: 1, tint: 0x9a8070, packSize: { min: 5, max: 8 } }),
  variant('archer', 'spitter', '독침 두꺼비', { texture: 'mon_toad', scale: 0.9, element: 'poison', ranged: { preferDist: 5, projectile: 'poisonBolt', speed: 8 } }),
  variant('cultist', 'bogWitch', '늪 마녀 견습', { tint: 0x90d080 }),
  variant('bloater', 'plagueCorpse', '역병 시체', { tint: 0x80a050 }),
  variant('troll', 'bogGiant', '늪 거인', { tint: 0x7a9a6a, element: 'physical' }),
  variant('shaman', 'insectShaman', '벌레 주술사', { tint: 0x90c070, element: 'poison', ranged: { preferDist: 7, projectile: 'poisonBolt', speed: 7 }, summon: { id: 'swarm', count: 3, interval: 7, max: 6 } }),
  variant('wolf', 'swarm', '벌레 떼', { texture: 'mon_insect', scale: 0.8, tint: 0xb0c060, exp: 3, hp: 8 }),
  variant('butcher', 'giantToad', '거대 두꺼비', { texture: 'mon_toad', scale: 2.2, tint: undefined, element: 'poison', ranged: { preferDist: 3, projectile: 'poisonBolt', speed: 8 }, patterns: [{ id: 'leapAt', weight: 3 }, { id: 'pools', weight: 3 }, { id: 'volley', weight: 2 }] }),
  variant('butcher', 'plagueLord', '역병 군주', { tint: 0x90b060, patterns: [{ id: 'charge', weight: 3 }, { id: 'pools', weight: 2 }, { id: 'summon', weight: 2 }] }),
  variant('witch', 'swampQueen', '늪의 여왕', { tint: 0x60d0a0 }),
  variant('forestHorror', 'rotMother', '부패의 어머니', { tint: 0x9ad070, patterns: [{ id: 'pools', weight: 3 }, { id: 'volley', weight: 2 }, { id: 'summon', weight: 2 }, { id: 'slam', weight: 2 }, { id: 'ring', weight: 1 }] }),

  // 3액트 저주받은 사막 (화염)
  variant('ghoul', 'mummy', '미라', { texture: 'mon_mummy', tint: undefined, hp: 32, moveSpeed: 2.0 }),
  variant('wolf', 'scarab', '스카라브', { texture: 'mon_scarab', scale: 1, tint: undefined }),
  variant('archer', 'sandArcher', '모래 궁수', { tint: 0xe0c080 }),
  variant('cultist', 'sandPriest', '모래 사제', { tint: 0xe0b060, element: 'fire', ranged: { preferDist: 5.5, projectile: 'fireBolt', speed: 7 } }),
  variant('bloater', 'bloatedMummy', '부푼 미라', { texture: 'mon_mummy', scale: 1.2, tint: 0xc0a070, element: 'fire' }),
  variant('troll', 'sandGolem', '사막 골렘', { tint: 0xc0a070 }),
  variant('shaman', 'tombShaman', '무덤 주술사', { tint: 0xe0c090, summon: { id: 'mummy', count: 2, interval: 8, max: 4 } }),
  variant('butcher', 'mummyKing', '고대 미라 왕', { texture: 'mon_mummy', scale: 2.0, tint: 0xe0c060, element: 'fire', patterns: [{ id: 'slam', weight: 3 }, { id: 'summon', weight: 2 }, { id: 'ring', weight: 2 }] }),
  variant('wolfLord', 'giantScarab', '거대 스카라브', { texture: 'mon_scarab', scale: 2.2, tint: undefined }),
  variant('witch', 'sandWitch', '모래 마녀', { tint: 0xe0b060, element: 'fire', ranged: { preferDist: 5, projectile: 'fireBolt', speed: 7 } }),
  variant('forestHorror', 'tombLord', '무덤의 군주', { texture: 'mon_mummy', scale: 2.6, tint: 0xd0a040, element: 'fire', patterns: [{ id: 'slam', weight: 2 }, { id: 'ring', weight: 3 }, { id: 'rootLine', weight: 2 }, { id: 'summon', weight: 2 }] }),

  // 4액트 얼어붙은 봉우리 (냉기)
  variant('ghoul', 'frozenGhoul', '얼어붙은 구울', { tint: 0xa0c0e0 }),
  variant('wolf', 'snowWolf', '설원 늑대', { tint: 0xe0e8f0 }),
  variant('archer', 'iceArcher', '얼음 궁수', { tint: 0x90b0ff, element: 'cold' }),
  variant('cultist', 'frostWitch', '서리 마녀', { tint: 0x90c0ff, element: 'cold', ranged: { preferDist: 5.5, projectile: 'iceBolt', speed: 7 }, pool: undefined }),
  variant('bloater', 'frozenCorpse', '얼어 터지는 시체', { tint: 0xa0d0ff, element: 'cold' }),
  variant('troll', 'yeti', '설인', { texture: 'mon_yeti', tint: undefined, element: 'physical' }),
  variant('shaman', 'iceShaman', '얼음 주술사', { tint: 0xa0c0ff, element: 'cold', ranged: { preferDist: 7, projectile: 'iceBolt', speed: 7 }, summon: { id: 'frozenGhoul', count: 2, interval: 8, max: 4 } }),
  variant('butcher', 'yetiKing', '설인 왕', { texture: 'mon_yeti', scale: 1.9, tint: undefined }),
  variant('wolfLord', 'frostWolf', '빙결 늑대', { tint: 0x80c0ff, element: 'cold' }),
  variant('witch', 'frostQueen', '서리 여왕', { tint: 0x80c0ff, element: 'cold', ranged: { preferDist: 5, projectile: 'iceBolt', speed: 7 }, patterns: [{ id: 'ring', weight: 3 }, { id: 'volley', weight: 3 }, { id: 'summon', weight: 1 }] }),
  variant('forestHorror', 'iceHeart', '얼음 심장', { tint: 0x90c8ff, element: 'cold', patterns: [{ id: 'slam', weight: 2 }, { id: 'rootLine', weight: 3 }, { id: 'ring', weight: 3 }, { id: 'summon', weight: 1 }] }),

  // 5액트 지옥 (화염)
  variant('wolf', 'imp', '임프', { texture: 'mon_imp', scale: 1, tint: undefined, element: 'fire' }),
  variant('ghoul', 'hellGhoul', '지옥 구울', { tint: 0xd07050 }),
  variant('archer', 'demonArcher', '악마 궁수', { tint: 0xe08060, element: 'fire', ranged: { preferDist: 6, projectile: 'fireBolt', speed: 10 } }),
  variant('cultist', 'flamePriest', '화염 사제', { tint: 0xff8050, element: 'fire', ranged: { preferDist: 5.5, projectile: 'fireBolt', speed: 7 } }),
  variant('bloater', 'burningCorpse', '불타는 시체', { tint: 0xff7040, element: 'fire' }),
  variant('troll', 'demon', '악마', { texture: 'mon_demon', tint: undefined, element: 'fire' }),
  variant('shaman', 'hellShaman', '지옥 주술사', { tint: 0xff7050, element: 'fire', ranged: { preferDist: 7, projectile: 'fireBolt', speed: 7 }, summon: { id: 'imp', count: 3, interval: 7, max: 6 } }),
  variant('butcher', 'gatekeeper', '지옥문 수문장', { texture: 'mon_demon', scale: 1.8, tint: undefined, element: 'fire' }),
  variant('wolfLord', 'fireLord', '불의 군주', { texture: 'mon_imp', scale: 2.2, tint: 0xffa060, element: 'fire', patterns: [{ id: 'leapAt', weight: 3 }, { id: 'ring', weight: 2 }, { id: 'summon', weight: 2 }] }),
  variant('witch', 'demonWitch', '악마 마녀', { tint: 0xff6060, element: 'fire', ranged: { preferDist: 5, projectile: 'fireBolt', speed: 8 } }),
  variant('forestHorror', 'fallenKing', '타락의 왕', { texture: 'mon_demon', scale: 2.6, tint: 0xff9070, element: 'fire', patterns: [{ id: 'slam', weight: 2 }, { id: 'charge', weight: 2 }, { id: 'ring', weight: 3 }, { id: 'rootLine', weight: 2 }, { id: 'summon', weight: 1 }] }),

  // 균열 전용 (괴상하고 기괴한 것들)
  variant('bloater', 'fleshMass', '뒤틀린 살덩이', { texture: 'mon_bloater', scale: 1.4, tint: 0xd060c0, element: 'poison', hp: 50, deathBurst: { radius: 2, delay: 0.7, damageMul: 1.3 } }),

  // 균열의 군주 (선택 최종 보스): 장비를 공들여 맞춰야 잡을 수 있다
  variant('forestHorror', 'riftLord', '균열의 군주', {
    texture: 'mon_eye', scale: 3.2, tint: 0xd080ff, element: 'light', rank: 'boss',
    hp: 4000, defense: 60, damage: { min: 30, max: 46 }, moveSpeed: 1.6, aggroRange: 11, leashRange: 30, radius: 1.3,
    patterns: [{ id: 'ring', weight: 3 }, { id: 'rootLine', weight: 3 }, { id: 'pools', weight: 2 }, { id: 'slam', weight: 2 }, { id: 'volley', weight: 2 }, { id: 'summon', weight: 1 }],
    patternInterval: 1.6,
  }),
  variant('shaman', 'eyeStalk', '눈알 기둥', { texture: 'mon_eye', scale: 1.1, tint: undefined, element: 'light', moveSpeed: 0.6, ranged: { preferDist: 8, projectile: 'darkBolt', speed: 8 }, summon: undefined }),
];

for (const m of ADD) MONSTERS[m.id] = m;

// ───────────────────────── 알 · 보스 차별화 (유저 결정) ─────────────────────────
// 장마다 새로 배우는 패턴이 하나씩 쌓인다: 1장 끌어당기기·순간이동 → 2장 잠수·알 → 3장 땅속 기습·바위비 → 4장 숨결 → 5장 종합.
// 모든 준보스·보스는 체력 50% 아래에서 격노(2페이즈).

MONSTERS.egg = {
  ...MONSTERS.bloater, id: 'egg', name: '알', archetype: 'tank', texture: 'art_egg_swamp', scale: 0.5, tint: undefined,
  hp: 40, defense: 4, damage: { min: 0, max: 0 }, moveSpeed: 0, wanderSpeedMul: 0, attackRange: 0, attackInterval: 99, aggroRange: 0,
  exp: 4, packSize: { min: 1, max: 1 }, knockbackResist: 1, deathBurst: undefined, hatch: { after: 6, count: 2 },
};

const BOSS_TUNING: Record<MonsterId, Partial<MonsterData>> = {
  // 균열의 군주: 엔드 콘텐츠지만 시뮬레이션에서 거의 못 잡아서 하향 (체력 4000 → 2400, 피해 -25%)
  riftLord: { hp: 2400, damage: { min: 22, max: 34 } },
  // 1장 숲 — 입문
  butcher: { hp: 360, damage: { min: 10, max: 16 }, patterns: [{ id: 'charge', weight: 3 }, { id: 'pull', weight: 3 }, { id: 'slam', weight: 2 }] },
  wolfLord: { hp: 300, damage: { min: 8, max: 13 }, patterns: [{ id: 'leapAt', weight: 3 }, { id: 'summon', weight: 3 }, { id: 'slam', weight: 1 }] },
  witch: { hp: 260, patterns: [{ id: 'blink', weight: 3 }, { id: 'volley', weight: 3 }, { id: 'summon', weight: 2 }, { id: 'pools', weight: 1 }] },
  // 유저 01-01: 준보스보다 쉽다 (평타가 짧고 공격 사이가 길어 편하게 잡힘) → 준보스 때 박자를 필드 보스답게. 한 대의 아픔은 그대로
  forestHorror: { hp: 1300, damage: { min: 13, max: 20 }, patternInterval: 2.4, patterns: [{ id: 'rootLine', weight: 3 }, { id: 'pools', weight: 2 }, { id: 'slam', weight: 2 }, { id: 'summon', weight: 2 }] },
  // 2장 늪 — 잠수·알
  giantToad: { hp: 380, patterns: [{ id: 'pull', weight: 3 }, { id: 'leapAt', weight: 2 }, { id: 'pools', weight: 2 }] },
  plagueLord: { hp: 400, patterns: [{ id: 'charge', weight: 2 }, { id: 'pools', weight: 2 }, { id: 'eggs', weight: 2 }] },
  swampQueen: { hp: 300, patterns: [{ id: 'burrow', weight: 3 }, { id: 'volley', weight: 2 }, { id: 'pools', weight: 2 }] },
  rotMother: { hp: 1100, damage: { min: 14, max: 22 }, patternInterval: 2.9, patterns: [{ id: 'eggs', weight: 3 }, { id: 'pools', weight: 2 }, { id: 'volley', weight: 2 }, { id: 'ring', weight: 1 }, { id: 'slam', weight: 1 }] },
  // 3장 사막 — 기습·바위비
  mummyKing: { hp: 420, patterns: [{ id: 'pull', weight: 3 }, { id: 'slam', weight: 2 }, { id: 'summon', weight: 2 }, { id: 'ring', weight: 1 }] },
  giantScarab: { hp: 360, patterns: [{ id: 'burrow', weight: 3 }, { id: 'leapAt', weight: 2 }, { id: 'summon', weight: 2 }] },
  sandWitch: { hp: 320, patterns: [{ id: 'blink', weight: 3 }, { id: 'meteorRain', weight: 2 }, { id: 'ring', weight: 2 }] },
  tombLord: { hp: 1250, damage: { min: 15, max: 24 }, patternInterval: 2.8, patterns: [{ id: 'burrow', weight: 2 }, { id: 'ring', weight: 2 }, { id: 'rootLine', weight: 2 }, { id: 'meteorRain', weight: 2 }, { id: 'summon', weight: 1 }] },
  // 4장 설원 — 숨결·빙결
  yetiKing: { hp: 460, damage: { min: 12, max: 19 }, patterns: [{ id: 'meteorRain', weight: 3 }, { id: 'slam', weight: 2 }, { id: 'charge', weight: 2 }] },
  frostWolf: { hp: 380, patterns: [{ id: 'breath', weight: 3 }, { id: 'leapAt', weight: 2 }, { id: 'summon', weight: 2 }] },
  frostQueen: { hp: 340, patterns: [{ id: 'blink', weight: 2 }, { id: 'ring', weight: 2 }, { id: 'breath', weight: 2 }, { id: 'volley', weight: 1 }] },
  iceHeart: { hp: 1400, damage: { min: 16, max: 25 }, patternInterval: 2.7, patterns: [{ id: 'breath', weight: 3 }, { id: 'rootLine', weight: 2 }, { id: 'ring', weight: 2 }, { id: 'meteorRain', weight: 2 }] },
  // 5장 지옥 — 종합
  gatekeeper: { hp: 520, damage: { min: 13, max: 20 }, patterns: [{ id: 'charge', weight: 2 }, { id: 'slam', weight: 2 }, { id: 'pull', weight: 2 }, { id: 'summon', weight: 1 }] },
  fireLord: { hp: 420, patterns: [{ id: 'charge', weight: 3 }, { id: 'meteorRain', weight: 2 }, { id: 'leapAt', weight: 2 }] },
  demonWitch: { hp: 380, patterns: [{ id: 'blink', weight: 3 }, { id: 'ring', weight: 2 }, { id: 'volley', weight: 2 }, { id: 'summon', weight: 2 }] },
  fallenKing: { hp: 1600, damage: { min: 18, max: 28 }, patternInterval: 2.6, patterns: [{ id: 'meteorRain', weight: 2 }, { id: 'charge', weight: 2 }, { id: 'ring', weight: 2 }, { id: 'rootLine', weight: 1 }, { id: 'eggs', weight: 1 }, { id: 'summon', weight: 1 }, { id: 'pull', weight: 1 }] },
};
for (const [id, t] of Object.entries(BOSS_TUNING)) if (MONSTERS[id]) Object.assign(MONSTERS[id], t);

// ───────────────────────── 장별 새 몹 (유저 결정: 장마다 새 몹 1종) ─────────────────────────
const NEW_MOBS: MonsterData[] = [
  // 1장: 까마귀 떼 — 날아와 쪼고 빠진다
  variant('wolf', 'crow', '시체 까마귀 떼', { texture: 'art_crow_forest', scale: 0.5, hp: 10, damage: { min: 2, max: 3 }, moveSpeed: 5.2, packSize: { min: 5, max: 8 }, exp: 4, radius: 0.26, hitAndRun: 0.9 }),
  // 2장: 거머리 — 달라붙어 피를 빨아 회복
  variant('ghoul', 'leech', '늪 거머리', { texture: 'art_leech_swamp', scale: 0.5, hp: 26, damage: { min: 3, max: 5 }, moveSpeed: 1.9, packSize: { min: 3, max: 5 }, exp: 9, radius: 0.32, lifeLeechPct: 60 }),
  // 3장: 자칼 전사 — 빠른 두 번 베기
  variant('skeleton', 'jackalWarrior', '자칼 전사', { texture: 'art_jackalw_desert', scale: 0.5, hp: 24, damage: { min: 3, max: 6 }, moveSpeed: 3.4, packSize: { min: 3, max: 5 }, exp: 11, doubleHit: true }),
  // 4장: 얼음 정령 — 떠다니며 냉기 화살, 죽으면 냉기 폭발
  variant('archer', 'iceSpirit', '얼음 정령', { texture: 'art_spirit_snow', scale: 0.5, element: 'cold', hp: 18, ranged: { preferDist: 5.5, projectile: 'iceBolt', speed: 7 }, deathBurst: { radius: 1.8, delay: 0.5, damageMul: 0.9 }, packSize: { min: 2, max: 4 }, exp: 12 }),
  // 5장: 지옥견 — 불 발자국을 남기며 돌진
  variant('wolf', 'hellhound', '지옥견', { texture: 'art_hellhound_hell', scale: 0.5, element: 'fire', hp: 22, damage: { min: 3, max: 5 }, moveSpeed: 4.8, packSize: { min: 3, max: 5 }, exp: 10, fireTrail: 0.35 }),
  // 균열 전용 (유저 결정): 팔이 낫인 몹(두 번 베기) · 틈새로 뛰어넘어 오는 사냥개 · 등에 수정이 돋은 거인
  variant('ghoul', 'ripper', '찢는 자', { texture: 'art_ripper_rift', scale: 0.5, hp: 30, damage: { min: 3, max: 5 }, moveSpeed: 2.8, attackRange: 1.1, attackInterval: 1.5, exp: 13, doubleHit: true }),
  variant('wolf', 'stalker', '틈새 사냥개', { texture: 'art_stalker_rift', scale: 0.5, hp: 26, damage: { min: 3, max: 5 }, moveSpeed: 3.8, attackInterval: 1, packSize: { min: 3, max: 5 }, exp: 11, radius: 0.34, riftStep: { min: 3.5, max: 8, cooldown: 5, land: 1.6 } }),
  variant('troll', 'crystalHulk', '수정 거수', { texture: 'art_hulk_rift', scale: 0.5, hp: 85, attackInterval: 1.9, exp: 32, radius: 0.5 }),
];
for (const m of NEW_MOBS) MONSTERS[m.id] = m;

// ───────────────────────── 보스 설계 (유저 결정: 움직임 방식 + 체력 50% 아래 새 패턴) ─────────────────────────
const P = (id: BossPatternId, weight: number) => ({ id, weight });
const BOSS_DESIGN: Record<MonsterId, { movement: BossMovement; patterns: { id: BossPatternId; weight: number }[]; stages?: BossStage[]; hard?: { id: BossPatternId; weight: number }[] }> = {
  // 1장 숲
  butcher: { movement: 'chase', patterns: [P('hook', 3), P('charge', 2)], stages: [{ hpPct: 0.5, add: [P('summon', 1)], shout: '도살자가 굶주린 구울을 부른다!' }], hard: [P('tripleChop', 3)] },
  wolfLord: { movement: 'circle', patterns: [P('leapAt', 3), P('slam', 1)], stages: [{ hpPct: 0.5, add: [P('summon', 3)], shout: '늑대 군주가 울부짖는다!' }], hard: [P('darkHunt', 2)] },
  witch: { movement: 'blink', patterns: [P('volley', 3), P('pools', 2)], stages: [{ hpPct: 0.5, add: [P('summon', 2)], shout: '마녀가 해골을 일으킨다!' }], hard: [P('boilPot', 2)] },
  forestHorror: { movement: 'stationary', patterns: [P('rootLine', 3), P('doubleSlam', 3), P('rotFruit', 2)], stages: [{ hpPct: 0.5, movement: 'burrow', add: [P('bind', 3)], shout: '타락자가 뿌리를 뽑고 기어온다!' }], hard: [P('rootWave', 3)] },
  // 2장 늪
  giantToad: { movement: 'circle', patterns: [P('leapAt', 3), P('pull', 3)], stages: [{ hpPct: 0.5, add: [P('pools', 2)] }], hard: [P('swell', 3)] },
  plagueLord: { movement: 'chase', patterns: [P('charge', 2), P('pools', 2)], stages: [{ hpPct: 0.5, add: [P('eggs', 3)], shout: '역병 군주가 알을 낳는다!' }], hard: [P('plagueFog', 3)] },
  swampQueen: { movement: 'chase', patterns: [P('sink', 4), P('creepPool', 2), P('bubbles', 2)], stages: [{ hpPct: 0.7, add: [P('threeQueens', 3)], shout: '늪의 여왕이 셋으로 갈라진다!' }], hard: [P('returnCurse', 3)] },
  rotMother: { movement: 'stationary', patterns: [P('eggs', 3), P('pools', 2)], stages: [{ hpPct: 0.5, add: [P('meteorRain', 3)], shout: '부패의 어머니가 독비를 부른다!' }], hard: [P('venomSprings', 3)] },
  // 3장 사막
  mummyKing: { movement: 'chase', patterns: [P('pull', 3), P('slam', 2)], stages: [{ hpPct: 0.5, add: [P('summon', 3)], shout: '미라 왕이 시종들을 깨운다!' }], hard: [P('bandageNet', 3)] },
  giantScarab: { movement: 'burrow', patterns: [P('burrow', 3), P('leapAt', 2)], stages: [{ hpPct: 0.5, add: [P('summon', 2)] }], hard: [P('sandBall', 3)] },
  sandWitch: { movement: 'blink', patterns: [P('ring', 3), P('volley', 2)], stages: [{ hpPct: 0.5, add: [P('meteorRain', 2)] }], hard: [P('dustDevils', 3)] },
  tombLord: { movement: 'chase', patterns: [P('sandstorm', 2), P('wakeCoffins', 2), P('tripleLeap', 3)], stages: [{ hpPct: 0.5, add: [P('axeBack', 3)], shout: '무덤의 군주가 모래로 도끼를 빚는다!' }], hard: [P('watcherEyes', 2)] },
  // 4장 눈
  yetiKing: { movement: 'chase', patterns: [P('charge', 3), P('volley', 2)], stages: [{ hpPct: 0.5, add: [P('meteorRain', 2)] }], hard: [P('iceBoulder', 3)] },
  frostWolf: { movement: 'circle', patterns: [P('breath', 3), P('leapAt', 2)], stages: [{ hpPct: 0.5, add: [P('summon', 2)] }], hard: [P('frostDash', 3)] },
  frostQueen: { movement: 'chase', patterns: [P('freezeGround', 2), P('sweepBreath', 3), P('iceMirror', 2)], stages: [{ hpPct: 0.7, add: [P('icePrison', 3)], shout: '서리 여왕이 얼음 감옥을 세운다!' }], hard: [P('frostStar', 3)] },
  iceHeart: { movement: 'stationary', patterns: [P('breath', 3), P('slam', 2)], stages: [{ hpPct: 0.5, add: [P('pull', 3)], shout: '얼음 심장이 모든 것을 끌어당긴다!' }], hard: [P('heartBeat', 3)] },
  // 5장 지옥
  gatekeeper: { movement: 'chase', patterns: [P('charge', 3), P('slam', 2)], stages: [{ hpPct: 0.5, add: [P('pull', 2)] }], hard: [P('hellGates', 3)] },
  fireLord: { movement: 'circle', patterns: [P('meteorRain', 3), P('leapAt', 2)], stages: [{ hpPct: 0.5, add: [P('ring', 2)] }], hard: [P('fireTriangle', 3)] },
  demonWitch: { movement: 'blink', patterns: [P('ring', 3), P('summon', 1)], stages: [{ hpPct: 0.5, add: [P('pools', 2)] }], hard: [P('soulPull', 3)] },
  // 타락의 왕: 3단계 (왕의 심판·불타는 돌진 → 날아올라 내리꽂기 → 날갯짓과 불벽·악마). 어려움에서는 처형의 순서
  fallenKing: {
    movement: 'chase', patterns: [P('judgment', 3), P('fireDash', 2)],
    stages: [
      { hpPct: 0.66, add: [P('skyDrop', 3)], shout: '타락의 왕이 날개를 펼친다!' },
      { hpPct: 0.33, add: [P('wingGale', 3), P('summon', 1)], shout: '타락의 왕이 지옥의 모든 힘을 끌어올린다!' },
    ],
    hard: [P('executionOrder', 3)],
  },
  // 균열의 군주: 기술 다섯이 모두 자기 것 (유저 결정 2027-01-01, 다른 왕의 기술은 그만 빌려 씀)
  riftLord: {
    movement: 'chase',
    patterns: [P('pastMe', 3), P('collapse', 3)],
    stages: [{ hpPct: 0.5, add: [P('swordShards', 3), P('lastLight', 3)], shout: '균열의 군주가 숨겨 둔 힘을 모두 꺼낸다!' }],
    hard: [P('sinkFloor', 3)],
  },
};
for (const [id, d] of Object.entries(BOSS_DESIGN)) if (MONSTERS[id]) Object.assign(MONSTERS[id], d);

// 장별 일반 몹 특색
if (MONSTERS.bogWitch) MONSTERS.bogWitch.heal = { interval: 4, pct: 0.12, radius: 6 }; // 2장: 동료를 치료하는 마녀 — 먼저 잡아야 함
if (MONSTERS.sandPriest) MONSTERS.sandPriest.heal = { interval: 5, pct: 0.1, radius: 6 };
if (MONSTERS.sandArcher?.ranged) MONSTERS.sandArcher.ranged = { ...MONSTERS.sandArcher.ranged, multi: 3 }; // 3장: 3갈래 화살
if (MONSTERS.demonArcher?.ranged) MONSTERS.demonArcher.ranged = { ...MONSTERS.demonArcher.ranged, multi: 3 };

// 장별 새 그림 (색만 바꾼 몹 → 실루엣이 다른 몹)
const LOOKS: Record<MonsterId, Partial<MonsterData>> = {
  bogWitch: { texture: 'mon_hag', tint: undefined, scale: 1 },
  swampQueen: { texture: 'mon_hag', tint: 0x80d0b0, scale: 1.9 },
  bogGiant: { texture: 'mon_bogbeast', tint: undefined, scale: 1 },
  rotMother: { texture: 'mon_brood', tint: undefined },
  sandGolem: { texture: 'mon_golem', tint: undefined, scale: 1 },
  sandPriest: { texture: 'mon_jackal', tint: undefined, scale: 1 },
  sandWitch: { texture: 'mon_jackal', tint: 0xffe0a0, scale: 1.8 },
  frostWitch: { texture: 'mon_wraith', tint: undefined, scale: 1 },
  frostQueen: { texture: 'mon_wraith', tint: 0xd0f0ff, scale: 1.9 },
  iceHeart: { texture: 'mon_crystal', tint: undefined },
  hellGhoul: { texture: 'mon_hound', tint: undefined, scale: 1.1 },
  fallenKing: { texture: 'mon_demonlord', tint: undefined },
};
for (const [id, l] of Object.entries(LOOKS)) if (MONSTERS[id]) Object.assign(MONSTERS[id], l);

// 준보스·보스 전용 그림 (render/bossArt.ts, 유저 피드백: 일반 몹을 키운 것뿐이라 특색이 없다). 값 = 크기 배수
const BOSS_ART: Partial<Record<MonsterId, number>> = {
  butcher: 0.95, wolfLord: 0.95, witch: 0.9, forestHorror: 1.1,
  giantToad: 0.95, plagueLord: 0.9, swampQueen: 0.85, rotMother: 1.2,
  mummyKing: 0.9, giantScarab: 0.9, sandWitch: 0.85, tombLord: 1.15,
  yetiKing: 0.95, frostWolf: 0.95, frostQueen: 0.85, iceHeart: 1.1,
  gatekeeper: 0.95, fireLord: 0.9, demonWitch: 0.85, fallenKing: 1.3,
  riftLord: 1.05,
};
// 일반 몹 그림 (data/mobArt.ts, tools/blender/mobs.py): [기본 몹 그림, 지역 피부]. 같은 몹도 지역마다 다르게 (설원=하얗게·서리, 지옥=붉게·용암 균열·뿔 등)
export type SkinId = 'forest' | 'swamp' | 'desert' | 'snow' | 'hell' | 'rift';
/** 그림 해상도 배수: 두 배로 찍어서 또렷하게 (그래서 몹 크기 배수는 이걸로 나눈다) */
export const MONSTER_ART_RES = 2;
export const MONSTER_ART: Partial<Record<MonsterId, [string, SkinId]>> = {
  ghoul: ['ghoul', 'forest'], wolf: ['wolf', 'forest'], skeleton: ['skeleton', 'forest'], archer: ['archer', 'forest'],
  cultist: ['cultist', 'forest'], bloater: ['bloater', 'forest'], troll: ['troll', 'forest'], shaman: ['shaman', 'forest'],
  bogGhoul: ['ghoul', 'swamp'], plagueRat: ['rat', 'swamp'], spitter: ['toad', 'swamp'], bogWitch: ['hag', 'swamp'],
  plagueCorpse: ['bloater', 'swamp'], bogGiant: ['bogbeast', 'swamp'], insectShaman: ['shaman', 'swamp'], swarm: ['insect', 'swamp'],
  mummy: ['mummy', 'desert'], scarab: ['scarab', 'desert'], sandArcher: ['archer', 'desert'], sandPriest: ['jackal', 'desert'],
  bloatedMummy: ['bloater', 'desert'], sandGolem: ['golem', 'desert'], tombShaman: ['shaman', 'desert'],
  frozenGhoul: ['ghoul', 'snow'], snowWolf: ['wolf', 'snow'], iceArcher: ['archer', 'snow'], frostWitch: ['wraith', 'snow'],
  frozenCorpse: ['bloater', 'snow'], yeti: ['yeti', 'snow'], iceShaman: ['shaman', 'snow'],
  imp: ['imp', 'hell'], hellGhoul: ['ghoul', 'hell'], demonArcher: ['archer', 'hell'], flamePriest: ['cultist', 'hell'],
  burningCorpse: ['bloater', 'hell'], demon: ['demon', 'hell'], hellShaman: ['shaman', 'hell'],
  fleshMass: ['bloater', 'rift'], eyeStalk: ['eye', 'rift'],
};
for (const [id, [base, skin]] of Object.entries(MONSTER_ART) as [MonsterId, [string, SkinId]][]) {
  const m = MONSTERS[id];
  if (m) Object.assign(m, { texture: 'art_' + base + '_' + skin, tint: undefined, scale: (m.scale ?? 1) / MONSTER_ART_RES });
}

for (const [id, scale] of Object.entries(BOSS_ART)) if (MONSTERS[id]) Object.assign(MONSTERS[id], { texture: 'boss_' + id, tint: undefined, scale });

// ───────────────────────── 자리 바꾸기 (유저 결정: 사람처럼 생긴 보스가 필드 보스, 이상하게 생긴 것들은 준보스) ─────────────────────────
// 체력·방어·피해·경험치·등급은 '자리'를 따라간다: 새 필드 보스는 예전 필드 보스의 수치 그대로, 내려간 보스는 그 준보스의 수치.
// 1장만 되돌림 (유저 2026-12-25: 나무를 다시 필드 보스로): 숲의 타락자 = 필드 보스, 도살자 = 준보스
for (const [up, down] of [['swampQueen', 'rotMother'], ['frostQueen', 'iceHeart']]) {
  const a = MONSTERS[up];
  const b = MONSTERS[down];
  const seat = ({ hp, defense, damage, exp, rank, aggroRange, leashRange, patternInterval }: MonsterData) => ({ hp, defense, damage, exp, rank, aggroRange, leashRange, patternInterval });
  const [sa, sb] = [seat(a), seat(b)];
  Object.assign(a, sb);
  Object.assign(b, sa, { scale: b.scale * 0.85 }); // 준보스 크기로
}
// 사람꼴 보스의 몸: 붙어서 싸우고, 일반 공격은 두 가지 (data/bossSkills.ts). 큰 몸이라 공격 사이를 조금 길게
const BODIES: Record<MonsterId, Partial<MonsterData>> = {
  butcher: { moveSpeed: 2.6, attackInterval: 1.6, radius: 0.85 },
  swampQueen: { moveSpeed: 2.5, attackInterval: 1.5, radius: 0.7 },
  tombLord: { moveSpeed: 2.4, attackInterval: 1.7, radius: 0.85 },
  frostQueen: { moveSpeed: 2.6, attackInterval: 1.5, radius: 0.7 },
  fallenKing: { moveSpeed: 2.8, attackInterval: 1.6, radius: 0.9 },
  riftLord: { moveSpeed: 2.9, attackInterval: 1.4, radius: 0.85 },
};
for (const [id, b] of Object.entries(BODIES)) Object.assign(MONSTERS[id], b, { normals: BOSS_NORMALS[id], ranged: undefined, pool: undefined, summon: undefined, knockbackResist: 1, movement: 'chase' });
// 숲의 타락자: 제자리에 뿌리박고 싸우다가 절반 아래에서 뿌리를 뽑고 기어온다. 붙으면 두 가지 일반 공격
// (공격 사이 쉬는 시간이 짧은 것은 제자리에 박혀 있어서. 주간 보스일 때는 따로: data/weeklyBoss.ts form)
Object.assign(MONSTERS.forestHorror, { normals: BOSS_NORMALS.forestHorror, knockbackResist: 1, attackInterval: 0.9, hardMul: { hp: 0.77, damage: 0.75 } });

// 일반 필드 보스의 체력 (유저 결정 2027-01-01: 준보스 15초, 필드 보스 30초쯤. 너무 빨리 죽어서 안 피해도 이겼다).
// 그 장까지 주운 장비로 봇이 싸운 시간의 가운데 값을 맞춘 것. 피해는 그대로
const NORMAL_HP: Record<MonsterId, number> = {
  butcher: 2.2, wolfLord: 2.1, witch: 1.15, forestHorror: 1.8,
  giantToad: 2.4, plagueLord: 2.2, rotMother: 3, swampQueen: 1.4,
  mummyKing: 3.5, giantScarab: 2.6, sandWitch: 1.8, tombLord: 1.7,
  yetiKing: 2.2, frostWolf: 2.6, iceHeart: 4.2, frostQueen: 2.8,
  gatekeeper: 3.6, fireLord: 5, demonWitch: 5, fallenKing: 2.8,
};
for (const [id, normalHp] of Object.entries(NORMAL_HP)) Object.assign(MONSTERS[id], { normalHp });

// 보스 기술로 생기는 것들
MONSTERS.coffin = { ...MONSTERS.egg, id: 'coffin', name: '석관', texture: 'bl_fx_coffin', scale: 0.62, tint: undefined, hp: 60, exp: 0, radius: 0.5, prop: 'coffin', hatch: { after: 6, count: 2 } };
/** 썩은 마녀가 내려놓은 무쇠솥 (끓는 솥) */
MONSTERS.boilingPot = { ...MONSTERS.egg, id: 'boilingPot', name: '끓는 솥', tint: undefined, hp: 60, exp: 0, radius: 0.5, prop: 'pot', hatch: undefined };
/** 늪의 여왕의 물거품 */
MONSTERS.swampBubble = { ...MONSTERS.egg, id: 'swampBubble', name: '물거품', tint: undefined, hp: 10, exp: 0, radius: 0.45, prop: 'bubble', hatch: undefined };
/** 악마 마녀가 뽑아 낸 내 그림자 (영혼 뽑기) */
MONSTERS.soulShade = { ...MONSTERS.egg, id: 'soulShade', name: '내 그림자', tint: 0xd04838, hp: 30, exp: 0, radius: 0.4, prop: 'soul', hatch: undefined };
MONSTERS.iceWall = { ...MONSTERS.egg, id: 'iceWall', name: '얼음 벽', texture: 'bl_fx_icewall_0', scale: 0.62, tint: undefined, hp: 60, exp: 0, radius: 0.55, prop: 'wall', hatch: undefined };

/** 부채꼴·사방으로 쏘는 것의 그림: 그 보스의 속성대로 (예티가 초록 독을, 불의 마녀가 보라 구슬을 던지던 것). 피해·개수는 그대로 */
export function boltOf(id: MonsterId, el: Element): ProjectileKind | null {
  return id === 'yetiKing' || el === 'cold' ? 'iceBolt' : el === 'fire' ? 'fireBolt' : el === 'poison' ? 'poisonBolt' : null;
}
