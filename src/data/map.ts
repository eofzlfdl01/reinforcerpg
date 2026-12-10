// 필드 맵 생성 규칙 (Phase 1: 임시 1액트 숲)

export const FIELD_MAP = {
  /** 맵 크기 (칸). 설계서: 약 100×100 */
  width: 100,
  height: 100,
  /** 맵 생성 시드 (같은 숫자면 같은 맵) */
  seed: 1337,
  /** 길 만들기: 경유 지점 수, 길 폭 */
  waypointCount: 9,
  pathWidth: { min: 6, max: 9 },
  /** 공터로 이어지는 길, 지름길, 샛길의 폭 */
  connectorWidth: { min: 5, max: 7 },
  sideTrailWidth: { min: 3.5, max: 5 },
  /** 공터(넓은 빈 곳) 수와 반지름 */
  clearingCount: 14,
  clearingRadius: { min: 7, max: 11 },
  /** 막다른 샛길 수 */
  sideTrailCount: 7,
  sideTrailLength: { min: 8, max: 18 },
  /** 길 위에 흩어진 나무·바위 밀도 (0~1) */
  scatterDensity: 0.006,
  /** 바닥 장식(풀, 뼈) 밀도 */
  decorDensity: 0.05,
  /** 몹 레벨: 시작 지점 근처 min, 가장 먼 곳 max */
  monsterLevel: { min: 1, max: 8 },
  /** 지역 이름 */
  regionName: '타락한 숲',
  regionSubtitle: '제1장',
};
