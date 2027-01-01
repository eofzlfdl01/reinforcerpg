// 균열 열쇠: 언제 필요한지, 어디서 얻는지 (data/riftKey.ts). 순수 로직.
// [ONLINE] 온라인에서는 열쇠를 얻고 쓰는 것을 서버가 확정해야 한다.

import { ACT_COUNT } from '../data/areas';
import { RIFT_KEY } from '../data/riftKey';
import { actProgress, type Character } from './character';
import { floorsIn, openFloor, pickedFloor } from './riftFloor';
import type { Rng } from './rng';

/** 균열 문이 열려 있는지: 그 난이도의 마지막 장 보스를 잡았거나, 전에 이미 균열을 다니던 캐릭터 */
export function riftOpen(c: Character): boolean {
  return actProgress(c, ACT_COUNT).bossKilled || !!c.riftRecords?.best?.[c.difficulty] || (floorsIn(c.difficulty) && ((c.riftCleared ?? 0) > 0 || riftKeyCount(c) > 0));
}

/** 일반 균열이 열렸는데 아직 한 번도 못 깼다: 마을의 균열 문이 반짝인다 */
export function riftWaiting(c: Character): boolean {
  return c.difficulty === 'normal' && actProgress(c, ACT_COUNT).bossKilled && !c.riftGift && !c.riftRecords?.best?.normal;
}

/** 지금 고른 층에 열쇠가 필요한지 (이미 깬 층만) */
export function riftKeyNeeded(c: Character): boolean {
  return floorsIn(c.difficulty) && pickedFloor(c) < openFloor(c);
}

/** 모아 둔 열쇠 수 */
export function riftKeyCount(c: Character): number {
  return c.riftKeyCount?.[c.difficulty] ?? 0;
}

export function riftKeyReady(c: Character): boolean {
  return riftOpen(c) && (!riftKeyNeeded(c) || riftKeyCount(c) > 0);
}

/** 균열에 들어가는 순간: 필요하면 1개 씀. 못 들어가면 false */
export function useRiftKey(c: Character): boolean {
  if (!riftKeyReady(c)) return false;
  if (riftKeyNeeded(c)) (c.riftKeyCount ??= {})[c.difficulty] = riftKeyCount(c) - 1;
  return true;
}

/** n개 받음. 최대를 넘는 만큼은 못 받는다. 실제로 받은 수 */
export function addRiftKeys(c: Character, n: number): number {
  const have = riftKeyCount(c);
  const got = Math.max(0, Math.min(n, RIFT_KEY.maxKeys - have));
  if (got) (c.riftKeyCount ??= {})[c.difficulty] = have + got;
  return got;
}

/** 필드 보스가 주는 열쇠 수 (일반은 균열이 공짜라 없음) */
export function bossRiftKeys(c: Character, act: number): number {
  return floorsIn(c.difficulty) ? RIFT_KEY.bossKeys[act - 1] ?? 0 : 0;
}

/** 균열의 군주가 떨어뜨린 열쇠 (최대를 넘으면 못 받음). 받았으면 true */
export function lordRiftKey(c: Character, rng: Rng): boolean {
  return floorsIn(c.difficulty) && riftKeyCount(c) < RIFT_KEY.maxKeys && rng.next() < RIFT_KEY.lordDropChance && addRiftKeys(c, 1) > 0;
}
