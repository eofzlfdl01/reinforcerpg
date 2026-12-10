// 드랍 판정 (설계서 9장). 순수 로직.
// [ONLINE] 드랍 판정은 서버에서 해야 한다. 파티 시 누구에게 보이는 드랍인지도 서버가 결정.

import { DROPS } from '../data/drops';
import type { ItemGrade } from '../data/items';
import type { PotionKind } from '../data/potions';
import { generateItem, type Item } from './items';
import { chance, randRange, weightedPick, type Rng } from './rng';

export type DropResult =
  | { kind: 'gold'; amount: number }
  | { kind: 'stone'; count: number }
  | { kind: 'potion'; potion: PotionKind }
  | { kind: 'item'; item: Item };

/** 레벨 차이 패널티 배율 (1 = 패널티 없음) */
export function levelPenaltyMul(playerLevel: number, monsterLevel: number): number {
  const p = DROPS.levelPenalty;
  const over = playerLevel - monsterLevel - p.freeGap;
  if (over <= 0) return 1;
  return Math.max(p.floor, 1 - over * p.perLevel);
}

/** 아이템 발견 확률(%)만큼 레어 이상 등급의 비중을 키운다 */
export function rollGrade(rng: Rng, magicFindPct = 0): ItemGrade {
  const mul = 1 + (magicFindPct / 100) * DROPS.magicFindScale;
  const w = { ...DROPS.gradeWeights };
  w.rare *= mul;
  w.unique *= mul;
  w.set *= mul;
  return weightedPick(rng, w);
}

export interface DropContext {
  monsterLevel: number;
  playerLevel: number;
  magicFindPct?: number;
  goldFindPct?: number;
  /** 드랍률 배율 (균열 2배 등) */
  itemRateMul?: number;
  stoneRateMul?: number;
}

export function rollMonsterDrops(ctx: DropContext, rng: Rng): DropResult[] {
  const out: DropResult[] = [];
  const penalty = levelPenaltyMul(ctx.playerLevel, ctx.monsterLevel);

  const g = DROPS.gold;
  if (chance(rng, g.chance)) {
    const raw = (g.base + ctx.monsterLevel * g.perLevel) * randRange(rng, g.randomMul.min, g.randomMul.max);
    out.push({ kind: 'gold', amount: Math.max(1, Math.round(raw * (1 + (ctx.goldFindPct ?? 0) / 100))) });
  }
  if (chance(rng, DROPS.itemChance * penalty * (ctx.itemRateMul ?? 1))) {
    out.push({ kind: 'item', item: generateItem(ctx.monsterLevel, rollGrade(rng, ctx.magicFindPct), rng) });
  }
  if (chance(rng, DROPS.stoneChance * penalty * (ctx.stoneRateMul ?? 1))) {
    out.push({ kind: 'stone', count: 1 });
  }
  if (chance(rng, DROPS.potionChance.hp)) out.push({ kind: 'potion', potion: 'hp' });
  if (chance(rng, DROPS.potionChance.mp)) out.push({ kind: 'potion', potion: 'mp' });
  return out;
}
