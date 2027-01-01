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
  itemGlowRadius: 55,
  stoneGlowRadius: 80,
  /** 스킬 이펙트 발광 반경 */
  effectGlowRadius: 160,
  /** 어둠 사냥 (늑대 군주): 가장 어두울 때의 짙기와 횃불 크기 배율. 바닥 표시는 제 빛이 있어서 잘 보인다 */
  hunt: { darkness: 0.985, torch: 0.5 },
};

/** 마을: 안전 구역 */
export const TOWN = {
  /** 마을의 어둠 (필드보다 밝음) */
  darkness: 0.72,
  /** 체력·마나 회복 배율 */
  regenMul: 6,
  /** 시설과 상호작용하는 거리 (칸) */
  useRange: 1.8,
  /** 마을 이름표가 올라갈 수 있는 맨 위 (화면 px, 이름·레벨 줄 아래) */
  labelTop: 48,
};

/** 명예의 단상에 가까이 가면 화면을 올리는 양 (픽셀), 다 올리는 거리·올리기 시작하는 거리 (칸) */
export const PODIUM_VIEW = { lift: 55, near: 5, far: 9 };

export const FOG = {
  count: 14,
  alpha: 0.07,
  driftSpeed: 0.25, // 월드 단위/초
};

/** 배터리 절약을 켰을 때 1초에 그리는 횟수 (유저: 폰 발열) */
/** 가방 화살표(▲ ↕) 판단 (core/compare.ts) */
export const COMPARE = {
  /** 무기 / 방어구 / 장신구: 공격·버티기를 얼마나 중요하게 볼지 */
  weights: { weapon: { off: 1, def: 0.35 }, armor: { off: 0.7, def: 1 }, jewel: { off: 1, def: 1 } },
  /** 이만큼(합친 점수)은 올라야 ▲ */
  minGain: 0.003,
  /** 하나는 이만큼 넘게 오르고 하나는 이만큼 넘게 내리면 ↕ */
  clash: 0.12,
  /** 스킬 레벨 1 = 공격력 몇 배로 칠지, 보스·정예 피해와 저항을 얼마나 칠지 */
  perSkillLevel: 0.06,
  bossWeight: 0.5,
  resistWeight: 0.4,
};

/** 추가 옵션이 나올 수 있는 최고의 이만큼(비율) 이상이면 "(최고 N)" 글자를 금색으로 (유저 결정 12-31) */
export const GOOD_ROLL = 0.8;

/** 지옥문 (다음 장 문) 화면 크기 배율 (유저: 너무 큼 → 60%, 캐릭터 키의 2.5배쯤) */
export const ACT_GATE_SCALE = 0.38;
/** 소품 그림에서 발이 놓이는 높이 (위에서부터 비율). tools/blender/dark_props.py 의 넷째 값. 모두 2배로 찍어 절반으로 */
export const PROP_FOOT = { chest: 0.76, altar: 0.72, actGate: 0.84 };
/** 마을 ↔ 들판 입구 (tools/blender/props_all.py gate_arch, 2배 크기). labelY = 들보 높이 (이름표가 간판처럼 붙음), fire = 기둥 위 화로 자리 (화면 px) */
export const TOWN_GATE = { scale: 0.5, originY: 0.84, labelY: 104, fireX: 65, fireY: 112, bowlY: 105, light: 120, fadeAlpha: 0.55 };
/** 지옥문: 보스가 문에서 이보다 멀리서 죽었을 때만 그 근처로 옮김 (칸) / 옮길 때 다른 시설과 떨어질 거리 */
export const ACT_GATE_MOVE = { ifFarther: 22, apart: 8 };

export const FPS_CAPS = [0, 60, 30] as const;
/** 마을이거나 창을 연 동안의 화면 속도 (유저: 발열). '최대'를 고른 사람은 그대로 */
export const FPS_IDLE = 30;
/**
 * 화면 속도 제한 여유 (ms). Phaser 는 쌓인 시간이 딱 1/60초를 넘어야 그려서, 60Hz 화면에 60 제한을 걸면 16.6 < 16.67 로 자꾸 한 장을 건너뜀 (버벅임)
 * → 이만큼 일찍 그려도 되게 해서 화면 주사율에 딱 맞춤
 */
export const FPS_CAP_SLACK_MS = 3;
