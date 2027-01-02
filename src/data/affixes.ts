// 아이템 추가 옵션 풀 (설계서 9장 옵션)
// 값 = (min~max 무작위 + perLevel × 아이템 레벨) × 단계 배율
// 옵션 단계(Ⅰ~Ⅲ) = 드랍될 때 정해지는 품질 (재련은 없앰, 유저 결정: 득템 중심). 예전 아이템의 Ⅳ·Ⅴ는 그대로 효과 있음

import type { SkillId } from './skills';
import type { ClassId } from './classes';

export type AffixPool = 'common' | 'rare' | 'unique';

/** 옵션이 올려주는 능력치 */
export type StatKey =
  | 'atkFlat' | 'atkPct' | 'magFlat' | 'magPct'
  | 'defFlat' | 'defPct' | 'hpFlat' | 'hpPct' | 'mpFlat' | 'mpPct'
  | 'hpRegen' | 'mpRegen' | 'moveSpd' | 'atkSpd'
  | 'resFire' | 'resCold' | 'resLight' | 'resPoison'
  | 'str' | 'dex' | 'int' | 'vit' | 'goldFind'
  | 'lifeSteal' | 'manaSteal' | 'crushing' | 'dmgPct' | 'magicFind'
  | 'allRes' | 'dmgReduce' | 'manaOnKill' | 'lifeOnKill' | 'potionBoost'
  | 'classSkills' | 'skillLevel' | 'skillMod'
  // 장비 개편: 목걸이 기본 옵션(체력·마나 회복 둘 다) + 세트 5세트 한 방 효과
  | 'regenBoth' | 'healOnCrush' | 'manaCostCut' | 'cheatDeath'
  // 가끔 나오는 편의 옵션 (유저 결정)
  | 'expPct' | 'goldOnKill' | 'potionCdCut' | 'potionCarry'
  // 무기 +8·+9 완성 옵션: 최종 피해 (다른 % 와 따로, 마지막에 곱함)
  | 'finalDmg'
  // 투구·갑옷·바지 강화: 받는 최종 피해 감소 (모든 계산 끝에 곱함)
  | 'finalTaken'
  // 목걸이 기본 옵션: 정예 우두머리·준보스·보스에게 주는 피해 % (따로 곱함)
  | 'bossDmg'
  // 세트 효과 (역병 의사): 스킬 쿨타임 감소 %
  | 'cdr';

/** 정해진 숫자로만 나오는 옵션: [값, 나올 비중, 단계 표시(Ⅰ~Ⅲ)] */
export type AffixStep = [value: number, weight: number, tier: number];

export interface AffixDef {
  id: string;
  stat: StatKey;
  pool: AffixPool;
  /** 표시 문구. {v} = 값, {s} = 스킬 이름 */
  text: string;
  min: number;
  max: number;
  perLevel: number;
  /** 소수점 자리 (0이면 정수) */
  decimals: number;
  /** 뽑힐 확률 가중치 */
  weight: number;
  /** 특정 스킬 강화 옵션: 대상 스킬과 바꾸는 수치 이름 */
  skill?: SkillId;
  param?: string;
  /** +직업 스킬: 이 직업일 때만 효과 */
  cls?: ClassId;
  /** 같은 옵션을 여러 부위에 껴도 합계는 여기까지 (스킬 변형 옵션) */
  cap?: number;
  /** 단계(Ⅰ~Ⅲ) 없이 언제나 이 값 (스킬 개수 옵션) */
  fixed?: number;
  /** 등급마다 정해진 숫자 중 하나 (회복 옵션). 아이템 레벨·단계·품질과 상관없음. min·max·perLevel 은 예전 저장을 옮길 때만 씀 */
  steps?: Record<'rare' | 'set' | 'unique', AffixStep[]>;
  /** 이 부위에만 붙는 옵션 (장신구 전용 등) */
  slots?: string[];
  /** 근접 무기(도끼·검·둔기·양손)에만 */
  meleeOnly?: boolean;
  /** 더 이상 붙지 않는 옵션 (예전 아이템 호환용) */
  legacy?: boolean;
  /** 옵션 수치 1.5배(AFFIX_VALUE_MUL)에서 뺌: 전체에 곱해지는 % 옵션 (여러 부위에 쌓이면 너무 셈) */
  noValueMul?: boolean;
}

/**
 * 스킬 변형 옵션 (유저 결정): 스킬 동작을 바꾸는 유니크 전용 옵션. 아이템이 빌드를 바꾸게 하는 장치.
 * cap = 여러 부위에 껴도 합계 상한 (예: 메테오 운석 +1은 최대 +2 → 운석 3개)
 */
type V = [id: string, skill: SkillId, param: string, text: string, min: number, max: number, cap: number];
const VARIANT_LIST: V[] = [
  // 광전사
  ['vWwGuard', 'whirlwind', 'guardPct', '회전베기 중 받는 피해 -{v}%', 10, 15, 30],
  ['vDoubleHits', 'doubleStrike', 'hits', '이중타격 +{v}연타', 1, 1, 2],
  ['vQuakeMore', 'earthquake', 'aftershock', '지진 여진 +{v}번 (피해 30%)', 1, 1, 2],
  ['vLeapRadius', 'leapSlam', 'radius', '도약 강타 범위 +{v}%', 20, 35, 60],
  ['vRoarRadius', 'warRoar', 'radius', '전쟁의 포효 범위 +{v}%', 20, 35, 60],
  // 수호기사
  ['vBashStun', 'shieldBash', 'stun', '방패치기 기절 +{v}초', 0.4, 0.8, 1.5],
  ['vChargeRange', 'shieldCharge', 'range', '방패 돌진 거리 +{v}칸', 2, 3, 5],
  ['vHammerTime', 'judgmentHammer', 'duration', '심판의 망치 지속 +{v}초', 1, 1.5, 3],
  ['vWrathMore', 'divineWrath', 'count', '천벌 폭발 +{v}회', 1, 1, 2],
  ['vBlessHeal', 'blessingAura', 'healPct', '축복 오라 회복 +{v}%p', 0.5, 1, 2],
  // 마법사
  ['vMeteorMore', 'meteor', 'count', '메테오 운석 +{v}개', 1, 1, 2],
  ['vMeteorBurn', 'meteor', 'burnMul', '메테오 불타는 땅 피해 +{v}', 0.04, 0.08, 0.16],
  ['vWallLength', 'fireWall', 'length', '화염벽 길이 +{v}칸', 3, 4, 8],
  ['vBlizzTime', 'blizzard', 'duration', '블리자드 지속 +{v}초', 1.5, 2.5, 4],
  ['vChainGrow', 'chainLightning', 'bounceGrow', '체인 라이트닝 튕길 때마다 피해 +{v}%', 8, 12, 24],
  ['vChargedMore', 'chargedBolt', 'count', '전격 구슬 +{v}개', 2, 3, 6],
  ['vShardPierce', 'iceShard', 'pierce', '얼음 파편 관통 +{v}', 2, 3, 6],
  ['vFrostSlow', 'frostBolt', 'slowPct', '서리 화살 감속 +{v}%p', 10, 20, 30],
  ['vStormMore', 'thunderStorm', 'count', '번개 폭풍 낙뢰 +{v}개', 4, 6, 10],
  // 궁수
  ['vMultiPierce', 'multishot', 'pierce', '멀티샷 화살 관통 +{v}', 1, 1, 2],
  ['vRainTime', 'arrowRain', 'duration', '화살비 지속 +{v}초', 0.3, 0.5, 0.8],
  ['vExplodeRadius', 'explosiveArrow', 'explodeRadius', '폭발 화살 폭발 범위 +{v}%', 20, 35, 60],
  ['vColdSlow', 'coldArrow', 'slowPct', '냉기 화살 감속 +{v}%p', 10, 20, 30],
  ['vTrapMore', 'trap', 'max', '덫 최대 +{v}개', 1, 1, 2],
  // 강령술사
  ['vSkelMore', 'raiseSkeleton', 'count', '해골 최대 +{v}', 1, 1, 2],
  ['vMageMore', 'skeletonMage', 'count', '해골 마법사 최대 +{v}', 1, 1, 2],
  ['vGolemMore', 'boneGolem', 'count', '뼈 골렘 +{v}마리', 1, 1, 1],
  ['vSpearPierce', 'boneSpear', 'pierce', '뼈 창 관통 +{v}', 1, 2, 4],
  ['vCorpseMore', 'corpseExplosion', 'maxCorpses', '시체 폭발 시체 +{v}', 1, 1, 2],
  ['vWeakenRadius', 'weaken', 'radius', '쇠약 저주 범위 +{v}%', 20, 35, 60],
  ['vTrapRadius', 'trap', 'radius', '덫 폭발 범위 +{v}%', 20, 35, 60],
];
/** "○○ 피해 +%" (주력 공격 스킬마다) */
const DMG_VARIANT_SKILLS: [SkillId, string][] = [
  ['smash', '내려찍기'], ['doubleStrike', '이중타격'], ['whirlwind', '회전베기'], ['leapSlam', '도약 강타'], ['earthquake', '지진'], ['warRoar', '전쟁의 포효'], ['bloodBlade', '피의 칼날'],
  ['shieldBash', '방패치기'], ['shieldThrow', '돌아오는 방패'], ['justiceStrike', '정의의 일격'], ['holyFireAura', '신성 화염 오라'], ['judgmentHammer', '심판의 망치'], ['divineWrath', '천벌'],
  ['fireBolt', '파이어볼트'], ['fireball', '파이어볼'], ['fireWall', '화염벽'], ['meteor', '메테오'], ['frostBolt', '서리 화살'], ['iceShard', '얼음 파편'], ['blizzard', '블리자드'], ['chargedBolt', '전격'], ['chainLightning', '체인 라이트닝'], ['thunderStorm', '번개 폭풍'],
  ['aimedShot', '정조준'], ['multishot', '멀티샷'], ['pierceShot', '관통 사격'], ['arrowRain', '화살비'], ['fireArrow', '불화살'], ['coldArrow', '냉기 화살'], ['explosiveArrow', '폭발 화살'], ['trap', '덫'],
  ['raiseSkeleton', '해골'], ['skeletonMage', '해골 마법사'], ['boneGolem', '뼈 골렘'], ['boneSpear', '뼈 창'], ['deathGrasp', '죽음의 손아귀'], ['boneStorm', '뼈 폭풍'], ['corpseExplosion', '시체 폭발'],
];

const A = (
  id: string, stat: StatKey, pool: AffixPool, text: string,
  min: number, max: number, perLevel: number, decimals = 0, weight = 10,
): AffixDef => ({ id, stat, pool, text, min, max, perLevel, decimals, weight });

/**
 * 추가 옵션이 붙는 부위 묶음 (유저 결정 2027-01-02: 짝이 되는 옵션은 같은 곳에)
 *   공격 = 무기·보조·장갑·반지·목걸이 / 버티기 = 보조·방어구·허리띠 / 회복 = 반지·목걸이 / 물약 = 허리띠 / 나머지(스탯·저항·마나·득템)는 어디나
 *   장신구는 레벨 제한이 없어서 숫자로 더하는 공격력·체력·방어력·마나는 안 붙고 퍼센트만 (1레벨에 공격력 +15 반지를 끼면 안 되니까)
 *   세트는 조각마다 정해진 옵션이라 묶음과 상관없음 (data/sets.ts)
 */
const HIT_GEAR = ['weapon', 'offhand', 'gloves'];
const HIT_SLOTS = [...HIT_GEAR, 'ring', 'amulet'];
const BODY_GEAR = ['offhand', 'helm', 'armor', 'pants', 'gloves', 'boots'];
const BODY_SLOTS = [...BODY_GEAR, 'belt'];
const RECOVER_SLOTS = ['ring', 'amulet'];
/**
 * 무기와 보조무기에는 그것에 맞는 공격 옵션만 (유저 결정 2027-01-02: 힘이 붙은 지팡이는 마법사만 낄 수 있는데 쓸모가 없다. 같은 날 보조무기도).
 * 종류 → 안 붙는 옵션. 철퇴와 방패는 힘과 지능 중 높은 쪽을 쓰는 스킬이 있어서 둘 다 붙는다
 */
const PHYS_LINES = ['str', 'atkFlat', 'atkPct'];
const MAGIC_LINES = ['int', 'magFlat', 'magPct'];
export const HAND_NEVER: Record<string, string[]> = {
  greataxe: MAGIC_LINES, bow: MAGIC_LINES, quiver: MAGIC_LINES,
  staff: PHYS_LINES, bonedagger: PHYS_LINES, orb: PHYS_LINES, skull: PHYS_LINES,
};
const NOT_JEWEL = ['weapon', ...BODY_GEAR];

/**
 * 장신구의 추가 옵션은 아이템 레벨과 상관없이 언제나 이 레벨 것처럼 (유저 결정: 1레벨에 주운 대박을 만렙까지).
 * leveled = 숫자로 쌓여서 초반에 너무 센 세 가지(초당 체력·마나 회복, 처치 시 골드)는 아직 아이템 레벨을 탄다
 */
export const JEWEL_OPTION: { level: number; leveled: StatKey[] } = { level: 50, leveled: ['hpRegen', 'mpRegen', 'goldOnKill'] };

const VARIANTS: AffixDef[] = [
  ...VARIANT_LIST.map(([id, skill, param, text, min, max, cap]) => ({ ...A(id, 'skillMod', 'unique', text, min, max, 0, Math.abs(min) < 1 ? 2 : 0, 2), skill, param, cap })),
  ...DMG_VARIANT_SKILLS.map(([skill, name]) => ({ ...A(`vDmg_${skill}`, 'skillMod', 'unique', `${name} 피해 +{v}%`, 15, 25, 0, 0, 2), skill, param: 'dmgPct', cap: 45 })),
];

/**
 * 회복 옵션 (유저 결정 12-30): 장신구에서만 나오고, 셋을 맞추면 물약 없이 보스를 잡는다.
 * 타격 시 = 때리는 동안 초마다 최대 체력·마나의 %. 0.5씩 끊어서 한 칸마다 확 다르게 (1.4 와 1.8 은 차이가 안 느껴짐)
 *   세 군데가 1.0 이면 물약 5개, 1.5 는 3개, 2.0 은 1개, 2.5 는 0개로 보스 한 판
 */
const HIT_STEPS: AffixDef['steps'] = {
  rare: [[0.5, 60, 1], [1, 40, 2]],
  set: [[1, 60, 2], [1.5, 40, 2]],
  unique: [[1, 55, 2], [1.5, 30, 2], [2, 12, 3], [2.5, 3, 3]],
};
/** 처치 시 = 고정 숫자 (유저: 레벨과 상관없이 1~8) */
const KILL_STEPS: AffixDef['steps'] = {
  rare: [[1, 1, 1], [2, 1, 1], [3, 1, 2], [4, 1, 2]],
  set: [[2, 1, 2], [3, 1, 2], [4, 1, 2], [5, 1, 2], [6, 1, 2]],
  unique: [[3, 1, 2], [4, 1, 2], [5, 1, 2], [6, 1, 3], [7, 1, 3], [8, 1, 3]],
};
/** 물약 소지량 (유저 결정 12-30): 체력·마나 물약을 이만큼씩 더 들고 다님 */
const CARRY_STEPS: AffixDef['steps'] = {
  rare: [[1, 60, 1], [2, 40, 2]],
  set: [[2, 60, 2], [3, 40, 2]],
  unique: [[3, 50, 2], [4, 30, 2], [5, 20, 3]],
};
/** 유니크 반지·목걸이에 종류마다 20% (유저 결정 12-30. 넷 다 반지·목걸이 모두) */
const RECOVER_WEIGHT = 15;
/** 허리띠의 물약 옵션도 종류마다 유니크 허리띠에 20%쯤 */
const POTION_WEIGHT = 9.7;
/** 허리띠의 물약 옵션 셋 (세트 허리띠는 이 중 하나) */
export const POTION_AFFIXES = ['potionCarry', 'jPotion', 'potionCd'];

/**
 * 장신구 전용 옵션 (유저 결정): 반지·목걸이에서만 나와서 장신구가 귀하고 거래 가치가 생긴다.
 * 반지·목걸이: 회복 (초당·타격 시·처치 시) / 허리띠: 물약 / 목걸이·허리띠: 모든 저항
 */
const JEWEL_AFFIXES: AffixDef[] = [
  { ...A('jMpRegen', 'mpRegen', 'common', '마나 회복 +{v}/초', 0.6, 1.5, 0.04, 1, 10), slots: RECOVER_SLOTS },
  { ...A('jManaOnKill', 'manaOnKill', 'rare', '처치 시 마나 +{v}', 2, 5, 0.12, 0, RECOVER_WEIGHT), slots: RECOVER_SLOTS, steps: KILL_STEPS },
  { ...A('jLifeOnKill', 'lifeOnKill', 'rare', '처치 시 체력 +{v}', 2, 4.4, 0.14, 0, RECOVER_WEIGHT), slots: RECOVER_SLOTS, steps: KILL_STEPS },
  // 물약 옵션 셋은 허리띠에서만 (유저 결정 12-28·12-30: 반지·목걸이 = 흡혈, 허리띠 = 물약). 예전에 다른 부위에 붙은 것은 효과 유지
  // 회복량은 최고 25% (유저 결정 2027-01-02: 86%는 말이 안 됨). 가지고 있던 것도 같은 운으로 (core/save.ts, 예전 범위는 OLD_POTION_V19)
  { ...A('jPotion', 'potionBoost', 'common', '물약 회복량 +{v}%', 5, 10.7, 0, 0, POTION_WEIGHT), slots: ['belt'], noValueMul: true },
  { ...A('potionCd', 'potionCdCut', 'common', '물약 재사용 대기 -{v}%', 4, 8, 0, 0, POTION_WEIGHT), slots: ['belt'] },
  { ...A('potionCarry', 'potionCarry', 'rare', '물약 소지량 +{v}개', 1, 5, 0, 0, POTION_WEIGHT), slots: ['belt'], steps: CARRY_STEPS },
  { ...A('jAllRes', 'allRes', 'common', '모든 저항 +{v}%', 2.4, 5, 0.071, 0, 8), slots: ['amulet', 'belt'] },
  { ...A('jDmgReduce', 'dmgReduce', 'rare', '받는 피해 -{v}%', 2, 5, 0.04, 0, 5), slots: ['amulet', 'belt'], legacy: true }, // 방어구 강화로만 (유저 결정 12-29). 예전 아이템 것은 효과 유지
];

/** 초당 체력 회복 옵션을 1/3로 (유저 결정 12-30: 방어구에 흔한 한 줄이 귀한 "타격 시 체력 1%"만큼 찼고, 안 때려도 늘 찼다) */
export const HP_REGEN_MUL = 1 / 3;

export const AFFIXES: AffixDef[] = [
  // ── 공통 ──
  // ── 옵션 크기 규칙 (유저 결정 12-30) ──
  //   레어 < 세트 < 유니크: 레어 Ⅰ·Ⅱ, 세트는 언제나 Ⅱ, 유니크 Ⅱ·Ⅲ (아래 AFFIX_TIERS, sets.ts SET_AFFIX_TIER)
  //   50레벨 유니크 최고: 스탯·공격력 %·마법공격력 %·피해 % 20, 공격 속도 10, 강타 12, 숫자 공격력 15 → 한 줄에 피해 +6~9%
  //   체력 140·체력 % 20·방어력 % 50 → 한 줄에 버팀 +16~18%, 모든 저항 30 (허리띠 기본 옵션과 같게), 저항 하나 70, 숫자 방어력 80 (장갑 한 개 반)
  //   낮은 레벨 아이템은 아래 AFFIX_LEVEL_SCALE 만큼 작게 (장신구는 빼고)
  // 공격 옵션 줄임 (유저 결정 12-29: 추가 옵션이 장신구 기본 옵션보다 크면 안 됨. 공격 옵션 세 개가 다 붙는 것은 그대로 나옴)
  //   가지고 있던 아이템도 같은 운 그대로 새 범위로 (core/save.ts moveToNewRange, 예전 범위는 아래 OLD_ATTACK_V7)
  // 고정 공격력은 무기·보조·장갑만, 작게 (유저 결정: 무기가 약하면 옵션으로 메우지 못하게)
  { ...A('atkFlat', 'atkFlat', 'common', '공격력 +{v}', 1.6, 3.4, 0.06), slots: HIT_GEAR, noValueMul: true },
  // 전체에 곱해지는 % 옵션 (유저 결정): 붙는 부위를 제한하고 1.5배에서 뺌 — 여러 부위에 쌓이면 무기 강화보다 세져서
  { ...A('atkPct', 'atkPct', 'common', '공격력 +{v}%', 6.1, 8.55, 0), slots: HIT_SLOTS, noValueMul: true },
  { ...A('magFlat', 'magFlat', 'common', '마법공격력 +{v}', 1.6, 3.4, 0.06), slots: HIT_GEAR, noValueMul: true },
  { ...A('magPct', 'magPct', 'common', '마법공격력 +{v}%', 6.1, 8.55, 0), slots: HIT_SLOTS, noValueMul: true },
  // 고정 방어·체력 (유저 결정: 방어 +87 은 너무 높음 — 장갑 세 개 값) → 방어 약 1/3, 체력 약 0.6배. 대신 갑옷 본체 방어(items.ts ARMOR_BASE_MUL)와 레벨당 체력(classes.ts)을 올려 전체 튼튼함은 그대로
  { ...A('defFlat', 'defFlat', 'common', '방어력 +{v}', 3, 6.5, 0.326), slots: BODY_GEAR },
  { ...A('defPct', 'defPct', 'common', '방어력 +{v}%', 5, 11.4, 0.2), slots: BODY_SLOTS, noValueMul: true },
  { ...A('hpFlat', 'hpFlat', 'common', '체력 +{v}', 3.8, 8.4, 0.63), slots: BODY_GEAR },
  { ...A('hpPct', 'hpPct', 'common', '체력 +{v}%', 2.6, 5.05, 0.07), slots: BODY_SLOTS, noValueMul: true },
  { ...A('mpFlat', 'mpFlat', 'common', '마나 +{v}', 5, 10, 0.8), slots: NOT_JEWEL },
  { ...A('mpPct', 'mpPct', 'common', '마나 +{v}%', 3, 6, 0.08), noValueMul: true },
  { ...A('hpRegen', 'hpRegen', 'common', '초당 체력 회복 +{v}', 0.4 * HP_REGEN_MUL, 1.0 * HP_REGEN_MUL, 0.05 * HP_REGEN_MUL, 1), slots: RECOVER_SLOTS },
  // 반지 마나 회복이 두 종류라 너무 자주 붙음 → 장신구 쪽(jMpRegen) 하나로 합침 (유저 결정). 예전 아이템 것은 그대로 효과
  { ...A('mpRegen', 'mpRegen', 'common', '초당 마나 회복 +{v}', 0.3, 0.7, 0.03, 1), slots: ['ring'], legacy: true },
  // 속도 %도 모든 부위에 쌓이면 너무 빨라짐 → 부위 제한 (유저 결정)
  { ...A('moveSpd', 'moveSpd', 'common', '이동 속도 +{v}%', 3, 7, 0.05, 0, 6), slots: ['boots', 'pants', 'amulet'], legacy: true }, // 신발 강화로만 (유저 결정 12-29). 예전 아이템 것은 효과 유지
  { ...A('atkSpd', 'atkSpd', 'common', '공격 속도 +{v}%', 2.9, 4.28, 0, 0, 7), slots: HIT_SLOTS, noValueMul: true },
  A('resFire', 'resFire', 'common', '화염 저항 +{v}%', 4.2, 9.7, 0.205, 0, 5),
  A('resCold', 'resCold', 'common', '냉기 저항 +{v}%', 4.2, 9.7, 0.205, 0, 5),
  A('resLight', 'resLight', 'common', '번개 저항 +{v}%', 4.2, 9.7, 0.205, 0, 5),
  A('resPoison', 'resPoison', 'common', '독 저항 +{v}%', 4.2, 9.7, 0.205, 0, 5),
  // 스탯 옵션 (유저 결정 12-29): 스탯 1 = 피해 1% 라서 공격력 % 와 같은 크기 (최고 44 → 18 → 12-30부터 20)
  { ...A('str', 'str', 'common', '힘 +{v}', 6.1, 8.55, 0), noValueMul: true },
  { ...A('dex', 'dex', 'common', '민첩 +{v}', 6.1, 8.55, 0), noValueMul: true },
  { ...A('int', 'int', 'common', '지능 +{v}', 6.1, 8.55, 0), noValueMul: true },
  { ...A('vit', 'vit', 'common', '활력 +{v}', 6.1, 8.55, 0), noValueMul: true },
  A('goldFind', 'goldFind', 'common', '골드 획득량 +{v}%', 10, 25, 0.3, 0, 6),
  // 편의 옵션 (유저 결정: 옵션 종류를 늘리되 쓸모없지는 않게, 가끔만)
  A('expPct', 'expPct', 'common', '경험치 획득 +{v}%', 3, 6, 0.04, 0, 3),
  A('goldOnKill', 'goldOnKill', 'common', '처치 시 골드 +{v}', 1, 2, 0.1, 0, 3),
  // ── 레어 이상 ──
  // 타격 시 회복은 반지·목걸이만 (유저 결정 12-30: 무기에서 빼고 장신구를 귀하게)
  { ...A('lifeSteal', 'lifeSteal', 'rare', '타격 시 초당 체력 {v}% 회복', 2, 4, 0.03, 1, RECOVER_WEIGHT), slots: RECOVER_SLOTS, steps: HIT_STEPS },
  { ...A('manaSteal', 'manaSteal', 'rare', '타격 시 초당 마나 {v}% 회복', 1, 3, 0.03, 1, RECOVER_WEIGHT), slots: RECOVER_SLOTS, steps: HIT_STEPS },
  // 예전 근접 무기 전용 흡수: 이제 안 나옴. 가지고 있던 것은 불러올 때 다른 옵션으로 (core/save.ts)
  { ...A('mLifeSteal', 'lifeSteal', 'common', '타격 시 초당 체력 {v}% 회복', 3, 5, 0.04, 1, 0), slots: ['weapon'], legacy: true },
  { ...A('crushing', 'crushing', 'rare', '강타 확률 +{v}%', 3.1, 5.14, 0, 0, 7), slots: HIT_SLOTS, noValueMul: true },
  { ...A('dmgPct', 'dmgPct', 'rare', '피해 +{v}%', 6.1, 8.55, 0, 0, 8), slots: HIT_SLOTS, noValueMul: true },
  A('magicFind', 'magicFind', 'rare', '상위 등급 확률 +{v}%', 5, 15, 0.2, 0, 5),
  // ── 유니크 이상 전용 ──
  // 직업 스킬 전부 +1 은 세트 효과로만 (유저 결정: 유니크에 붙으면 너무 셈). 예전 아이템에 붙은 건 그대로 효과
  { ...A('classSkills', 'classSkills', 'unique', '+{v} 광전사 스킬', 1, 1.4, 0, 0, 3), cls: 'berserker', legacy: true },
  { ...A('classSkillsPaladin', 'classSkills', 'unique', '+{v} 수호기사 스킬', 1, 1.4, 0, 0, 3), cls: 'paladin', legacy: true },
  { ...A('classSkillsMage', 'classSkills', 'unique', '+{v} 마법사 스킬', 1, 1.4, 0, 0, 3), cls: 'mage', legacy: true },
  { ...A('classSkillsArcher', 'classSkills', 'unique', '+{v} 궁수 스킬', 1, 1.4, 0, 0, 3), cls: 'archer', legacy: true },
  { ...A('classSkillsNecro', 'classSkills', 'unique', '+{v} 강령술사 스킬', 1, 1.4, 0, 0, 3), cls: 'necromancer', legacy: true },
  A('skillLevel', 'skillLevel', 'unique', '+{v} {s}', 1, 2.4, 0, 0, 16),
  { ...A('wwRadius', 'skillMod', 'unique', '회전베기 범위 +{v}%', 10, 20, 0, 0, 3), skill: 'whirlwind', param: 'radius' },
  { ...A('wwSpeed', 'skillMod', 'unique', '회전베기 타격 속도 +{v}%', 10, 20, 0, 0, 3), skill: 'whirlwind', param: 'tickRate' },
  { ...A('smashSplash', 'skillMod', 'unique', '내려찍기 충격 범위 +{v}%', 15, 30, 0, 0, 3), skill: 'smash', param: 'splashRadius' },
  { ...A('quakeCount', 'skillMod', 'unique', '지진 여진 +{v}번 (피해 30%)', 1, 1, 0, 0, 3), skill: 'earthquake', param: 'aftershock' },
  // 아래 vLeapRadius(20~35)와 똑같은 옵션이 두 번 있어서 새로는 안 붙음 (12-31)
  { ...A('slamRadius', 'skillMod', 'unique', '도약 강타 범위 +{v}%', 10, 25, 0, 0, 3), skill: 'leapSlam', param: 'radius', cap: 60, legacy: true },
  { ...A('multiArrows', 'skillMod', 'unique', '멀티샷 화살 +{v}', 1, 1, 0, 0, 3), skill: 'multishot', param: 'count', cap: 2 },
  { ...A('chainBounce', 'skillMod', 'unique', '체인 라이트닝 튕김 +{v}', 1, 1.4, 0, 0, 3), skill: 'chainLightning', param: 'bounces', cap: 2 },
  { ...A('meteorRadius', 'skillMod', 'unique', '메테오 폭발 범위 +{v}%', 15, 30, 0, 0, 3), skill: 'meteor', param: 'radius' },
  { ...A('blizzRadius', 'skillMod', 'unique', '블리자드 범위 +{v}%', 15, 30, 0, 0, 3), skill: 'blizzard', param: 'radius' },
  { ...A('fireballRadius', 'skillMod', 'unique', '파이어볼 폭발 범위 +{v}%', 15, 30, 0, 0, 3), skill: 'fireball', param: 'explodeRadius' },
  { ...A('hammerCount', 'skillMod', 'unique', '심판의 망치 +{v}개', 1, 1.4, 0, 0, 3), skill: 'judgmentHammer', param: 'count', cap: 2 },
  { ...A('holyFireRadius', 'skillMod', 'unique', '신성 화염 오라 범위 +{v}%', 15, 30, 0, 0, 3), skill: 'holyFireAura', param: 'radius' },
  { ...A('arrowRainRadius', 'skillMod', 'unique', '화살비 범위 +{v}%', 15, 30, 0, 0, 3), skill: 'arrowRain', param: 'radius' },
  { ...A('boltCount', 'skillMod', 'unique', '파이어볼트 +{v}발', 1, 1.4, 0, 0, 3), skill: 'fireBolt', param: 'count', cap: 2 },
  ...VARIANTS,
  ...JEWEL_AFFIXES,
];

/**
 * 스킬 개수 옵션 (유저 결정 2026-12-22): 단계 없이 고정, 한 부위 = 절반 · 두 부위 = 최대.
 * 원래 1개인 스킬(메테오 +200%)과 여러 발 나가는 스킬(멀티샷 +18%)의 차이를 줄임 → 최대일 때 대략 +35~65% (메테오는 추가 운석 피해 50%)
 */
export const FIXED_COUNT_AFFIXES: Record<string, { each: number; cap: number }> = {
  vMeteorMore: { each: 1, cap: 2 },
  boltCount: { each: 1, cap: 2 },
  hammerCount: { each: 1, cap: 2 },
  vWrathMore: { each: 1, cap: 2 },
  quakeCount: { each: 1, cap: 2 }, // 폭발 수(+3/+6) → 여진 (유저 12-24: 지진을 바로 앞에만). 가진 아이템도 같이 바뀜
  vQuakeMore: { each: 1, cap: 2 }, // 지진 개수 옵션이 두 종류였음 → 새로 붙는 건 quakeCount 하나만
  vChargedMore: { each: 3, cap: 6 },
  vStormMore: { each: 6, cap: 12 }, // 벼락 수를 0.6배로 줄일 때 같이 (12-25, 피해 비율은 그대로)
  multiArrows: { each: 2, cap: 4 },
  chainBounce: { each: 2, cap: 4 },
  vDoubleHits: { each: 1, cap: 2 },
  vTrapMore: { each: 1, cap: 2 },
  vSkelMore: { each: 2, cap: 4 }, // 피해가 해골·마법사·골렘으로 나뉘어서 +1은 티가 안 남 (유저 결정)
  vGolemMore: { each: 1, cap: 1 }, // 골렘은 하나만 껴도 2마리로 끝 (몸빵 두 배)
  vMageMore: { each: 1, cap: 2 },
  vCorpseMore: { each: 1, cap: 2 },
};
for (const d of AFFIXES) {
  const f = FIXED_COUNT_AFFIXES[d.id];
  if (!f) continue;
  d.fixed = f.each;
  d.cap = f.cap;
  if (d.id === 'vQuakeMore') d.legacy = true;
}

/** 직업 전용 옵션(직업 스킬·스킬 강화·스킬 레벨)이 붙을 때, 이 확률로 줍는 캐릭터 직업 것으로 바꾼다.
 *  나머지는 4직업 무작위라 전체로는 약 50%가 내 직업 (유저 결정: 조금만 올림, 거래 고려) */
export const CLASS_AFFIX_FAVOR = 0.33;

/**
 * 아이템 레벨에 따른 옵션 세기 (유저 결정: 5레벨·50레벨 아이템 옵션이 같으면 초반이 너무 쉬움)
 * 옵션 값 = 기본 무작위값 × (floor + (1-floor) × min(1, 아이템레벨/fullAt)) + 레벨당 증가 × 아이템레벨
 * → 레벨당 증가가 있는 옵션(숫자 공격력·방어·체력·저항…)에 적용.
 * 레벨당 증가가 없는 옵션(스탯·공격력 %·피해 %·공격 속도·강타…)은 mild 로 조금만 (유저 12-30: 저렙템이랑 고렙템 차이가 너무 적다)
 *   → 유니크 최고가 1레벨 5, 10레벨 8, 20레벨 11, 30레벨 14, 40레벨 17, 50레벨 20 (유저 결정 2027-01-02: 1레벨 유니크 12 = 50레벨 레어 12 라서 차이가 안 보였음).
 *   장신구는 언제나 50레벨 것처럼 (위 JEWEL_OPTION). 스킬 레벨·스킬 강화 옵션은 레벨과 상관없이 그대로 (core/affixLevel.ts)
 */
export const AFFIX_LEVEL_SCALE = { floor: 0.25, fullAt: 45, mild: { floor: 0.25, fullAt: 50 } };
/** 2027-01-02 전에는 mild 가 0.6부터였다: 가지고 있던 낮은 레벨 장비의 옵션은 깎지 않는다 (core/saveCheck.ts) */
export const OLD_MILD_FLOOR = 0.6;
/** 줄이기 전 물약 회복량 (저장 버전 19까지) */
export const OLD_POTION_V19 = { min: 10, max: 25, mul: 1.5 };

/** 무작위 부위 드랍 비중 (유저 결정: 반지·목걸이가 너무 자주 나옴) */
export const SLOT_DROP_WEIGHTS = { weapon: 14, offhand: 8, helm: 10, armor: 10, pants: 10, gloves: 10, belt: 4, boots: 10, amulet: 3, ring: 4 } as Record<string, number>;

/** 줄이기 전 고정 방어·체력 (저장 버전 3까지) — 가지고 있던 아이템을 새 수치로 바꿀 때만 씀 */
export const OLD_FLAT_V3: Record<string, { min: number; max: number; perLevel: number }> = { defFlat: { min: 3, max: 8, perLevel: 0.8 }, hpFlat: { min: 6, max: 12, perLevel: 1.2 } };

/** 줄이기 전 공격 옵션 범위 (저장 버전 7까지, mul = 그때 곱하던 배율) — 가지고 있던 아이템을 새 범위로 바꿀 때만 씀 */
export type OldRange = { min: number; max: number; perLevel: number; mul: number };
export const OLD_ATTACK_V7: Record<string, OldRange> = {
  atkFlat: { min: 1, max: 3, perLevel: 0.15, mul: 1.5 },
  magFlat: { min: 1, max: 3, perLevel: 0.15, mul: 1.5 },
  atkPct: { min: 5, max: 10, perLevel: 0.2, mul: 1 },
  magPct: { min: 5, max: 10, perLevel: 0.2, mul: 1 },
  dmgPct: { min: 5, max: 12, perLevel: 0.2, mul: 1 },
  atkSpd: { min: 4, max: 9, perLevel: 0.08, mul: 1.5 },
  crushing: { min: 3, max: 6, perLevel: 0.05, mul: 1.5 },
};
/** 줄이기 전 스탯 옵션 범위 (저장 버전 8까지) */
const OLD_STAT: OldRange = { min: 2, max: 5, perLevel: 0.15, mul: 1.5 };
export const OLD_STATS_V8: Record<string, OldRange> = { str: OLD_STAT, dex: OLD_STAT, int: OLD_STAT, vit: OLD_STAT };
/** 하루 동안 너무 작았던 범위 (저장 버전 9: 공격 옵션은 8부터, 스탯은 9부터) */
const LOW: OldRange = { min: 3, max: 6.4, perLevel: 0, mul: 1 };
const LOW_FLAT: OldRange = { min: 1, max: 2.1, perLevel: 0.06, mul: 1 };
export const LOW_ATTACK_V9: Record<string, OldRange> = {
  atkFlat: LOW_FLAT, magFlat: LOW_FLAT, atkPct: LOW, magPct: LOW, dmgPct: LOW,
  atkSpd: { min: 2.4, max: 5.1, perLevel: 0, mul: 1 },
  crushing: { min: 1.6, max: 3.4, perLevel: 0, mul: 1 },
};
export const LOW_STATS_V9: Record<string, OldRange> = { str: LOW, dex: LOW, int: LOW, vit: LOW };
/** 규칙을 새로 정하기 전 범위 (저장 버전 10~11). 레벨당 증가가 없는 옵션은 레벨과 상관없이 같은 값이었음 */
const PCT_V11: OldRange = { min: 5.5, max: 7.7, perLevel: 0, mul: 1 };
const FLAT_V11: OldRange = { min: 1.6, max: 3.4, perLevel: 0.06, mul: 1 };
const RES_V11: OldRange = { min: 5, max: 12, perLevel: 0.25, mul: 1.5 };
export const RANGES_V11: Record<string, OldRange> = {
  atkFlat: FLAT_V11, magFlat: FLAT_V11, atkPct: PCT_V11, magPct: PCT_V11, dmgPct: PCT_V11, str: PCT_V11, dex: PCT_V11, int: PCT_V11, vit: PCT_V11,
  atkSpd: { min: 4, max: 6, perLevel: 0, mul: 1 },
  crushing: { min: 2.6, max: 4.3, perLevel: 0, mul: 1 },
  defFlat: { min: 2, max: 5, perLevel: 0.25, mul: 1.5 },
  defPct: { min: 5, max: 12, perLevel: 0.2, mul: 1 },
  hpFlat: { min: 4, max: 9, perLevel: 0.65, mul: 1.5 },
  hpPct: { min: 3, max: 6, perLevel: 0.08, mul: 1 },
  resFire: RES_V11, resCold: RES_V11, resLight: RES_V11, resPoison: RES_V11,
  jAllRes: { min: 4, max: 9, perLevel: 0.08, mul: 1.5 },
  jLifeOnKill: { min: 4, max: 9, perLevel: 0.3, mul: 1.5 },
  potionCd: { min: 4, max: 8, perLevel: 0, mul: 1.5 },
  jPotion: { min: 10, max: 25, perLevel: 0, mul: 1.5 },
};

/** 옵션 수치 배율 (유저 결정, 장비 개편: 옵션 수가 줄어든 만큼 하나하나를 1.5배). 스킬 레벨·스킬 강화 옵션은 그대로 */
export const AFFIX_VALUE_MUL = 1.5;

/**
 * 스킬 레벨·직업 스킬 옵션 (유저 결정): Ⅰ단계 = +1, Ⅱ단계 = +2 가 끝. Ⅱ단계가 나올 확률
 * (유저 결정 2027-01-02: +2 는 최최최최종이라 드물게. 25% → 10%)
 */
export const SKILL_AFFIX_TIER2_CHANCE = 0.1;
export const SKILL_AFFIX_STATS: string[] = ['skillLevel', 'classSkills'];

/** 옵션 단계 */
export const AFFIX_TIERS = {
  max: 5,
  /** 단계가 1 오를 때마다 기본값 대비 +40% (Ⅲ = 1.8배) */
  perTierBonus: 0.4,
  /** 레어 옵션 단계 확률. Ⅲ 은 유니크만 (유저 결정 12-30) → 5% 였던 Ⅲ 은 Ⅱ 로. 확률은 다시 얘기하기로 함 */
  dropWeights: { 1: 70, 2: 30 } as Record<number, number>,
  /** 유니크 옵션 단계 확률 (유저 결정: Ⅲ·Ⅲ·Ⅲ 이 8000개 중 1개라 너무 힘듦 → 약 125개 중 1개) */
  // 12-30: 유니크에 Ⅰ 은 안 붙음 → 30% 였던 Ⅰ 은 Ⅱ 로. 확률은 다시 얘기하기로 함
  uniqueDropWeights: { 2: 80, 3: 20 } as Record<number, number>,
};

/** 옵션이 퍼센트(%)로 더해지는 스킬 강화 수치. 나머지(count 등)는 그대로 더함 */
export const PERCENT_SKILL_PARAMS = new Set(['radius', 'tickRate', 'splashRadius', 'explodeRadius']);
