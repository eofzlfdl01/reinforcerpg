// 강화 판정 (설계서 10장). 순수 로직. (재련은 유저 결정으로 없앰)
// [ONLINE] 강화 확률 판정과 결과 저장은 반드시 서버에서 한다 (결과 되돌리기·조작 방지).

import { ARMOR_ENHANCE_MULTIPLIER, ARMOR_SHINE, ENHANCE_BONUS, ENHANCE_COST, ENHANCE_GLOW, ENHANCE_MAX, ENHANCE_MULTIPLIER, ENHANCE_TABLE, FULL_SET, FULL_SET_SLOTS, ENHANCE_GRADE_GOLD, FIRST_ENHANCE_TO, GOLD_ENHANCE, WEAPON_GLOW_MUL } from '../data/enhance';
import type { StatKey } from '../data/affixes';
import type { Item } from './items';
import type { Character } from './character';
import { chance, type Rng } from './rng';

/** 무기·보조 강화 빛 (외곽선 색·세기). +4 미만이면 null. 필드 캐릭터와 같은 표 */
export function weaponGlowOf(enh: number, cls = ''): { color: number; strength: number } | null {
  const t = ENHANCE_GLOW.find((g) => enh >= g.from && enh <= g.to);
  return t ? { color: t.weapon.color, strength: (1 + t.weapon.strength * 0.35) * (WEAPON_GLOW_MUL[cls] ?? 1) } : null;
}

/** 방어구 부위 빛 (색·밝기). +4 미만이면 null. 필드·선택창·가방이 같이 쓴다 */
export function armorShineOf(enh: number): { color: number; alpha: number } | null {
  const t = ENHANCE_GLOW.find((g) => enh >= g.from && enh <= g.to);
  if (!t) return null;
  const white = t.weapon.color === 0xdde8ff;
  return { color: white ? ARMOR_SHINE.whiteColor : t.weapon.color, alpha: white ? ARMOR_SHINE.whiteAlpha : ARMOR_SHINE.alpha };
}

/** 온몸을 훑는 빛이 지금 어디쯤인지: 0 = 머리 위, 1 = 발아래. 쉬는 동안은 null */
export function armorSweepAt(t: number): number | null {
  const k = (t % ARMOR_SHINE.every) / ARMOR_SHINE.sweep;
  return k < 1 ? k : null;
}

export function armorEnhanceMul(level: number): number {
  return ARMOR_ENHANCE_MULTIPLIER[Math.max(0, Math.min(ENHANCE_MAX, level))];
}

export function enhanceMul(level: number): number {
  return ENHANCE_MULTIPLIER[Math.max(0, Math.min(ENHANCE_MAX, level))];
}

/** 부위별 강화 효과 (data/enhance ENHANCE_BONUS). 그 단계에 아직 없으면 null */
export function enhanceBonus(item: Item, level = item.enhance): { stat: StatKey; value: number; label: string; amount: string; full: boolean } | null {
  const b = ENHANCE_BONUS[item.slot];
  const value = b?.values[Math.max(0, Math.min(ENHANCE_MAX, level))] ?? 0;
  if (!b || !value) return null;
  return { stat: b.stat, value, label: b.label, amount: `${b.sign}${value}%`, full: level >= 9 };
}

/** 여섯 부위 중 가장 낮은 강화 단계 (빈 부위가 있으면 0) */
export function fullSetLevel(items: (Item | null | undefined)[]): number {
  return Math.min(...FULL_SET_SLOTS.map((s) => items.find((it) => it?.slot === s)?.enhance ?? 0));
}

/** 풀세트 강화 효과. +8 미만이면 null */
export function fullSetOf(level: number): (typeof FULL_SET)[number] | null {
  return FULL_SET.find((f) => level >= f.from) ?? null;
}

export interface EnhanceCost {
  stones: number;
  gold: number;
  /** 황금 강화석 (+10 도전만) */
  goldStones: number;
}

/** 다음 강화의 성공 확률. +10 도전은 실패할 때마다 오름 */
export function enhanceChance(item: Item): number {
  const base = ENHANCE_TABLE[item.enhance]?.success ?? 0;
  return item.enhance === GOLD_ENHANCE.from ? Math.min(1, base + (item.goldFails ?? 0) * GOLD_ENHANCE.failBonus) : base;
}

/** 재료가 다 있는지 */
export function canPayEnhance(c: Character, cost: EnhanceCost): boolean {
  return c.stones >= cost.stones && c.gold >= cost.gold && (c.goldStones ?? 0) >= cost.goldStones;
}

export function enhanceCost(item: Item): EnhanceCost | null {
  if (item.enhance >= ENHANCE_MAX) return null;
  const step = ENHANCE_TABLE[item.enhance];
  const next = item.enhance + 1;
  const G = ENHANCE_GRADE_GOLD;
  const gradeMul = G.grades.includes(item.grade) ? G.base + G.perStep * next : 1;
  const gold = Math.round(ENHANCE_COST.goldBase * Math.pow(next, ENHANCE_COST.goldExp) * (1 + item.itemLevel * ENHANCE_COST.goldPerItemLevel) * gradeMul);
  return { stones: step.stones, gold, goldStones: step.goldStones ?? 0 };
}

/** 첫 강화 선물을 받을 수 있는지: 아직 강화를 한 번도 안 해 본 캐릭터의 +0 무기 */
export function firstEnhanceReady(c: Character, item: Item): boolean {
  if (c.firstEnhance || (c.guide ?? []).includes('enhance')) return false;
  if (item.slot !== 'weapon' || item.enhance > 0) return false;
  return ![...Object.values(c.equipment), ...c.inventory].some((it) => (it?.enhance ?? 0) > 0);
}

/** 첫 강화 선물: 바로 +4 */
export function applyFirstEnhance(c: Character, item: Item): boolean {
  if (!firstEnhanceReady(c, item)) return false;
  item.enhance = FIRST_ENHANCE_TO;
  c.firstEnhance = true;
  return true;
}

export type EnhanceOutcome = 'success' | 'fail' | 'drop' | 'destroy' | 'protected';

/**
 * 강화 시도. item.enhance를 직접 바꾼다.
 * @param useProtection 보호 주문서 사용 (파괴만 막음, 하락은 막지 못함)
 * @returns 결과. 'protected' = 파괴될 뻔했지만 주문서로 막고 하락
 */
export function tryEnhance(item: Item, rng: Rng, useProtection: boolean): EnhanceOutcome {
  const step = ENHANCE_TABLE[item.enhance];
  if (chance(rng, enhanceChance(item))) {
    item.enhance++;
    delete item.goldFails;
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
  if (item.enhance === GOLD_ENHANCE.from) item.goldFails = (item.goldFails ?? 0) + 1;
  return 'fail';
}

/** 다음 강화가 파괴 위험이 있는지 */
export function canDestroy(item: Item): boolean {
  return item.enhance < ENHANCE_MAX && ENHANCE_TABLE[item.enhance].destroyOnFail > 0;
}
