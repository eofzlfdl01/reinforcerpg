// 지진: 바로 앞에서 바위가 차례로 솟는 자리 (앞으로 갈수록 커짐). 조준 표시와 실제 타격이 같은 자리를 쓴다. 순수 로직.

import type { Vec2 } from './vec';

export interface QuakeSpot {
  x: number;
  y: number;
  r: number;
}

/** 첫 자리는 캐릭터에서 1칸 앞 */
const START = 1;

export function quakeSpots(from: Vec2, dir: Vec2, p: Record<string, number>): QuakeSpot[] {
  const out: QuakeSpot[] = [];
  for (let k = 0; k < Math.round(p.count); k++) {
    const d = START + k * p.spacing;
    out.push({ x: from.x + dir.x * d, y: from.y + dir.y * d, r: p.radius + k * p.radiusGrow });
  }
  return out;
}
