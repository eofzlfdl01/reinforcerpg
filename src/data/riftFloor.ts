// 균열 층 (유저 결정 2026-12-31: 강해져서 갈 곳을 만든다). 어려움 균열에만 있고 1층은 층이 생기기 전 어려움 균열 그대로. 끝은 없음.
// 규칙은 core/riftFloor.ts, 층 고르기는 ui/TownPanel.ts 균열 문

import type { Difficulty } from './difficulty';
import type { MonsterId } from './monsters';
import type { RiftThemeId } from './riftThemes';

export const RIFT_FLOOR = {
  difficulty: 'hard' as Difficulty,
  /**
   * 한 층 내려갈 때마다 몹·보스 체력 ×1.15, 피해 ×1.08 (곱으로 쌓임).
   * 강화로는 버티는 힘이 때리는 힘보다 천천히 늘어서 피해는 덜 올린다.
   * 목표: 여섯 칸 +7 = 1층, +8 = 3층, +9 = 5~6층, +10 = 8층, 제일 잘 고른 장비 +10 = 12층쯤이 알맞음
   */
  hpPer: 1.15,
  damagePer: 1.08,
  /** 한 층마다 나오는 것 +10% (더해서 쌓임, 유저 결정): 골드·황금 강화석·보호 주문서·유니크·세트. 노말·레어는 그대로 (줍기만 귀찮아서) */
  rewardPer: 0.1,
  /** 강화석은 한 층마다 +4% 만 (유저 결정 2027-01-02: 어려운 층은 조금이라도 더. 다른 것처럼 10% 면 쌓이기만 함): 1층 15개 · 5층 17 · 10층 20 */
  stonePer: 0.04,
  /** 이만큼마다 균열의 군주가 지키는 층 (유저 결정). 땅은 늘 균열 전용 몹이 나오는 곳 */
  lordEvery: 5,
  lord: 'riftLord' as MonsterId,
  lordTheme: 'twisted' as RiftThemeId,
  /** 처음 깬 층 보상 (유저 결정: 깊을수록 많이, 캐릭터마다): 골드·강화석은 층수를 곱하고, 황금 강화석은 층마다 1개, 보호 주문서는 군주 층마다 1장 */
  first: { goldStones: 1, stones: 10, gold: 20000, protect: 1 },
};
