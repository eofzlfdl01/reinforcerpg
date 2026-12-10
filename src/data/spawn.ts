// 몬스터 리젠 규칙 (설계서 7장)

export const SPAWN = {
  /** 무리 리젠 간격 (초) — 이 범위 안에서 무작위 */
  respawnInterval: { min: 30, max: 60 },
  /** 플레이어 시야 밖에서만 리젠: 플레이어와의 최소 거리 (칸) */
  minDistanceFromPlayer: 16,
  /** 필드에 동시에 존재할 최대 몹 수 (성능 한도) */
  maxMonsters: 60,
  /** 무리가 생기는 지점 수 */
  spawnPointCount: 14,
  /** 무리 구성 확률 (합이 1일 필요 없음, 비율) */
  packWeights: { ghoul: 3, wolf: 2 } as Record<string, number>,
  /** 무리 구성원이 흩어지는 반경 (칸) */
  packSpread: 2.2,
};
