// 강화석이 얼마나 떨어지는지 + 균열 보스와 난입 보스의 덤. 순수 로직.
// 필드는 경험치와 열쇠, 균열은 장비와 강화석 (유저 결정 2027-01-02: 강화석은 균열이 필드보다 많게)
// [ONLINE] 보상 지급은 서버가 확정해야 한다.

import { DIFFICULTY, type Difficulty } from '../data/difficulty';
import { RIFT_INTRUDER } from '../data/riftWeek';
import { RIFT } from '../data/spawn';
import { levelPenaltyMul } from './drops';
import { floorMul } from './riftFloor';

/** 몹·준보스·보스가 떨어뜨리는 강화석 배율. 균열은 층이 깊을수록 조금씩 더 (필드에서 이미 깬 장은 core/drops.ts againDrops 가 줄임) */
export function stoneRate(d: Difficulty, rift?: { stoneRateMul: number }, floor = 0): number {
  return rift ? rift.stoneRateMul * DIFFICULTY[d].riftStoneMul * floorMul(floor).stones : 1;
}

/** 평균 개수 (1.4 = 하나에 40% 로 하나 더, core/riftFloor.ts rollCount) */
export interface RiftBonus {
  uniques: number;
  sets: number;
  goldStones: number;
  stones: number;
  protect: number;
}

/** 균열 보스가 덤으로 주는 것. 내 레벨이 균열보다 많이 높으면 몹과 똑같이 줄어든다 */
export function bossBonus(d: Difficulty, floor: number, playerLevel: number, bossLevel: number): RiftBonus {
  const pen = levelPenaltyMul(playerLevel, bossLevel);
  const more = floorMul(floor).reward * pen;
  return { uniques: RIFT.lordUniques[d] * more, sets: RIFT.bossSetChance * more, goldStones: (RIFT.bossGoldStoneChance[d] ?? 0) * more, stones: RIFT.bossStones * DIFFICULTY[d].riftStoneMul * floorMul(floor).stones * pen, protect: 0 };
}

/** 난입한 균열의 군주가 주는 덤 */
export function intruderBonus(d: Difficulty, floor: number, playerLevel: number, bossLevel: number): RiftBonus {
  const R = RIFT_INTRUDER.reward;
  const pen = levelPenaltyMul(playerLevel, bossLevel);
  const more = floorMul(floor).reward * pen;
  return { uniques: R.uniques * more, sets: 0, goldStones: 0, stones: R.stones * DIFFICULTY[d].riftStoneMul * floorMul(floor).stones * pen, protect: (R.protectChance[d] ?? 0) * more };
}
