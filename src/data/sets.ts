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
 * 세트 (유저 결정): 세트마다 특징이 다르다 (대미지·방어·속도·마나·저항·생명·강타·탐험·소환).
 * 세트 부위는 투구·갑옷·장갑·신발·반지만 (유저 결정: 무기가 세트면 무기 단계·강화가 중요한 공식에서 손해).
 * 고정 옵션은 Ⅲ단계로 붙고, 세트 효과를 크게 (유저 결정: 옵션은 레어와 비슷해도 세트 효과가 강해서 좋은 유니크와 고민되게). 4세트 = 모든 스킬 +2.
 */
const B = (stat: StatKey, value: number, text: string): SetBonus => ({ stat, value, text });
export const SETS: SetData[] = [
  {
    id: 'bloodlord', name: '피의 군주 (대미지)',
    pieces: [
      { slot: 'helm', name: '피의 군주의 투구', affixes: ['str', 'hpPct', 'crushing'] },
      { slot: 'armor', name: '피의 군주의 갑주', affixes: ['str', 'hpPct', 'dmgPct'] },
      { slot: 'gloves', name: '피의 군주의 손아귀', affixes: ['atkPct', 'crushing', 'atkSpd'] },
      { slot: 'ring', name: '피의 군주의 반지', affixes: ['dmgPct', 'str', 'jLifeOnKill'] },
    ],
    bonuses: { 2: [B('dmgPct', 35, '피해 +35%')], 4: [B('classSkills', 2, '모든 스킬 +2'), B('crushing', 15, '강타 확률 +15%'), B('dmgPct', 40, '피해 +40%'), B('lifeSteal', 4, '피해의 4% 체력 흡수')] },
  },
  {
    id: 'knight', name: '버림받은 기사단 (방어)',
    pieces: [
      { slot: 'armor', name: '기사단의 녹슨 흉갑', affixes: ['defPct', 'vit', 'hpPct'] },
      { slot: 'gloves', name: '기사단의 건틀릿', affixes: ['defFlat', 'resFire', 'resCold'] },
      { slot: 'helm', name: '기사단의 투구', affixes: ['vit', 'hpRegen', 'resLight'] },
      { slot: 'boots', name: '기사단의 철장화', affixes: ['defFlat', 'moveSpd', 'resPoison'] },
    ],
    bonuses: { 2: [B('defPct', 80, '방어력 +80%'), B('dmgReduce', 10, '받는 피해 -10%')], 4: [B('classSkills', 2, '모든 스킬 +2'), B('dmgReduce', 15, '받는 피해 -15%'), B('dmgPct', 30, '피해 +30%'), B('hpPct', 20, '최대 체력 +20%')] },
  },
  {
    id: 'hunter', name: '사냥꾼의 유산 (속도)',
    pieces: [
      { slot: 'helm', name: '사냥꾼의 두건', affixes: ['dex', 'atkSpd', 'hpFlat'] },
      { slot: 'gloves', name: '사냥꾼의 손길', affixes: ['atkPct', 'atkSpd', 'dex'] },
      { slot: 'boots', name: '사냥꾼의 발자국', affixes: ['moveSpd', 'dex', 'resCold'] },
      { slot: 'ring', name: '사냥꾼의 반지', affixes: ['hpPct', 'atkSpd', 'resFire'] },
    ],
    bonuses: { 2: [B('atkSpd', 20, '공격 속도 +20%'), B('moveSpd', 15, '이동 속도 +15%')], 4: [B('classSkills', 2, '모든 스킬 +2'), B('atkSpd', 25, '공격 속도 +25%'), B('dmgPct', 35, '피해 +35%')] },
  },
  {
    id: 'plague', name: '역병 의사의 도구 (마나·마법)',
    pieces: [
      { slot: 'helm', name: '역병 의사의 부리 가면', affixes: ['magPct', 'int', 'resPoison'] },
      { slot: 'armor', name: '역병 의사의 외투', affixes: ['mpFlat', 'hpRegen', 'int'] },
      { slot: 'gloves', name: '역병 의사의 장갑', affixes: ['magPct', 'int', 'resPoison'] },
      { slot: 'ring', name: '역병 의사의 인장', affixes: ['mpPct', 'jMpRegen', 'jManaOnKill'] },
    ],
    bonuses: { 2: [B('mpRegen', 5, '마나 회복 +5/초'), B('allRes', 25, '모든 저항 +25%')], 4: [B('classSkills', 2, '모든 스킬 +2'), B('magPct', 50, '마법 피해 +50%'), B('mpPct', 30, '최대 마나 +30%')] },
  },
  {
    id: 'storm', name: '폭풍의 사도 (원소 저항)',
    pieces: [
      { slot: 'helm', name: '폭풍 사도의 관', affixes: ['resLight', 'resCold', 'int'] },
      { slot: 'armor', name: '폭풍 사도의 로브', affixes: ['resFire', 'resPoison', 'mpPct'] },
      { slot: 'gloves', name: '폭풍 사도의 손', affixes: ['magPct', 'resLight', 'atkSpd'] },
      { slot: 'ring', name: '폭풍 사도의 고리', affixes: ['jAllRes', 'jMpRegen', 'magFlat'] },
    ],
    bonuses: { 2: [B('allRes', 35, '모든 저항 +35%')], 4: [B('classSkills', 2, '모든 스킬 +2'), B('dmgPct', 35, '피해 +35%'), B('moveSpd', 15, '이동 속도 +15%')] },
  },
  {
    id: 'shroud', name: '망자의 수의 (생명)',
    pieces: [
      { slot: 'armor', name: '망자의 수의', affixes: ['hpPct', 'vit', 'hpRegen'] },
      { slot: 'helm', name: '망자의 두건', affixes: ['hpFlat', 'vit', 'resPoison'] },
      { slot: 'boots', name: '망자의 맨발', affixes: ['hpFlat', 'moveSpd', 'resCold'] },
      { slot: 'ring', name: '망자의 뼈 반지', affixes: ['hpPct', 'jLifeOnKill', 'vit'] },
    ],
    bonuses: { 2: [B('hpPct', 30, '최대 체력 +30%')], 4: [B('classSkills', 2, '모든 스킬 +2'), B('lifeOnKill', 50, '처치 시 체력 +50'), B('dmgReduce', 12, '받는 피해 -12%'), B('lifeSteal', 4, '피해의 4% 체력 흡수')] },
  },
  {
    id: 'bear', name: '광포한 곰 (강타)',
    pieces: [
      { slot: 'armor', name: '곰 가죽 갑옷', affixes: ['defPct', 'str', 'hpFlat'] },
      { slot: 'gloves', name: '곰 가죽 장갑', affixes: ['crushing', 'atkSpd', 'str'] },
      { slot: 'helm', name: '곰 머리 투구', affixes: ['str', 'hpPct', 'crushing'] },
      { slot: 'boots', name: '곰 발 장화', affixes: ['str', 'moveSpd', 'crushing'] },
    ],
    bonuses: { 2: [B('crushing', 15, '강타 확률 +15%')], 4: [B('classSkills', 2, '모든 스킬 +2'), B('dmgPct', 40, '피해 +40%'), B('atkSpd', 15, '공격 속도 +15%')] },
  },
  {
    id: 'pilgrim', name: '순례자의 길 (탐험)',
    pieces: [
      { slot: 'boots', name: '순례자의 신발', affixes: ['moveSpd', 'magicFind', 'vit'] },
      { slot: 'helm', name: '순례자의 두건', affixes: ['magicFind', 'goldFind', 'vit'] },
      { slot: 'gloves', name: '순례자의 장갑', affixes: ['magicFind', 'hpFlat', 'resCold'] },
      { slot: 'ring', name: '순례자의 반지', affixes: ['magicFind', 'jPotion', 'jMpRegen'] },
    ],
    bonuses: { 2: [B('magicFind', 60, '상위 등급 확률 +60%')], 4: [B('classSkills', 2, '모든 스킬 +2'), B('goldFind', 80, '골드 +80%'), B('moveSpd', 20, '이동 속도 +20%')] },
  },
  {
    id: 'bonelord', name: '뼈 군주의 의식 (소환)',
    pieces: [
      { slot: 'helm', name: '뼈 군주의 해골 관', affixes: ['int', 'hpPct', 'resCold'] },
      { slot: 'armor', name: '뼈 군주의 늑골 갑옷', affixes: ['vit', 'defPct', 'int'] },
      { slot: 'gloves', name: '뼈 군주의 손가락뼈', affixes: ['magPct', 'int', 'atkSpd'] },
      { slot: 'ring', name: '뼈 군주의 인장', affixes: ['jMpRegen', 'int', 'jManaOnKill'] },
    ],
    bonuses: { 2: [B('magPct', 35, '마법·소환수 피해 +35%'), B('dmgReduce', 8, '받는 피해 -8%')], 4: [B('classSkills', 2, '모든 스킬 +2'), B('magPct', 40, '마법·소환수 피해 +40%'), B('hpPct', 20, '최대 체력 +20%')] },
  },
];

/** 세트 고정 옵션의 단계 (Ⅲ) */
export const SET_AFFIX_TIER = 3;

export function setById(id: string): SetData | undefined {
  return SETS.find((s) => s.id === id);
}
