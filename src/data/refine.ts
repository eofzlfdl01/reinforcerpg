// 재련 (설계서 11장): 추가 옵션 하나의 단계를 올린다. 시도하면 성공·실패 관계없이 횟수 1 소모.

export const REFINE = {
  fail: 0.4,
  success: 0.5, // 단계 +1
  great: 0.1, // 단계 +2
  maxTier: 5,
  /** 비용: 강화석 stones + 골드 (강화보다 비쌈) */
  stones: 3,
  goldBase: 150,
  goldPerItemLevel: 12,
  /** 이미 재련한 횟수만큼 비용 증가 */
  costGrowth: 0.5,
};
