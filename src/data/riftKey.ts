// 균열 열쇠 (유저 결정 C: 돈·정수만으로 열면 만들어 둔 몹이 아까움 → 매번 다른 조건).
// 균열 문이 여러 장에서 조건 몇 개를 무작위로 낸다. 다 채우면 균열이 열리고, 열 때마다 새 조건.
// 예: "2장 늪의 여왕 처치" + "4장 정예 무리 4개" + "1장 보스 처치"

export type RiftCondKind = 'subboss' | 'boss' | 'elites';

export const RIFT_KEY = {
  /** 조건 개수 (서로 다른 장에서) */
  count: 2, // 유저: 균열이 짧아진 만큼 열쇠도 빨리 (3 → 2)
  /** 조건 종류 확률 */
  kindWeights: { subboss: 45, elites: 35, boss: 20 } as Record<RiftCondKind, number>,
  /** 정예 무리 대장 몇 마리 */
  elites: { min: 3, max: 5 },
  /** 열쇠 모아 두기 (유저 결정: 균열을 연달아 돌 수 있게) — 조건을 채울 때마다 1개, 최대 */
  maxKeys: 5,
  /** 일반 5장 보스를 처음 잡으면 주는 열쇠 */
  firstClear: 1,
  /** 균열의 군주가 열쇠를 떨어뜨릴 확률 (유저: 조금 낮게. 나중에 거래 가능한 열쇠로) */
  lordDropChance: 0.3,
};
