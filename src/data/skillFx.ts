// 스킬 이펙트의 그림·크기·색 표 (움직임은 render/skillFx.ts, 피해·범위는 data/skills*.ts).
// 그림 만들기: 물건 = tools/blender/skill_fx.py, 불꽃·폭발 = tools/blender/fx_sheets.py → public/art/fx

/** 한 장짜리 그림 (게임 표시 크기의 2배로 그려져 있음) */
export const FX_IMAGES = [
  'fx_hammer', 'fx_meteor', 'fx_iceshard', 'fx_icicle', 'fx_bonespear', 'fx_bonespike_0', 'fx_bonespike_1', 'fx_bonespike_2', 'fx_arrow',
  'fx_trap_open', 'fx_trap_shut', 'fx_bone_rib', 'fx_bone_long', 'fx_bone_skull', 'fx_shield', 'fx_thorns', 'fx_swirl', 'fx_pillar', 'fx_cut', 'fx_trail',
  'fx_char', 'fx_charglow',
] as const;

/** 장면 묶음: 한 장 크기와 장 수 (fx_sheets.py 와 같아야 함) */
export const FX_SHEETS: Record<string, { w: number; h: number; n: number; fps: number; ext?: string }> = {
  fx_flame: { w: 72, h: 112, n: 12, fps: 16 }, // 두 줄 = 두 가지 불꽃 (0~11, 12~23)
  fx_burn: { w: 104, h: 112, n: 24, fps: 24, ext: 'webp' }, // 타는 불 세 가지 (0~23, 24~47, 48~71)
  fx_blast: { w: 320, h: 244, n: 16, fps: 0, ext: 'webp' }, // 불길 폭발 두 가지 (0~15, 16~31). 장마다 보이는 때는 BLAST.at
  fx_firecomet: { w: 128, h: 60, n: 8, fps: 18 },
  fx_icecomet: { w: 128, h: 60, n: 8, fps: 18 },
  fx_puff: { w: 96, h: 96, n: 4, fps: 0 },
};

/** 불길 폭발: 실제 기체 계산으로 구운 장면 (tools/blender/fx_fire_sim.py) */
export const BLAST = {
  /** 장마다 나타나는 때 (초) — 계산할 때의 SHOTS 와 같다. 앞은 빠르게, 연기는 천천히 */
  at: [0.012, 0.03, 0.05, 0.075, 0.105, 0.14, 0.18, 0.225, 0.275, 0.33, 0.39, 0.455, 0.53, 0.61, 0.7, 0.8],
  kinds: 2,
  /** 그림에서 피해 범위 반지름 1 = 몇 픽셀, 바닥 가운데의 세로 자리 (0~1) */
  unit: 128,
  foot: 164 / 244,
  /** 불길 크기: 반지름 full 까지는 범위 그대로, 그보다 넓으면 조금씩만 커짐 (넓은 범위는 바닥의 그을음이 보여줌) */
  size: 0.78,
  full: 1,
  more: 0.38,
  /** 바닥에 남는 그을음·붉은 금 (초) */
  /** 바닥 자국·불빛 크기 (피해 범위의 몇 배) */
  charSize: 0.62,
  charLife: 3.5,
  charAlpha: 0.8,
  glowLife: 1.5,
  /** 이 시간 안에 비슷한 자리에서 또 터지면 자국을 겹치지 않음 (연달아 쏘면 새까매짐) */
  charGap: 0.9,
  /** 튀는 불티: 기본 수 + 반지름마다, 최대 */
  cinders: { base: 5, perRadius: 4, max: 16 },
};

/** 바닥에서 계속 타는 불 (화염벽, 메테오 자리) */
export const BURN = {
  kinds: 3,
  /** 그림에서 바닥의 세로 자리 (0~1) */
  foot: 92 / 112,
  /** 화염벽: 불꽃 사이 (칸), 불꽃 크기 */
  wall: { gap: 0.4, scale: [1.0, 1.4] as const, jitter: 0.12 },
  /** 불타는 땅: 반지름 1칸마다 불꽃 수, 불꽃 크기 */
  ground: { perRadius: 2.6, scale: [0.6, 1.05] as const },
  /** 바닥의 붉은 금: 진하기 (숨쉬듯 흔들림) */
  crack: 0.6,
  /** 바닥에 번지는 불빛 진하기 */
  glow: 0.24,
};

/** 날아가는 것의 모습 */
export interface ShotLook {
  /** 'zap' = 그림 없이 지직거리는 번개 줄기 */
  tex: string;
  scale: number;
  tint?: number;
  /** 빛나게 겹치기 */
  add?: boolean;
  /** 뒤에 끌고 가는 불·서리 덩이 */
  behind?: { tex: string; scale: number };
  /** 지나온 길에 남는 빛줄기 */
  trail?: { color: number; width: number; len: number };
  /** 둘레를 밝히는 반지름 (px) */
  light?: number;
  /** 맞은 자리 */
  hit?: 'fire' | 'ice' | 'spark' | 'bone' | 'wind';
}

const ARROW = 'fx_arrow';
export const SHOT_LOOK: Record<string, ShotLook> = {
  arrow: { tex: ARROW, scale: 0.5 },
  magicMissile: { tex: 'fx_icecomet', scale: 0.42, tint: 0xd8a8ff, add: true, light: 70 },
  minionBolt: { tex: 'fx_icecomet', scale: 0.42, tint: 0xa8e0ff, add: true, light: 60 },
  // 마법사
  fireBolt: { tex: 'fx_firecomet', scale: 0.62, add: true, light: 110, hit: 'fire' },
  fireball: { tex: 'fx_firecomet', scale: 1.15, add: true, light: 170, hit: 'fire' },
  frostBolt: { tex: 'fx_icecomet', scale: 0.66, add: true, light: 100, hit: 'ice' },
  iceShard: { tex: 'fx_iceshard', scale: 0.6, trail: { color: 0x90d0ff, width: 9, len: 70 }, light: 90, hit: 'ice' },
  chargedBolt: { tex: 'zap', scale: 1, tint: 0xb090ff, light: 70, hit: 'spark' },
  // 궁수
  aimedShot: { tex: ARROW, scale: 0.62, trail: { color: 0xc8ff90, width: 7, len: 170 }, light: 60, hit: 'wind' },
  multishot: { tex: ARROW, scale: 0.5, trail: { color: 0xe8e0c0, width: 3, len: 34 } },
  pierceShot: { tex: ARROW, scale: 0.68, trail: { color: 0x70ffa8, width: 15, len: 230 }, light: 80, hit: 'wind' },
  fireArrow: { tex: ARROW, scale: 0.54, behind: { tex: 'fx_firecomet', scale: 0.62 }, light: 100, hit: 'fire' },
  coldArrow: { tex: ARROW, scale: 0.54, behind: { tex: 'fx_icecomet', scale: 0.62 }, light: 90, hit: 'ice' },
  explosiveArrow: { tex: ARROW, scale: 0.6, behind: { tex: 'fx_firecomet', scale: 0.95 }, light: 140, hit: 'fire' },
  // 강령술사
  boneSpear: { tex: 'fx_bonespear', scale: 0.62, trail: { color: 0xb8c8a0, width: 9, len: 80 }, hit: 'bone' },
};

/** 켜둔 스킬이 몸에 보이는 모습 (유저에게 알려 준 문제: 켜도 아무 표시가 없음). 바닥 원 하나로 때우지 않는다 */
export interface BuffLook {
  /** 켤 때 퍼지는 색 */
  color: number;
  /** 몸 둘레를 도는 것 */
  orbit?: { tex: string[]; n: number; rx: number; ry: number; h: number; scale: number; spin: number; roll?: number; tint?: number; add?: boolean; alpha?: number };
  /** 발밑 무늬 (도는 문양) */
  floor?: { tex: string; r: number; spin: number; alpha: number };
  /** 발밑에 놓인 물건 (돌지 않음) */
  ground?: { tex: string; scale: number; alpha: number };
  /** 피어오르는 알갱이 */
  motes?: { colors: number[]; every: number; rx: number };
  /** 몸 둘레 작은 불꽃 */
  flames?: { n: number; rx: number; scale: number; tint: number; alpha: number; spin: number };
  /** 위에서 비추는 옅은 빛 */
  ray?: { color: number; w: number; h: number; alpha: number };
  /** 이따금 퍼지는 고리 */
  pulse?: { color: number; every: number; r: number };
}
export const BUFF_LOOK: Record<string, BuffLook> = {
  frenzy: { color: 0xff2818, flames: { n: 5, rx: 24, scale: 0.34, tint: 0xff5038, alpha: 0.75, spin: 0.7 }, motes: { colors: [0xff3020, 0xff6030, 0xc01010], every: 0.12, rx: 26 } },
  battleCry: { color: 0xffa030, pulse: { color: 0xffa040, every: 1.1, r: 1.35 }, motes: { colors: [0xffc060, 0xff9030, 0xffe0a0], every: 0.08, rx: 30 } },
  holyShield: { color: 0xffe490, orbit: { tex: ['fx_shield'], n: 3, rx: 36, ry: 14, h: 34, scale: 0.3, spin: 1.7, alpha: 0.95 } },
  frostArmor: { color: 0x80c8ff, orbit: { tex: ['fx_icicle'], n: 5, rx: 34, ry: 13, h: 34, scale: 0.36, spin: 1.3, alpha: 0.95 }, motes: { colors: [0xa0dcff, 0xffffff], every: 0.16, rx: 30 } },
  arcanePower: { color: 0xa060ff, floor: { tex: 'fx_sigil_arcane', r: 1.25, spin: 0.6, alpha: 0.7 }, motes: { colors: [0xa870ff, 0xd8b0ff, 0x7080ff], every: 0.1, rx: 34 } },
  focus: { color: 0x80ff90, floor: { tex: 'fx_reticle', r: 1.1, spin: -0.45, alpha: 0.6 }, motes: { colors: [0xa0ffa0], every: 0.3, rx: 26 } },
  boneArmor: { color: 0xe0dcc0, orbit: { tex: ['fx_bone_rib', 'fx_bone_long', 'fx_bone_skull', 'fx_bone_rib', 'fx_bone_long'], n: 5, rx: 35, ry: 14, h: 34, scale: 0.44, spin: 1.5, roll: 0.9 } },
  thornsAura: { color: 0xd8a080, ground: { tex: 'fx_thorns', scale: 0.4, alpha: 0.95 } },
  holyFireAura: { color: 0xffd060, flames: { n: 8, rx: 58, scale: 0.42, tint: 0xffe8a0, alpha: 0.85, spin: 0.55 } },
  blessingAura: { color: 0xc8ffb0, ray: { color: 0xe8ffc0, w: 84, h: 210, alpha: 0.42 }, motes: { colors: [0xf0ffb0, 0xa8ff90], every: 0.12, rx: 34 } },
};

/** 저주·공포에 걸린 몹 머리 위 표시 (폰이 버겁지 않게 한 번에 이만큼만) */
export const MARKS = { size: 26, max: 26, maxLow: 12 };

/** 연달아 쏘는 작은 폭발(불·냉기 화살): 맞는 범위는 그대로, 그림은 이 크기까지만 (유저: 불 이펙트가 과함, 몹을 가림) */
export const SMALL_BURST = { under: 1.5, look: 0.95 };
