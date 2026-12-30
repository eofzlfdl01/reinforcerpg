// 세트 아이템 (설계서 9장, 세트 개편 2026-12): 6종 × 8조각, 세트 효과 3 / 5 / 8.
// 유저 결정: 세트 외형이 없으니 부위에 묶지 않음 — 무기·보조 빼고 아무 칸에나, 끼고 싶은 만큼 (3+3, 5+3, 풀셋, 전부 유니크 등).
// 유니크 = 높은 천장 (무작위 옵션이 딱 맞으면 더 셈), 세트 = 든든한 바닥 (주제에 맞는 고정 옵션).
// 3세트 ≈ 보통 유니크 3개, 5세트(한 방 효과) > 유니크 5개, 8세트(풀셋) 확실히 셈.

import type { StatKey } from './affixes';
import type { EquipSlot } from './items';

export interface SetBonus {
  stat: StatKey;
  value: number;
  text: string;
  /** 그 단계 전용 효과 (툴팁에서 강조) */
  sig?: boolean;
}

/** 세트 효과 단계: 3 / 5 / 8 조각 */
export const SET_TIERS = [3, 5, 8] as const;
export type SetTier = (typeof SET_TIERS)[number];

export interface SetData {
  id: string;
  name: string;
  /** 부위·이름·고정 옵션 (수치만 무작위). 방어구 조각 2개, 장신구 조각 3개 (강화가 안 되는 몫) */
  pieces: { slot: EquipSlot; name: string; affixes?: string[] }[];
  /** 높은 단계 효과는 낮은 단계 효과를 대신한다 (이미 더 큰 값이 들어 있음) */
  bonuses: Record<SetTier, SetBonus[]>;
}

const B = (stat: StatKey, value: number, text: string, sig = false): SetBonus => ({ stat, value, text, ...(sig ? { sig } : {}) });

/** 모든 세트 공통: 모든 스킬·최대 체력 (3 / 5 / 8) */
const COMMON: Record<SetTier, SetBonus[]> = {
  3: [B('classSkills', 1, '모든 스킬 +1'), B('hpPct', 6, '최대 체력 +6%')],
  5: [B('classSkills', 2, '모든 스킬 +2'), B('hpPct', 10, '최대 체력 +10%')],
  8: [B('classSkills', 4, '모든 스킬 +4'), B('hpPct', 15, '최대 체력 +15%')],
};
function bonuses(t3: SetBonus[], t5: SetBonus[], t8: SetBonus[]): Record<SetTier, SetBonus[]> {
  return { 3: [...COMMON[3], ...t3], 5: [...COMMON[5], ...t5], 8: [...COMMON[8], ...t8] };
}
/** 허리띠의 이 자리는 물약 옵션 셋(소지량·회복량·재사용 대기) 중 하나가 무작위로 (유저 결정 12-30: 모든 허리띠에 물약 옵션이 뜰 수 있게) */
export const ANY_POTION = 'anyPotion';

/** 8조각: 투구·갑옷·바지·장갑·신발·목걸이·반지·허리띠 */
function pieces(prefix: string, names: string[], affixes: string[][]): SetData['pieces'] {
  const slots: EquipSlot[] = ['helm', 'armor', 'pants', 'gloves', 'boots', 'amulet', 'ring', 'belt'];
  return slots.map((slot, i) => ({ slot, name: `${prefix} ${names[i]}`, affixes: affixes[i] }));
}

/** 가방 칸에서 세트끼리 구분하는 표시: 첫 글자 + 색 (유저: 세트템 표시가 다 똑같음) */
export const SET_MARK: Record<string, { ch: string; color: string }> = {
  bloodlord: { ch: '피', color: '#ff5a4a' },
  knight: { ch: '기', color: '#8fb8ff' },
  hunter: { ch: '사', color: '#ffb347' },
  plague: { ch: '역', color: '#b6e04a' },
  shroud: { ch: '수', color: '#5fe0c8' },
  bonelord: { ch: '뼈', color: '#d9a8ff' },
};

export const SETS: SetData[] = [
  {
    id: 'bloodlord', name: '피의 군주 (대미지·강타)',
    pieces: pieces('피의 군주의', ['투구', '갑주', '각반', '손아귀', '군화', '목걸이', '반지', '허리띠'],
      [['str', 'crushing', 'vit'], ['str', 'dmgPct', 'hpPct'], ['hpPct', 'str', 'defPct'], ['atkPct', 'crushing', 'str'], ['str', 'hpPct', 'defPct'], ['dmgPct', 'crushing', 'lifeSteal'], ['dmgPct', 'jLifeOnKill', 'str'], ['hpPct', 'str', ANY_POTION]]),
    bonuses: bonuses(
      [B('dmgPct', 20, '피해 +20%'), B('crushing', 6, '강타 확률 +6%')],
      [B('dmgPct', 35, '피해 +35%'), B('crushing', 10, '강타 확률 +10%'), B('healOnCrush', 2, '강타가 터지면 최대 체력 2% 회복', true)],
      [B('dmgPct', 60, '피해 +60%'), B('crushing', 15, '강타 확률 +15%'), B('healOnCrush', 3, '강타가 터지면 최대 체력 3% 회복', true)],
    ),
  },
  {
    id: 'knight', name: '버림받은 기사단 (방어·저항)',
    pieces: pieces('기사단의', ['투구', '녹슨 흉갑', '강철 각반', '건틀릿', '철장화', '훈장', '인장 반지', '검대'],
      [['vit', 'hpRegen', 'defPct'], ['defPct', 'vit', 'hpPct'], ['defFlat', 'hpPct', 'vit'], ['defFlat', 'resFire', 'vit'], ['defFlat', 'resPoison', 'vit'], ['jAllRes', 'hpPct', 'vit'], ['jAllRes', 'defPct', 'vit'], ['hpPct', 'defFlat', ANY_POTION]]),
    bonuses: bonuses(
      [B('defPct', 30, '방어력 +30%'), B('allRes', 12, '모든 저항 +12%')],
      [B('defPct', 50, '방어력 +50%'), B('allRes', 20, '모든 저항 +20%'), B('dmgReduce', 10, '받는 피해 -10%', true)],
      [B('defPct', 80, '방어력 +80%'), B('allRes', 30, '모든 저항 +30%'), B('dmgReduce', 20, '받는 피해 -20%', true)],
    ),
  },
  {
    id: 'hunter', name: '사냥꾼의 유산 (속도)',
    pieces: pieces('사냥꾼의', ['두건', '가죽 조끼', '가죽 바지', '손길', '발자국', '송곳니 목걸이', '반지', '탄띠'],
      [['str', 'atkSpd', 'hpPct'], ['str', 'hpPct', 'defPct'], ['str', 'hpPct', 'vit'], ['atkPct', 'atkSpd', 'str'], ['str', 'defPct', 'vit'], ['atkSpd', 'str', 'crushing'], ['atkSpd', 'hpPct', 'str'], ['hpPct', 'str', ANY_POTION]]),
    bonuses: bonuses(
      [B('atkSpd', 10, '공격 속도 +10%'), B('moveSpd', 8, '이동 속도 +8%')],
      [B('atkSpd', 16, '공격 속도 +16%'), B('moveSpd', 12, '이동 속도 +12%'), B('dmgPct', 25, '피해 +25%', true)],
      [B('atkSpd', 25, '공격 속도 +25%'), B('moveSpd', 20, '이동 속도 +20%'), B('dmgPct', 40, '피해 +40%'), B('lifeOnKill', 10, '처치 시 체력 +10', true)],
    ),
  },
  {
    id: 'plague', name: '역병 의사의 도구 (스킬 피해·쿨타임)',
    pieces: pieces('역병 의사의', ['부리 가면', '외투', '밀랍 바지', '장갑', '장화', '향낭', '인장', '약초 띠'],
      [['int', 'resPoison', 'mpPct'], ['int', 'mpFlat', 'hpPct'], ['int', 'resPoison', 'hpPct'], ['dmgPct', 'int', 'mpFlat'], ['int', 'mpFlat', 'defPct'], ['dmgPct', 'int', 'jMpRegen'], ['mpPct', 'jMpRegen', 'int'], ['hpPct', 'int', ANY_POTION]]),
    bonuses: bonuses(
      [B('dmgPct', 20, '모든 피해 +20%'), B('cdr', 8, '스킬 쿨타임 -8%')],
      [B('dmgPct', 30, '모든 피해 +30%'), B('cdr', 15, '스킬 쿨타임 -15%', true)],
      [B('dmgPct', 50, '모든 피해 +50%'), B('cdr', 25, '스킬 쿨타임 -25%', true)],
    ),
  },
  {
    id: 'shroud', name: '망자의 수의 (생명·흡수)',
    pieces: pieces('망자의', ['두건', '수의', '염포', '손', '맨발', '뼈 목걸이', '뼈 반지', '밧줄'],
      [['hpFlat', 'vit', 'hpPct'], ['hpPct', 'vit', 'hpFlat'], ['hpFlat', 'hpRegen', 'vit'], ['hpFlat', 'hpPct', 'vit'], ['hpFlat', 'hpRegen', 'defPct'], ['hpPct', 'lifeSteal', 'vit'], ['hpPct', 'jLifeOnKill', 'vit'], ['hpPct', 'vit', ANY_POTION]]),
    bonuses: bonuses(
      [B('hpPct', 7, '최대 체력 +7% (추가)'), B('hpRegen', 3, '체력 회복 +3/초')],
      [B('hpPct', 10, '최대 체력 +10% (추가)'), B('hpRegen', 4, '체력 회복 +4/초'), B('lifeSteal', 1, '타격 시 초당 체력 1% 회복', true)],
      [B('hpPct', 20, '최대 체력 +20% (추가)'), B('lifeSteal', 2, '타격 시 초당 체력 2% 회복'), B('dmgReduce', 10, '받는 피해 -10%', true)],
    ),
  },
  {
    id: 'bonelord', name: '뼈 군주의 의식 (소환·마법)',
    pieces: pieces('뼈 군주의', ['해골 관', '늑골 갑옷', '척추 각반', '손가락뼈', '정강이뼈', '이빨 목걸이', '인장', '척추 띠'],
      [['int', 'hpPct', 'mpPct'], ['vit', 'int', 'hpPct'], ['int', 'defPct', 'vit'], ['magPct', 'int', 'vit'], ['int', 'vit', 'defPct'], ['magPct', 'int', 'jManaOnKill'], ['jMpRegen', 'int', 'magPct'], ['hpPct', 'int', ANY_POTION]]),
    bonuses: bonuses(
      [B('magPct', 20, '마법·소환수 피해 +20%'), B('dmgReduce', 4, '받는 피해 -4%')],
      [B('magPct', 30, '마법·소환수 피해 +30%'), B('dmgReduce', 6, '받는 피해 -6%', true)],
      [B('magPct', 60, '마법·소환수 피해 +60%'), B('dmgReduce', 10, '받는 피해 -10%', true)],
    ),
  },
];

/** 없어진 세트 → 합쳐진 세트 (세트 개편: 9종 → 6종). 불러올 때 바꿈 */
export const SET_MERGE: Record<string, string> = { bear: 'bloodlord', storm: 'knight', pilgrim: 'hunter' };

/** 세트 고정 옵션의 단계: 언제나 Ⅱ (유저 12-30: 레어 < 세트 < 유니크. Ⅲ 은 유니크만) */
export const SET_AFFIX_TIER = 2;

export function setById(id: string): SetData | undefined {
  return SETS.find((s) => s.id === id);
}

/** 입은 조각 수에 맞는 세트 효과 단계 (0 = 없음) */
export function setTierFor(worn: number): SetTier | 0 {
  return worn >= 8 ? 8 : worn >= 5 ? 5 : worn >= 3 ? 3 : 0;
}

/** 입은 세트 조각 수: 같은 조각(이름)을 2개 껴도 1개로 (반지 2칸 꼼수 막기) */
export function setPiecesWorn(items: ({ setId?: string; name: string } | null | undefined)[], setId: string): number {
  return new Set(items.filter((it) => it?.setId === setId).map((it) => it!.name)).size;
}
