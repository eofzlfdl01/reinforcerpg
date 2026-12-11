// 액트별 지역 분위기 (설계서 7장 표): 바닥 색, 나무 종류, 안개, 어둠, 바닥 장식 색

export type ThemeId = 'forest' | 'swamp' | 'desert' | 'snow' | 'hell' | 'rift';

export interface ThemeData {
  /** 걸을 수 있는 바닥 색 4종 */
  ground: number[];
  /** 막힌 숲 바닥 색 4종 */
  blocked: number[];
  /** 바닥 점 무늬 색 (밝은/어두운) */
  speck: [number, number];
  /** 나무 그림: tree = 잎 있는 나무 자리, deadTree = 앙상한 나무 자리 */
  treeTexture: 'tree' | 'pine' | 'cactus' | 'deadTree';
  deadTreeTexture: 'deadTree' | 'tomb' | 'spike';
  /** 그림에 입힐 색 (없으면 원래 색) */
  treeTint?: number;
  deadTreeTint?: number;
  rockTint?: number;
  /** 천막·울타리 색 */
  tentTint?: number;
  /** 잎 있는 나무 비율 */
  treeRatio: number;
  fogColor: number;
  fogAlpha: number;
  darkness: number;
  /** 핏자국 장식 색과 빛 (지옥의 용암, 늪의 독 웅덩이) */
  poolTint: number;
  poolGlow: number;
  /** 바닥 장식 밀도 배율 */
  poolChance: number;
}

export const THEMES: Record<ThemeId, ThemeData> = {
  forest: {
    ground: [0x2b2920, 0x29271f, 0x2f2b22, 0x26251d],
    blocked: [0x141611, 0x121410, 0x161812, 0x111310],
    speck: [0x3a3428, 0x1d1c16],
    treeTexture: 'tree', deadTreeTexture: 'deadTree', treeRatio: 0.65,
    fogColor: 0xaab0b4, fogAlpha: 0.08, darkness: 0.96,
    poolTint: 0x3d0a0a, poolGlow: 0, poolChance: 0.08,
  },
  swamp: {
    ground: [0x23281c, 0x21261a, 0x272c1e, 0x1f2418],
    blocked: [0x0f1610, 0x0e140e, 0x101810, 0x0c120c],
    speck: [0x34402a, 0x161c12],
    treeTexture: 'tree', deadTreeTexture: 'deadTree', treeTint: 0x8aa080, deadTreeTint: 0x6a7a5a, tentTint: 0x8aa070, treeRatio: 0.45,
    fogColor: 0x80c070, fogAlpha: 0.12, darkness: 0.95,
    poolTint: 0x4a8a2a, poolGlow: 0x60c040, poolChance: 0.3,
  },
  desert: {
    ground: [0x4a3e2a, 0x463a28, 0x4e422c, 0x433826],
    blocked: [0x2a2014, 0x281e12, 0x2c2216, 0x261c10],
    speck: [0x6a5a3a, 0x30281a],
    treeTexture: 'cactus', deadTreeTexture: 'tomb', rockTint: 0xc0a070, tentTint: 0xe0c090, treeRatio: 0.4,
    fogColor: 0xd0b080, fogAlpha: 0.1, darkness: 0.93,
    poolTint: 0x3d0a0a, poolGlow: 0, poolChance: 0.06,
  },
  snow: {
    ground: [0x5a6068, 0x565c64, 0x5e646c, 0x52585e],
    blocked: [0x22282e, 0x20262c, 0x242a30, 0x1e242a],
    speck: [0x8a909a, 0x3a4048],
    treeTexture: 'pine', deadTreeTexture: 'deadTree', deadTreeTint: 0xb0c0d0, rockTint: 0xa0b0c8, tentTint: 0xd0d8e0, treeRatio: 0.7,
    fogColor: 0xe0e8f0, fogAlpha: 0.13, darkness: 0.93,
    poolTint: 0x501010, poolGlow: 0, poolChance: 0.06,
  },
  hell: {
    ground: [0x2e1610, 0x2a140e, 0x321812, 0x28120c],
    blocked: [0x120606, 0x100505, 0x140707, 0x0e0404],
    speck: [0x5a2a14, 0x180808],
    treeTexture: 'deadTree', deadTreeTexture: 'spike', treeTint: 0x6a3020, deadTreeTint: 0x5a2018, rockTint: 0x8a4030, tentTint: 0x804040, treeRatio: 0.3,
    fogColor: 0xff6030, fogAlpha: 0.09, darkness: 0.94,
    poolTint: 0xff5010, poolGlow: 0xff6020, poolChance: 0.35,
  },
  rift: {
    ground: [0x2a1a30, 0x26182c, 0x2e1c34, 0x221628],
    blocked: [0x0e0812, 0x0c0610, 0x100a14, 0x0a060e],
    speck: [0x5a2a6a, 0x180a1c],
    treeTexture: 'deadTree', deadTreeTexture: 'spike', treeTint: 0x9050a0, deadTreeTint: 0x704080, rockTint: 0x8050a0, treeRatio: 0.3,
    fogColor: 0xc040ff, fogAlpha: 0.1, darkness: 0.92,
    poolTint: 0xb030ff, poolGlow: 0xc040ff, poolChance: 0.3,
  },
};
