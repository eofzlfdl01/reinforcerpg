// 불러온 저장에서 '있을 수 없는 값'을 고친다 (지우지 않고 가능한 최고로 깎음). 기준은 data/saveCheck.ts

import { AFFIXES, AFFIX_VALUE_MUL, OLD_MILD_FLOOR } from '../data/affixes';
import { CLASSES } from '../data/classes';
import { ENHANCE_MAX } from '../data/enhance';
import { GRADE_BASE_MUL, ITEM_BASES, ITEM_LEVEL_BASE_PCT, UNIQUE_QUALITY, type EquipSlot } from '../data/items';
import { PROGRESSION } from '../data/player';
import { SAVE_CHECK as K } from '../data/saveCheck';
import { SKILL_MOVE } from '../data/skillMove';
import { SKILL_MAX_LEVEL } from '../data/skills';
import { affixLevelMul, optionLevel } from './affixLevel';
import { expToNext, respecSkills, respecStats, type Character } from './character';
import type { Item } from './items';

const AFFIX_BY_ID = new Map(AFFIXES.map((d) => [d.id, d]));
const BASE_BY_ID = new Map(ITEM_BASES.map((b) => [b.id, b]));

/** 숫자가 아니면 lo, 범위를 벗어나면 끝값 */
export const within = (v: unknown, lo: number, hi: number): number => (typeof v === 'number' && v === v ? Math.max(lo, Math.min(hi, v)) : lo);
const whole = (v: unknown, lo: number, hi: number): number => Math.floor(within(v, lo, hi));

/** 그 옵션이 그 아이템 레벨에서 나올 수 있는 가장 큰 값 (낮은 레벨을 더 줄이기 전에 얻은 것도 그대로 두게 넉넉히) */
export function maxRoll(id: string, itemLevel: number, slot?: EquipSlot): number {
  const d = AFFIX_BY_ID.get(id);
  if (!d) return 0;
  if (d.steps) return Math.max(...Object.values(d.steps).flat().map((s) => s[0]));
  const lv = optionLevel(d, slot, itemLevel);
  return (Math.max(Math.abs(d.min), Math.abs(d.max)) * Math.max(affixLevelMul(d, lv), d.perLevel > 0 ? 0 : OLD_MILD_FLOOR + (1 - OLD_MILD_FLOOR) * Math.min(1, lv / 50)) + d.perLevel * lv) * AFFIX_VALUE_MUL * UNIQUE_QUALITY.max;
}

export function fixItem(it: Item | null): Item | null {
  if (!it) return null;
  it.itemLevel = whole(it.itemLevel, 1, K.maxItemLevel);
  it.enhance = whole(it.enhance, 0, ENHANCE_MAX);
  if (it.quality !== undefined) it.quality = within(it.quality, 0, 1);
  if (it.skillFails !== undefined) it.skillFails = whole(it.skillFails, 0, Math.ceil((1 - SKILL_MOVE.base) / SKILL_MOVE.failBonus));
  if (it.skillMoves !== undefined) it.skillMoves = whole(it.skillMoves, 0, K.maxCount);
  if (it.affixes.length > K.maxAffixes) it.affixes.length = K.maxAffixes;
  for (const a of it.affixes) {
    a.tier = whole(a.tier, 1, 5);
    const top = maxRoll(a.id, it.itemLevel, it.slot);
    if (!(Math.abs(a.roll) <= top * K.valueSlack)) a.roll = top;
  }
  const base = BASE_BY_ID.get(it.baseId);
  if (base) {
    const mul = (GRADE_BASE_MUL[it.grade] ?? 1) * (1 + (ITEM_LEVEL_BASE_PCT / 100) * Math.max(0, it.itemLevel - base.levelReq));
    if (it.damage) {
      const top = Math.round((base.damage?.max ?? 1) * mul);
      if (!(it.damage.max <= top * K.valueSlack + 2)) it.damage.max = top;
      it.damage.min = within(it.damage.min, 0, it.damage.max);
    }
    if (it.defense !== undefined) {
      const top = Math.round((base.defense ?? 0) * mul);
      if (!(it.defense <= top * K.valueSlack + 2)) it.defense = top;
    }
  }
  return it;
}

export function fixCharacter(c: Character): Character {
  c.level = whole(c.level, 1, PROGRESSION.maxLevel);
  c.exp = within(c.exp, 0, c.level >= PROGRESSION.maxLevel ? 0 : expToNext(c.level) - 1);
  c.gold = whole(c.gold, 0, K.maxGold);
  c.stones = whole(c.stones, 0, K.maxStones);
  c.protectScrolls = whole(c.protectScrolls, 0, K.maxCount);
  if (c.goldStones !== undefined) c.goldStones = whole(c.goldStones, 0, K.maxCount);
  c.belt.hp = whole(c.belt.hp, 0, K.maxCount);
  c.belt.mp = whole(c.belt.mp, 0, K.maxCount);
  c.belt.town = whole(c.belt.town, 0, K.maxCount);
  // 스탯: 레벨에서 나올 수 있는 것보다 많으면 모두 돌려받고 맞는 만큼만
  c.statPoints = whole(c.statPoints, 0, K.maxCount);
  const base = CLASSES[c.className].stats;
  let used = 0;
  for (const k of Object.keys(base) as (keyof typeof base)[]) {
    c.stats[k] = within(c.stats[k], 0, K.maxCount);
    used += c.stats[k] - base[k];
  }
  const stat = (c.level - 1) * PROGRESSION.statPointsPerLevel;
  if (used + c.statPoints > stat + K.statSlack) {
    respecStats(c);
    c.statPoints = stat;
  }
  // 스킬도 같은 방법
  c.skillPoints = whole(c.skillPoints, 0, K.maxCount);
  let learned = 0;
  for (const id of Object.keys(c.skills) as (keyof Character['skills'])[]) learned += c.skills[id] = whole(c.skills[id], 0, SKILL_MAX_LEVEL);
  const skill = PROGRESSION.startingSkillPoints + (c.level - 1) * PROGRESSION.skillPointsPerLevel;
  if (learned + c.skillPoints > skill + K.skillSlack) {
    respecSkills(c);
    c.skillPoints = skill;
  }
  for (const list of [c.riftRecords?.best, c.riftRecords?.week]) {
    for (const d of Object.keys(list ?? {}) as (keyof NonNullable<typeof list>)[]) {
      const t = list![d];
      if (!((t?.sec ?? 0) >= K.minRiftSec)) delete list![d];
      else if (t!.floor !== undefined) t!.floor = whole(t!.floor, 1, K.maxRiftFloor);
    }
  }
  if (c.riftCleared !== undefined) c.riftCleared = whole(c.riftCleared, 0, K.maxRiftFloor);
  if (c.riftPick !== undefined) c.riftPick = whole(c.riftPick, 1, K.maxRiftFloor);
  if (c.riftRun?.floor !== undefined) c.riftRun.floor = whole(c.riftRun.floor, 0, K.maxRiftFloor);
  c.inventory.forEach(fixItem);
  c.stash.forEach(fixItem);
  c.shelf?.items.forEach(fixItem);
  Object.values(c.equipment).forEach(fixItem);
  for (const g of c.riftRun?.items ?? []) if (g.drop.kind === 'item') fixItem(g.drop.item);
  return c;
}
