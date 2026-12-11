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
