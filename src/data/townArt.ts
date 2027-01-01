// 마을 물건 그림 (public/art/town/<이름>.png, 만들기: tools/blender/town_props.py). 게임 크기의 2배로 찍어 절반으로 놓음.

export interface TownArt {
  /** 그림에서 발이 닿는 높이 (tools/blender/town_props.py JOBS 와 같게) */
  originY: number;
  /** 막는 자리: 가로(x)·세로(y) 칸. 없으면 지나갈 수 있음 */
  block?: [number, number];
  /** 바닥에 깔리는 그림 */
  flat?: boolean;
  /** 뒤에 선 캐릭터를 가리는 폭의 절반 (화면 픽셀) */
  half?: number;
  /** 어둠을 밝히는 빛: 발에서 위로 몇 픽셀, 반지름 */
  light?: { up: number; r: number };
  /** 그 위에서 타는 불 (움직임은 render/live.ts) */
  fire?: FireSpot;
  /** 일렁이는 빛 그림이 따로 있음 (…_glow.webp, 두 장) */
  glow?: boolean;
}

export interface FireSpot {
  /** 불길마다 [옆으로, 발에서 위로, 크기, 폭 배수] (게임 픽셀) */
  flames: [number, number, number, number?][];
  /** 불빛 번짐의 폭. glowUp 이 있으면 바닥이 아니라 그 높이에 */
  glow: number;
  glowUp?: number;
  /** 떠오르는 불티 수 */
  cinders: number;
}

/** 마을 불의 공통 모습. speed = 불길이 넘실대는 빠르기 (스킬 불보다 느긋하게) */
export const TOWN_FIRE = {
  kinds: 3,
  /** 그림에서 불자리의 세로 자리 (0~1) */
  foot: 116 / 132,
  speed: [0.85, 1.05],
  alpha: 0.95,
  glow: { color: 0xff7a28, alpha: 0.2 },
  cinder: { wait: [0.5, 3], life: [0.9, 1.7], up: [26, 62], scale: [0.28, 0.5] },
};

/** 마을 입구 문의 화로 하나 (불자리가 원점) */
export const GATE_FIRE: FireSpot = { flames: [[0, 0, 0.62, 1.1]], glow: 90, glowUp: 14, cinders: 1 };
/** 첫 화면 야영지: 가운데 모닥불, 뒤쪽 횃불 */
export const CAMP_FIRE: FireSpot = { flames: [[0, 9, 0.56, 1.1], [-7, 5, 0.38], [7, 4, 0.42]], glow: 120, cinders: 0 };
export const CAMP_TORCH: FireSpot = { flames: [[0, 52, 0.3]], glow: 40, glowUp: 58, cinders: 0 };

/** 용암·균열 틈의 빛: 진하기(마을 / 들판 — 들판은 수가 많고 위험 표시와 헷갈리지 않게 어둡게), 두 빛이 번갈아 드는 빠르기, 숨쉬는 빠르기와 폭 */
export const GROUND_GLOW = { town: 0.5, field: 0.3, speed: 0.8, breath: 1.9, swing: 0.12 };

/** 들판 바닥 무늬 (art/fx/gm_<땅>.webp, 만들기: tools/blender/ground_marks.py): 한 장 크기, 가짓수, 놓는 크기 */
export const GROUND_MARK = { w: 256, h: 128, n: 4, scale: 0.5 };
/** 빛이 일렁이는 땅 */
export const GROUND_GLOWING = ['hell', 'rift'];

export const TOWN_ART: Record<string, TownArt> = {
  podium_1: { originY: 0.72 },
  podium_2: { originY: 0.69 },
  podium_3: { originY: 0.67 },
  plaza: { originY: 0.5, flat: true },
  brazier: { originY: 0.86, block: [0.9, 0.9], fire: { flames: [[0, 42, 0.68, 1.1]], glow: 80, glowUp: 58, cinders: 1 } },
  banner: { originY: 0.9 },
  rift_gate: { originY: 0.82, block: [2, 2] },
  rift_swirl: { originY: 0.5 },
  forge: { originY: 0.79, block: [1.5, 1.1], half: 45, light: { up: 35, r: 120 }, fire: { flames: [[-6, 31, 0.34], [7, 30, 0.42]], glow: 80, glowUp: 40, cinders: 2 } },
  weapon_rack: { originY: 0.78, block: [1.2, 0.8], half: 42 },
  armor_stand: { originY: 0.86, block: [0.9, 0.9], half: 30 },
  supplies: { originY: 0.68, block: [1.1, 1.1], half: 40 },
  forest_hut: { originY: 0.69, block: [2.5, 2.1], half: 105, light: { up: 25, r: 150 } },
  forest_tent: { originY: 0.66, block: [2.2, 1.9], half: 90 },
  forest_wagon: { originY: 0.66, block: [1.7, 1.5], half: 70 },
  forest_woodpile: { originY: 0.62, block: [1.3, 1.1], half: 50 },
  forest_cauldron: { originY: 0.68, fire: { flames: [[0, 5, 0.5, 1.15], [-10, 1, 0.46], [10, 0, 0.5]], glow: 210, cinders: 3 } },
  forest_lantern: { originY: 0.88 },
  // 2장 썩은 나루터 (여기부터 tools/blender/town_acts.py)
  swamp_hut: { originY: 0.72, block: [2.4, 2], half: 95, light: { up: 45, r: 140 } },
  swamp_dock: { originY: 0.6, block: [3, 1.9], half: 60 },
  swamp_boat: { originY: 0.62, block: [2, 0.9], half: 65 },
  swamp_nets: { originY: 0.72, block: [2, 0.9], half: 60 },
  swamp_stakes: { originY: 0.74, block: [1.2, 0.9], half: 40 },
  swamp_lantern: { originY: 0.88 },
  swamp_fire: { originY: 0.62, fire: { flames: [[1, 6, 0.74, 1.1], [-9, 1, 0.5], [9, 0, 0.54]], glow: 210, cinders: 3 } },
  // 3장 모래 무덤 마을
  desert_house: { originY: 0.7, block: [2.3, 2], half: 95, light: { up: 30, r: 140 } },
  desert_stall: { originY: 0.7, block: [2, 1.6], half: 80 },
  desert_rug: { originY: 0.5, flat: true },
  desert_well: { originY: 0.72, block: [1.3, 1.3], half: 45 },
  desert_jars: { originY: 0.68, block: [1.1, 1.1], half: 40 },
  desert_ruin: { originY: 0.68, block: [2.2, 1.1], half: 70 },
  desert_lamp: { originY: 0.88, fire: { flames: [[0, 62, 0.44]], glow: 60, glowUp: 74, cinders: 0 } },
  desert_fire: { originY: 0.62, fire: { flames: [[0, 16, 0.84, 1.1], [-11, 12, 0.54], [11, 11, 0.6]], glow: 210, cinders: 3 } },
  // 4장 눈보라 요새
  snow_cabin: { originY: 0.7, block: [2.5, 2.1], half: 105, light: { up: 25, r: 150 } },
  snow_tent: { originY: 0.72, block: [2, 2], half: 65 },
  snow_furs: { originY: 0.72, block: [1.9, 0.9], half: 60 },
  snow_sled: { originY: 0.66, block: [1.9, 0.9], half: 60 },
  snow_wall: { originY: 0.72, block: [2, 1], half: 65 },
  snow_torch: { originY: 0.88, fire: { flames: [[0, 62, 0.58]], glow: 70, glowUp: 78, cinders: 1 } },
  snow_fire: { originY: 0.66, fire: { flames: [[0, 8, 0.96, 1.15], [-12, 3, 0.62], [12, 2, 0.68]], glow: 250, cinders: 4 } },
  // 5장 최후의 보루
  hell_church: { originY: 0.78, block: [3, 1.1], half: 100, light: { up: 70, r: 150 } },
  hell_tent: { originY: 0.7, block: [2.1, 1.9], half: 85 },
  hell_cage: { originY: 0.84, block: [1.1, 0.9], half: 40 },
  hell_chains: { originY: 0.8, block: [1.1, 1.1], half: 40, light: { up: 50, r: 90 } },
  hell_brazier: { originY: 0.86, block: [0.9, 0.9], fire: { flames: [[0, 43, 0.74, 1.1]], glow: 86, glowUp: 60, cinders: 1 } },
  hell_crack_0: { originY: 0.5, flat: true, glow: true, light: { up: 0, r: 110 } },
  hell_crack_1: { originY: 0.5, flat: true, glow: true, light: { up: 0, r: 110 } },
  hell_crack_2: { originY: 0.5, flat: true, glow: true, light: { up: 0, r: 110 } },
  hell_fire: { originY: 0.65, fire: { flames: [[0, 9, 0.96, 1.2], [-17, 3, 0.64], [17, 2, 0.7], [1, -6, 0.54]], glow: 260, cinders: 4 } },
  ...Object.fromEntries(['swamp', 'desert', 'snow', 'hell'].flatMap((k) => [0, 1].map((v) => [`${k}_fence_${v}`, { originY: 0.76, half: 30 }]))),
};

/** 어느 마을에나 있는 그림 */
export const COMMON_TOWN_ART = ['podium_1', 'podium_2', 'podium_3'];

/** 단상 받침 크기 (유저: 조금 큰 것 같다). 사람 키·받침 높이는 data/rank.ts STATUES */
export const PODIUM_SCALE = 0.85;

/** 균열 문 크기, 안에서 도는 소용돌이: 가운데 높이, 가로·세로 배율 (구멍 모양), 1초에 도는 각도 */
/** 균열 입장 연출 (밀리초): 열쇠가 날아가 꽂힘 → 깨짐 → 캐릭터가 끌려감 → 끝. zoom = 문 쪽으로 다가가는 정도, spin = 문이 도는 각도 */
export const RIFT_ENTRY = {
  /** 때 (ms): 열쇠 도착 → 깨짐 → 발이 떨어짐 → 앞쪽부터 흩어지기 시작 → 다 삼켜짐 → 균열로 */
  fly: 520, shatter: 900, lift: 1360, melt: 1690, gone: 1980, total: 2100,
  zoom: 1.18, spin: 1500, keySize: 46,
  /** 버티며 끌려가는 거리 (px)·기우는 각도 (라디안)·문에 닿을 때 크기 */
  drag: 17, lean: 0.2, shrink: 0.76,
  /** 삼켜진 뒤 화면이 문 속으로 파고드는 배율 */
  dive: 1.6,
};
/** 균열에 끌려갈 때 자세 (뒷모습 장면 번호): 움찔 → 발을 끌며 버팀 → 발이 떨어져 끌려감 */
export const RIFT_POSE: Record<string, { flinch: string; drag: string; fly: string }> = {
  berserker: { flinch: 'hit_1', drag: 'walk_4', fly: 'walk_3' },
  paladin: { flinch: 'hit_1', drag: 'walk_4', fly: 'walk_3' },
  necromancer: { flinch: 'hit_1', drag: 'walk_4', fly: 'walk_3' },
  mage: { flinch: 'hit_1', drag: 'walk_4', fly: 'walk_3' },
  archer: { flinch: 'hit_1', drag: 'walk_4', fly: 'walk_3' },
};
export const RIFT_GATE = { scale: 0.85, up: 79, scaleX: 0.4, scaleY: 0.475, spin: -28 };
/** 일반 균열을 처음 깰 때까지 문 둘레에서 숨쉬는 빛 (render/gateCall.ts): 한 번 숨쉬는 시간 (초), 밝기 [어두울 때, 밝을 때], 크기 (문 크기 기준) */
export const GATE_CALL = { sec: 2.6, alpha: [0.25, 0.85], halo: [330, 380], pool: [330, 130], color: 0x9a50ff, floor: 0x7a38e0, light: 230 } as const;
