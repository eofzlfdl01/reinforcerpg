// 드랍률 테이블 (설계서 9장). 확률은 0~1.

import type { ItemGrade } from './items';

export const DROPS = {
  /** 골드 드랍 확률과 양 (기본 + 몹 레벨 × perLevel) × 무작위 배율 */
  gold: { chance: 0.9, base: 1.5, perLevel: 0.9, randomMul: { min: 0.6, max: 1.5 } },
  /** 일반 몹 아이템 드랍 확률 */
  itemChance: 0.12,
  /** 아이템 등급 확률 (비율). 유니크·세트는 귀하게 (유저 결정: 유니크 3→0.6→0.8, 세트 1.5→0.5→0.9→0.45: 12-31 너무 자주 나옴) */
  gradeWeights: { normal: 77, rare: 21.3, unique: 0.8, set: 0.45 } as Record<ItemGrade, number>,
  /** 아이템 발견 확률(%)이 레어 이상 비중을 얼마나 키우는지 (100%면 ×2) */
  magicFindScale: 1,
  /** 강화석 드랍 확률 */
  stoneChance: 0.03,
  /** 물약 드랍 확률 */
  potionChance: { hp: 0.025, mp: 0.025 },
  /** 어려움 사냥터의 물약 드랍 배율 (유저 결정 12-30: 마을에서 챙긴 물약으로 버티게). 균열에서는 아예 안 떨어짐 */
  potionHardMul: 0.1,
  /** 레벨 차이 패널티: (캐릭터레벨 - 몹레벨)이 freeGap을 넘으면 1레벨당 perLevel 감소, 최저 floor */
  levelPenalty: { freeGap: 5, perLevel: 0.15, floor: 0.1 },
  /** 골드 자동 습득 반경 (칸) / 끌려오는 속도 (칸/초) */
  goldPickupRadius: 1.8,
  goldMagnetSpeed: 9,
  /** 아이템 라벨을 눌렀을 때 바로 줍는 거리 (칸). 멀면 걸어가서 줍는다 */
  itemPickupRange: 1.2,
  /**
   * 준보스·보스 드랍 (높은 확률로 높은 등급, 여러 개, 강화석 다수).
   * 보호 주문서는 안 줌 (유저 결정 12-29: 엄청 귀하게. 제단 보스는 공짜로 바로 또 부를 수 있어서 조금만 줘도 무한히 모을 수 있음) → 난입 보스(data/riftWeek.ts)와 주간 보스(data/weeklyBoss.ts)만
   */
  rank: {
    subboss: { items: { min: 2, max: 4 }, rareMul: 3, uniqueMul: 5, setMul: 2, stones: { min: 1, max: 3 }, goldMul: 8 },
    // 보스는 믿을 만한 유니크 공급원 (배율 8→15)
    // 세트도 보스가 더 잘 줌 (예전엔 세트 배율이 없어서 일반 몹과 같았음)
    boss: { items: { min: 5, max: 7 }, rareMul: 4, uniqueMul: 15, setMul: 5, stones: { min: 3, max: 6 }, goldMul: 20 },
  },
  /** 바닥 아이템이 사라지기까지 (초) */
  groundItemLife: 180,
};
