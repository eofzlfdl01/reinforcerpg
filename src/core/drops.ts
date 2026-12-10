// 드랍 판정 (설계서 9장). 순수 로직.
// [ONLINE] 드랍 판정은 서버에서 해야 한다. 파티 시 누구에게 보이는 드랍인지도 서버가 결정.

import { DROPS } from '../data/drops';
import { BASE_ITEMS, SET_NAMES, UNIQUE_NAMES, type EquipSlot, type ItemGrade } from '../data/items';
import { chance, pick, randRange, weightedPick, type Rng } from './rng';

export interface DroppedItem {
  kind: 'item';
  name: string;
  grade: ItemGrade;
  slot: EquipSlot;
  itemLevel: number;
}

export type DropResult =
  | { kind: 'gold'; amount: number }
  | { kind: 'stone'; count: number }
  | DroppedItem;

/** 레벨 차이 패널티 배율 (1 = 패널티 없음) */
export function levelPenaltyMul(playerLevel: number, monsterLevel: number): number {
  const p = DROPS.levelPenalty;
  const over = playerLevel - monsterLevel - p.freeGap;
  if (over <= 0) return 1;
  return Math.max(p.floor, 1 - over * p.perLevel);
}

export function rollItem(itemLevel: number, rng: Rng): DroppedItem {
  const grade = weightedPick(rng, DROPS.gradeWeights);
  const base = pick(rng, BASE_ITEMS);
  let name = base.name;
  if (grade === 'unique') name = pick(rng, UNIQUE_NAMES);
  else if (grade === 'set') name = pick(rng, SET_NAMES);
  return { kind: 'item', name, grade, slot: base.slot, itemLevel };
}

export interface DropContext {
  monsterLevel: number;
  playerLevel: number;
  /** 드랍률 배율 (균열 2배 등) */
  itemRateMul?: number;
  stoneRateMul?: number;
}

export function rollMonsterDrops(ctx: DropContext, rng: Rng): DropResult[] {
  const out: DropResult[] = [];
  const penalty = levelPenaltyMul(ctx.playerLevel, ctx.monsterLevel);

  const g = DROPS.gold;
  if (chance(rng, g.chance)) {
    const amount = Math.max(1, Math.round((g.base + ctx.monsterLevel * g.perLevel) * randRange(rng, g.randomMul.min, g.randomMul.max)));
    out.push({ kind: 'gold', amount });
  }
  if (chance(rng, DROPS.itemChance * penalty * (ctx.itemRateMul ?? 1))) {
    out.push(rollItem(ctx.monsterLevel, rng));
  }
  if (chance(rng, DROPS.stoneChance * penalty * (ctx.stoneRateMul ?? 1))) {
    out.push({ kind: 'stone', count: 1 });
  }
  return out;
}
