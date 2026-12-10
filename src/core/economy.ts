// 아이템 가격·상점 목록. 순수 로직.
// [ONLINE] 거래가 생기면 가격·소지금 검증은 서버에서.

import { ITEM_VALUE, PRICES, SHOP } from '../data/economy';
import type { ItemGrade } from '../data/items';
import { generateItem, type Item } from './items';
import { randInt, weightedPick, type Rng } from './rng';

export function itemValue(item: Item): number {
  const v = ITEM_VALUE;
  return Math.round(
    (v.base + item.itemLevel * v.perLevel) *
      (v.gradeMul[item.grade] ?? 1) *
      (1 + item.affixes.length * v.perAffix) *
      (1 + item.enhance * v.perEnhance),
  );
}

export function sellPrice(item: Item): number {
  return Math.max(1, Math.round(itemValue(item) * PRICES.sellRate));
}

export function buyPrice(item: Item): number {
  return Math.round(itemValue(item) * SHOP.buyMul);
}

/** 무기점(weapon)·방어구점(armor) 판매 목록 */
export function generateShopStock(kind: 'weapon' | 'armor', charLevel: number, rng: Rng): Item[] {
  const out: Item[] = [];
  for (let i = 0; i < SHOP.itemCount; i++) {
    const lv = Math.max(1, charLevel + randInt(rng, SHOP.levelOffset.min, SHOP.levelOffset.max));
    const grade = weightedPick(rng, SHOP.gradeWeights as Record<ItemGrade, number>);
    const slot = kind === 'weapon'
      ? (i % 4 === 3 ? 'offhand' : 'weapon')
      : (['helm', 'armor', 'gloves', 'belt', 'boots', 'amulet', 'ring'] as const)[i % 7];
    out.push(generateItem(lv, grade, rng, slot));
  }
  return out;
}
