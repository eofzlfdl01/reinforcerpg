// 균열 열쇠 (유저 결정 C: 돈·정수만으로 열면 만들어 둔 몹이 아까움 → 매번 다른 조건).
// 균열 제단이 여러 장에서 조건 몇 개를 무작위로 낸다. 다 채우면 균열이 열리고, 열 때마다 새 조건.
// 예: "2장 늪의 여왕 처치" + "4장 정예 무리 4개" + "1장 보스 처치"

export type RiftCondKind = 'subboss' | 'boss' | 'elites';

export const RIFT_KEY = {
  /** 조건 개수 (서로 다른 장에서) */
  count: 3,
  /** 조건 종류 확률 */
  kindWeights: { subboss: 45, elites: 35, boss: 20 } as Record<RiftCondKind, number>,
  /** 정예 무리 대장 몇 마리 */
  elites: { min: 3, max: 5 },
};
