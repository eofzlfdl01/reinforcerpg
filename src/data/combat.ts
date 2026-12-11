// 전투 공식 상수 (설계서 5장)

export const COMBAT = {
  /** 방어 감쇠 = 1 - 방어 / (방어 + defenseConstant × 공격자 레벨) */
  defenseConstant: 50,
  /** 강타(Crushing Blow): 방어력 무시 비율, 피해 배율 */
  crushingDefenseIgnore: 0.5,
  crushingDamageMul: 1.5,
  /** 피해 최소값 */
  minDamage: 1,
  /** 플레이어 방어력 효율: 몹 → 플레이어 피해에 쓰는 상수 (작을수록 방어력이 잘 먹힘. 50 → 35, 유저 결정: 방어구 효과 증가) */
  playerDefenseConstant: 35,
  /** 흡수 상한: 초당 최대 체력·마나의 몇 %까지만 흡수로 회복 (후반 피해가 커서 흡수가 무한 회복이 되던 문제) */
  leechCapPctPerSec: { hp: 5, mp: 6 },
};
