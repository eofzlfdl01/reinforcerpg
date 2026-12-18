// 난이도 (설계서 15장)

export type Difficulty = 'normal' | 'hard';

export const DIFFICULTY: Record<Difficulty, {
  name: string;
  /** 몹 체력·피해 배율 */
  hpMul: number;
  damageMul: number;
  /** 원소 저항 패널티 (%) */
  resistPenalty: number;
  /** 레어·유니크 드랍 비중 배율 */
  rareMul: number;
  uniqueMul: number;
  /** 균열의 몹 레벨 = 이 난이도의 최고 레벨 */
  riftLevel: number;
  /** 몹 골드 배율 (유저 결정: 어려움 골드가 너무 적어서 고강을 몇 번 못 함) */
  goldMul: number;
}> = {
  normal: { name: '일반', hpMul: 1, damageMul: 1, resistPenalty: 0, rareMul: 1, uniqueMul: 1, riftLevel: 30, goldMul: 1 },
  hard: { name: '어려움', hpMul: 2.0, damageMul: 2.2, resistPenalty: 30, rareMul: 1.6, uniqueMul: 2.2, riftLevel: 50, goldMul: 1.5 },
};

/**
 * 필드 몹 무리 크기 배율 (유저 결정: 일반 1장 초반부터 몹이 너무 몰림). 장별 1~5장, 균열은 따로.
 * 일반은 갈수록 빽빽해지고, 어려움은 처음부터 빽빽하게 (몰려오는 맛).
 */
export const FIELD_DENSITY: Record<Difficulty, number[]> = {
  normal: [0.55, 0.68, 0.8, 0.9, 1.0],
  hard: [1, 1, 1, 1, 1],
};

/** 장이 뒤로 갈수록 몹 체력·피해 추가 배율 (1~5장, 균열은 5장 값) */
export const ACT_MUL = [1, 1.05, 1.12, 1.2, 1.3];

/** 액트별 몹 레벨 범위 (입구 근처 min → 먼 곳 max). 준보스 = max+1, 보스 = max+2 */
export const ACT_LEVELS: Record<Difficulty, { min: number; max: number }[]> = {
  normal: [
    { min: 1, max: 6 },
    { min: 7, max: 12 },
    { min: 13, max: 18 },
    { min: 19, max: 24 },
    { min: 25, max: 28 },
  ],
  hard: [
    { min: 30, max: 33 },
    { min: 34, max: 37 },
    { min: 38, max: 41 },
    { min: 42, max: 45 },
    { min: 46, max: 48 },
  ],
};
