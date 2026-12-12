// 재련 (설계서 11장): 추가 옵션 하나의 단계를 올린다. 성공하면 횟수 1 소모, 실패하면 재료만 소모.

export const REFINE = {
  /**
   * 단계별 성공 확률 (유저 결정): 지금 단계 → 다음 단계. 높을수록 어렵다.
   * 실패하면 재료(강화석·골드)만 소모되고 재련 횟수는 그대로. 성공했을 때만 횟수가 1 준다.
   */
  successByTier: { 1: 0.9, 2: 0.7, 3: 0.5, 4: 0.3 } as Record<number, number>,
  maxTier: 5,
  /** 비용: 강화석 stones + 골드 (강화보다 비쌈) */
  stones: 3,
  goldBase: 150,
  goldPerItemLevel: 12,
  /** 이미 재련한 횟수만큼 비용 증가 */
  costGrowth: 0.5,
  /** 목표 단계가 높을수록 비용 증가 (단계당) */
  tierCostGrowth: 0.5,
};
