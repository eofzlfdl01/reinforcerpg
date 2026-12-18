// 세트 아이템 (설계서 9장, 장비 개편): 옵션 2개 고정 (수치만 무작위) + 세트 효과 (3세트 / 5세트)

import type { StatKey } from './affixes';
import type { EquipSlot } from './items';

export interface SetBonus {
  stat: StatKey;
  value: number;
  text: string;
  /** 5세트 전용 "한 방" 효과 (툴팁에서 강조) */
  sig?: boolean;
}

/** 세트 효과 단계: 3부위 / 5부위 */
export const SET_TIERS = [3, 5] as const;
export type SetTier = (typeof SET_TIERS)[number];

export interface SetData {
  id: string;
  name: string;
  /** 부위·이름·고정 옵션 (세트 아이템은 옵션이 정해져 있고 수치만 무작위) */
  pieces: { slot: EquipSlot; name: string; affixes?: string[] }[];
  /** 5세트 효과는 3세트 효과를 대신한다 (3세트 효과가 이미 2배로 들어 있음) */
  bonuses: Record<SetTier, SetBonus[]>;
}

const B = (stat: StatKey, value: number, text: string, sig = false): SetBonus => ({ stat, value, text, ...(sig ? { sig } : {}) });

/**
 * 세트 효과 만들기 (유저 결정):
 * - 3세트: 공통 묶음(모든 스킬 +1, 최대 체력 +5%) + 세트 주제 능력치 (크게)
 * - 5세트: 3세트 효과 전부 2배 (모든 스킬 +2) + 세트마다 다른 확실히 센 효과 하나
 * theme 의 text 는 {v} = 값
 */
const COMMON: [StatKey, number, string][] = [['classSkills', 1, '모든 스킬 +{v}'], ['hpPct', 5, '최대 체력 +{v}%']];
function bonuses(theme: [StatKey, number, string][], sig: SetBonus): Record<SetTier, SetBonus[]> {
  const list = (mul: number) => [...COMMON, ...theme].map(([st, v, t]) => B(st, v * mul, t.replace('{v}', String(v * mul))));
  return { 3: list(1), 5: [...list(2), { ...sig, sig: true }] };
}

/**
 * 세트 (유저 결정): 세트마다 특징이 다르다 (대미지·방어·속도·마나·저항·생명·강타·탐험·소환).
 * 세트 부위는 투구·갑옷·바지·장갑·신발·반지 중 5개 (무기 제외: 무기 단계·강화가 중요한 공식에서 손해).
 * 5개를 다 입으면 남는 칸(목걸이·반지 하나·허리띠·무기·보조)에 유니크를 껴서 "유니크 여러 개 vs 세트" 고민이 되게.
 */
export const SETS: SetData[] = [
  {
    id: 'bloodlord', name: '피의 군주 (대미지)',
    pieces: [
      { slot: 'helm', name: '피의 군주의 투구', affixes: ['str', 'crushing'] },
      { slot: 'armor', name: '피의 군주의 갑주', affixes: ['str', 'dmgPct'] },
      { slot: 'pants', name: '피의 군주의 각반', affixes: ['hpPct', 'str'] },
      { slot: 'gloves', name: '피의 군주의 손아귀', affixes: ['atkPct', 'crushing'] },
      { slot: 'ring', name: '피의 군주의 반지', affixes: ['dmgPct', 'jLifeOnKill'] },
    ],
    bonuses: bonuses([['dmgPct', 25, '피해 +{v}%'], ['crushing', 5, '강타 확률 +{v}%']], B('healOnCrush', 2, '강타가 터지면 최대 체력 2% 회복')),
  },
  {
    id: 'knight', name: '버림받은 기사단 (방어)',
    pieces: [
      { slot: 'armor', name: '기사단의 녹슨 흉갑', affixes: ['defPct', 'vit'] },
      { slot: 'pants', name: '기사단의 강철 각반', affixes: ['defFlat', 'hpPct'] },
      { slot: 'gloves', name: '기사단의 건틀릿', affixes: ['defFlat', 'resFire'] },
      { slot: 'helm', name: '기사단의 투구', affixes: ['vit', 'hpRegen'] },
      { slot: 'boots', name: '기사단의 철장화', affixes: ['defFlat', 'resPoison'] },
    ],
    bonuses: bonuses([['defPct', 40, '방어력 +{v}%'], ['dmgReduce', 5, '받는 피해 -{v}%']], B('dmgReduce', 10, '받는 피해 10% 더 감소')),
  },
  {
    id: 'hunter', name: '사냥꾼의 유산 (속도)',
    pieces: [
      { slot: 'helm', name: '사냥꾼의 두건', affixes: ['dex', 'atkSpd'] },
      { slot: 'pants', name: '사냥꾼의 가죽 바지', affixes: ['dex', 'moveSpd'] },
      { slot: 'gloves', name: '사냥꾼의 손길', affixes: ['atkPct', 'atkSpd'] },
      { slot: 'boots', name: '사냥꾼의 발자국', affixes: ['moveSpd', 'dex'] },
      { slot: 'ring', name: '사냥꾼의 반지', affixes: ['hpPct', 'atkSpd'] },
    ],
    bonuses: bonuses([['atkSpd', 12, '공격 속도 +{v}%'], ['moveSpd', 8, '이동 속도 +{v}%']], B('dmgPct', 35, '피해 +35%')),
  },
  {
    id: 'plague', name: '역병 의사의 도구 (마나·마법)',
    pieces: [
      { slot: 'helm', name: '역병 의사의 부리 가면', affixes: ['magPct', 'int'] },
      { slot: 'armor', name: '역병 의사의 외투', affixes: ['mpFlat', 'int'] },
      { slot: 'pants', name: '역병 의사의 밀랍 바지', affixes: ['int', 'resPoison'] },
      { slot: 'gloves', name: '역병 의사의 장갑', affixes: ['magPct', 'int'] },
      { slot: 'ring', name: '역병 의사의 인장', affixes: ['mpPct', 'jMpRegen'] },
    ],
    bonuses: bonuses([['magPct', 20, '마법 피해 +{v}%'], ['mpRegen', 3, '마나 회복 +{v}/초']], B('manaCostCut', 25, '스킬 마나 소모 -25%')),
  },
  {
    id: 'storm', name: '폭풍의 사도 (원소 저항)',
    pieces: [
      { slot: 'helm', name: '폭풍 사도의 관', affixes: ['resLight', 'int'] },
      { slot: 'armor', name: '폭풍 사도의 로브', affixes: ['resFire', 'mpPct'] },
      { slot: 'pants', name: '폭풍 사도의 하의', affixes: ['resCold', 'resPoison'] },
      { slot: 'gloves', name: '폭풍 사도의 손', affixes: ['magPct', 'atkSpd'] },
      { slot: 'ring', name: '폭풍 사도의 고리', affixes: ['jAllRes', 'magFlat'] },
    ],
    bonuses: bonuses([['allRes', 15, '모든 저항 +{v}%'], ['moveSpd', 5, '이동 속도 +{v}%']], B('dmgPct', 35, '피해 +35%')),
  },
  {
    id: 'shroud', name: '망자의 수의 (생명)',
    pieces: [
      { slot: 'armor', name: '망자의 수의', affixes: ['hpPct', 'vit'] },
      { slot: 'pants', name: '망자의 염포', affixes: ['hpFlat', 'hpRegen'] },
      { slot: 'helm', name: '망자의 두건', affixes: ['hpFlat', 'vit'] },
      { slot: 'boots', name: '망자의 맨발', affixes: ['hpFlat', 'moveSpd'] },
      { slot: 'ring', name: '망자의 뼈 반지', affixes: ['hpPct', 'jLifeOnKill'] },
    ],
    bonuses: bonuses([['hpPct', 12, '최대 체력 +{v}%'], ['hpRegen', 3, '체력 회복 +{v}/초']], B('cheatDeath', 1, '죽을 피해를 한 번 버팀 (60초마다)')),
  },
  {
    id: 'bear', name: '광포한 곰 (강타)',
    pieces: [
      { slot: 'armor', name: '곰 가죽 갑옷', affixes: ['defPct', 'str'] },
      { slot: 'pants', name: '곰 가죽 바지', affixes: ['str', 'hpFlat'] },
      { slot: 'gloves', name: '곰 가죽 장갑', affixes: ['crushing', 'atkSpd'] },
      { slot: 'helm', name: '곰 머리 투구', affixes: ['str', 'crushing'] },
      { slot: 'boots', name: '곰 발 장화', affixes: ['str', 'crushing'] },
    ],
    bonuses: bonuses([['crushing', 8, '강타 확률 +{v}%'], ['defPct', 20, '방어력 +{v}%']], B('dmgPct', 40, '피해 +40%')),
  },
  {
    id: 'pilgrim', name: '순례자의 길 (탐험)',
    pieces: [
      { slot: 'boots', name: '순례자의 신발', affixes: ['moveSpd', 'magicFind'] },
      { slot: 'pants', name: '순례자의 낡은 바지', affixes: ['magicFind', 'vit'] },
      { slot: 'helm', name: '순례자의 두건', affixes: ['magicFind', 'goldFind'] },
      { slot: 'gloves', name: '순례자의 장갑', affixes: ['magicFind', 'hpFlat'] },
      { slot: 'ring', name: '순례자의 반지', affixes: ['magicFind', 'jPotion'] },
    ],
    bonuses: bonuses([['magicFind', 30, '상위 등급 확률 +{v}%'], ['goldFind', 30, '골드 +{v}%']], B('moveSpd', 20, '이동 속도 +20%')),
  },
  {
    id: 'bonelord', name: '뼈 군주의 의식 (소환)',
    pieces: [
      { slot: 'helm', name: '뼈 군주의 해골 관', affixes: ['int', 'hpPct'] },
      { slot: 'armor', name: '뼈 군주의 늑골 갑옷', affixes: ['vit', 'int'] },
      { slot: 'pants', name: '뼈 군주의 척추 각반', affixes: ['int', 'defPct'] },
      { slot: 'gloves', name: '뼈 군주의 손가락뼈', affixes: ['magPct', 'int'] },
      { slot: 'ring', name: '뼈 군주의 인장', affixes: ['jMpRegen', 'int'] },
    ],
    bonuses: bonuses([['magPct', 20, '마법·소환수 피해 +{v}%'], ['dmgReduce', 4, '받는 피해 -{v}%']], B('magPct', 30, '마법·소환수 피해 30% 더')),
  },
];

/** 세트 고정 옵션의 단계 (Ⅲ) */
export const SET_AFFIX_TIER = 3;

export function setById(id: string): SetData | undefined {
  return SETS.find((s) => s.id === id);
}

/** 입은 부위 수에 맞는 세트 효과 단계 (0 = 없음) */
export function setTierFor(worn: number): SetTier | 0 {
  return worn >= 5 ? 5 : worn >= 3 ? 3 : 0;
}
