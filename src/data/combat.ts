// 전투 공식 상수 (설계서 5장)

export const COMBAT = {
  /** 방어 감쇠 = 1 - 방어 / (방어 + defenseConstant × 공격자 레벨) */
  defenseConstant: 50,
  /** 강타(Crushing Blow): 방어력 무시 비율, 피해 배율 */
  crushingDefenseIgnore: 0.5,
  crushingDamageMul: 1.5,
  /** 피해 최소값 */
  minDamage: 1,
};
