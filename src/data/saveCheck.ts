// 저장을 불러올 때 '있을 수 없는 값'을 걸러내는 기준 (유저 결정: 핵·저장 고치기 막기).
// 옛날 버전에서 정당하게 얻은 것을 깎지 않게 일부러 넉넉하게 잡는다. 여기 걸리면 확실히 손댄 값.
// [ONLINE] 순위 기록은 firestore.rules 에서도 따로 검사한다.
export const SAVE_CHECK = {
  /** 레벨에서 나올 수 있는 스탯·스킬 포인트보다 이만큼 넘게 많으면 레벨에 맞게 돌려받음 */
  statSlack: 30,
  skillSlack: 3,
  /** 골드·강화석 같은 것의 끝 */
  maxGold: 2_000_000_000,
  maxStones: 1_000_000,
  maxCount: 100_000,
  /** 아이템 레벨 끝 (균열도 여기 못 미침) */
  maxItemLevel: 99,
  /** 옵션·무기 피해·방어력: 지금 나올 수 있는 최고 × 이 배율까지 봐줌 */
  valueSlack: 1.6,
  /** 아이템 하나의 옵션 수 끝 */
  maxAffixes: 8,
  /** 균열을 이보다 빨리 깬 기록은 지움 (초) */
  minRiftSec: 60,
  /** 균열 층의 끝 (정상으로는 15층 앞뒤가 한계, data/riftFloor.ts) */
  maxRiftFloor: 60,
};
