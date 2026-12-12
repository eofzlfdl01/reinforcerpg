// 세트 아이템 (설계서 9장): 옵션은 랜덤, 세트 효과는 고정 (2셋 / 4셋 보너스)

import type { StatKey } from './affixes';
import type { EquipSlot } from './items';

export interface SetBonus {
  stat: StatKey;
  value: number;
  text: string;
}

export interface SetData {
  id: string;
  name: string;
  /** 부위·이름·고정 옵션 (세트 아이템은 옵션이 정해져 있고 수치만 무작위) */
  pieces: { slot: EquipSlot; name: string; affixes?: string[] }[];
  bonuses: Record<2 | 4, SetBonus[]>;
}

/**
 * 세트 (유저 결정): 세트마다 특징이 다르다 (대미지·방어·속도·마나·저항·생명·강타·탐험).
 * 고정 옵션은 Ⅲ단계로 붙고, 4세트에는 모든 스킬 +1 같은 강한 효과. "옵션이 별로인 유니크"보다 세트가 낫게.
 */
const B = (stat: StatKey, value: number, text: string): SetBonus => ({ stat, value, text });
export const SETS: SetData[] = [
  {
    id: 'bloodlord', name: '피의 군주 (대미지)',
    pieces: [
      { slot: 'weapon', name: '피의 군주의 처형도끼', affixes: ['atkPct', 'lifeSteal', 'crushing'] },
      { slot: 'armor', name: '피의 군주의 갑주', affixes: ['str', 'hpPct', 'dmgPct'] },
      { slot: 'ring', name: '피의 군주의 반지', affixes: ['dmgPct', 'str', 'jLifeOnKill'] },
      { slot: 'amulet', name: '피의 군주의 심장', affixes: ['dmgPct', 'hpFlat', 'crushing'] },
    ],
    bonuses: { 2: [B('dmgPct', 20, '피해 +20%')], 4: [B('classSkills', 1, '모든 스킬 +1'), B('crushing', 10, '강타 확률 +10%'), B('dmgPct', 20, '피해 +20%')] },
  },
  {
    id: 'knight', name: '버림받은 기사단 (방어)',
    pieces: [
      { slot: 'armor', name: '기사단의 녹슨 흉갑', affixes: ['defPct', 'vit', 'hpPct'] },
      { slot: 'offhand', name: '기사단의 깨진 방패', affixes: ['defFlat', 'resFire', 'resCold'] },
      { slot: 'helm', name: '기사단의 투구', affixes: ['vit', 'hpRegen', 'resLight'] },
      { slot: 'boots', name: '기사단의 철장화', affixes: ['defFlat', 'moveSpd', 'resPoison'] },
    ],
    bonuses: { 2: [B('defPct', 50, '방어력 +50%'), B('dmgReduce', 6, '받는 피해 -6%')], 4: [B('classSkills', 1, '모든 스킬 +1'), B('dmgReduce', 10, '받는 피해 -10%'), B('dmgPct', 15, '피해 +15%')] },
  },
  {
    id: 'hunter', name: '사냥꾼의 유산 (속도)',
    pieces: [
      { slot: 'helm', name: '사냥꾼의 두건', affixes: ['dex', 'atkSpd', 'hpFlat'] },
      { slot: 'gloves', name: '사냥꾼의 손길', affixes: ['atkPct', 'atkSpd', 'dex'] },
      { slot: 'boots', name: '사냥꾼의 발자국', affixes: ['moveSpd', 'dex', 'resCold'] },
      { slot: 'belt', name: '사냥꾼의 가죽끈', affixes: ['hpPct', 'atkSpd', 'resFire'] },
    ],
    bonuses: { 2: [B('atkSpd', 15, '공격 속도 +15%'), B('moveSpd', 12, '이동 속도 +12%')], 4: [B('classSkills', 1, '모든 스킬 +1'), B('atkSpd', 20, '공격 속도 +20%'), B('dmgPct', 15, '피해 +15%')] },
  },
  {
    id: 'plague', name: '역병 의사의 도구 (마나·마법)',
    pieces: [
      { slot: 'gloves', name: '역병 의사의 장갑', affixes: ['magPct', 'int', 'resPoison'] },
      { slot: 'amulet', name: '역병 의사의 부리 가면 펜던트', affixes: ['magFlat', 'int', 'jAllRes'] },
      { slot: 'ring', name: '역병 의사의 인장', affixes: ['mpPct', 'jMpRegen', 'jManaOnKill'] },
      { slot: 'belt', name: '역병 의사의 약초 허리띠', affixes: ['mpFlat', 'hpRegen', 'int'] },
    ],
    bonuses: { 2: [B('mpRegen', 3, '마나 회복 +3/초'), B('allRes', 15, '모든 저항 +15%')], 4: [B('classSkills', 1, '모든 스킬 +1'), B('magPct', 30, '마법 피해 +30%'), B('mpPct', 25, '최대 마나 +25%')] },
  },
  {
    id: 'storm', name: '폭풍의 사도 (원소 저항)',
    pieces: [
      { slot: 'helm', name: '폭풍 사도의 관', affixes: ['resLight', 'resCold', 'int'] },
      { slot: 'armor', name: '폭풍 사도의 로브', affixes: ['resFire', 'resPoison', 'mpPct'] },
      { slot: 'gloves', name: '폭풍 사도의 손', affixes: ['magPct', 'resLight', 'atkSpd'] },
      { slot: 'ring', name: '폭풍 사도의 고리', affixes: ['jAllRes', 'jMpRegen', 'magFlat'] },
    ],
    bonuses: { 2: [B('allRes', 25, '모든 저항 +25%')], 4: [B('classSkills', 1, '모든 스킬 +1'), B('dmgPct', 20, '피해 +20%'), B('moveSpd', 10, '이동 속도 +10%')] },
  },
  {
    id: 'shroud', name: '망자의 수의 (생명)',
    pieces: [
      { slot: 'armor', name: '망자의 수의', affixes: ['hpPct', 'vit', 'hpRegen'] },
      { slot: 'belt', name: '망자의 매듭', affixes: ['hpFlat', 'vit', 'resPoison'] },
      { slot: 'boots', name: '망자의 맨발', affixes: ['hpFlat', 'moveSpd', 'resCold'] },
      { slot: 'amulet', name: '망자의 뼈 목걸이', affixes: ['hpPct', 'jDmgReduce', 'lifeSteal'] },
    ],
    bonuses: { 2: [B('hpPct', 20, '최대 체력 +20%')], 4: [B('classSkills', 1, '모든 스킬 +1'), B('lifeOnKill', 30, '처치 시 체력 +30'), B('dmgReduce', 8, '받는 피해 -8%')] },
  },
  {
    id: 'bear', name: '광포한 곰 (강타)',
    pieces: [
      { slot: 'weapon', name: '곰 발톱 망치', affixes: ['atkPct', 'crushing', 'str'] },
      { slot: 'gloves', name: '곰 가죽 장갑', affixes: ['crushing', 'atkSpd', 'str'] },
      { slot: 'helm', name: '곰 머리 투구', affixes: ['str', 'hpPct', 'crushing'] },
      { slot: 'offhand', name: '곰 가죽 방패', affixes: ['defPct', 'str', 'hpFlat'] },
    ],
    bonuses: { 2: [B('crushing', 10, '강타 확률 +10%')], 4: [B('classSkills', 1, '모든 스킬 +1'), B('dmgPct', 25, '피해 +25%'), B('atkSpd', 10, '공격 속도 +10%')] },
  },
  {
    id: 'pilgrim', name: '순례자의 길 (탐험)',
    pieces: [
      { slot: 'boots', name: '순례자의 신발', affixes: ['moveSpd', 'magicFind', 'vit'] },
      { slot: 'belt', name: '순례자의 허리띠', affixes: ['goldFind', 'magicFind', 'hpFlat'] },
      { slot: 'ring', name: '순례자의 반지', affixes: ['magicFind', 'jPotion', 'jMpRegen'] },
      { slot: 'amulet', name: '순례자의 성표', affixes: ['magicFind', 'jAllRes', 'goldFind'] },
    ],
    bonuses: { 2: [B('magicFind', 40, '상위 등급 확률 +40%')], 4: [B('classSkills', 1, '모든 스킬 +1'), B('goldFind', 60, '골드 +60%'), B('moveSpd', 15, '이동 속도 +15%')] },
  },
];

/** 세트 고정 옵션의 단계 (Ⅲ) */
export const SET_AFFIX_TIER = 3;

export function setById(id: string): SetData | undefined {
  return SETS.find((s) => s.id === id);
}
