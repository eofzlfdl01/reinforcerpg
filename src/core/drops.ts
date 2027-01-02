// 드랍 판정 (설계서 9장). 순수 로직.
// [ONLINE] 드랍 판정은 서버에서 해야 한다. 파티 시 누구에게 보이는 드랍인지도 서버가 결정.

import { DROPS } from '../data/drops';
import type { ClassId } from '../data/classes';
import { FIELD_AGAIN } from '../data/difficulty';
import { JEWEL_SLOTS, type ItemGrade } from '../data/items';
import type { MonsterRank } from '../data/monsters';
import type { PotionKind } from '../data/potions';
import { dropLevel } from './gearLevel';
import { generateItem, type Item } from './items';
import { chance, randInt, randRange, weightedPick, type Rng } from './rng';

export type DropResult =
  | { kind: 'gold'; amount: number }
  | { kind: 'stone'; count: number }
  | { kind: 'potion'; potion: PotionKind }
  | { kind: 'protect'; count: number }
  | { kind: 'goldStone'; count: number }
  | { kind: 'essence'; id: string; name: string }
  | { kind: 'item'; item: Item };

/** 레벨 차이 패널티 배율 (1 = 패널티 없음) */
export function levelPenaltyMul(playerLevel: number, monsterLevel: number): number {
  const p = DROPS.levelPenalty;
  const over = playerLevel - monsterLevel - p.freeGap;
  if (over <= 0) return 1;
  return Math.max(p.floor, 1 - over * p.perLevel);
}

/** 아이템 발견 확률(%)만큼 레어 이상 등급의 비중을 키운다 */
export function rollGrade(rng: Rng, magicFindPct = 0, rareMul = 1, uniqueMul = 1, setMul = 1): ItemGrade {
  const mul = 1 + (magicFindPct / 100) * DROPS.magicFindScale;
  const w = { ...DROPS.gradeWeights };
  w.rare *= mul * rareMul;
  w.unique *= mul * uniqueMul;
  w.set *= mul * setMul;
  return weightedPick(rng, w);
}

export interface DropContext {
  monsterLevel: number;
  playerLevel: number;
  /** 균열 안 (장비가 내 레벨에 맞는 단계로) */
  rift?: boolean;
  rank?: MonsterRank;
  magicFindPct?: number;
  /** 줍는 캐릭터 직업 (직업 옵션이 그쪽으로 조금 더) */
  playerClass?: ClassId;
  /** 줍는 캐릭터가 배운 스킬 (유니크 스킬 옵션이 그쪽으로 조금 더) */
  playerSkills?: string[];
  goldFindPct?: number;
  /** 골드 배율 (어려움 1.5배 등) */
  goldMul?: number;
  /** 드랍률 배율 (균열 2배 등) */
  itemRateMul?: number;
  stoneRateMul?: number;
  /** 물약 드랍 배율 (어려움은 거의 안 나오고, 균열은 0 = 준보스·보스도 안 줌) */
  potionMul?: number;
  /** 난이도 보너스 */
  rareMul?: number;
  uniqueMul?: number;
  /** 세트 비중 배율 (균열 층) */
  setMul?: number;
  /** 노말·레어 무기와 방어구가 떨어지는 비율 (어려움 균열 0.5) */
  plainGearMul?: number;
  /** 레어 이상 1개 확정 (정예 대장) */
  guaranteedRare?: boolean;
}

export function goldAmount(ctx: DropContext, rng: Rng, mul = 1): number {
  const g = DROPS.gold;
  const raw = (g.base + ctx.monsterLevel * g.perLevel) * randRange(rng, g.randomMul.min, g.randomMul.max) * mul * (ctx.goldMul ?? 1);
  return Math.max(1, Math.round(raw * (1 + (ctx.goldFindPct ?? 0) / 100)));
}

/** 노말·레어 무기와 방어구만 덜 떨어지게 (ctx.plainGearMul). 장신구·세트·유니크는 그대로 */
function thinPlainGear(drops: DropResult[], ctx: DropContext, rng: Rng): DropResult[] {
  const keep = ctx.plainGearMul ?? 1;
  if (keep >= 1) return drops;
  return drops.filter((d) => d.kind !== 'item' || (d.item.grade !== 'normal' && d.item.grade !== 'rare') || JEWEL_SLOTS.includes(d.item.slot) || chance(rng, keep));
}

/** 보스를 이미 잡은 장에서 나온 것: 장비·골드·강화석만 FIELD_AGAIN 배로 (물약은 그대로). sure = 장비가 다 빠지면 하나는 남김 (보스가 빈손이지 않게) */
export function againDrops(drops: DropResult[], rng: Rng, sure = false): DropResult[] {
  const out: DropResult[] = [];
  for (const d of drops) {
    if (d.kind === 'gold') out.push({ kind: 'gold', amount: Math.max(1, Math.round(d.amount * FIELD_AGAIN.mul)) });
    else if ((d.kind !== 'item' && d.kind !== 'stone') || chance(rng, FIELD_AGAIN.mul)) out.push(d);
  }
  const gear = drops.find((d) => d.kind === 'item');
  if (sure && gear && !out.some((d) => d.kind === 'item')) out.push(gear);
  return out;
}

export function rollMonsterDrops(ctx: DropContext, rng: Rng): DropResult[] {
  const rank = ctx.rank ?? 'normal';
  return thinPlainGear(rank === 'normal' ? rollNormalDrops(ctx, rng) : rollRankDrops(ctx, rank, rng), ctx, rng);
}

function rollNormalDrops(ctx: DropContext, rng: Rng): DropResult[] {
  const out: DropResult[] = [];
  const penalty = levelPenaltyMul(ctx.playerLevel, ctx.monsterLevel);
  if (chance(rng, DROPS.gold.chance)) out.push({ kind: 'gold', amount: goldAmount(ctx, rng) });
  if (chance(rng, DROPS.itemChance * penalty * (ctx.itemRateMul ?? 1))) {
    out.push({ kind: 'item', item: generateItem(dropLevel(ctx.monsterLevel, ctx.playerLevel, ctx.rift), rollGrade(rng, ctx.magicFindPct, ctx.rareMul, ctx.uniqueMul, ctx.setMul), rng, undefined, ctx.playerClass, ctx.playerSkills) });
  }
  if (ctx.guaranteedRare) {
    let g = rollGrade(rng, ctx.magicFindPct, 3 * (ctx.rareMul ?? 1), 3 * (ctx.uniqueMul ?? 1), ctx.setMul);
    if (g === 'normal') g = 'rare';
    out.push({ kind: 'item', item: generateItem(dropLevel(ctx.monsterLevel, ctx.playerLevel, ctx.rift), g, rng, undefined, ctx.playerClass, ctx.playerSkills) });
  }
  if (chance(rng, DROPS.stoneChance * penalty * (ctx.stoneRateMul ?? 1))) out.push({ kind: 'stone', count: 1 });
  if (chance(rng, DROPS.potionChance.hp * (ctx.potionMul ?? 1))) out.push({ kind: 'potion', potion: 'hp' });
  if (chance(rng, DROPS.potionChance.mp * (ctx.potionMul ?? 1))) out.push({ kind: 'potion', potion: 'mp' });
  return out;
}

/** 준보스·보스: 여러 개, 높은 등급, 강화석 다수 */
function rollRankDrops(ctx: DropContext, rank: Exclude<MonsterRank, 'normal'>, rng: Rng): DropResult[] {
  const r = DROPS.rank[rank];
  const penalty = levelPenaltyMul(ctx.playerLevel, ctx.monsterLevel);
  const out: DropResult[] = [{ kind: 'gold', amount: goldAmount(ctx, rng, r.goldMul) }];
  const n = Math.max(1, Math.round(randInt(rng, r.items.min, r.items.max) * penalty * (ctx.itemRateMul ?? 1)));
  for (let i = 0; i < n; i++) {
    out.push({ kind: 'item', item: generateItem(dropLevel(ctx.monsterLevel, ctx.playerLevel, ctx.rift), rollGrade(rng, ctx.magicFindPct, r.rareMul * (ctx.rareMul ?? 1), r.uniqueMul * (ctx.uniqueMul ?? 1), (r.setMul ?? 1) * (ctx.setMul ?? 1)), rng, undefined, ctx.playerClass, ctx.playerSkills) });
  }
  // 끝자리는 확률로 (0.4 배면 하나가 40% 로): 적게 주는 곳에서 반올림으로 사라지거나 불어나지 않게
  const want = randInt(rng, r.stones.min, r.stones.max) * penalty * (ctx.stoneRateMul ?? 1);
  const stones = Math.max(rank === 'boss' ? 1 : 0, Math.floor(want) + (want % 1 > 0 && chance(rng, want % 1) ? 1 : 0));
  for (let i = 0; i < stones; i++) out.push({ kind: 'stone', count: 1 });
  if (ctx.potionMul !== 0) out.push({ kind: 'potion', potion: 'hp' }, { kind: 'potion', potion: 'mp' });
  return out;
}
