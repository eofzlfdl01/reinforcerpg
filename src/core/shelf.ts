// 오늘의 유니크 세 칸: 물건 만들기, 값, 하루에 한 번 바꾸기, 찜 (데이터: data/shelf.ts). 순수 로직.
// [ONLINE] 진열된 물건과 값, 사는 것은 서버가 확정해야 한다.

import type { ClassId } from '../data/classes';
import { GOOD_ROLL } from '../data/display';
import { baseKind, CLASS_GEAR, type EquipSlot } from '../data/items';
import { SHELF, type ShelfSlot } from '../data/shelf';
import { addToInventory, type Character } from './character';
import { gearStep, wearLevel } from './gearLevel';
import { affixDef, affixMax, affixValue, generateItem, hasClassSkillAffix, type Affix, type Item } from './items';
import { kstDays } from './riftWeek';
import { randInt, weightedPick, type Rng } from './rng';

export interface Shelf {
  /** 언제 놓은 물건인지: 날짜와 내 레벨 단계 (둘 중 하나가 바뀌면 새 물건) */
  key: string;
  /** 세 칸 (shelfOrder 순서. null = 팔림) */
  items: (Item | null)[];
  /** 찜한 칸: 살 때까지 안 바뀜 */
  hold?: number;
}

const isSkill = (a: Affix): boolean => ['skillLevel', 'classSkills', 'skillMod'].includes(affixDef(a.id).stat);
const gold = (it: Item, a: Affix): boolean => {
  const m = affixMax(it, a);
  return m !== null && affixValue(a) >= m * GOOD_ROLL;
};

/** 그 직업에 쓸 만한 옵션들 */
export function usefulOptions(it: Item, cls: ClassId): Affix[] {
  return it.affixes.filter((a) => (isSkill(a) ? hasClassSkillAffix({ ...it, affixes: [a] }, cls) : SHELF.attack[cls].includes(a.id) || (it.slot !== 'weapon' && SHELF.guard.includes(a.id))));
}

/** 좋은 정도: 0 = 쓸 만한 옵션 1개까지, 1 = 2개, 2 = 3개, 3 = 3개인데 그중 금색이 있음 */
export function shelfTier(it: Item, cls: ClassId): number {
  const u = usefulOptions(it, cls);
  if (u.length < 3) return Math.max(0, u.length - 1);
  return u.some((a) => gold(it, a)) ? 3 : 2;
}

/** 그 레벨에 놓는 세 칸 */
export const shelfOrder = (level: number): ShelfSlot[] => (level >= SHELF.jewelFrom ? SHELF.order : SHELF.early);

const shelfSlot = (it: Item): ShelfSlot => SHELF.order.find((s) => SHELF.parts[s].includes(it.slot)) ?? 'armor';

export function shelfPrice(it: Item, cls: ClassId): number {
  const s = shelfSlot(it);
  const p = SHELF.price[s][shelfTier(it, cls)] * (s === 'jewel' ? 1 : (Math.max(SHELF.minLevel, it.itemLevel) / 50) ** SHELF.exp);
  const unit = p >= 100_000 ? 10_000 : p >= 10_000 ? 1000 : 100;
  return Math.round(p / unit) * unit;
}

/** 내 직업이 쓰는 유니크 (다른 직업 스킬 옵션이 붙은 것은 안 놓음). avoid = 이미 놓은 방어구 부위 */
export function shelfItem(slot: ShelfSlot, level: number, cls: ClassId, rng: Rng, avoid?: EquipSlot): Item {
  const parts = SHELF.parts[slot].filter((p) => p !== avoid);
  const part = parts[randInt(rng, 0, parts.length - 1)];
  const ok = (it: Item) => (part !== 'weapon' || CLASS_GEAR[cls].weapon.includes(baseKind(it.baseId))) && it.affixes.every((a) => !isSkill(a) || hasClassSkillAffix({ ...it, affixes: [a] }, cls));
  const tier = Number(weightedPick(rng, SHELF.chance));
  let it = generateItem(wearLevel(level, level), 'unique', rng, part, cls);
  for (let t = 0; t < 1500 && !(ok(it) && (shelfTier(it, cls) === tier || t > 1000)); t++) it = generateItem(wearLevel(level, level), 'unique', rng, part, cls);
  return it;
}

/** 오늘의 세 칸. 날이 바뀌거나 레벨 단계가 오르면 찜한 것만 두고 새로 놓는다 */
export function todayShelf(c: Character, now: number, rng: Rng): Shelf {
  const order = shelfOrder(c.level);
  const key = `${Math.floor(kstDays(now))}:${gearStep(c.level)}:${order[2]}`;
  const old = c.shelf;
  if (old?.key === key) return old;
  const keep = old?.hold !== undefined && old.items[old.hold] ? old.hold : undefined;
  const items: (Item | null)[] = order.map((_, i) => (i === keep ? old!.items[i] : null));
  order.forEach((s, i) => {
    // 방어구가 둘이면 서로 다른 부위로
    items[i] ??= shelfItem(s, c.level, c.className, rng, s === 'armor' ? items.find((it) => it && shelfSlot(it) === 'armor')?.slot : undefined);
  });
  return (c.shelf = { key, items, ...(keep === undefined ? {} : { hold: keep }) });
}

/** 찜하기 (이미 찜한 칸이면 풀기). 한 칸만 */
export function holdShelf(s: Shelf, i: number): void {
  if (s.hold === i) delete s.hold;
  else if (s.items[i]) s.hold = i;
}

/** 사기: 골드나 가방 칸이 모자라면 false */
export function buyShelf(c: Character, i: number): boolean {
  const it = c.shelf?.items[i];
  if (!it) return false;
  const price = shelfPrice(it, c.className);
  if (c.gold < price || !addToInventory(c, it)) return false;
  c.gold -= price;
  c.shelf!.items[i] = null;
  if (c.shelf!.hold === i) delete c.shelf!.hold;
  return true;
}
