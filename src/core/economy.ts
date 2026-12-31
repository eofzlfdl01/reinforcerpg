// 아이템 가격·상점 목록. 순수 로직.
// [ONLINE] 거래가 생기면 가격·소지금 검증은 서버에서.

import { GAMBLE, ITEM_VALUE, PRICES, RESPEC, SHOP } from '../data/economy';
import type { ItemGrade } from '../data/items';
import { PROGRESSION } from '../data/player';
import type { ClassId } from '../data/classes';
import { wearLevel } from './gearLevel';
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

/** 물약 1개 가격 (체력·마나 같음) */
export function potionPrice(level: number): number {
  const P = PRICES.potion;
  return Math.max(P.min, Math.round((P.atMax * (level / PROGRESSION.maxLevel) ** P.exp) / 10) * 10);
}

/** 강화석 1개 가격 (레벨 비례) */
export function stonePrice(level: number): number {
  return Math.round((PRICES.stone.base + PRICES.stone.perLevel * level) / 10) * 10;
}

/** 스탯·스킬 초기화 가격 (레벨 비례) */
export function respecPrice(level: number): number {
  return Math.round((RESPEC.base + RESPEC.mul * Math.pow(level, RESPEC.exp)) / 10) * 10;
}

export type GambleKind = keyof typeof GAMBLE.kinds;

export function gamblePrice(level: number): number {
  return Math.round((GAMBLE.base + GAMBLE.mul * Math.pow(level, GAMBLE.exp)) / 10) * 10;
}

/** 운명의 상자: 고른 종류 안에서 무작위 부위·등급 */
export function gamble(kind: GambleKind, level: number, rng: Rng, cls?: ClassId): Item {
  const slots = GAMBLE.kinds[kind].slots;
  const slot = slots[randInt(rng, 0, slots.length - 1)];
  const grade = weightedPick(rng, GAMBLE.gradeWeights as unknown as Record<ItemGrade, number>);
  return generateItem(wearLevel(level, level), grade, rng, slot, cls);
}

/** 무기점(weapon)·방어구점(armor) 판매 목록 */
export function generateShopStock(kind: 'weapon' | 'armor', charLevel: number, rng: Rng): Item[] {
  const out: Item[] = [];
  for (let i = 0; i < SHOP.itemCount; i++) {
    const lv = Math.max(1, charLevel + randInt(rng, SHOP.levelOffset.min, SHOP.levelOffset.max));
    const grade = weightedPick(rng, SHOP.gradeWeights as Record<ItemGrade, number>);
    const slot = kind === 'weapon'
      ? (i % 4 === 3 ? 'offhand' : 'weapon')
      : (['helm', 'armor', 'pants', 'gloves', 'boots', 'amulet', 'ring', 'belt'] as const)[i % 8];
    out.push(generateItem(wearLevel(lv, charLevel), grade, rng, slot));
  }
  return out;
}
