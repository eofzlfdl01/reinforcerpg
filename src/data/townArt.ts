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
}

export const TOWN_ART: Record<string, TownArt> = {
  podium_1: { originY: 0.72 },
  podium_2: { originY: 0.69 },
  podium_3: { originY: 0.67 },
  plaza: { originY: 0.5, flat: true },
  brazier: { originY: 0.86, block: [0.9, 0.9] },
  banner: { originY: 0.9 },
  rift_gate: { originY: 0.82, block: [2, 2] },
  rift_swirl: { originY: 0.5 },
  forge: { originY: 0.79, block: [1.5, 1.1], half: 45, light: { up: 35, r: 120 } },
  weapon_rack: { originY: 0.76, block: [1.2, 0.8], half: 40 },
  armor_stand: { originY: 0.84, block: [0.9, 0.9], half: 25 },
  supplies: { originY: 0.68, block: [1.1, 1.1], half: 40 },
  forest_hut: { originY: 0.69, block: [2.5, 2.1], half: 105, light: { up: 25, r: 150 } },
  forest_tent: { originY: 0.66, block: [2.2, 1.9], half: 90 },
  forest_wagon: { originY: 0.66, block: [1.7, 1.5], half: 70 },
  forest_woodpile: { originY: 0.62, block: [1.3, 1.1], half: 50 },
  forest_cauldron: { originY: 0.68 },
  forest_lantern: { originY: 0.88 },
  // 2장 썩은 나루터 (여기부터 tools/blender/town_acts.py)
  swamp_hut: { originY: 0.72, block: [2.4, 2], half: 95, light: { up: 45, r: 140 } },
  swamp_dock: { originY: 0.6, block: [3, 1.9], half: 60 },
  swamp_boat: { originY: 0.62, block: [2, 0.9], half: 65 },
  swamp_nets: { originY: 0.72, block: [2, 0.9], half: 60 },
  swamp_stakes: { originY: 0.74, block: [1.2, 0.9], half: 40 },
  swamp_lantern: { originY: 0.88 },
  swamp_fire: { originY: 0.62 },
  // 3장 모래 무덤 마을
  desert_house: { originY: 0.7, block: [2.3, 2], half: 95, light: { up: 30, r: 140 } },
  desert_stall: { originY: 0.7, block: [2, 1.6], half: 80 },
  desert_rug: { originY: 0.5, flat: true },
  desert_well: { originY: 0.72, block: [1.3, 1.3], half: 45 },
  desert_jars: { originY: 0.68, block: [1.1, 1.1], half: 40 },
  desert_ruin: { originY: 0.68, block: [2.2, 1.1], half: 70 },
  desert_lamp: { originY: 0.88 },
  desert_fire: { originY: 0.62 },
  // 4장 눈보라 요새
  snow_cabin: { originY: 0.7, block: [2.5, 2.1], half: 105, light: { up: 25, r: 150 } },
  snow_tent: { originY: 0.72, block: [2, 2], half: 65 },
  snow_furs: { originY: 0.72, block: [1.9, 0.9], half: 60 },
  snow_sled: { originY: 0.66, block: [1.9, 0.9], half: 60 },
  snow_wall: { originY: 0.72, block: [2, 1], half: 65 },
  snow_torch: { originY: 0.88 },
  snow_fire: { originY: 0.66 },
  // 5장 최후의 보루
  hell_church: { originY: 0.78, block: [3, 1.1], half: 100, light: { up: 70, r: 150 } },
  hell_tent: { originY: 0.7, block: [2.1, 1.9], half: 85 },
  hell_cage: { originY: 0.84, block: [1.1, 0.9], half: 40 },
  hell_chains: { originY: 0.8, block: [1.1, 1.1], half: 40, light: { up: 50, r: 90 } },
  hell_brazier: { originY: 0.86, block: [0.9, 0.9] },
  hell_crack: { originY: 0.5, flat: true, light: { up: 0, r: 90 } },
  hell_fire: { originY: 0.65 },
  ...Object.fromEntries(['swamp', 'desert', 'snow', 'hell'].flatMap((k) => [0, 1].map((v) => [`${k}_fence_${v}`, { originY: 0.76, half: 30 }]))),
};

/** 어느 마을에나 있는 그림 */
export const COMMON_TOWN_ART = ['podium_1', 'podium_2', 'podium_3'];

/** 단상 받침 크기 (유저: 조금 큰 것 같다). 사람 키·받침 높이는 data/rank.ts STATUES */
export const PODIUM_SCALE = 0.85;

/** 균열 문 크기, 안에서 도는 소용돌이: 가운데 높이, 가로·세로 배율 (구멍 모양), 1초에 도는 각도 */
export const RIFT_GATE = { scale: 0.85, up: 79, scaleX: 0.4, scaleY: 0.475, spin: -28 };
