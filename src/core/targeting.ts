// 소프트 타겟팅과 근접 타격 판정 (설계서 3장). 순수 로직.

import { angleBetween, type Vec2 } from './vec';

export interface Targetable extends Vec2 {
  radius: number;
  alive: boolean;
}

/** 조이스틱 방향 우선 고려 각도 (라디안) */
const PREFER_CONE = Math.PI / 3;

/**
 * 가장 가까운 적을 고른다. 조이스틱을 기울이고 있으면 그 방향 부채꼴 안의 적을 우선.
 * @returns 고른 대상의 인덱스, 없으면 -1
 */
export function pickSoftTarget(
  from: Vec2,
  targets: readonly Targetable[],
  range: number,
  preferDir: Vec2 | null,
): number {
  let best = -1;
  let bestScore = Infinity;
  const hasDir = preferDir !== null && (preferDir.x !== 0 || preferDir.y !== 0);
  for (let i = 0; i < targets.length; i++) {
    const t = targets[i];
    if (!t.alive) continue;
    const dx = t.x - from.x;
    const dy = t.y - from.y;
    const d = Math.sqrt(dx * dx + dy * dy) - t.radius;
    if (d > range) continue;
    let score = d;
    if (hasDir) {
      const a = angleBetween(dx, dy, preferDir!.x, preferDir!.y);
      // 방향 밖의 적은 거리 패널티
      if (a > PREFER_CONE) score += range;
    }
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}

/** 부채꼴(arcDeg) 안, 사거리(reach) 안의 대상 인덱스 목록 */
export function targetsInArc(
  from: Vec2,
  facing: Vec2,
  targets: readonly Targetable[],
  reach: number,
  arcDeg: number,
): number[] {
  const half = (arcDeg * Math.PI) / 360;
  const out: number[] = [];
  for (let i = 0; i < targets.length; i++) {
    const t = targets[i];
    if (!t.alive) continue;
    const dx = t.x - from.x;
    const dy = t.y - from.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d - t.radius > reach) continue;
    // 아주 가까이 붙은 적은 각도 무관하게 맞음
    if (d > t.radius + 0.2 && angleBetween(dx, dy, facing.x, facing.y) > half) continue;
    out.push(i);
  }
  return out;
}

/** 원 범위 안의 대상 인덱스 목록 */
export function targetsInRadius(from: Vec2, targets: readonly Targetable[], radius: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < targets.length; i++) {
    const t = targets[i];
    if (!t.alive) continue;
    const dx = t.x - from.x;
    const dy = t.y - from.y;
    const r = radius + t.radius;
    if (dx * dx + dy * dy <= r * r) out.push(i);
  }
  return out;
}
