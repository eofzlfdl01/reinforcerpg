// 광전사 스킬 트리 (설계서 6-1). 모든 수치는 여기서 조정.
//
// 수치 표기 { base, perLevel, at } :
//   값 = base + perLevel × (스킬레벨 - 1) + (도달한 마일스톤 at[5/10/15/20] 보너스 합)
//   → 5/10/15/20 레벨에서 "눈에 띄는 변화"를 준다.

export type SkillId =
  | 'basicAttack'
  | 'smash' | 'doubleStrike' | 'whirlwind' | 'frenzy'
  | 'battleCry' | 'terror' | 'warRoar'
  | 'leap' | 'leapSlam' | 'earthquake';

export type SkillTree = 'combat' | 'shout' | 'earth';

export type SkillKind =
  | 'melee' // 근접 타격 (누르고 있으면 반복)
  | 'channel' // 누르고 있는 동안 지속
  | 'buff' // 자기 강화 (켜두는 동안 모든 스킬의 마나 소모가 늘어남)
  | 'shout' // 주변 범위 즉시 효과
  | 'leap' // 위치 지정 도약
  | 'line'; // 방향 지정 직선 연쇄

export interface Scaled {
  base: number;
  perLevel?: number;
  at?: Partial<Record<5 | 10 | 15 | 20, number>>;
}

export interface SkillDef {
  id: Exclude<SkillId, 'basicAttack'>;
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

export const SKILL_MAX_LEVEL = 20;

export const SKILL_TREES: { id: SkillTree; name: string }[] = [
  { id: 'combat', name: '전투술' },
  { id: 'shout', name: '함성' },
  { id: 'earth', name: '대지' },
];

/** 기본 공격 (스킬 트리 밖, 항상 사용 가능) */
export const BASIC_ATTACK = {
  damageMul: 1.0,
  reach: 1.55,
  arcDeg: 100,
  windupFrac: 0.3,
  acquireRange: 6,
};

export const SKILLS: Record<Exclude<SkillId, 'basicAttack'>, SkillDef> = {
  // ───────── 전투술 ─────────
  smash: {
    id: 'smash', name: '내려찍기', tree: 'combat', tier: 0, prereq: null, reqLevel: 1,
    kind: 'melee', aim: false,
    desc: '도끼를 힘껏 내려찍어 한 적에게 큰 피해를 주고 기절시킨다. 준보스·보스·정예에게 2배 피해.',
    mana: { base: 4, perLevel: 0.25 },
    params: {
      damage: { base: 2.4, perLevel: 0.18 },
      /** 준보스·보스·정예에게 주는 피해 배율 */
      bossMul: { base: 2 },
      reach: { base: 1.75 },
      windup: { base: 0.16 },
      swingTime: { base: 0.42 },
      stun: { base: 0.3, perLevel: 0.02, at: { 5: 0.2, 15: 0.3 } },
      /** 대상 주변 충격 범위 (10레벨부터) */
      splashRadius: { base: 0, at: { 10: 1.3, 20: 0.7 } },
      splashDamage: { base: 0.5 },
    },
    milestones: { 5: '기절 시간 증가', 10: '대상 주변에 충격파 피해', 15: '기절 시간 크게 증가', 20: '충격파 범위 확대 + 붉은 균열' },
  },
  doubleStrike: {
    id: 'doubleStrike', name: '이중타격', tree: 'combat', tier: 1, prereq: 'smash', reqLevel: 6,
    kind: 'melee', aim: false,
    desc: '빠르게 연속으로 벤다. 준보스·보스·정예에게 2배 피해. 배운 레벨만큼 강타 확률이 영구히 오른다.',
    mana: { base: 3, perLevel: 0.2 },
    params: {
      damage: { base: 0.85, perLevel: 0.07 },
      bossMul: { base: 2 },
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
    desc: '누르고 있는 동안 회전하며 주변 잡몹을 쓸어버린다. 오래 돌수록 마나를 더 먹고, 준보스·보스·정예에게는 절반 피해.',
    mana: { base: 8, perLevel: 0.4 },
    params: {
      damage: { base: 0.48, perLevel: 0.045 },
      bossMul: { base: 0.5 },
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
  frenzy: {
    id: 'frenzy', name: '광폭화', tree: 'combat', tier: 3, prereq: 'whirlwind', reqLevel: 24,
    kind: 'buff', aim: false,
    desc: '켜두는 동안 공격 속도·이동 속도·강타 확률이 오른다. 대신 모든 스킬의 마나 소모가 늘어난다. 다시 누르면 꺼진다.',
    mana: { base: 0 },
    params: {
      manaCostPct: { base: 30 },
      atkSpd: { base: 20, perLevel: 2 },
      moveSpd: { base: 10, perLevel: 0.5 },
      crushing: { base: 5, perLevel: 0.5, at: { 10: 5, 20: 5 } },
    },
    milestones: { 10: '강타 확률 +5%', 20: '강타 확률 +5% 추가' },
  },
  // ───────── 함성 ─────────
  battleCry: {
    id: 'battleCry', name: '전투 함성', tree: 'shout', tier: 0, prereq: null, reqLevel: 1,
    kind: 'buff', aim: false,
    desc: '켜두는 동안 주는 피해가 늘어난다. 대신 모든 스킬의 마나 소모가 늘어난다. 다시 누르면 꺼진다.',
    mana: { base: 0 },
    params: {
      manaCostPct: { base: 20 },
      dmgPct: { base: 15, perLevel: 3, at: { 5: 5, 10: 10, 15: 10, 20: 15 } },
    },
    milestones: { 5: '피해 +5%', 10: '피해 +10%', 15: '피해 +10%', 20: '피해 +15%' },
  },
  terror: {
    id: 'terror', name: '공포의 외침', tree: 'shout', tier: 1, prereq: 'battleCry', reqLevel: 12,
    kind: 'shout', aim: false,
    desc: '끔찍한 외침으로 주변 적들을 겁에 질려 달아나게 한다.',
    mana: { base: 8, perLevel: 0.4 },
    params: {
      radius: { base: 4, perLevel: 0.1, at: { 10: 1, 20: 1 } },
      duration: { base: 3, perLevel: 0.15 },
    },
    milestones: { 10: '범위 확대', 20: '범위 크게 확대' },
  },
  warRoar: {
    id: 'warRoar', name: '전쟁의 포효', tree: 'shout', tier: 2, prereq: 'terror', reqLevel: 24,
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
      damage: { base: 1.8, perLevel: 0.16 },
      radius: { base: 2, perLevel: 0.04, at: { 10: 0.6, 20: 0.6 } },
    },
    milestones: { 10: '충격 범위 확대', 20: '충격 범위 크게 확대' },
  },
  earthquake: {
    id: 'earthquake', name: '지진', tree: 'earth', tier: 2, prereq: 'leapSlam', reqLevel: 30,
    kind: 'line', aim: true,
    desc: '바닥을 내려쳐 앞쪽으로 연쇄 폭발을 일으킨다.',
    mana: { base: 14, perLevel: 0.8 },
    params: {
      damage: { base: 1.4, perLevel: 0.14 },
      count: { base: 5, perLevel: 0.1, at: { 5: 1, 10: 1, 15: 1, 20: 2 } },
      spacing: { base: 1.3 },
      radius: { base: 1.3, at: { 10: 0.3, 20: 0.4 } },
      interval: { base: 0.09 },
    },
    milestones: { 5: '폭발 +1', 10: '폭발 +1, 범위 확대', 15: '폭발 +1', 20: '폭발 +2, 범위 크게 확대' },
  },
};

export type LearnableSkillId = keyof typeof SKILLS;
export const LEARNABLE_SKILLS = Object.keys(SKILLS) as LearnableSkillId[];

/** 처음 시작할 때 스킬 버튼 4칸 (배우면 빈 칸에 자동 등록) */
export const DEFAULT_SKILL_SLOTS: (LearnableSkillId | null)[] = [null, null, null, null];
