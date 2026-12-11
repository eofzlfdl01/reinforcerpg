// 정예 무리 (설계서 8장): 일정 확률로 강화된 무리 + 무작위 접두어. 드랍률 증가.

import type { Element } from './monsters';

export type EliteAffixId = 'fast' | 'fireEnchanted' | 'vampiric' | 'cursed' | 'stoneSkin' | 'frozen';

export interface EliteAffix {
  id: EliteAffixId;
  name: string;
  /** 이동·공격 속도 배율 */
  speedMul?: number;
  hpMul?: number;
  knockbackResist?: number;
  /** 공격 속성을 바꿈 */
  element?: Element;
  /** 공격이 맞으면 체력 회복 (최대 체력 비율) */
  lifeOnHit?: number;
  /** 공격이 맞으면 저주: 받는 피해 증가 (%) 와 시간 */
  curse?: { pct: number; duration: number };
  /** 죽으면 원소 폭발 */
  deathBurst?: { radius: number; delay: number; damageMul: number };
}

export const ELITE = {
  /** 무리가 정예로 생길 확률 */
  chance: 0.12,
  /** 접두어 개수 (대장) */
  affixCount: { min: 1, max: 2 },
  /** 대장: 체력·피해·크기 배율 */
  leader: { hpMul: 3.5, damageMul: 1.4, scale: 1.25, itemRateMul: 4, guaranteedRare: true },
  /** 졸개: 체력·피해 배율 */
  minion: { hpMul: 1.5, damageMul: 1.15, itemRateMul: 1.5 },
  /** 정예는 1액트에도 나온다 */
  minAct: 1,
};

export const ELITE_AFFIXES: EliteAffix[] = [
  { id: 'fast', name: '빠른', speedMul: 1.5 },
  { id: 'fireEnchanted', name: '화염 강화', element: 'fire', deathBurst: { radius: 1.8, delay: 0.75, damageMul: 1 } },
  { id: 'vampiric', name: '흡혈하는', lifeOnHit: 0.08 },
  { id: 'cursed', name: '저주받은', curse: { pct: 25, duration: 4 } },
  { id: 'stoneSkin', name: '돌피부', hpMul: 1.6, knockbackResist: 0.8 },
  { id: 'frozen', name: '얼어붙은', element: 'cold', speedMul: 0.9 },
];
