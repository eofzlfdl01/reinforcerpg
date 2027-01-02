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
  /** 균열 안에서 나오는 강화석 배율 (유저 결정 12-31: 절반 → 2027-01-02: 1층 한 판 20개 → 15개쯤, 깊은 층은 data/riftFloor.ts stonePer 만큼만 더. 골드는 남고 강화석은 쌓여서, 모자라면 골드로 사게). 첫 클리어 보상은 안 줄임 */
  riftStoneMul: number;
  /** 균열의 몹 레벨 = 이 난이도의 최고 레벨 */
  riftLevel: number;
  /** 몹 골드 배율 (유저 결정: 어려움 골드가 너무 적어서 고강을 몇 번 못 함) */
  goldMul: number;
  /** 필드 몹 경험치 배율 (유저 결정 12-31: 일반 5장을 깨면 30, 어려움 5장까지 한 바퀴씩이면 42쯤). S자 길에서 몹을 더 많이 만나는 만큼 봇으로 재서 맞춤 */
  fieldExpMul: number;
  /** 균열은 몹 경험치가 없고, 클리어할 때만 이만큼 (유저 결정 12-31: 균열은 득템하러. 어려움 = 필드 한 바퀴의 1/3쯤) */
  riftClearExp: number;
}> = {
  normal: { name: '일반', hpMul: 1, damageMul: 1, bossHpMul: 1, bossDamageMul: 1, resistPenalty: 0, rareMul: 1, uniqueMul: 1, riftUniqueMul: 1, riftPlainGearMul: 1, riftStoneMul: 1, riftLevel: 30, fieldExpMul: 1.2, riftClearExp: 20000, goldMul: 1 },
  hard: { name: '어려움', hpMul: 3.0, damageMul: 2.2, bossHpMul: 4, bossDamageMul: 0.45, resistPenalty: 30, rareMul: 1.6, uniqueMul: 2.2, riftUniqueMul: 0.5, riftPlainGearMul: 0.5, riftStoneMul: 0.375, riftLevel: 50, fieldExpMul: 0.85, riftClearExp: 50000, goldMul: 1.5 },
};

/**
 * 보스를 이미 잡은 장을 다시 돌 때 장비·골드·강화석이 나오는 배율 (유저 결정 2027-01-02, 두 난이도 모두).
 * 처음 깨는 장은 다 준다. 경험치·열쇠·물약은 그대로: 필드 = 경험치와 열쇠, 균열 = 장비·강화석·골드
 */
export const FIELD_AGAIN = { mul: 1 / 3, text: '3분의 1' };

/**
 * 필드 몹 무리 크기 배율 (유저 결정: 일반 1장 초반부터 몹이 너무 몰림). 장별 1~5장, 균열은 따로.
 * 일반은 갈수록 빽빽해지고, 어려움은 처음부터 빽빽하게 (몰려오는 맛).
 */
export const FIELD_DENSITY: Record<Difficulty, number[]> = {
  normal: [0.55, 0.68, 0.8, 0.9, 1.0],
  hard: [1, 1, 1, 1, 1],
};

/**
 * 장이 뒤로 갈수록 몹 체력·피해 추가 배율 (1~5장, 균열은 5장 값).
 * 어려움은 12-31 에 몹 레벨을 35~49 → 30~49 로 낮추면서, 세기는 전과 같게 앞 장일수록 더 곱함 (레벨이 준 만큼)
 */
export const ACT_MUL: Record<Difficulty, number[]> = {
  normal: [1, 1.05, 1.12, 1.2, 1.3],
  hard: [1.12, 1.14, 1.18, 1.25, 1.3],
};

/** 액트별 몹 레벨 범위 (입구 근처 min → 먼 곳 max). 준보스 = max+1, 보스 = max+2 */
export const ACT_LEVELS: Record<Difficulty, { min: number; max: number }[]> = {
  normal: [
    { min: 1, max: 6 },
    { min: 7, max: 12 },
    { min: 13, max: 18 },
    { min: 19, max: 24 },
    { min: 25, max: 28 },
  ],
  // 유저 결정 12-31: 일반 5장을 깨면 30 → 어려움 1장도 30부터 (한 장에 새 장비 한 단계: 30 · 35 · 40 · 40 · 45)
  hard: [
    { min: 30, max: 33 },
    { min: 34, max: 37 },
    { min: 38, max: 41 },
    { min: 42, max: 44 },
    { min: 45, max: 49 },
  ],
};
