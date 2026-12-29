// 주간 보스: 이번 주 차례와 힘, 일주일에 한 번 고르는 보상. 순수 로직 (데이터: data/weeklyBoss.ts).
// [ONLINE] 몇째 주인지, 이겼는지, 보상을 받았는지는 서버가 확정해야 한다.

import { AREAS, type FieldAreaData } from '../data/areas';
import { MONSTERS, type BossPatternId, type MonsterData, type MonsterId } from '../data/monsters';
import { ARENA_FIRES, WEEKLY_BOSS, type WeeklyPick } from '../data/weeklyBoss';
import type { Character } from './character';
import { isWalkable } from './collision';
import { TILE_FOREST, type FieldMap } from './mapgen';
import { riftBossData, stealable } from './riftWeek';
import type { SaveData } from './save';

export interface WeeklyBoss {
  id: MonsterId;
  /** 다른 보스에게 훔친 기술 (균열 보스처럼). 같은 보스가 다시 올 때마다 바뀐다 */
  steal: BossPatternId;
}

/** 저장되는 것: won = 이겼는데 아직 보상을 안 고른 주, got = 마지막으로 보상을 받은 주 */
export interface WeeklyDone {
  won?: number;
  got?: number;
}

/** fight = 이번 주 보상이 남음, pick = 이겼고 보상을 고를 차례, done = 이번 주 보상을 받음 (도전은 계속 할 수 있음) */
export type WeeklyState = 'fight' | 'pick' | 'done';

const turn = (n: number, size: number) => ((n % size) + size) % size;

/** 그 주의 보스. 누구에게나 같다. id = 테스트 도구로 고른 보스 */
export function weeklyBoss(week: number, id = WEEKLY_BOSS.order[turn(week, WEEKLY_BOSS.order.length)]): WeeklyBoss {
  const can = stealable(id);
  return { id, steal: can[turn(Math.floor(week / WEEKLY_BOSS.order.length), can.length)] };
}

export function weeklyBossData(b: WeeklyBoss): MonsterData {
  const d = riftBossData({ id: b.id, steal: b.steal, hp: 1 });
  return { ...d, hp: d.hp * WEEKLY_BOSS.hpMul, partHpMul: 1 / WEEKLY_BOSS.hpMul };
}

/** 결투장: 그 보스가 살던 땅과 이름으로 */
export function weeklyArea(base: FieldAreaData, b: WeeklyBoss): FieldAreaData {
  const home = Object.values(AREAS).find((a) => a.kind === 'field' && a.boss?.id === b.id);
  return { ...base, name: MONSTERS[b.id].name, theme: home?.theme ?? base.theme };
}

/** 결투장 둘레에 화로를 세운다 (그 칸은 막힘) */
export function placeFires(map: FieldMap): void {
  const o = map.landmarks.altar;
  for (const deg of ARENA_FIRES.angles) {
    const a = (deg * Math.PI) / 180;
    const x = Math.floor(o.x + Math.cos(a) * ARENA_FIRES.dist);
    const y = Math.floor(o.y + Math.sin(a) * ARENA_FIRES.dist);
    if (!isWalkable(map, x + 0.5, y + 0.5)) continue;
    map.tiles[y * map.width + x] = TILE_FOREST;
    map.props.push({ kind: 'torch', x: x + 0.5, y: y + 0.5, scale: 1, variant: 0, art: ARENA_FIRES.art });
  }
}

export function weeklyState(d: WeeklyDone | undefined, week: number): WeeklyState {
  if (d?.won !== undefined) return 'pick';
  return d?.got !== undefined && d.got >= week ? 'done' : 'fight';
}

/** 이김 (week = 들어갈 때의 주). 고를 보상이 있으면 true */
export function weeklyWin(save: Pick<SaveData, 'weekly'>, week: number): boolean {
  if (weeklyState(save.weekly, week) === 'fight') save.weekly = { ...save.weekly, won: week };
  return save.weekly?.won !== undefined;
}

/** 보상 하나를 골라 이 캐릭터가 받음 */
export function weeklyTake(save: Pick<SaveData, 'weekly'>, c: Character, pick: WeeklyPick): boolean {
  const d = save.weekly;
  if (d?.won === undefined) return false;
  save.weekly = { got: Math.max(d.won, d.got ?? d.won) };
  if (pick === 'protect') c.protectScrolls += WEEKLY_BOSS.reward.protect;
  else c.goldStones = (c.goldStones ?? 0) + WEEKLY_BOSS.reward.gold;
  return true;
}
