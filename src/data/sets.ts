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

export const SETS: SetData[] = [
  {
    id: 'hunter',
    name: '사냥꾼의 유산',
    pieces: [
      { slot: 'helm', name: '사냥꾼의 두건', affixes: ['dex', 'atkSpd', 'hpFlat'] },
      { slot: 'gloves', name: '사냥꾼의 손길', affixes: ['atkPct', 'crushing', 'dex'] },
      { slot: 'boots', name: '사냥꾼의 발자국', affixes: ['moveSpd', 'dex', 'resCold'] },
      { slot: 'belt', name: '사냥꾼의 가죽끈', affixes: ['hpPct', 'atkSpd', 'resFire'] },
    ],
    bonuses: {
      2: [{ stat: 'atkSpd', value: 10, text: '공격 속도 +10%' }, { stat: 'moveSpd', value: 8, text: '이동 속도 +8%' }],
      4: [{ stat: 'crushing', value: 8, text: '강타 확률 +8%' }, { stat: 'dmgPct', value: 15, text: '피해 +15%' }],
    },
  },
  {
    id: 'knight',
    name: '버림받은 기사단',
    pieces: [
      { slot: 'armor', name: '기사단의 녹슨 흉갑', affixes: ['defPct', 'vit', 'hpPct'] },
      { slot: 'offhand', name: '기사단의 깨진 방패', affixes: ['defFlat', 'resFire', 'resCold'] },
      { slot: 'helm', name: '기사단의 투구', affixes: ['vit', 'hpRegen', 'resLight'] },
      { slot: 'boots', name: '기사단의 철장화', affixes: ['defFlat', 'moveSpd', 'resPoison'] },
    ],
    bonuses: {
      2: [{ stat: 'defPct', value: 25, text: '방어력 +25%' }, { stat: 'hpFlat', value: 40, text: '체력 +40' }],
      4: [
        { stat: 'hpPct', value: 10, text: '체력 +10%' },
        { stat: 'resFire', value: 15, text: '화염 저항 +15%' },
        { stat: 'resCold', value: 15, text: '냉기 저항 +15%' },
        { stat: 'resPoison', value: 15, text: '독 저항 +15%' },
      ],
    },
  },
  {
    id: 'plague',
    name: '역병 의사의 도구',
    pieces: [
      { slot: 'gloves', name: '역병 의사의 장갑', affixes: ['magPct', 'int', 'resPoison'] },
      { slot: 'amulet', name: '역병 의사의 부리 가면 펜던트', affixes: ['magFlat', 'mpRegen', 'int'] },
      { slot: 'ring', name: '역병 의사의 인장', affixes: ['mpPct', 'manaSteal', 'resPoison'] },
      { slot: 'belt', name: '역병 의사의 약초 허리띠', affixes: ['mpFlat', 'hpRegen', 'int'] },
    ],
    bonuses: {
      2: [{ stat: 'resPoison', value: 25, text: '독 저항 +25%' }, { stat: 'lifeSteal', value: 3, text: '피해의 3% 체력 흡수' }],
      4: [{ stat: 'manaSteal', value: 3, text: '피해의 3% 마나 흡수' }, { stat: 'dmgPct', value: 20, text: '피해 +20%' }],
    },
  },
  {
    id: 'bloodlord',
    name: '피의 군주',
    pieces: [
      { slot: 'weapon', name: '피의 군주의 처형도끼', affixes: ['atkPct', 'lifeSteal', 'crushing'] },
      { slot: 'armor', name: '피의 군주의 갑주', affixes: ['str', 'hpPct', 'lifeSteal'] },
      { slot: 'ring', name: '피의 군주의 반지', affixes: ['dmgPct', 'str', 'lifeSteal'] },
      { slot: 'amulet', name: '피의 군주의 심장', affixes: ['dmgPct', 'hpFlat', 'crushing'] },
    ],
    bonuses: {
      2: [{ stat: 'atkPct', value: 20, text: '공격력 +20%' }, { stat: 'lifeSteal', value: 4, text: '피해의 4% 체력 흡수' }],
      4: [{ stat: 'classSkills', value: 1, text: '+1 광전사 스킬' }, { stat: 'crushing', value: 10, text: '강타 확률 +10%' }],
    },
  },
];

export function setById(id: string): SetData | undefined {
  return SETS.find((s) => s.id === id);
}

/** 세트 효과 1.5배 (유저 결정: 세트를 모으는 의미를 키움) */
export const SET_BONUS_MUL = 1.5;
for (const s of SETS) {
  for (const need of [2, 4] as const) {
    for (const b of s.bonuses[need]) {
      const nv = Math.round(b.value * SET_BONUS_MUL * 10) / 10;
      b.text = b.text.replace(String(b.value), String(nv));
      b.value = nv;
    }
  }
}
