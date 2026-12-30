// 돌아오는 방패: 다음에 누구에게 튕길지. 순수 로직 (움직임·그림은 entities/PlayerAttacks.ts)

import type { Targetable } from './targeting';
import type { Vec2 } from './vec';

/**
 * 유저 결정(12-30): 적이 여럿이면 최대 9번, 하나뿐이면 최대 3번.
 * → 한 적은 perMob 번까지만 맞고, 다른 적이 가까이 있으면 덜 맞은 쪽부터. 갈 데가 없으면 지금 적을 다시, 그것도 안 되면 null (손으로 돌아감)
 */
export function nextBounce<T extends Targetable>(from: Vec2, now: T, mobs: readonly T[], hits: ReadonlyMap<T, number>, jump: number, perMob: number): T | null {
  let best: T | null = null;
  let score = Infinity;
  for (const m of mobs) {
    if (m === now || !m.alive) continue;
    const n = hits.get(m) ?? 0;
    const d = Math.hypot(m.x - from.x, m.y - from.y);
    if (n >= perMob || d > jump + m.radius) continue;
    const s = n * 100 + d;
    if (s < score) {
      score = s;
      best = m;
    }
  }
  if (best) return best;
  return now.alive && (hits.get(now) ?? 0) < perMob ? now : null;
}
