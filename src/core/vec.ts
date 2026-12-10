// 간단한 2D 벡터 도구 (월드 좌표, 단위 = 칸)

export interface Vec2 {
  x: number;
  y: number;
}

export function len(x: number, y: number): number {
  return Math.sqrt(x * x + y * y);
}

export function dist(a: Vec2, b: Vec2): number {
  return len(a.x - b.x, a.y - b.y);
}

export function dist2(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

export function normalize(x: number, y: number): Vec2 {
  const l = len(x, y);
  return l > 1e-6 ? { x: x / l, y: y / l } : { x: 0, y: 0 };
}

/** 두 방향 사이 각도 (라디안, 0~π) */
export function angleBetween(ax: number, ay: number, bx: number, by: number): number {
  const la = len(ax, ay);
  const lb = len(bx, by);
  if (la < 1e-6 || lb < 1e-6) return 0;
  const c = Math.max(-1, Math.min(1, (ax * bx + ay * by) / (la * lb)));
  return Math.acos(c);
}
