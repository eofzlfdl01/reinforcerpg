// 펫이 이 장비를 주워 올까 (순수 로직). [ONLINE] 줍기는 서버가 확정

import { JEWEL_SLOTS } from '../data/items';
import { PET_SPARE } from '../data/pets';
import type { Item } from './items';

/** 설정 '펫이 줍는 것': 유니크·세트만 / 레어까지 / 전부 */
export type PetPick = 'good' | 'rare' | 'all';
/** gear = 무기·방어구, jewel = 반지·목걸이·허리띠 (유저: 숨기기처럼 줍기도 따로) */
export interface PetRule {
  gear: PetPick;
  jewel: PetPick;
}
type Found = Pick<Item, 'slot' | 'grade'>;

/** free = 가방의 빈칸 (이미 물고 있는 것은 빼고). 마지막 몇 칸은 유니크·세트 자리로 남긴다 */
export function petTakes(it: Found, rule: PetRule, free: number): boolean {
  if (free < 1) return false;
  if (it.grade === 'unique' || it.grade === 'set') return true;
  const pick = JEWEL_SLOTS.includes(it.slot) ? rule.jewel : rule.gear;
  return free > PET_SPARE && (pick === 'all' || (pick === 'rare' && it.grade === 'rare'));
}

/** 가방 때문에 못 줍는 것이 있나: 'full' = 유니크·세트도 못 넣음, 'low' = 나머지를 그만 줍는 중 */
export function petBlocked(items: readonly Found[], rule: PetRule, free: number): 'full' | 'low' | null {
  if (!items.some((it) => petTakes(it, rule, Infinity) && !petTakes(it, rule, free))) return null;
  return free < 1 ? 'full' : 'low';
}
