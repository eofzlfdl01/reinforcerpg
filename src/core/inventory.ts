// 가방 정리: 정렬, 잠금, 등급별 일괄 처리. 순수 로직.
// [ONLINE] 온라인에서는 일괄 판매·파괴를 서버가 확인하고 처리해야 한다.

import { JEWEL_SLOTS, type EquipSlot, type ItemGrade } from '../data/items';
import type { Character } from './character';
import type { Item } from './items';

const GRADE_RANK: Record<ItemGrade, number> = { set: 4, unique: 3, rare: 2, normal: 1 };
const SLOT_ORDER: EquipSlot[] = ['weapon', 'offhand', 'helm', 'armor', 'pants', 'gloves', 'boots', 'belt', 'amulet', 'ring'];

/** 정렬: 등급 높은 순 → 부위 순 → 아이템 레벨 높은 순. 빈칸은 뒤로 */
export function sortInventory(c: Character): void {
  sortItems(c.inventory);
}

/** 아무 아이템 칸 배열이나 정렬 (창고 등) */
export function sortItems(slots: (Item | null)[]): void {
  const items = slots.filter((it): it is Item => !!it);
  items.sort(
    (a, b) =>
      GRADE_RANK[b.grade] - GRADE_RANK[a.grade] ||
      SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot) ||
      b.itemLevel - a.itemLevel ||
      b.enhance - a.enhance ||
      a.name.localeCompare(b.name),
  );
  for (let i = 0; i < slots.length; i++) slots[i] = items[i] ?? null;
}

/** 일괄 처리에서 빠지는 아이템: 잠금, 강화한 것, 스킬을 옮긴 것 */
export function isBulkProtected(it: Item): boolean {
  return !!it.locked || it.enhance > 0 || !!it.skillMoves || !!it.skillFails;
}

/** 드랍 필터: 이 등급까지 숨김 */
export type HideGrade = 'none' | 'normal' | 'rare';
/** 설정에서 숨긴 아이템인지: 무기·방어구 = gear, 반지·목걸이·허리띠 = jewel */
export function isHidden(it: Pick<Item, 'slot' | 'grade'>, gear: HideGrade, jewel: HideGrade): boolean {
  const hide = JEWEL_SLOTS.includes(it.slot) ? jewel : gear;
  return hide !== 'none' && (it.grade === 'normal' || (hide === 'rare' && it.grade === 'rare'));
}

/** 고른 등급 중 일괄 처리 대상 칸 번호 */
export function bulkIndexes(c: Character, grades: readonly ItemGrade[]): number[] {
  const out: number[] = [];
  c.inventory.forEach((it, i) => {
    if (it && grades.includes(it.grade) && !isBulkProtected(it)) out.push(i);
  });
  return out;
}

/** 등급별 대상 수 (잠금·강화 제외) */
export function bulkCounts(c: Character): Record<ItemGrade, number> {
  const out: Record<ItemGrade, number> = { normal: 0, rare: 0, unique: 0, set: 0 };
  for (const it of c.inventory) if (it && !isBulkProtected(it)) out[it.grade]++;
  return out;
}

/** 대상들을 가방에서 빼서 돌려준다 */
export function takeItems(c: Character, indexes: number[]): Item[] {
  const out: Item[] = [];
  for (const i of indexes) {
    const it = c.inventory[i];
    if (it) out.push(it);
    c.inventory[i] = null;
  }
  return out;
}
