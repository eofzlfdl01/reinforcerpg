// 무기가 지나간 자국 (평타·내려찍기·회전베기). 유저: 하얀 반달이 어색하다 → 도끼날이 실제로 지나간 길을 따라 얇은 바람 자국.
// 길은 캐릭터 그림에서 날 위치를 장면마다 재서 잡았다 (발 = 0,0, 오른쪽을 볼 때의 화면 px. 왼쪽은 좌우 뒤집기). 그리는 곳은 render/bladeTrail.ts.

export type SwingAnim = 'attack' | 'smash' | 'leap';
/** front = 몸 앞에 그림 (아니면 몸 뒤) */
export interface SwingPath {
  pts: readonly (readonly [number, number])[];
  front: boolean;
}
/** f = 아래쪽을 볼 때(앞모습), b = 위쪽을 볼 때(뒷모습). 처음 → 맞는 순간 */
export type Swing = Record<'f' | 'b', SwingPath>;

export const BLADE_SWINGS: Record<'berserker' | 'paladin', Partial<Record<SwingAnim, Swing>>> = {
  berserker: {
    // 어깨 뒤 → 몸 앞을 가로질러
    attack: {
      f: { pts: [[-38, -66], [-34, -42], [-8, -25], [22, -28], [38, -41]], front: true },
      b: { pts: [[-14, -34], [16, -30], [42, -42], [45, -64], [28, -80]], front: true },
    },
    // 머리 위 → 앞 땅바닥
    smash: {
      f: { pts: [[-24, -64], [0, -88], [34, -76], [54, -40], [47, -2]], front: true },
      b: { pts: [[2, -80], [24, -94], [44, -80], [48, -54], [34, -32]], front: false },
    },
    // 뛰어들며 어깨 위 → 반대쪽 아래
    leap: {
      f: { pts: [[-30, -54], [-6, -76], [30, -62], [46, -32], [32, -6]], front: true },
      b: { pts: [[38, -44], [36, -74], [8, -88], [-24, -68], [-32, -30]], front: false },
    },
  },
  paladin: {
    attack: {
      f: { pts: [[-32, -63], [-19, -78], [4, -74], [24, -44], [32, -18]], front: true },
      b: { pts: [[-1, -47], [8, -73], [19, -84], [30, -71], [30, -49]], front: true },
    },
  },
};

/** 회전베기: 날이 도는 타원 (한 바퀴 8장면). start = 첫 장면의 각도(도), 장면마다 45도씩 반대로 돈다 */
export const BLADE_SPIN = { cy: -33, r: 46, start: 15, frames: 8 } as const;

export interface TrailLook {
  /** 날 쪽 색 / 안쪽으로 흩어지는 바람 색 */
  edge: number;
  wind: number;
  alpha: number;
  /** 자국 두께 (px) */
  width: number;
  life: number;
}

export type TrailId = 'basic' | 'smash' | 'smash20' | 'double' | 'leap' | 'whirl' | 'whirl20' | 'mace' | 'justice';
export const TRAIL_LOOK: Record<TrailId, TrailLook> = {
  basic: { edge: 0xf4e6e0, wind: 0xb83420, alpha: 1, width: 26, life: 0.22 },
  smash: { edge: 0xfbe4d8, wind: 0xc03016, alpha: 1, width: 28, life: 0.26 },
  smash20: { edge: 0xffa890, wind: 0xd8200e, alpha: 1, width: 34, life: 0.28 },
  double: { edge: 0xffd0c4, wind: 0xd4240e, alpha: 1, width: 27, life: 0.18 },
  leap: { edge: 0xfbe4d8, wind: 0xb83420, alpha: 1, width: 28, life: 0.24 },
  whirl: { edge: 0xf6e4dc, wind: 0xb8301a, alpha: 0.95, width: 32, life: 0.18 },
  whirl20: { edge: 0xffa088, wind: 0xe4200e, alpha: 1, width: 40, life: 0.22 },
  mace: { edge: 0xf0ece2, wind: 0x8c7c5c, alpha: 0.85, width: 18, life: 0.2 },
  justice: { edge: 0xfff2c0, wind: 0xe8a020, alpha: 0.95, width: 26, life: 0.24 },
};

/**
 * 회전베기: 날 자국 길이(도), 몹 몸 높이를 가르며 도는 칼바람(gale, 몹 앞에 그림: 발밑 자국은 몹에 가려 안 보였음), 스킬이 닿는 가장자리를 스치는 옅은 바람(wind).
 * hit = 살을 벨 때마다 자국이 이만큼 더 굵고 진해졌다가 fade(초당) 빠르기로 돌아옴
 */
export const WHIRL_TRAIL = {
  arc: 260, bladeOut: 14,
  galeR: 0.66, galeY: -30, galeArc: 175, galeLag: 14, galeAlpha: 0.55, galeWidth: 34, galeOver: 95,
  windArc: 170, windLag: 30, windAlpha: 0.5, windWidth: 24, windY: -10,
  hit: 0.5, fade: 7,
} as const;
