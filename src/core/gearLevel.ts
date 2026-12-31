// 장비 레벨 단계: 몇 레벨에 끼는 장비가 어디서 나오는지 (순수 로직)

import { GEAR_LEVEL } from '../data/gearLevel';

/** 장비마다 아이템 레벨이 다를 때: 장신구는 요구 레벨이 없어서 몹 레벨 그대로 */
export interface GearLevel {
  gear: number;
  jewel: number;
}

/** 그 레벨에 낄 수 있는 가장 높은 단계 (1 · 5 · 10 … 50) */
export function gearStep(level: number): number {
  return Math.max(1, Math.min(GEAR_LEVEL.max, Math.floor(level / GEAR_LEVEL.every) * GEAR_LEVEL.every));
}

/** 그 단계 장비의 아이템 레벨 (기본 장비가 11·21·31·41 에서 바뀌므로 10 단위 단계는 1 위부터) */
function levelIn(step: number, level: number): number {
  if (step >= GEAR_LEVEL.max) return Math.max(step, level);
  if (step === 45) return GEAR_LEVEL.level45;
  const lo = step % 10 === 0 ? step + 1 : step;
  return Math.max(lo, Math.min(step === 1 ? 4 : step + GEAR_LEVEL.every - 1, level));
}

/** 몹 레벨 → 나오는 장비의 단계 */
function dropStep(monsterLevel: number, playerLevel: number, rift: boolean): number {
  // 50 장비는 50 레벨부터. 그전에는 어려움 균열도 내 레벨에 맞는 단계로
  if (monsterLevel >= GEAR_LEVEL.max) {
    if (playerLevel >= GEAR_LEVEL.max) return GEAR_LEVEL.max;
    return rift ? Math.max(30, gearStep(playerLevel)) : GEAR_LEVEL.before50;
  }
  return gearStep(monsterLevel);
}

/** 몹·상자가 떨어뜨리는 장비의 아이템 레벨 */
export function dropLevel(monsterLevel: number, playerLevel: number, rift = false): GearLevel {
  return { gear: levelIn(dropStep(monsterLevel, playerLevel, rift), monsterLevel), jewel: monsterLevel };
}

/** 상점·운명의 상자·의뢰 보상: 언제나 바로 낄 수 있는 단계 */
export function wearLevel(level: number, playerLevel: number): GearLevel {
  return { gear: levelIn(gearStep(Math.min(level, playerLevel)), level), jewel: level };
}
