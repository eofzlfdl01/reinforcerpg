// 스킬 트리 (설계서 6장). 광전사는 이 파일, 수호기사·마법사·궁수는 skills_classes.ts. 모든 수치는 여기서 조정.
//
// 수치 표기 { base, perLevel, at } :
//   값 = base + perLevel × (스킬레벨 - 1) + (도달한 마일스톤 at[5/10/15/20] 보너스 합)
//   → 5/10/15/20 레벨에서 "눈에 띄는 변화"를 준다.

import { isPaced, PACE, type ClassId } from './classes';
import type { Element } from './monsters';
import { AWAKEN, AWAKEN_SKILLS } from './awakenings';
import { ARCHER_SKILLS, MAGE_SKILLS, NECRO_SKILLS, PALADIN_SKILLS } from './skills_classes';

export type SkillId =
  | 'basicAttack'
  // 광전사
  | 'smash' | 'doubleStrike' | 'whirlwind' | 'bloodBlade'
  | 'terror' | 'warRoar'
  | 'leap' | 'leapSlam' | 'earthquake'
  // 수호기사
  | 'shieldBash' | 'shieldThrow' | 'shieldCharge'
  | 'thornsAura' | 'holyFireAura' | 'blessingAura'
  | 'justiceStrike' | 'judgmentHammer' | 'divineWrath'
  // 마법사
  | 'fireBolt' | 'fireball' | 'fireWall' | 'meteor'
  | 'frostBolt' | 'iceShard' | 'blizzard'
  | 'chargedBolt' | 'chainLightning' | 'teleport' | 'thunderStorm'
  // 궁수
  | 'aimedShot' | 'multishot' | 'pierceShot' | 'arrowRain'
  | 'fireArrow' | 'coldArrow' | 'explosiveArrow'
  | 'roll' | 'trap'
  // 강령술사
  | 'raiseSkeleton' | 'skeletonMage' | 'boneGolem'
  | 'boneSpear' | 'deathGrasp' | 'boneStorm'
  | 'weaken' | 'corpseExplosion' | 'lifeSiphon'
  // 각성기
  | 'awBerserker' | 'awPaladin' | 'awMage' | 'awArcher' | 'awNecro';

export type SkillTree = string;

export type SkillKind =
  | 'melee' // 근접 타격 (누르고 있으면 반복)
  | 'channel' // 누르고 있는 동안 지속
  | 'shout' // 주변 범위 즉시 효과
  | 'leap' // 위치 지정 도약
  | 'line' // 방향 지정 직선 연쇄
  | 'projectile' // 날아가는 투사체 (누르고 있으면 반복)
  | 'area' // 위치 지정 범위 (메테오·블리자드·화살비·화염벽)
  | 'chain' // 적 사이를 튀는 번개·방패
  | 'storm' // 주변 적에게 무작위 낙뢰
  | 'hammers' // 나선으로 퍼지는 망치
  | 'blink' // 순간이동
  | 'dash' // 돌진·구르기
  | 'trap' // 덫 설치
  | 'aura' // 오라 (하나만, 켜두면 마나가 초당 줄어듦)
  | 'awaken'; // 각성기 (따로 있는 버튼)

export interface Scaled {
  base: number;
  perLevel?: number;
  at?: Partial<Record<5 | 10 | 15 | 20, number>>;
}

export interface SkillDef {
  id: Exclude<SkillId, 'basicAttack'>;
  /** 직업 (없으면 광전사) */
  cls?: ClassId;
  /** 마법 피해 속성 */
  element?: Element;
  name: string;
  tree: SkillTree;
  /** 트리 안에서의 순서 (0부터) */
  tier: number;
  prereq: Exclude<SkillId, 'basicAttack'> | null;
  reqLevel: number;
  kind: SkillKind;
  /** aim: 버튼을 길게 누르고 끌어서 방향/위치 지정 */
  aim: boolean;
  desc: string;
  /** 마나 소모 (채널링은 초당) */
  mana: Scaled;
  /** 스킬 배율 등 스킬별 수치 */
  params: Record<string, Scaled>;
  /** 강화 단계(마일스톤) 설명 */
  milestones?: Partial<Record<5 | 10 | 15 | 20, string>>;
}

/** 스킬 최대 레벨 (유저 결정: 20 → 10. 50레벨이면 4개 만렙 + 나머지 조금씩) */
export const SKILL_MAX_LEVEL = 10;
/** 아래 수치표(perLevel, at 5/10/15/20)는 20레벨 기준으로 적혀 있다. 실제 레벨을 이 범위로 환산해서 쓴다 */
export const SKILL_TABLE_MAX = 20;
/**
 * 장비로 최대 레벨을 넘긴 레벨 (유저 결정 2027-01-02: 방어구 스킬 옵션은 전부 스킬 레벨 → 10레벨 더 올리면 피해 1.7배, 크기 1.4배).
 * 넘긴 레벨마다 10레벨 값의 damage·size 배를 더한다. fixed 에 든 수치(개수·속도·시간)는 피해 스킬이면 10레벨 값 그대로 → 모든 스킬이 똑같이 세진다.
 * 나머지(기절·저주·회복·소환수 체력…)는 전처럼 표를 따라 늘고, 각성기는 이 규칙을 안 쓴다
 */
export const SKILL_OVER = {
  damage: 0.07,
  size: 0.04,
  damageKeys: ['damage', 'magMin', 'magMax', 'dmgMin', 'dmgMax', 'hpPct', 'defReflectPct'],
  sizeKeys: ['radius', 'explodeRadius', 'splashRadius', 'width', 'length', 'spacing', 'radiusGrow', 'corpseRadius', 'blastRadius'],
  fixed: ['count', 'tickRate', 'bounces', 'hits', 'duration'],
  /** 크기는 그대로인 스킬: 망치는 넓게 돌면 가까운 적을 덜 때림, 번개 폭풍은 이미 화면 전체, 지진은 바로 앞에서만 (유저 12-24) */
  sameSize: ['judgmentHammer', 'thunderStorm', 'earthquake'],
};

export const SKILL_TREES: Record<ClassId, { id: SkillTree; name: string }[]> = {
  berserker: [
    { id: 'combat', name: '전투술' },
    { id: 'shout', name: '함성' },
    { id: 'earth', name: '대지' },
  ],
  paladin: [
    { id: 'pShield', name: '방패술' },
    { id: 'pAura', name: '오라' },
    { id: 'pJudge', name: '심판' },
  ],
  mage: [
    { id: 'mFire', name: '화염' },
    { id: 'mCold', name: '냉기' },
    { id: 'mLight', name: '번개' },
  ],
  archer: [
    { id: 'aShoot', name: '사격술' },
    { id: 'aElem', name: '원소 화살' },
    { id: 'aSkill', name: '기교' },
  ],
  necromancer: [
    { id: 'nSummon', name: '소환' },
    { id: 'nBone', name: '뼈 마법' },
    { id: 'nCurse', name: '저주·시체' },
  ],
};

/** 기본 공격 (스킬 트리 밖, 항상 사용 가능) */
export const BASIC_ATTACK = {
  damageMul: 1.0,
  reach: 1.55,
  arcDeg: 100,
  windupFrac: 0.3,
  acquireRange: 6,
};

const BERSERKER_SKILLS: Record<string, SkillDef> = {
  // ───────── 전투술 ─────────
  smash: {
    id: 'smash', name: '내려찍기', tree: 'combat', tier: 0, prereq: null, reqLevel: 1,
    kind: 'melee', aim: false,
    desc: '도끼를 힘껏 내려찍어 큰 피해를 주고 기절시킨다. 맞은 자리 주변에도 충격이 퍼진다.',
    mana: { base: 4, perLevel: 0.25 },
    params: {
      damage: { base: 2.4, perLevel: 0.18 },
      reach: { base: 1.75 },
      windup: { base: 0.16 },
      swingTime: { base: 0.42 },
      stun: { base: 0.3, perLevel: 0.02, at: { 5: 0.2, 15: 0.3 } },
      /** 대상 주변 충격 범위: 처음부터 작게, 오를수록 넓게 (유저 결정: 1레벨 스킬도 여럿을 맞추게) */
      splashRadius: { base: 0.9, at: { 10: 0.6, 20: 0.5 } },
      splashDamage: { base: 0.5 },
    },
    milestones: { 5: '기절 시간 증가', 10: '충격파 범위 확대', 15: '기절 시간 크게 증가', 20: '충격파 범위 확대 + 붉은 균열' },
  },
  doubleStrike: {
    id: 'doubleStrike', name: '이중타격', tree: 'combat', tier: 1, prereq: 'smash', reqLevel: 6,
    kind: 'melee', aim: false,
    desc: '빠르게 연속으로 벤다. 배워두기만 해도 강타 확률이 늘 오른다 (레벨이 오를수록 더).',
    mana: { base: 3, perLevel: 0.2 },
    params: {
      damage: { base: 0.85, perLevel: 0.07 },
      hits: { base: 2, at: { 10: 1, 20: 1 } },
      reach: { base: 1.6 },
      arcDeg: { base: 70 },
      hitInterval: { base: 0.11 },
      /** 패시브: 강타 확률 % */
      passiveCrushing: { base: 1, perLevel: 1 },
    },
    milestones: { 10: '3연타', 20: '4연타' },
  },
  whirlwind: {
    id: 'whirlwind', name: '회전베기', tree: 'combat', tier: 2, prereq: 'doubleStrike', reqLevel: 12,
    kind: 'channel', aim: false,
    desc: '누르고 있는 동안 회전하며 주변 적을 쓸어버린다. 오래 돌수록 마나를 더 먹는다.',
    mana: { base: 8, perLevel: 0.4 },
    params: {
      damage: { base: 0.48, perLevel: 0.045 },
      /** 1초 돌 때마다 마나 소모 +25% (최대 2.5배) */
      manaRamp: { base: 0.25 },
      manaRampMax: { base: 2.5 },
      radius: { base: 1.8, perLevel: 0.02, at: { 5: 0.3, 15: 0.4 } },
      /** 초당 타격 횟수 */
      tickRate: { base: 4.2, perLevel: 0.05, at: { 10: 0.8 } },
      moveSpeedMul: { base: 0.85 },
      spinsPerSec: { base: 3.2 },
    },
    milestones: { 5: '범위 확대', 10: '타격 속도 증가', 15: '범위 크게 확대', 20: '핏빛 칼바람' },
  },
  bloodBlade: {
    id: 'bloodBlade', name: '피의 칼날', tree: 'combat', tier: 3, prereq: 'whirlwind', reqLevel: 24,
    kind: 'projectile', aim: false,
    desc: '마나 대신 내 체력을 조금 써서 핏빛 칼날을 날린다. 적을 모두 꿰뚫고, 맞은 적이 많을수록 쓴 체력을 많이 돌려받는다.',
    mana: { base: 0 },
    params: {
      damage: { base: 2.5, perLevel: 0.11 },
      /** 한 번 쓸 때 닳는 체력 (최대 체력의 %). 이만큼 남아 있지 않으면 못 쓴다 */
      hpCostPct: { base: 3 },
      /** 맞은 적 하나마다 돌아오는 체력 (최대 체력의 %)과 한 번에 돌아오는 최대. 최대는 쓴 것(3)보다 늘 적게 (유저 12-30: 계속 쏘면 무한 회복이 됨) */
      hpBackPct: { base: 0.5 },
      hpBackMax: { base: 2.5 },
      pierce: { base: 99 },
      /** 칼날의 반 너비 (칸) */
      width: { base: 0.8, at: { 10: 0.15, 20: 0.2 } },
      speed: { base: 15 },
      range: { base: 8 },
      castTime: { base: 0.5 },
    },
    milestones: { 10: '칼날이 커짐', 20: '칼날이 더 커짐' },
  },
  // ───────── 함성 ─────────
  terror: {
    id: 'terror', name: '공포의 외침', tree: 'shout', tier: 0, prereq: null, reqLevel: 12,
    kind: 'shout', aim: false,
    desc: '끔찍한 외침으로 주변 적들을 겁에 질려 달아나게 한다. 달아나는 적은 피해를 더 받는다.',
    mana: { base: 8, perLevel: 0.4 },
    params: {
      radius: { base: 4, perLevel: 0.1, at: { 10: 1, 20: 1 } },
      duration: { base: 3, perLevel: 0.15 },
      dmgTakenPct: { base: 20, perLevel: 1.5 },
    },
    milestones: { 10: '범위 확대', 20: '범위 크게 확대' },
  },
  warRoar: {
    id: 'warRoar', name: '전쟁의 포효', tree: 'shout', tier: 1, prereq: 'terror', reqLevel: 24,
    kind: 'shout', aim: false,
    desc: '대지를 울리는 포효로 주변 적에게 피해를 주고 기절시킨다.',
    mana: { base: 15, perLevel: 0.8 },
    params: {
      damage: { base: 1.6, perLevel: 0.15 },
      radius: { base: 3, perLevel: 0.06, at: { 5: 0.5, 15: 0.5 } },
      stun: { base: 1, perLevel: 0.05, at: { 10: 0.5, 20: 0.5 } },
    },
    milestones: { 5: '범위 확대', 10: '기절 증가', 15: '범위 확대', 20: '기절 크게 증가' },
  },
  // ───────── 대지 ─────────
  leap: {
    id: 'leap', name: '도약', tree: 'earth', tier: 0, prereq: null, reqLevel: 6,
    kind: 'leap', aim: true,
    desc: '원하는 곳으로 높이 뛰어오른다. 버튼을 길게 누르고 끌어서 위치를 정한다.',
    mana: { base: 6, perLevel: 0.2 },
    params: {
      range: { base: 5, perLevel: 0.15, at: { 5: 1, 15: 1 } },
      airTime: { base: 0.45 },
      damage: { base: 0 },
      radius: { base: 1.2 },
    },
    milestones: { 5: '거리 증가', 15: '거리 크게 증가' },
  },
  leapSlam: {
    id: 'leapSlam', name: '도약 강타', tree: 'earth', tier: 1, prereq: 'leap', reqLevel: 18,
    kind: 'leap', aim: true,
    desc: '뛰어올라 착지 지점의 적들을 내려친다.',
    mana: { base: 10, perLevel: 0.5 },
    params: {
      range: { base: 5, perLevel: 0.1 },
      airTime: { base: 0.5 },
      // 유저: 이동기인데 피해도 커서 사기 → 피해 약 16% 낮춤 (base 1.8→1.6, perLevel 0.16→0.13) + 재사용 2.5초 (SKILL_BALANCE.limits.cooldown)
      damage: { base: 1.6, perLevel: 0.13 },
      radius: { base: 2, perLevel: 0.04, at: { 10: 0.6, 20: 0.6 } },
    },
    milestones: { 10: '충격 범위 확대', 20: '충격 범위 크게 확대' },
  },
  earthquake: {
    id: 'earthquake', name: '지진', tree: 'earth', tier: 2, prereq: 'leapSlam', reqLevel: 30,
    kind: 'line', aim: true,
    desc: '땅을 내려쳐 바로 앞에 바위가 세 번 솟는다. 앞으로 갈수록 크다.',
    mana: { base: 14, perLevel: 0.8 },
    params: {
      damage: { base: 1.4, perLevel: 0.14 },
      // 유저(12-24): 15칸까지 다 쓸고 겹쳐 맞아서 사기 → 바로 앞 5칸쯤, 세 번만 (한 마리가 2대쯤). 한 방 피해는 그대로
      count: { base: 3 },
      spacing: { base: 1.6 },
      radius: { base: 0.8, at: { 10: 0.1, 20: 0.1 } },
      /** 한 번 솟을 때마다 커지는 크기 */
      radiusGrow: { base: 0.3 },
      interval: { base: 0.12 },
      /** 여진 횟수 (유니크 옵션): 같은 자리가 더 약하게 다시 터짐. 피해 비율은 SKILL_BALANCE.aftershock */
      aftershock: { base: 0 },
    },
    milestones: { 10: '범위 확대', 20: '범위 확대' },
  },
};

export type LearnableSkillId = Exclude<SkillId, 'basicAttack'>;

export const SKILLS = { ...BERSERKER_SKILLS, ...PALADIN_SKILLS, ...MAGE_SKILLS, ...ARCHER_SKILLS, ...NECRO_SKILLS, ...AWAKEN_SKILLS } as Record<LearnableSkillId, SkillDef>;
export const LEARNABLE_SKILLS = Object.keys(SKILLS) as LearnableSkillId[];

export function skillClass(id: LearnableSkillId): ClassId {
  return SKILLS[id].cls ?? 'berserker';
}

/**
 * 시너지 (12-11 클로드가 추천해서 넣음. "직접 찍은 레벨만"도 클로드가 정한 것): 다른 스킬에 "직접 찍은" 레벨 1당 이 스킬 피해 +pct% (스킬 최대 10레벨 기준). 아이템 +스킬은 안 셈.
 * 한 스킬만 몰빵하지 않고 트리 전체에 포인트를 나누게 하려는 장치.
 */
export const SYNERGIES: Partial<Record<LearnableSkillId, { from: LearnableSkillId; pct: number }[]>> = {
  // 광전사
  smash: [{ from: 'leapSlam', pct: 8 }, { from: 'warRoar', pct: 6 }],
  doubleStrike: [{ from: 'smash', pct: 6 }],
  whirlwind: [{ from: 'doubleStrike', pct: 8 }, { from: 'smash', pct: 4 }],
  leapSlam: [{ from: 'leap', pct: 10 }, { from: 'earthquake', pct: 6 }],
  earthquake: [{ from: 'leapSlam', pct: 8 }, { from: 'smash', pct: 4 }],
  warRoar: [{ from: 'bloodBlade', pct: 8 }, { from: 'terror', pct: 6 }],
  bloodBlade: [{ from: 'whirlwind', pct: 8 }, { from: 'warRoar', pct: 4 }],
  // 수호기사
  shieldBash: [{ from: 'shieldCharge', pct: 8 }],
  shieldThrow: [{ from: 'shieldBash', pct: 8 }, { from: 'shieldCharge', pct: 4 }],
  shieldCharge: [{ from: 'shieldBash', pct: 8 }],
  holyFireAura: [{ from: 'justiceStrike', pct: 6 }, { from: 'divineWrath', pct: 6 }],
  justiceStrike: [{ from: 'shieldBash', pct: 6 }, { from: 'judgmentHammer', pct: 6 }],
  judgmentHammer: [{ from: 'justiceStrike', pct: 8 }, { from: 'holyFireAura', pct: 4 }],
  divineWrath: [{ from: 'judgmentHammer', pct: 8 }, { from: 'holyFireAura', pct: 4 }],
  // 마법사
  fireBolt: [{ from: 'fireball', pct: 8 }],
  fireball: [{ from: 'fireBolt', pct: 10 }, { from: 'meteor', pct: 6 }],
  fireWall: [{ from: 'fireball', pct: 8 }, { from: 'fireBolt', pct: 4 }],
  meteor: [{ from: 'fireball', pct: 8 }, { from: 'fireWall', pct: 6 }],
  frostBolt: [{ from: 'iceShard', pct: 8 }],
  iceShard: [{ from: 'frostBolt', pct: 10 }, { from: 'blizzard', pct: 4 }],
  blizzard: [{ from: 'frostBolt', pct: 8 }, { from: 'iceShard', pct: 8 }],
  chargedBolt: [{ from: 'chainLightning', pct: 8 }],
  chainLightning: [{ from: 'chargedBolt', pct: 10 }, { from: 'thunderStorm', pct: 6 }],
  thunderStorm: [{ from: 'chainLightning', pct: 8 }, { from: 'chargedBolt', pct: 4 }],
  // 궁수
  aimedShot: [{ from: 'pierceShot', pct: 8 }],
  multishot: [{ from: 'aimedShot', pct: 6 }, { from: 'arrowRain', pct: 4 }],
  pierceShot: [{ from: 'aimedShot', pct: 8 }],
  arrowRain: [{ from: 'multishot', pct: 8 }, { from: 'pierceShot', pct: 4 }],
  fireArrow: [{ from: 'explosiveArrow', pct: 8 }],
  coldArrow: [{ from: 'fireArrow', pct: 8 }],
  explosiveArrow: [{ from: 'fireArrow', pct: 10 }, { from: 'trap', pct: 6 }],
  trap: [{ from: 'explosiveArrow', pct: 8 }],
  // 강령술사 (12-30: 혼자만 하나도 없었음). 시체 폭발은 시체의 체력으로 정해져서 뺌
  raiseSkeleton: [{ from: 'skeletonMage', pct: 5 }],
  skeletonMage: [{ from: 'raiseSkeleton', pct: 6 }],
  boneGolem: [{ from: 'raiseSkeleton', pct: 4 }, { from: 'skeletonMage', pct: 4 }],
  boneSpear: [{ from: 'deathGrasp', pct: 8 }],
  deathGrasp: [{ from: 'boneSpear', pct: 8 }, { from: 'boneStorm', pct: 4 }],
  boneStorm: [{ from: 'boneSpear', pct: 4 }, { from: 'deathGrasp', pct: 4 }],
};

// ───────── 밸런스 조정 (시뮬레이션 후 유저 결정) ─────────
// 아래 배율은 위 수치표에 곱해진다. 숫자만 바꾸면 조정된다.
export const SKILL_BALANCE = {
  /** 마법사 마법 스킬 기본 피해 */
  mageSpellMul: 2.2,
  /** 스킬 연타 제한 (유저 결정: A 최소 시전 시간 + B 장판 겹침 제한 + C 강한 장판 재사용 대기 + D 폭풍 몰빵 제한) */
  limits: {
    /** A. 즉발·위치 지정·직선 스킬의 최소 동작 시간 (초). 공격 속도가 빠르면 줄어든다 */
    minCast: 0.45,
    /** C. 재사용 대기 (초) */
    // 도약·도약 강타: 공중에서는 안 맞아서, 연달아 쓰면 사실상 무적 + 이동기 (유저: 사기) → 재사용 대기
    // 큰 광역기 (유저 결정): 누르는 대로 나가서 쿨타임이 없는 것 같음 → 3초 (4초는 너무 김) + 한 방을 크게
    // 유저 결정 2027-01-02: 마지막 스킬은 모든 직업이 똑같이 기본 3.5초, 공격 속도만큼 빨라진다 (core/skillcalc.ts skillCooldown).
    //   50레벨 유니크의 공격 속도가 17% 쯤이라 실제로는 예전과 같은 3초. 나머지 짧은 것도 같은 비율(3.5/3)로 올림
    cooldown: { leap: 1.5, leapSlam: 2.9, meteor: 3.5, thunderStorm: 3.5, blizzard: 3.5, boneStorm: 3.5, divineWrath: 3.5, earthquake: 3.5, arrowRain: 3.5, fireWall: 3.5, judgmentHammer: 2.3, warRoar: 3.5, shieldCharge: 3.5, deathGrasp: 4.7,
      // 방패가 손에 돌아와야 다시 던진다: 날아가 있는 동안의 어림값이고, 잡으면 바로 0 (WorldScene.throwShield)
      shieldThrow: 2 } as Partial<Record<LearnableSkillId, number>>,
    /** 공격 속도가 줄이지 않는 쿨타임: 도약은 이동기 (공중에서 안 맞아서 자주 쓰면 무적). 각성기도 안 줄어든다 */
    cooldownFixed: ['leap'] as LearnableSkillId[],
    /** B. 같은 종류 바닥 장판 동시 최대 수 (넘으면 가장 오래된 것이 사라짐) */
    zoneMax: { blizzard: 1, /* 유저 12-30: 두 장이 겹쳐서 보스를 10초에 잡음 */ fire: 2, arrows: 2, burn: 4 } as Record<string, number>,
    /** D. 폭풍(번개·뼈)이 한 몹에게 떨어지는 최대 비율 (나머지는 다른 몹이나 빈 땅) */
    stormTargetShare: 0.4,
  },
  /**
   * 마법 피해 = 무기 피해의 % (유저 결정: 마법도 무기가 중요하게). 예전 고정 수치를 10레벨 값 기준으로 % 로 바꾼다.
   * 새 값(레벨) = 예전 10레벨 값 × pct[직업] × (lvBase + lvPer × (레벨-1)) → 스킬 레벨만으로 크게 세지지 않게 (1→20레벨 약 1.9배)
   */
  spellWeapon: { pct: { mage: 1.94, necromancer: 1.94, paladin: 1.8, archer: 1.58, berserker: 1.8 } as Record<string, number>, lvBase: 0.7, lvPer: 0.033 },
  /** 직업별·스킬별 추가 피해 배율 (잘 안 쓰이던 스킬 살리기, 광전사 하향) */
  // 큰 광역기는 쿨타임이 길어진 만큼 한 방 ×1.8 (4초) / ×1.6 (3초) / ×1.3 (2초)
  damageMul: { whirlwind: 0.9, frostBolt: 1.3, iceShard: 1.3, fireWall: 1.3 * 1.6 * 0.7, /* 12-25 속성 특성: 불은 한 방이 세게 → 화염벽을 내리고 메테오를 올림 */ divineWrath: 1.4 * 1.6, thunderStorm: ((1.4 * 1.4) / 6) * 1.615, /* 유저: 메테오의 12배였음 → 한 번 피해 1/6. 12-25: 벼락 수를 0.6배로 줄인 만큼 한 발을 세게 (보스가 맞는 합계는 전과 같음) */ trap: 2, pierceShot: 1.2 * 1.35, warRoar: 1.3 * 1.6, /* 12-28 유저: 혼자 쿨이 없음 → 다른 큰 기술처럼 3초 + 한 방 ×1.6 */ arrowRain: 0.75 * 1.6 * 1.8, /* 12-25: 보스에게 너무 약함 → 1.8배 */ justiceStrike: 1.25,
    meteor: 1.6 * 1.8, blizzard: 1.6 * 0.7, /* 유저: 얼음 법사가 너무 강함 → 피해를 내리고 얼리기를 줌 */ boneStorm: 1.05, /* 뼈 소용돌이: 둘레의 적이 전부 맞음 */ earthquake: 1.6 * 2, /* 12-30 유저: 다른 스킬 한 방이 커진 만큼 두 배 */ judgmentHammer: 1.3 * 1.35,
    // 앞 단계 스킬보다 약하던 것들 (유저: 다음 스킬이 더 강해야)
    explosiveArrow: 1.5, coldArrow: 1.2 * 1.7, leapSlam: 1.35 * 1.62, shieldCharge: 1.6, // 12-30 공격 박자: 앞 스킬 한 방이 커져서 뒤집히지 않게
    // 유저: 불·냉기 화살이 약하고 한 마리만 맞음 → 피해를 올리고 폭발 범위도 넓힘 (skills_classes.ts)
    fireArrow: 2,
    // 신성 화염 오라: 1초마다 무기 피해의 약 30~55% 라 2~3 피해밖에 안 남 (유저) → 3배
    holyFireAura: 3 } as Partial<Record<LearnableSkillId, number>>,
  /** 배우는 레벨 → 1레벨 피해가 10레벨 피해의 몇 배인지 (최소). 예전에는 전부 0.35~0.5 */
  lv1Share: { 5: 0.55, 10: 0.6, 15: 0.65, 20: 0.68, 25: 0.7 } as Record<number, number>,
  /** 메테오 추가 운석(유니크 옵션)의 피해 비율 (유저 결정: 1개 → 3개는 너무 큼) */
  extraMeteorMul: 0.5,
  /** 지진 여진(유니크 옵션): 피해 비율, 다시 터지기까지(초) */
  aftershock: { mul: 0.3, delay: 0.4 },
  /** 낙뢰 간격 (천벌·번개 폭풍) 빠르게 */
  stormInterval: 0.07,
  /** 폭풍(번개·뼈)은 쿨타임의 이 비율 안에 다 떨어진다 (발수가 많으면 간격이 좁아짐) */
  stormWithin: 0.8,
  /**
   * 스킬 마나: 기본 ×base, 레벨당 증가 ×perLevel (레벨이 오를수록 더 빨리 늘어 후반엔 마나 장비가 필요).
   * 순간이동은 제외, 오라(초당)는 aura 배율.
   */
  mana: { base: 0.85, perLevel: 1.5, aura: 1.1 },
  /** 오라 추가 유지비: 초당 최대 마나의 auraPctOfMax% (유저 피드백: 1레벨 응징의 오라(옛 가시 오라)가 마나 회복보다 싸서 안 닳음) */
  auraPctOfMax: 2,
  /** 배우는 레벨 당기기 (유저 결정: 1/6/12/18/24/30 → 1/5/10/15/20/25) */
  reqLevelMap: { 6: 5, 12: 10, 18: 15, 24: 20, 30: 25 } as Record<number, number>,
};

function mulScaled(s: Scaled | undefined, m: number): void {
  if (!s) return;
  s.base *= m;
  if (s.perLevel) s.perLevel *= m;
  if (s.at) for (const k of Object.keys(s.at) as unknown as (keyof NonNullable<Scaled['at']>)[]) s.at[k] = (s.at[k] ?? 0) * m;
}

for (const id of Object.keys(SKILLS) as LearnableSkillId[]) {
  const d = SKILLS[id];
  if (d.kind === 'awaken') {
    // 각성기 수치는 awakenings.ts 에 적힌 그대로 (아래 배율을 곱하지 않음)
    SKILL_BALANCE.limits.cooldown[id] = AWAKEN.cooldown;
    SKILL_BALANCE.limits.cooldownFixed.push(id);
    continue;
  }
  if (d.cls === 'mage' || d.cls === 'necromancer') {
    mulScaled(d.params.magMin, SKILL_BALANCE.mageSpellMul);
    mulScaled(d.params.magMax, SKILL_BALANCE.mageSpellMul);
  }
  const dm = SKILL_BALANCE.damageMul[id] ?? 1;
  if (dm !== 1) {
    mulScaled(d.params.damage, dm);
    mulScaled(d.params.magMin, dm);
    mulScaled(d.params.magMax, dm);
  }
  for (const k of ['magMin', 'magMax'] as const) {
    const s = d.params[k];
    if (!s) continue;
    const SW = SKILL_BALANCE.spellWeapon;
    const p10 = (s.base + (s.perLevel ?? 0) * 9) * (SW.pct[d.cls ?? 'berserker'] ?? 1.8);
    d.params[k] = { base: Math.round(p10 * SW.lvBase), perLevel: Math.round(p10 * SW.lvPer * 10) / 10 };
  }
  if (id === 'thunderStorm' && d.params.interval) d.params.interval.base = SKILL_BALANCE.stormInterval;
  d.reqLevel = SKILL_BALANCE.reqLevelMap[d.reqLevel] ?? d.reqLevel;
  if (d.kind === 'aura') mulScaled(d.mana, SKILL_BALANCE.mana.aura);
  else if (d.kind !== 'blink' && d.mana.base > 0) {
    d.mana.base *= SKILL_BALANCE.mana.base;
    d.mana.perLevel = (d.mana.perLevel ?? d.mana.base * 0.05) * SKILL_BALANCE.mana.perLevel;
  }
}
// 늦게 배우는 스킬은 1레벨부터 세게 (유저: 다음 스킬이 이전 스킬보다 강하다는 느낌이 없음). 10레벨 피해는 그대로
for (const id of Object.keys(SKILLS) as LearnableSkillId[]) {
  const share = SKILL_BALANCE.lv1Share[SKILLS[id].reqLevel];
  if (!share || SKILLS[id].kind === 'aura') continue;
  for (const k of ['damage', 'magMin', 'magMax', 'dmgMin', 'dmgMax']) {
    const s = SKILLS[id].params[k];
    if (!s || !s.base) continue;
    const n = SKILL_TABLE_MAX - 1;
    const top = s.base + (s.perLevel ?? 0) * n;
    if (s.base >= top * share) continue;
    s.base = top * share;
    s.perLevel = (top - s.base) / n;
  }
}
// 신성 화염 오라: 낮은 레벨을 더 세게, 10레벨은 예전과 비슷하게 (유저: 초반 성기사가 너무 약함)
SKILLS.holyFireAura.params.magMin = { base: 110, perLevel: 3 };
SKILLS.holyFireAura.params.magMax = { base: 160, perLevel: 5 };
// 스킬 변형 옵션이 바꾸는 기본값 (옵션이 없으면 효과 없음)
// 멀티샷: 기본 1마리 관통, 더 넓게 (근접 광역과 비슷하게 여럿을 맞추도록)
SKILLS.multishot.params.pierce = { base: 1 };
// 유저: 3발일 때 화살 사이가 너무 벌어짐 → 3발 24도로 좁게, 화살이 늘 때마다 7도씩 넓게 (11발 = 80도)
SKILLS.multishot.params.spreadDeg = { base: 24 };
SKILLS.multishot.params.spreadPerArrow = { base: 7 };
// 유저: 붙어서 쏘면 화살이 전부 한 몹에게 박힘 → 같은 몹에게는 두 번째 화살부터 이만큼만
// 12-25: 보스에게 너무 약함 → 30%에서 45%로
SKILLS.multishot.params.repeatMul = { base: 0.45 };
// 전격: 구슬 13개쯤이 보스 하나에 다 꽂혀서 첫 스킬인데 다른 직업 첫 스킬의 두 배가 넘었음 (유저 결정 12-31).
// 0.4 면 50레벨에 바로 앞 15,400 · 떨어져서 11,100 = 내려찍기 15,500 · 파이어볼트 11,900 과 비슷
SKILLS.chargedBolt.params.repeatMul = { base: 0.4 };
SKILLS.meteor.params.count = { base: 1 };
SKILLS.meteor.params.burnMul = { base: 0.08 };
SKILLS.chainLightning.params.bounceGrow = { base: 0 };
SKILLS.whirlwind.params.guardPct = { base: 0 };

/** 공격 박자(PACE)를 따르는 스킬: 재사용 대기가 없는 공격. 공격 박자를 쓰는 직업만 */
export function isPacedSkill(id: LearnableSkillId): boolean {
  const d = SKILLS[id];
  return isPaced(d.cls ?? 'berserker') && !SKILL_BALANCE.limits.cooldown[id] && ['melee', 'projectile', 'chain'].includes(d.kind);
}
// 예전에는 동작 시간(0.34~0.42초)마다 나갔다 → 1초에 한 번이 된 만큼 한 번의 피해를 크게
for (const id of Object.keys(SKILLS) as LearnableSkillId[]) {
  if (!isPacedSkill(id)) continue;
  const d = SKILLS[id];
  // 예전에 한 번 쓰는 데 걸린 시간. 여러 번 때리는 스킬(이중타격)은 타수가 늘수록 길어서 처음과 끝이 다르다
  const hits = d.params.hits;
  const took = (n: number) => 0.1 + d.params.hitInterval.base * n + 0.12;
  // 정조준은 0.45초였지만 0.4초로 셈: 안 그러면 1레벨 불화살보다 약해짐
  const one = id === 'aimedShot' ? 0.4 : (d.params.castTime ?? d.params.swingTime ?? { base: 0.4 }).base;
  const k = 1 / PACE.base / (hits ? took(hits.base) : one);
  const kTop = 1 / PACE.base / (hits ? took(hits.base + Object.values(hits.at ?? {}).reduce((a, b) => a + (b ?? 0), 0)) : one);
  for (const key of ['damage', 'magMin', 'magMax']) {
    const s = d.params[key];
    if (!s) continue;
    const n = SKILL_TABLE_MAX - 1;
    const top = (s.base + (s.perLevel ?? 0) * n) * kTop;
    s.base *= k;
    s.perLevel = (top - s.base) / n;
  }
  // 피의 칼날: 쓰고 돌려받는 체력도 같은 비율 (초당은 그대로, 돌려받는 최대는 늘 쓴 것보다 적음)
  for (const key of ['hpCostPct', 'hpBackPct', 'hpBackMax']) mulScaled(d.params[key], k);
  // 마나는 그 제곱근만: 약한 몹은 예전에도 한 방이라, 똑같이 올리면 사냥할 때 마나만 60% 더 든다 (봇으로 잼)
  mulScaled(d.mana, Math.sqrt(kTop));
}
// 정의의 일격: 살짝 멈칫하는 시간도 뜸해진 만큼
if (isPacedSkill('justiceStrike')) SKILLS.justiceStrike.params.stun = { base: PACE.heavyStun };

/** 켜두기 스킬(오라)은 스킬 칸이 아니라 켜고 끄는 버튼에 나온다 */
export function isToggleSkill(id: LearnableSkillId): boolean {
  return SKILLS[id].kind === 'aura';
}

/** 스킬 칸에 넣지 않는 스킬: 오라와 각성기는 저마다 버튼이 있다 */
export function hasOwnButton(id: LearnableSkillId): boolean {
  return isToggleSkill(id) || SKILLS[id].kind === 'awaken';
}

/**
 * 없어진 기본 버프 7개 (유저 결정 12-30: 켜두기만 하는 버프는 재미가 없음). 가지고 있던 아이템의 스킬 옵션은 오른쪽 스킬 것으로 바뀐다 (core/save.ts)
 */
export const REMOVED_SKILLS: Record<string, LearnableSkillId> = {
  battleCry: 'warRoar', frenzy: 'bloodBlade', holyShield: 'shieldThrow', frostArmor: 'blizzard', arcanePower: 'thunderStorm', focus: 'arrowRain', boneArmor: 'deathGrasp',
};

export function classSkills(cls: ClassId): LearnableSkillId[] {
  return LEARNABLE_SKILLS.filter((id) => skillClass(id) === cls);
}

/** 처음 시작할 때 스킬 버튼 4칸 (배우면 빈 칸에 자동 등록) */
export const DEFAULT_SKILL_SLOTS: (LearnableSkillId | null)[] = [null, null, null, null];

