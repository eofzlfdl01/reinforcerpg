// 몬스터 리젠 공통 규칙 (설계서 7장). 지역별 몹 구성은 areas.ts

export const SPAWN = {
  /**
   * 무리 리젠 간격 (초). 필드는 리젠 없음 (유저 결정: 다 잡으면 깨끗, 마을 다녀오면 새로) — areas.ts의 respawnMul로 끔.
   * 이 값은 리젠을 다시 켤 때를 위해 남겨둔다.
   */
  respawnInterval: { min: 20, max: 40 },
  /** 플레이어 시야 밖에서만 리젠: 플레이어와의 최소 거리 (칸) */
  minDistanceFromPlayer: 16,
  /** 무리 구성원이 흩어지는 반경 (칸) */
  packSpread: 2.2,
  /**
   * 한 번에 여러 발 쏘는 몹(악마 궁수·사막 궁수)은 한 무리에 이만큼만, 나머지는 그 장의 근거리 몹 (유저 12-30: 7마리가 3발씩 = 21발이 한꺼번에 날아와 즉사).
   * 한 발씩 쏘는 원거리 몹은 그대로
   */
  multiShotMax: 3,
  /** 랜드마크(준보스 굴, 제단, 입구) 주변에는 일반 무리를 두지 않음 (칸) */
  landmarkClearance: 9,
  /** 이 거리 안으로 들어오면 그 지점의 무리가 생긴다 (칸) */
  activateRange: 30,
  /** 이보다 멀어지면 무리를 치운다 (칸) */
  deactivateRange: 42,
  /** 이보다 멀리 있는 몹은 잠시 쉼 (성능) */
  sleepDistance: 28,
  /** 준보스 무작위 배치 (3·6·9시 구역에 하나씩). 맵 크기 대비 중심에서 떨어진 정도와 피할 거리 (칸) */
  subboss: { minCenterFrac: 0.22, fromGate: 32, fromWaypoint: 20, fromAltar: 28, fromEntry: 28, apart: 30 },
  /** 준보스 기척: 이 거리(칸) 안에 들어오면 으르렁 소리 + 화면 가장자리에 붉은 기운. showFrom보다 가까우면(화면 안) 표시 안 함 */
  subbossHint: { range: 28, showFrom: 9 },
};

/** 쫓다가 집으로 돌아가는 몹이 숲에 걸렸을 때: 이만큼(초) 지나면 / 이만큼(칸) 멀면 화면 밖이라 바로 제자리로 */
export const MOB_RETURN = { stuckSec: 4, offscreen: 14 };

/** 균열 (유저 결정: 맵을 줄이고 몹을 늘림, 모든 무리를 잡으면 균열의 군주 등장) */
export const RIFT = {
  /** 남은 무리 알림: 1보다 작으면 전체의 비율, 아니면 개수 */
  notifyLeft: [0.5, 0.25, 10, 5, 3, 1],
  /** 남은 무리가 이 수 이하면 미니맵에 자리 표시 (이미 나온 무리는 몹이 진짜 있는 곳) */
  showPacksAt: 8,
  /** 남은 무리가 이 수 이하면, 이 거리(칸) 안의 몹이 먼저 찾아온다 (마지막 한 마리가 안 보여서 보스가 안 나오던 것) */
  huntAt: { packs: 3, range: 27 },
  /** 군주가 나타나는 곳: 플레이어에게서 몇 칸 */
  bossDist: 5,
  /** 보스를 다 잡으면 이만큼(초) 뒤, 몇 칸 옆에 마을 포탈 */
  exitDelay: 1.5,
  exitDist: 3,
  /** 화면이 번쩍이고 나서 군주가 나올 때까지 (초) */
  bossDelay: 1.6,
  /** 균열 클리어 보상 골드 (균열이 절반으로 짧아져서 8000/20000 → 절반) */
  clearGold: { normal: 4000, hard: 10000 } as Record<string, number>,
  /** 군주가 꼭 주는 유니크 수 (유저 결정: 어려움 2 → 1) */
  lordUniques: { normal: 2, hard: 1 } as Record<string, number>,
  /** 균열 보스가 세트 1개를 덤으로 줄 확률 (유저 결정 12-31: 판마다 하나씩 꼭 줘서 너무 흔했음 → 황금 강화석만큼). 몹처럼 떨구는 것은 따로 */
  bossSetChance: 0.25,
  /** 균열 보스가 덤으로 주는 강화석 */
  bossStones: 10,
  /** 균열 보스(두 마리인 주는 둘 다 잡았을 때 한 번)가 황금 강화석 1개를 줄 확률. 어려움만 (유저 결정 12-29: 드물게, 33 → 25%) */
  bossGoldStoneChance: { hard: 0.25 } as Record<string, number>,
  /** 하던 균열 저장 간격 (초) / 저장할 바닥 아이템 최대 수 — core/riftRun.ts */
  saveEvery: 10,
  saveItems: 60,
};
