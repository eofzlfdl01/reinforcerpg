// 필드 깜짝 사건: 숨은 상자·보물 도둑의 자리, 보상, 도망 방향. 순수 로직.
// [ONLINE] 자리와 보상은 서버(호스트)가 정하고, 파티에서는 한 번만 열리게 해야 한다.

import { CHEST, THIEF } from '../data/fieldEvents';
import { isWalkable, type Grid } from './collision';
import { goldAmount, levelPenaltyMul, rollGrade, type DropContext, type DropResult } from './drops';
import { dropLevel } from './gearLevel';
import { generateItem } from './items';
import type { Avoid } from './placement';
import { chance, randInt, type Rng } from './rng';
import type { Vec2 } from './vec';

/** 숨은 자리: 걸어서 갈 수 있고, 나무·바위·벽에 많이 둘러싸인 구석부터 고른다 */
export function pickHiddenSpots(g: Grid, count: number, rng: Rng, reach: Uint8Array, avoid: Avoid[], apart: number): Vec2[] {
  const cand: { x: number; y: number; s: number }[] = [];
  for (let t = 0; t < 2500; t++) {
    const x = randInt(rng, 4, g.width - 5) + 0.5;
    const y = randInt(rng, 4, g.height - 5) + 0.5;
    if (!reach[Math.floor(y) * g.width + Math.floor(x)]) continue;
    if (avoid.some((a) => Math.hypot(a.pos.x - x, a.pos.y - y) < a.dist)) continue;
    let wall = 0;
    let near = 0;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        if (isWalkable(g, x + dx, y + dy)) continue;
        wall++;
        if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) near++;
      }
    }
    if (near > 3 || wall > 34) continue; // 끼어서 못 여는 자리는 빼기
    cand.push({ x, y, s: wall + rng.next() * 8 });
  }
  cand.sort((a, b) => b.s - a.s);
  const out: Vec2[] = [];
  for (const c of cand) {
    if (out.length >= count) break;
    if (out.some((o) => Math.hypot(o.x - c.x, o.y - c.y) < apart)) continue;
    out.push({ x: c.x, y: c.y });
  }
  return out;
}

/** 도망 방향: 쫓아오는 쪽 반대로, 막혔으면 옆으로 돌아서. prev = 지금 가던 방향 (갈팡질팡하지 않게) */
export function fleeDir(g: Grid, me: Vec2, from: Vec2, prev: Vec2 | null, look = 2.4): Vec2 {
  const away = Math.atan2(me.y - from.y, me.x - from.x);
  let best = away;
  let bestS = -Infinity;
  for (let i = 0; i < 16; i++) {
    const a = away + (i / 16) * Math.PI * 2;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    let free = 0;
    for (let d = 0.6; d <= look; d += 0.6) {
      if (!isWalkable(g, me.x + dx * d, me.y + dy * d)) break;
      free = d;
    }
    const s = Math.cos(a - away) + (free / look) * 2 + (prev ? (dx * prev.x + dy * prev.y) * 0.5 : 0);
    if (s > bestS) {
      bestS = s;
      best = a;
    }
  }
  return { x: Math.cos(best), y: Math.sin(best) };
}

/** 골드를 동전 여러 닢으로 나눠 떨어뜨림 */
function coins(ctx: DropContext, rng: Rng, mobs: number, n: number): DropResult[] {
  return Array.from({ length: n }, () => ({ kind: 'gold', amount: goldAmount(ctx, rng, mobs / n) }) as DropResult);
}

/** 상자 보상. 레벨이 많이 높은 캐릭터가 앞 장에서 상자만 줍지 못하게 몹과 같은 레벨 차이 규칙을 씀 */
export function chestDrops(ctx: DropContext, cursed: boolean, rng: Rng): DropResult[] {
  const C = CHEST.cursed;
  const pen = levelPenaltyMul(ctx.playerLevel, ctx.monsterLevel);
  const out = coins(ctx, rng, cursed ? C.goldMobs : CHEST.goldMobs, cursed ? C.coins : CHEST.coins);
  if (chance(rng, (cursed ? 1 : CHEST.itemChance) * pen)) {
    let g = rollGrade(rng, ctx.magicFindPct, ctx.rareMul, ctx.uniqueMul);
    if (cursed && g === 'normal') g = 'rare';
    out.push({ kind: 'item', item: generateItem(dropLevel(ctx.monsterLevel, ctx.playerLevel, ctx.rift), g, rng, undefined, ctx.playerClass, ctx.playerSkills) });
  }
  if (chance(rng, (cursed ? C.stoneChance : CHEST.stoneChance) * pen)) out.push({ kind: 'stone', count: 1 });
  if (chance(rng, CHEST.potionChance)) out.push({ kind: 'potion', potion: chance(rng, 0.5) ? 'hp' : 'mp' });
  return out;
}

/** 도둑을 잡았을 때 (일반 몹 보상 대신) */
export function thiefDrops(ctx: DropContext, rng: Rng): DropResult[] {
  const pen = levelPenaltyMul(ctx.playerLevel, ctx.monsterLevel);
  const out = coins(ctx, rng, THIEF.goldMobs, THIEF.coins);
  if (chance(rng, pen)) out.push({ kind: 'item', item: generateItem(dropLevel(ctx.monsterLevel, ctx.playerLevel, ctx.rift), rollGrade(rng, ctx.magicFindPct, THIEF.rareMul * (ctx.rareMul ?? 1), ctx.uniqueMul), rng, undefined, ctx.playerClass, ctx.playerSkills) });
  for (let i = 0; i < THIEF.stones; i++) if (chance(rng, pen)) out.push({ kind: 'stone', count: 1 });
  return out;
}

/** 도망치며 흘리는 동전 */
export function thiefDrip(ctx: DropContext, rng: Rng): DropResult[] {
  return coins(ctx, rng, THIEF.dripGoldMobs, 1);
}
