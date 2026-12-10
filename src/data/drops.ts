// 드랍률 테이블 (설계서 9장). 확률은 0~1.

import type { ItemGrade } from './items';

export const DROPS = {
  /** 골드 드랍 확률과 양 (몹 레벨 × perLevel × 무작위 배율) */
  gold: { chance: 0.9, base: 3, perLevel: 2, randomMul: { min: 0.6, max: 1.5 } },
  /** 일반 몹 아이템 드랍 확률 */
  itemChance: 0.12,
  /** 아이템 등급 확률 (비율) */
  gradeWeights: { normal: 78, rare: 18, unique: 3, set: 1 } as Record<ItemGrade, number>,
  /** 강화석 드랍 확률 */
  stoneChance: 0.03,
  /** 레벨 차이 패널티: (캐릭터레벨 - 몹레벨)이 freeGap을 넘으면 1레벨당 perLevel 감소, 최저 floor */
  levelPenalty: { freeGap: 5, perLevel: 0.15, floor: 0.1 },
  /** 골드 자동 습득 반경 (칸) / 끌려오는 속도 (칸/초) */
  goldPickupRadius: 1.8,
  goldMagnetSpeed: 9,
  /** 아이템 라벨을 눌렀을 때 바로 줍는 거리 (칸). 멀면 걸어가서 줍는다 */
  itemPickupRange: 1.2,
  /** 바닥 아이템이 사라지기까지 (초) */
  groundItemLife: 180,
};
