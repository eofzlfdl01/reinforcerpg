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

/** 이 비율만큼 사거리 안에 들어와야 휘두른다 (끝에서 헛치지 않게) */
export const STRIKE_REACH = 0.85;

/**
 * 근접 공격을 누르고 있을 때 할 일.
 * 닿는 적이 있으면 때리고(strike), 없으면 조이스틱대로 걷는다(walk).
 * 조이스틱을 놓고 있으면 적에게 스스로 다가가고(approach), 둘레에 적이 없으면 허공에 휘두른다(swing).
 * @param gap 고른 적과의 틈 (몸 크기를 뺀 거리), 고른 적이 없으면 null
 * @param tapped 방금 톡 눌렀는지. 둘레에 적이 없으면 걷는 중에도 한 번은 휘두른다 (눌러도 반응이 없으면 고장처럼 보인다)
 */
export function meleeIntent(hasMove: boolean, gap: number | null, reach: number, tapped = false): 'strike' | 'walk' | 'approach' | 'swing' {
  if (gap !== null && gap <= reach * STRIKE_REACH) return 'strike';
  if (hasMove) return gap === null && tapped ? 'swing' : 'walk';
  return gap !== null ? 'approach' : 'swing';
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
