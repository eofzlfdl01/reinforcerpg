// 스킬 이펙트의 그림·크기·색 표 (움직임은 render/skillFx.ts, 피해·범위는 data/skills*.ts).
// 그림 만들기: 물건 = tools/blender/skill_fx.py, 불꽃·폭발 = tools/blender/fx_sheets.py → public/art/fx

/** 한 장짜리 그림 (게임 표시 크기의 2배로 그려져 있음) */
export const FX_IMAGES = [
  'fx_hammer', 'fx_meteor', 'fx_iceshard', 'fx_frostbolt', 'fx_icicle', 'fx_bonespear', 'fx_boneshard_0', 'fx_boneshard_1', 'fx_boneshard_2', 'fx_arrow', 'fx_bombarrow',
  'fx_trap_open', 'fx_trap_shut', 'fx_bone_rib', 'fx_bone_long', 'fx_bone_skull', 'fx_shield', 'fx_swirl', 'fx_pillar', 'fx_cut', 'fx_trail',
  'fx_char', 'fx_charglow',
] as const;

/** 장면 묶음: 한 장 크기와 장 수 (fx_sheets.py 와 같아야 함) */
export const FX_SHEETS: Record<string, { w: number; h: number; n: number; fps: number; ext?: string }> = {
  fx_burn: { w: 104, h: 112, n: 24, fps: 24, ext: 'webp' }, // 타는 불 세 가지 (0~23, 24~47, 48~71)
  fx_holyburn: { w: 104, h: 112, n: 24, fps: 24, ext: 'webp' }, // 같은 불을 금빛으로 (신성 화염 오라)
  fx_hearth: { w: 84, h: 132, n: 24, fps: 20, ext: 'webp' }, // 마을 모닥불·횃불 세 가지 (위로 길게 타오름)
  fx_powder: { w: 320, h: 244, n: 16, fps: 0, ext: 'webp' }, // 화약 폭발 두 가지 (폭발 화살·덫)
  fx_blast: { w: 320, h: 244, n: 16, fps: 0, ext: 'webp' }, // 불길 폭발 두 가지 (0~15, 16~31). 장마다 보이는 때는 BLAST.at
  fx_firecomet: { w: 128, h: 64, n: 24, fps: 24, ext: 'webp' }, // 날아가는 불덩이 (바람에 뜯기는 불길을 계산)
  fx_wisp: { w: 128, h: 64, n: 24, fps: 24, ext: 'webp' }, // 같은 계산의 흰 기운 (물들여 씀)
  fx_puff: { w: 96, h: 96, n: 4, fps: 0 },
  fx_blood: { w: 170, h: 150, n: 36, fps: 0, ext: 'webp' }, // 피의 칼날: 방향 9 × 일렁임 4
  fx_bonehand: { w: 104, h: 132, n: 10, fps: 0, ext: 'webp' }, // 죽음의 손아귀 두 가지 (0~9, 10~19): 솟음 5, 움켜쥠 2, 가라앉음 3
  fx_flyshield: { w: 116, h: 92, n: 12, fps: 30, ext: 'webp' }, // 돌아오는 방패: 한 바퀴 12장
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
  /** 화약 폭발에서 튀는 나무·쇳조각 수, 그을음 진하기 */
  debris: 8,
  powderChar: 0.6,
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

/** 응징의 오라: 맞은 쪽에 빛의 방패가 번쩍이고 빛이 때린 적에게 튕겨 나감 (유저: 가시 말고 성기사답게) */
export const WARD_LOOK = {
  color: 0xffcc66,
  /** 몸에서 나온 거리·높이 (px), 방패 크기 (px), 보이는 시간 (초) */
  out: 26, height: 34, size: 58, life: 0.3,
  /** 방패가 다시 번쩍일 수 있는 사이 (초), 한꺼번에 날아가는 빛 수 */
  gap: 0.16, bolts: 6,
  /** 튕겨 나가는 빛: 날아가는 시간 (초), 길이, 두께 (px) */
  fly: 0.1, len: 54, width: 14,
};

/** 심판의 망치 (유저: 너무 크고 번쩍인다) */
export const HAMMER_LOOK = {
  scale: 0.42,
  /** 1초에 도는 각도 (라디안) */
  spin: 11,
  /** 뒤에 끌리는 빛 */
  trail: { color: 0xffc860, len: 58, width: 13, alpha: 0.42 },
  /** 망치 둘레 옅은 빛 */
  glow: { color: 0xffb840, size: 74, alpha: 0.2 },
  /** 땅에서 떠 있는 높이 */
  height: 24,
};

/** 돌아오는 방패 (유저: 타타탁 튕기는 걸로) */
export const SHIELD_LOOK = {
  tex: 'fx_flyshield', scale: 0.48, tint: 0xc9c2b6,
  /** 땅에서 떠 있는 높이 */
  height: 30,
  /** 뒤에 끌리는 빛 */
  trail: { color: 0xffc860, len: 74, width: 11, alpha: 0.5 },
  cut: { color: 0xffd890, len: 74 },
  /** 맞는 순간 멈칫 (초), 혼자 있는 적에게서 튕겨 나오는 거리 (칸) */
  bite: 0.035, rebound: 1.5,
  /** 돌아올 때 빠르기 (배), 잡는 거리, 이보다 멀어지면 그냥 손으로 (칸) */
  backSpeed: 1.25, grab: 0.45, lost: 16,
};

/** 날아가는 것의 모습 */
export interface ShotLook {
  /** 'zap' = 그림 없이 지직거리는 번개 줄기 */
  tex: string;
  scale: number;
  tint?: number;
  /** 빛나게 겹치기 */
  add?: boolean;
  /** 그림을 tint 한 빛깔로 채움 (메아리 화살) */
  fill?: boolean;
  /** 촉에 붙어 뒤로 흐르는 불·서리. at = 그림 가운데에서 촉까지 (px) */
  behind?: { tex: string; scale: number; at: number; tint?: number; alpha?: number };
  /** 지나온 길에 남는 빛줄기 (a = 진하기, smoke = 빛이 아니라 연기) */
  trail?: { color: number; width: number; len: number; a?: number; smoke?: boolean };
  /** 날아가며 흘리는 것 */
  drip?: 'ember' | 'frost' | 'fuse' | 'bone';
  /** 둘레를 밝히는 반지름 (px) */
  light?: number;
  /** 방향마다 그림이 따로 있는 것: 화면 오른쪽 위(-90도)~아래(90도)를 이만큼 나눔, 왼쪽은 뒤집어서. 방향마다 frames 장 */
  dirs?: { n: number; frames: number; fps: number };
  /** 맞은 자리 */
  hit?: 'blood' | 'fire' | 'ice' | 'spark' | 'bone' | 'wind' | 'powder';
}

const ARROW = 'fx_arrow';
export const SHOT_LOOK: Record<string, ShotLook> = {
  arrow: { tex: ARROW, scale: 0.36, trail: { color: 0xd8d0bc, width: 5, len: 46, a: 0.35 } },
  magicMissile: { tex: 'fx_wisp', scale: 0.62, tint: 0xa878e8, add: true, light: 55 },
  minionBolt: { tex: 'fx_wisp', scale: 0.58, tint: 0x78b8d8, add: true, light: 50 },
  // 마법사 (유저: 너무 밝고 꼬리가 꼬물거린다 → 하얀 공 머리와 휘는 꼬리를 없앰)
  fireBolt: { tex: 'fx_firecomet', scale: 0.72, drip: 'ember', light: 80, hit: 'fire' },
  fireball: { tex: 'fx_firecomet', scale: 1.4, drip: 'ember', light: 125, hit: 'fire' },
  frostBolt: { tex: 'fx_frostbolt', scale: 0.42, trail: { color: 0x8fb4cc, width: 11, len: 70, a: 0.34, smoke: true }, drip: 'frost', light: 60, hit: 'ice' },
  iceShard: { tex: 'fx_iceshard', scale: 0.5, trail: { color: 0x6aa8d0, width: 7, len: 110, a: 0.45 }, light: 55, hit: 'ice' },
  chargedBolt: { tex: 'zap', scale: 1, tint: 0x9c80f0, light: 55, hit: 'spark' },
  // 궁수 (유저: 화살이 너무 크고 정신없다 → 가늘고 작게, 불·서리는 촉에만)
  aimedShot: { tex: ARROW, scale: 0.42, trail: { color: 0xc4e8a0, width: 6, len: 120, a: 0.7 }, light: 45, hit: 'wind' },
  multishot: { tex: ARROW, scale: 0.32, trail: { color: 0xd8d0bc, width: 4, len: 36, a: 0.28 } },
  pierceShot: { tex: ARROW, scale: 0.44, trail: { color: 0x7ee0b0, width: 10, len: 180, a: 0.75 }, light: 55, hit: 'wind' },
  fireArrow: { tex: ARROW, scale: 0.38, behind: { tex: 'fx_firecomet', scale: 0.36, at: 21, alpha: 0.95 }, drip: 'ember', light: 70, hit: 'fire' },
  coldArrow: { tex: ARROW, scale: 0.38, behind: { tex: 'fx_wisp', scale: 0.34, at: 21, tint: 0x88c8f0, alpha: 0.75 }, drip: 'frost', light: 60, hit: 'ice' },
  // 폭발 화살은 불 마법이 아니라 화약: 화약통이 달린 화살, 타들어가는 심지, 잿빛 연기
  explosiveArrow: { tex: 'fx_bombarrow', scale: 0.46, trail: { color: 0x9a9088, width: 7, len: 120, a: 0.4, smoke: true }, drip: 'fuse', light: 50, hit: 'powder' },
  // 광전사: 초승달 모양의 핏물 칼날. 몹 앞뒤로 날아가는 방향마다 그림이 따로
  bloodBlade: { tex: 'fx_blood', scale: 0.62, dirs: { n: 9, frames: 4, fps: 14 }, light: 60, hit: 'blood' },
  // 강령술사
  // 뼈 창 (유저: 이펙트가 이상함): 부러진 뼈가 모인 긴 창, 뒤엔 옅은 뼛가루와 떨어져 나가는 조각
  boneSpear: { tex: 'fx_bonespear', scale: 0.56, trail: { color: 0xa89c80, width: 9, len: 80, a: 0.3, smoke: true }, drip: 'bone', hit: 'bone' },
};

/** 켜둔 스킬이 몸에 보이는 모습 (유저에게 알려 준 문제: 켜도 아무 표시가 없음). 바닥 원 하나로 때우지 않는다 */
export interface BuffLook {
  /** 켤 때 퍼지는 색 */
  color: number;
  /** 몸 둘레를 도는 것 */
  orbit?: { tex: string[]; n: number; rx: number; ry: number; h: number; scale: number; spin: number; roll?: number; tint?: number; add?: boolean; alpha?: number; /** 빛: 뒤집히지 않고 미끄러지듯 */ glide?: boolean };
  /** 발밑 무늬 (도는 문양) */
  floor?: { tex: string; r: number; spin: number; alpha: number };
  /** 피어오르는 알갱이 */
  motes?: { colors: number[]; every: number; rx: number };
  /** 발밑 땅에서 피었다 지는 불: every 초마다 하나, 그 자리에 남아 걸으면 자취가 됨 (범위는 스킬 반지름) */
  fire?: { every: number; life: [number, number]; scale: [number, number]; alpha: number; glow: number };
  /** 위에서 비추는 옅은 빛 */
  ray?: { color: number; w: number; h: number; alpha: number };
  /** 심장 뛰듯 몸 전체가 달아올랐다 식음 (몸 그림을 겹쳐 조금 부풀림) */
  beat?: { every: number; color: number; alpha: number; swell: number };
  /** 움직일 때만 남는 몸 잔상 */
  trail?: { every: number; color: number; alpha: number; life: number };
  /** 이따금 퍼지는 고리 */
  pulse?: { color: number; every: number; r: number };
  /** 하늘에서 비껴 드는 빛과 내려앉는 빛 알갱이 (수호의 빛) */
  grace?: boolean;
  /** 둘레를 도는 원소 구슬 (원소 융합) */
  orbs?: boolean;
}
export const BUFF_LOOK: Record<string, BuffLook> = {
  thornsAura: { color: 0xffcc66, motes: { colors: [0xffd880, 0xffbc50], every: 0.4, rx: 26 } },
  holyFireAura: { color: 0xffd060, fire: { every: 0.15, life: [0.8, 1.3], scale: [0.6, 0.95], alpha: 0.82, glow: 0.1 } },
  blessingAura: { color: 0xc8ffb0, ray: { color: 0xffeeb8, w: 78, h: 190, alpha: 0.26 }, motes: { colors: [0xffeeb0, 0xc8f0a0], every: 0.22, rx: 30 } },
  // 각성기 (몸 모습은 바뀌지 않고 둘레만)
  awBerserker: {
    color: 0xff3a20, beat: { every: 0.62, color: 0xff2408, alpha: 0.62, swell: 0.07 }, trail: { every: 0.05, color: 0xff2a10, alpha: 0.36, life: 0.3 },
    motes: { colors: [0xff5a30, 0xc01a0a], every: 0.1, rx: 26 },
  },
  awPaladin: { color: 0xffe2a0, grace: true },
  awMage: { color: 0xb090ff, orbs: true },
  awArcher: { color: 0x70e0a8, trail: { every: 0.07, color: 0x58d8a0, alpha: 0.34, life: 0.34 }, motes: { colors: [0x9ff0c4, 0x50c890], every: 0.16, rx: 26 } },
  awNecro: { color: 0x50e090, motes: { colors: [0x60f0a0, 0x2a9a60], every: 0.14, rx: 28 } },
};

/** 원소 융합: 속성마다 빛깔 */
export const FUSE_COLOR: Record<string, number> = { fire: 0xff7a2a, cold: 0x7ccfff, light: 0xa8a4ff };

/** 메아리 화살: 화살과 뒤따르는 분신의 빛깔 */
export const ECHO_LOOK = { arrow: 0x74e8b4, body: 0x4cc890, alpha: 0.5, life: 0.26, side: 26 };

/** 얼음 운석의 그림 (불 그림의 빛깔만 바꾼 것: tools/blender/fx_frostfire.py). 원소 융합을 배운 마법사만 불러온다 */
export const FROST_SHEETS: Record<string, string> = { fx_frostburn: 'fx_burn', fx_frostblast: 'fx_blast', fx_frostcomet: 'fx_firecomet' };
export const FROST_IMAGES = ['fx_icemeteor'];

/** 저주·공포에 걸린 몹 머리 위 표시 (폰이 버겁지 않게 한 번에 이만큼만) */
export const MARKS = { size: 26, max: 26, maxLow: 12 };

/** 화살비: 화살 사이 시간 (초, 반지름 3.4칸일 때), 크기, 땅에 꽂혀 있는 시간 */
export const ARROW_RAIN = { every: 0.03, everyLow: 0.06, scale: [0.3, 0.36] as const, stick: 0.9 };

/** 날아가며 흘리는 것: 이만큼 날 때마다 하나 (px) */
export const DRIP_GAP = { ember: 30, frost: 34, fuse: 16, bone: 90 };

/** 뼈 폭풍: 내 둘레를 도는 뼈 조각 (유저: 옅게, 번개처럼 떨어지지 않게) */
export const BONE_WHIRL = {
  n: 15, nLow: 9,
  /** 안쪽~바깥쪽 고리 (범위 반지름의 몇 배), 도는 빠르기, 뜬 높이 (px) */
  ring: [0.34, 0.98] as const, spin: 3.3, height: [8, 62] as const,
  scale: [0.4, 0.66] as const, alpha: 0.8, tint: 0xd8ccb0,
  wind: { color: 0xb8a988, alpha: 0.2 },
  fadeIn: 0.25, fadeOut: 0.35,
};

/** 죽음의 손아귀: 해골 손들이 솟는 때, 붙잡는 때(초), 끌어당기는 시간, 손 수 (바깥 고리 + 가운데) */
export const GRASP_LOOK = { grab: 0.22, pull: 0.32, ring: 9, ringLow: 6, mid: 4, scale: 0.5, color: 0x63c87a };

/** 연달아 쏘는 작은 폭발(불·냉기 화살): 맞는 범위는 그대로, 그림은 이 크기까지만 (유저: 불 이펙트가 과함, 몹을 가림) */
export const SMALL_BURST = { under: 1.5, look: 0.95 };
