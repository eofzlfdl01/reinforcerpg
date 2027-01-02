// 균열 층: 힘·보상 배율, 어디까지 열렸는지, 처음 깬 층 보상. 순수 로직 (데이터: data/riftFloor.ts).
// [ONLINE] 몇 층을 깼는지와 보상은 서버가 확정해야 한다.

import type { Difficulty } from '../data/difficulty';
import { RIFT_FLOOR as F } from '../data/riftFloor';
import type { Character } from './character';
import type { Rng } from './rng';

type Climber = Pick<Character, 'riftCleared' | 'riftPick'>;

/** 층이 없는 균열(일반)은 0 */
export const floorsIn = (d: Difficulty): boolean => d === F.difficulty;
/** 들어갈 수 있는 가장 깊은 층 */
export const openFloor = (c: Climber): number => (c.riftCleared ?? 0) + 1;
/** 균열 문에서 고른 층 (안 골랐으면 새로 열린 층) */
export const pickedFloor = (c: Climber): number => Math.max(1, Math.min(openFloor(c), Math.floor(c.riftPick ?? openFloor(c))));
export const isLordFloor = (floor: number): boolean => floor > 0 && floor % F.lordEvery === 0;

/** 1층 = 모두 1배 */
export function floorMul(floor: number): { hp: number; damage: number; reward: number; stones: number } {
  const n = Math.max(0, floor - 1);
  return { hp: F.hpPer ** n, damage: F.damagePer ** n, reward: 1 + F.rewardPer * n, stones: 1 + F.stonePer * n };
}

/** 평균 x개: 1.4면 1개에 40% 로 하나 더 */
export const rollCount = (rng: Rng, x: number): number => Math.floor(x) + (rng.next() < x - Math.floor(x) ? 1 : 0);

export interface FloorPrize {
  gold: number;
  stones: number;
  goldStones: number;
  protect: number;
}
export function firstPrize(floor: number): FloorPrize {
  const P = F.first;
  return { gold: P.gold * floor, stones: P.stones * floor, goldStones: P.goldStones, protect: isLordFloor(floor) ? P.protect : 0 };
}

/** 층을 깸. 처음 깬 층이면 보상을 주고 다음 층을 연다 (아니면 null) */
export function clearFloor(c: Character, floor: number): FloorPrize | null {
  if (floor !== openFloor(c)) return null;
  const p = firstPrize(floor);
  c.riftCleared = floor;
  c.riftPick = floor + 1;
  c.gold += p.gold;
  c.stones += p.stones;
  c.goldStones = (c.goldStones ?? 0) + p.goldStones;
  c.protectScrolls += p.protect;
  return p;
}
