// 펫이 이 장비를 주워 올까 (순수 로직). [ONLINE] 줍기는 서버가 확정

import type { ItemGrade } from '../data/items';
import { PET_SPARE } from '../data/pets';

/** 설정 '펫이 줍는 것': 유니크·세트만 / 레어까지 / 전부 */
export type PetPick = 'good' | 'rare' | 'all';

/** free = 가방의 빈칸 (이미 물고 있는 것은 빼고). 마지막 몇 칸은 유니크·세트 자리로 남긴다 */
export function petTakes(grade: ItemGrade, rule: PetPick, free: number): boolean {
  if (free < 1) return false;
  if (grade === 'unique' || grade === 'set') return true;
  return free > PET_SPARE && (rule === 'all' || (rule === 'rare' && grade === 'rare'));
}

/** 가방 때문에 못 줍는 것이 있나: 'full' = 유니크·세트도 못 넣음, 'low' = 나머지를 그만 줍는 중 */
export function petBlocked(grades: readonly ItemGrade[], rule: PetPick, free: number): 'full' | 'low' | null {
  if (!grades.some((g) => petTakes(g, rule, Infinity) && !petTakes(g, rule, free))) return null;
  return free < 1 ? 'full' : 'low';
}
