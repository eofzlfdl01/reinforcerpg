// 강화 판정 (설계서 10장). 순수 로직. (재련은 유저 결정으로 없앰)
// [ONLINE] 강화 확률 판정과 결과 저장은 반드시 서버에서 한다 (결과 되돌리기·조작 방지).

import { ARMOR_ENHANCE_MULTIPLIER, ARMOR_SHINE, ENHANCE_BONUS, ENHANCE_COST, ENHANCE_GLOW, ENHANCE_GUARD, ENHANCE_MAX, ENHANCE_MULTIPLIER, ENHANCE_TABLE, FULL_SET, FULL_SET_SLOTS, ENHANCE_GRADE_GOLD, FIRST_ENHANCE_TO, QUIVER_SPEED, WEAPON_GLOW_MUL } from '../data/enhance';
import type { StatKey } from '../data/affixes';
import type { Item } from './items';
import type { Character } from './character';
import type { Rng } from './rng';

/** 무기·보조 강화 빛 (외곽선 색·세기). +4 미만이면 null. 필드 캐릭터와 같은 표 */
export function weaponGlowOf(enh: number, cls = ''): { color: number; strength: number } | null {
  const t = ENHANCE_GLOW.find((g) => enh >= g.from && enh <= g.to);
  return t ? { color: t.weapon.color, strength: (1 + t.weapon.strength * 0.35) * (WEAPON_GLOW_MUL[cls] ?? 1) } : null;
}

export interface ArmorShine {
  color: number;
  /** 띠 한가운데 색 (흰빛 쪽으로) */
  hot: number;
  alpha: number;
  /** 늘 깔려 있는 빛 (0 = 없음) */
  rest: number;
  every: number;
}

/** 방어구 부위 빛 (색·밝기·빠르기). +4 미만이면 null. 필드·선택창·가방이 같이 쓴다 */
export function armorShineOf(enh: number): ArmorShine | null {
  const t = ENHANCE_GLOW.find((g) => enh >= g.from && enh <= g.to);
  const L = [...ARMOR_SHINE.levels].reverse().find((l) => enh >= l.from);
  if (!t || !L) return null;
  const color = t.weapon.color === 0xdde8ff ? ARMOR_SHINE.whiteColor : t.weapon.color;
  const up = (sh: number) => {
    const c = (color >> sh) & 255;
    return Math.round(c + (255 - c) * L.hot) << sh;
  };
  return { color, hot: up(16) | up(8) | up(0), alpha: L.alpha, rest: L.rest, every: L.every };
}

/** 그 부위의 빛 띠가 지금 어디쯤인지: 0 = 왼쪽 위, 1 = 오른쪽 아래. 쉬는 동안은 null */
export function armorSweepAt(t: number, part: keyof typeof ARMOR_SHINE.phase, every: number): number | null {
  const k = ((t + ARMOR_SHINE.phase[part] * every) % every) / (every * ARMOR_SHINE.pass);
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

/** 화살통 강화로 더 붙는 공격 속도 % (화살통이 아니면 0) */
export function quiverSpeed(item: Item, level = item.enhance): number {
  return item.slot === 'offhand' && item.implicit?.stat === 'atkSpd' ? QUIVER_SPEED * level : 0;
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
}

/** 재료가 다 있는지 */
export function canPayEnhance(c: Character, cost: EnhanceCost): boolean {
  return c.stones >= cost.stones && c.gold >= cost.gold;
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

/** fail = 변화 없음, drop = 하락, destroy = 깨짐, protected = 깨질 뻔한 것을 주문서가, held = 떨어질 뻔한 것을 황금 강화석이 막음 (둘 다 그 단계 그대로) */
export type EnhanceOutcome = 'success' | 'fail' | 'drop' | 'destroy' | 'protected' | 'held';

/** 켜 둔 물건: 보호 주문서(깨짐을 막음) · 황금 강화석(하락을 막음) */
export interface EnhanceGuard {
  protect?: boolean;
  hold?: boolean;
}

/** 강화 시도. item.enhance를 직접 바꾼다. 물건을 줄이는 일은 부르는 쪽이 한다 (결과와 상관없이 하나씩) */
export function tryEnhance(item: Item, rng: Rng, guard: EnhanceGuard = {}): EnhanceOutcome {
  const step = ENHANCE_TABLE[item.enhance];
  const r = rng.next();
  if (r < step.success) {
    item.enhance++;
    return 'success';
  }
  if (r < step.success + step.destroy) return guard.protect ? 'protected' : 'destroy';
  if (!step.drop) return 'fail';
  if (guard.hold) return 'held';
  item.enhance = Math.max(0, item.enhance - 1);
  return 'drop';
}

/** 다음 강화에 막아 주는 물건을 쓸 수 있는지 */
export function canGuard(item: Item): boolean {
  return item.enhance >= ENHANCE_GUARD.from && item.enhance < ENHANCE_MAX;
}
