// 난수 생성기. 모든 확률 판정은 이 인터페이스를 거친다.
// [ONLINE] 온라인화 시 드랍·강화·재련·전투 판정의 난수는 서버에서 굴려야 한다 (클라이언트 조작 방지).

export interface Rng {
  /** 0 이상 1 미만 */
  next(): number;
}

/** 시드 고정 난수 (mulberry32). 같은 시드 → 같은 결과. 맵 생성 등에 사용 */
export class SeededRng implements Rng {
  private state: number;
  constructor(seed: number) {
    this.state = seed >>> 0;
  }
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

export const mathRng: Rng = { next: () => Math.random() };

export function randRange(rng: Rng, min: number, max: number): number {
  return min + (max - min) * rng.next();
}

export function randInt(rng: Rng, min: number, maxInclusive: number): number {
  return Math.floor(min + (maxInclusive - min + 1) * rng.next());
}

export function chance(rng: Rng, p: number): boolean {
  return rng.next() < p;
}

export function pick<T>(rng: Rng, arr: readonly T[]): T {
  return arr[Math.floor(rng.next() * arr.length)];
}

/** 가중치 표에서 하나 뽑기 */
export function weightedPick<K extends string>(rng: Rng, weights: Record<K, number>): K {
  const entries = Object.entries(weights) as [K, number][];
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rng.next() * total;
  for (const [k, w] of entries) {
    r -= w;
    if (r < 0) return k;
  }
  return entries[entries.length - 1][0];
}
