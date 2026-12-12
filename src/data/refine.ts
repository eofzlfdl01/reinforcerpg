// 재련 (설계서 11장): 추가 옵션 하나의 단계를 올린다. 성공·실패 관계없이 시도하면 횟수 1 소모.

export const REFINE = {
  /** 성공 확률 (유저 결정: 단계 관계없이 50%). 성공하면 +1단계 */
  success: 0.5,
  maxTier: 5,
  /** 비용: 골드만 (유저 결정: 강화석은 강화에만). (goldBase + 아이템 레벨 × goldPerItemLevel) × 지금 단계 배수 */
  goldBase: 500,
  goldPerItemLevel: 50,
  /** 옵션의 지금 단계별 비용 배수 (높은 단계를 올릴수록 비쌈: 엔드 골드 소비처) */
  tierGoldMul: { 1: 1, 2: 2, 3: 4, 4: 8 } as Record<number, number>,
};
