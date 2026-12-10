// 아이템 추가 옵션 풀 (설계서 9장 옵션)
// 값 = (min~max 무작위 + perLevel × 아이템 레벨) × 단계 배율
// 단계 배율: I=1, II=1.25, III=1.5, IV=1.75, V=2 (재련으로 단계가 오른다)

import type { SkillId } from './skills';

export type AffixPool = 'common' | 'rare' | 'unique';

/** 옵션이 올려주는 능력치 */
export type StatKey =
  | 'atkFlat' | 'atkPct' | 'magFlat' | 'magPct'
  | 'defFlat' | 'defPct' | 'hpFlat' | 'hpPct' | 'mpFlat' | 'mpPct'
  | 'hpRegen' | 'mpRegen' | 'moveSpd' | 'atkSpd'
  | 'resFire' | 'resCold' | 'resLight' | 'resPoison'
  | 'str' | 'dex' | 'int' | 'vit' | 'goldFind'
  | 'lifeSteal' | 'manaSteal' | 'crushing' | 'dmgPct' | 'magicFind'
  | 'classSkills' | 'skillLevel' | 'skillMod';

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
}

const A = (
  id: string, stat: StatKey, pool: AffixPool, text: string,
  min: number, max: number, perLevel: number, decimals = 0, weight = 10,
): AffixDef => ({ id, stat, pool, text, min, max, perLevel, decimals, weight });

export const AFFIXES: AffixDef[] = [
  // ── 공통 ──
  A('atkFlat', 'atkFlat', 'common', '공격력 +{v}', 1, 3, 0.35),
  A('atkPct', 'atkPct', 'common', '공격력 +{v}%', 5, 10, 0.2),
  A('magFlat', 'magFlat', 'common', '마법공격력 +{v}', 1, 3, 0.35, 0, 6),
  A('magPct', 'magPct', 'common', '마법공격력 +{v}%', 5, 10, 0.2, 0, 6),
  A('defFlat', 'defFlat', 'common', '방어력 +{v}', 3, 8, 0.8),
  A('defPct', 'defPct', 'common', '방어력 +{v}%', 5, 12, 0.2),
  A('hpFlat', 'hpFlat', 'common', '체력 +{v}', 6, 12, 1.2),
  A('hpPct', 'hpPct', 'common', '체력 +{v}%', 3, 6, 0.08),
  A('mpFlat', 'mpFlat', 'common', '마나 +{v}', 5, 10, 0.8),
  A('mpPct', 'mpPct', 'common', '마나 +{v}%', 3, 6, 0.08),
  A('hpRegen', 'hpRegen', 'common', '초당 체력 회복 +{v}', 0.4, 1.0, 0.05, 1),
  A('mpRegen', 'mpRegen', 'common', '초당 마나 회복 +{v}', 0.3, 0.7, 0.03, 1),
  A('moveSpd', 'moveSpd', 'common', '이동 속도 +{v}%', 3, 7, 0.05, 0, 6),
  A('atkSpd', 'atkSpd', 'common', '공격 속도 +{v}%', 4, 9, 0.08, 0, 7),
  A('resFire', 'resFire', 'common', '화염 저항 +{v}%', 5, 12, 0.25, 0, 5),
  A('resCold', 'resCold', 'common', '냉기 저항 +{v}%', 5, 12, 0.25, 0, 5),
  A('resLight', 'resLight', 'common', '번개 저항 +{v}%', 5, 12, 0.25, 0, 5),
  A('resPoison', 'resPoison', 'common', '독 저항 +{v}%', 5, 12, 0.25, 0, 5),
  A('str', 'str', 'common', '힘 +{v}', 2, 5, 0.15),
  A('dex', 'dex', 'common', '민첩 +{v}', 2, 5, 0.15),
  A('int', 'int', 'common', '지능 +{v}', 2, 5, 0.15),
  A('vit', 'vit', 'common', '활력 +{v}', 2, 5, 0.15),
  A('goldFind', 'goldFind', 'common', '골드 획득량 +{v}%', 10, 25, 0.3, 0, 6),
  // ── 레어 이상 ──
  A('lifeSteal', 'lifeSteal', 'rare', '피해의 {v}% 체력 흡수', 2, 4, 0.03, 0, 6),
  A('manaSteal', 'manaSteal', 'rare', '피해의 {v}% 마나 흡수', 1, 3, 0.03, 0, 6),
  A('crushing', 'crushing', 'rare', '강타 확률 +{v}%', 3, 6, 0.05, 0, 7),
  A('dmgPct', 'dmgPct', 'rare', '피해 +{v}%', 5, 12, 0.2, 0, 8),
  A('magicFind', 'magicFind', 'rare', '아이템 발견 확률 +{v}%', 5, 15, 0.2, 0, 5),
  // ── 유니크 이상 전용 ──
  A('classSkills', 'classSkills', 'unique', '+{v} 광전사 스킬', 1, 1.4, 0, 0, 6),
  A('skillLevel', 'skillLevel', 'unique', '+{v} {s}', 1, 2.4, 0, 0, 8),
  { ...A('wwRadius', 'skillMod', 'unique', '회전베기 범위 +{v}%', 10, 20, 0, 0, 3), skill: 'whirlwind', param: 'radius' },
  { ...A('wwSpeed', 'skillMod', 'unique', '회전베기 타격 속도 +{v}%', 10, 20, 0, 0, 3), skill: 'whirlwind', param: 'tickRate' },
  { ...A('smashSplash', 'skillMod', 'unique', '내려찍기 충격 범위 +{v}%', 15, 30, 0, 0, 3), skill: 'smash', param: 'splashRadius' },
  { ...A('quakeCount', 'skillMod', 'unique', '지진 폭발 수 +{v}', 1, 2.4, 0, 0, 3), skill: 'earthquake', param: 'count' },
  { ...A('slamRadius', 'skillMod', 'unique', '도약 강타 범위 +{v}%', 10, 25, 0, 0, 3), skill: 'leapSlam', param: 'radius' },
];

/** 옵션 단계 */
export const AFFIX_TIERS = {
  max: 5,
  /** 단계가 1 오를 때마다 기본값 대비 +25% */
  perTierBonus: 0.25,
  /** 드랍 시 단계 확률 (대부분 I~II, 드물게 III) */
  dropWeights: { 1: 70, 2: 25, 3: 5 } as Record<number, number>,
  names: ['', 'Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ'],
};

/** 옵션이 퍼센트(%)로 더해지는 스킬 강화 수치. 나머지(count 등)는 그대로 더함 */
export const PERCENT_SKILL_PARAMS = new Set(['radius', 'tickRate', 'splashRadius']);
