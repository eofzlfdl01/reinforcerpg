// 강화·재련 판정 (설계서 10·11장). 순수 로직.
// [ONLINE] 강화·재련 확률 판정과 결과 저장은 반드시 서버에서 한다 (결과 되돌리기·조작 방지).

import { ARMOR_ENHANCE_MULTIPLIER, ENHANCE_COST, ENHANCE_MAX, ENHANCE_MULTIPLIER, ENHANCE_TABLE, ENHANCE_GRADE_GOLD } from '../data/enhance';
import { REFINE } from '../data/refine';
import type { Item } from './items';
import { chance, type Rng } from './rng';

export function armorEnhanceMul(level: number): number {
  return ARMOR_ENHANCE_MULTIPLIER[Math.max(0, Math.min(ENHANCE_MAX, level))];
}

export function enhanceMul(level: number): number {
  return ENHANCE_MULTIPLIER[Math.max(0, Math.min(ENHANCE_MAX, level))];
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

// ───────── 재련 ─────────

/** 재련 성공 확률 (이 옵션의 지금 단계 기준) */
export function refineChance(tier: number): number {
  return REFINE.successByTier[tier] ?? 0;
}

export function refineCost(item: Item, affixIndex = -1): EnhanceCost | null {
  if (item.refineLeft <= 0) return null;
  const used = item.refineMax - item.refineLeft;
  const tier = affixIndex >= 0 ? (item.affixes[affixIndex]?.tier ?? 1) : 1;
  const mul = 1 + used * REFINE.costGrowth + (tier - 1) * REFINE.tierCostGrowth;
  return {
    stones: Math.round(REFINE.stones * mul),
    gold: Math.round((REFINE.goldBase + item.itemLevel * REFINE.goldPerItemLevel) * mul),
  };
}

export type RefineOutcome = 'fail' | 'success' | 'great';

/** 재련 시도. 옵션 단계를 올리고 남은 횟수를 1 줄인다 */
/** 재련: 성공하면 +1단계·횟수 -1, 실패하면 아무것도 안 변함 (재료는 부르는 쪽에서 이미 소모) */
export function tryRefine(item: Item, affixIndex: number, rng: Rng): RefineOutcome {
  const a = item.affixes[affixIndex];
  if (rng.next() >= refineChance(a.tier)) return 'fail';
  a.tier = Math.min(REFINE.maxTier, a.tier + 1);
  item.refineLeft = Math.max(0, item.refineLeft - 1);
  return 'success';
}

export function canRefineAffix(item: Item, affixIndex: number): boolean {
  const a = item.affixes[affixIndex];
  return !!a && item.refineLeft > 0 && a.tier < REFINE.maxTier;
}
