// 화면·카메라·쿼터뷰 관련 수치

export const DISPLAY = {
  /** 게임 논리 해상도의 세로 크기. 가로는 폰 화면 비율에 맞춰 자동 계산. */
  logicalHeight: 720,
  minAspect: 1.33,
  maxAspect: 2.4,
  backgroundColor: '#050405',
  /** 디버그용 FPS 표시 */
  showFps: true,
};

/** 쿼터뷰(아이소메트릭) 타일 크기. 월드 1칸 = 캐릭터 크기 1. */
export const ISO = {
  tileWidth: 72,
  tileHeight: 36,
};

export const CAMERA = {
  /** 카메라가 캐릭터를 따라가는 부드러움 (0~1, 클수록 빨리 따라감) */
  followLerp: 0.12,
  /** 화면 확대 (유저: 공들인 캐릭터·NPC가 잘 보이게) — 필드는 조금만 (원거리·장판이 화면 밖으로 덜 나가게), 마을은 크게 */
  zoom: 1.4,
  townZoom: 1.7,
};

export const LIGHTING = {
  /** 어둠의 짙기 (0=밝음, 1=완전 암흑) */
  darkness: 0.94,
  /** 캐릭터 횃불 반경 (화면 픽셀) */
  torchRadius: 370,
  /** 횃불 깜빡임 정도 (0~1) */
  torchFlicker: 0.04,
  /** 바닥 아이템·강화석의 자체 발광 반경 */
  itemGlowRadius: 70,
  stoneGlowRadius: 110,
  /** 스킬 이펙트 발광 반경 */
  effectGlowRadius: 160,
};

/** 마을: 안전 구역 */
export const TOWN = {
  /** 마을의 어둠 (필드보다 밝음) */
  darkness: 0.72,
  /** 체력·마나 회복 배율 */
  regenMul: 6,
  /** 시설과 상호작용하는 거리 (칸) */
  useRange: 1.8,
};

export const FOG = {
  count: 14,
  alpha: 0.07,
  driftSpeed: 0.25, // 월드 단위/초
};

/** 배터리 절약을 켰을 때 1초에 그리는 횟수 (유저: 폰 발열) */
export const SAVER_FPS = 30;
