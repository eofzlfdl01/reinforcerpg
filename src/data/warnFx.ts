// 공격 바닥 안내: 맞을 자리의 땅이 공격 종류대로 변해 간다 (유저 2026-12-25: 똑같은 동그라미에 땅 갈라지는 모양은 구리다).
// 그림 만들기: tools/blender/ground_warn.py (크기·여백이 거기 값과 같아야 함). 그리기: entities/Hazards.ts

import type { Element } from './monsters';

/** slam 내려찍기 · fire 불 · cold 얼음 · poison 독 · rift 어둠과 균열 · sand 모래 · root 뿌리 */
export type WarnKind = 'slam' | 'fire' | 'cold' | 'poison' | 'rift' | 'sand' | 'root';

export const WARN = {
  /** 원 그림의 반쪽 = 맞는 반지름의 몇 배 */
  pad: 1.2,
  /** 나타나는 시간, 터진 뒤 사라지는 시간 (초) */
  fadeIn: 0.12,
  fadeOut: 0.16,
  /** 줄 그림: 위아래 여백 (반너비의 몇 배) */
  lanePad: 1.15,
  /** 숨결 부채꼴: 반각 (도), 그림 안에서 꼭짓점 자리 (0~1), 반지름 1 = 그림 너비의 몇 배 */
  cone: { half: 42, originX: 0.05 / 1.13, scale: 1.13 },
  /** 반지름이 이보다 크면 빛을 여러 곳에 */
  light: { base: 0.1, hot: 0.26 },
};

/** 모양별 한 장 크기 */
export const WARN_CELL = { disc: { w: 224, h: 224 }, lane: { w: 384, h: 96 }, cone: { w: 160, h: 218 }, fan: { w: 256, h: 256 }, gap: { w: 320, h: 320 } };
export type WarnShape = keyof typeof WARN_CELL;

/** 장 수 (시작 → 터지기 직전). 두 장을 겹쳐 넘기는데, 테두리가 움직이는 불·독은 촘촘해야 두 겹으로 안 보인다 */
export const warnFrames = (kind: WarnKind): number => (kind === 'fire' || kind === 'poison' ? 12 : 6);

/** 있는 그림: 원은 모두, 줄·부채꼴·반원은 쓰는 것만 */
export const WARN_SHEETS: { key: string; shape: WarnShape }[] = [
  ...['slam', 'fire', 'cold', 'poison', 'rift', 'sand', 'root', 'safe'].map((k) => ({ key: `warn_${k}`, shape: 'disc' as const })),
  ...['slam', 'fire'].map((k) => ({ key: `warn_${k}_lane`, shape: 'lane' as const })),
  ...['fire', 'cold', 'poison'].map((k) => ({ key: `warn_${k}_cone`, shape: 'cone' as const })),
  { key: 'warn_fire_fan', shape: 'fan' },
  { key: 'warn_slam_ring', shape: 'fan' }, // 안쪽이 빈 고리 (두 겹 내려찍기)
  { key: 'warn_root_gap', shape: 'gap' }, // 부채꼴 하나가 빠진 큰 원 (뿌리 파도)
];

/** 맞은 자리에 남는 흙 자국: 가짓수, 그림 반쪽 = 반지름의 몇 배 */
export const DENT = { key: 'fx_dent', w: 256, h: 128, n: 3, pad: 1.3 };

/** 원소에 맞는 바닥 안내 */
export function warnOf(el: Element): WarnKind {
  return el === 'fire' || el === 'cold' || el === 'poison' ? el : el === 'physical' ? 'slam' : 'rift';
}
