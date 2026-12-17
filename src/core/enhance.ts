// 강화 판정 (설계서 10장). 순수 로직. (재련은 유저 결정으로 없앰)
// [ONLINE] 강화 확률 판정과 결과 저장은 반드시 서버에서 한다 (결과 되돌리기·조작 방지).

import { ARMOR_ENHANCE_MULTIPLIER, ENHANCE_BONUS, ENHANCE_COST, ENHANCE_MAX, ENHANCE_MULTIPLIER, ENHANCE_TABLE, ENHANCE_GRADE_GOLD } from '../data/enhance';
import type { StatKey } from '../data/affixes';
import type { Item } from './items';
import { chance, type Rng } from './rng';

export function armorEnhanceMul(level: number): number {
  return ARMOR_ENHANCE_MULTIPLIER[Math.max(0, Math.min(ENHANCE_MAX, level))];
}

export function enhanceMul(level: number): number {
  return ENHANCE_MULTIPLIER[Math.max(0, Math.min(ENHANCE_MAX, level))];
}

/** 강화 완성 옵션 (+8 약간 · +9 확실하게). 없으면 null */
export function enhanceBonus(item: Item): { stat: StatKey; value: number; text: string; full: boolean } | null {
  if (item.enhance < 8) return null;
  const b = ENHANCE_BONUS[item.slot];
  if (!b) return null;
  const value = item.enhance >= 9 ? b.at9 : b.at8;
  return { stat: b.stat, value, text: b.text.replace('{v}', String(value)), full: item.enhance >= 9 };
}

export interface EnhanceCost {
  stones: number;
  gold: number;
}

export function enhanceCost(item: Item): EnhanceCost | null {
  if (item.enhance >= ENHANCE_MAX) return null;
  const step = ENHANCE_TABLE[item.enhance];
  const next = item.enhance + 1;
  const G = ENHANCE_GRADE_GOLD;
  const gradeMul = G.grades.includes(item.grade) ? G.base + G.perStep * next : 1;
  const gold = Math.round(ENHANCE_COST.goldBase * Math.pow(next, ENHANCE_COST.goldExp) * (1 + item.itemLevel * ENHANCE_COST.goldPerItemLevel) * gradeMul);
  return { stones: step.stones, gold };
}

export type EnhanceOutcome = 'success' | 'fail' | 'drop' | 'destroy' | 'protected';

/**
 * 강화 시도. item.enhance를 직접 바꾼다.
 * @param useProtection 보호 주문서 사용 (파괴만 막음, 하락은 막지 못함)
 * @returns 결과. 'protected' = 파괴될 뻔했지만 주문서로 막고 하락
 */
export function tryEnhance(item: Item, rng: Rng, useProtection: boolean): EnhanceOutcome {
  const step = ENHANCE_TABLE[item.enhance];
  if (chance(rng, step.success)) {
    item.enhance++;
    return 'success';
  }
  if (step.destroyOnFail > 0 && chance(rng, step.destroyOnFail)) {
    if (!useProtection) return 'destroy';
    item.enhance = Math.max(0, item.enhance - 1);
    return 'protected';
  }
  if (step.dropOnFail) {
    item.enhance = Math.max(0, item.enhance - 1);
    return 'drop';
  }
  return 'fail';
}

/** 다음 강화가 파괴 위험이 있는지 */
export function canDestroy(item: Item): boolean {
  return item.enhance < ENHANCE_MAX && ENHANCE_TABLE[item.enhance].destroyOnFail > 0;
}
