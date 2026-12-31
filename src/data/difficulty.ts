// 난이도 (설계서 15장)

export type Difficulty = 'normal' | 'hard';

export const DIFFICULTY: Record<Difficulty, {
  name: string;
  /** 몹 체력·피해 배율 */
  hpMul: number;
  damageMul: number;
  /** 준보스·보스·균열의 군주에게 더 곱하는 체력·피해 (유저 결정: 어려움 보스가 몇 초 만에 죽음 → 오래 싸우되 한 방은 덜 아프게) */
  bossHpMul: number;
  bossDamageMul: number;
  /** 원소 저항 패널티 (%) */
  resistPenalty: number;
  /** 레어·유니크 드랍 비중 배율 */
  rareMul: number;
  uniqueMul: number;
  /** 균열 안에서 유니크 비중에 더 곱하는 배율 (유저 결정: 유니크가 너무 쏟아짐, 세트·레어는 그대로) */
  riftUniqueMul: number;
  /** 균열 안에서 노말·레어 무기와 방어구가 떨어지는 비율 (유저 결정 12-31: 어려움 균열 한 판에 레어 80개는 너무 많음. 장신구·세트·유니크는 그대로) */
  riftPlainGearMul: number;
  /** 균열 안에서 나오는 강화석 배율 (유저 결정 12-31: 한 바퀴면 +8 까지 바로 도전할 만큼 나와서 절반으로. 강화 확률은 그대로). 첫 클리어 보상은 안 줄임 */
  riftStoneMul: number;
  /** 균열의 몹 레벨 = 이 난이도의 최고 레벨 */
  riftLevel: number;
  /** 몹 골드 배율 (유저 결정: 어려움 골드가 너무 적어서 고강을 몇 번 못 함) */
  goldMul: number;
}> = {
  normal: { name: '일반', hpMul: 1, damageMul: 1, bossHpMul: 1, bossDamageMul: 1, resistPenalty: 0, rareMul: 1, uniqueMul: 1, riftUniqueMul: 1, riftPlainGearMul: 1, riftStoneMul: 1, riftLevel: 30, goldMul: 1 },
  hard: { name: '어려움', hpMul: 3.0, damageMul: 2.2, bossHpMul: 4, bossDamageMul: 0.45, resistPenalty: 30, rareMul: 1.6, uniqueMul: 2.2, riftUniqueMul: 0.5, riftPlainGearMul: 0.5, riftStoneMul: 0.5, riftLevel: 50, goldMul: 1.5 },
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
  // 유저 결정: 어려움 1장부터 더 어렵게 (30~33 → 35~37). 일반을 깨고 균열을 한두 번 돈 레벨에 맞춤
  hard: [
    { min: 35, max: 37 },
    { min: 38, max: 40 },
    { min: 41, max: 43 },
    { min: 44, max: 46 },
    { min: 47, max: 49 },
  ],
};
