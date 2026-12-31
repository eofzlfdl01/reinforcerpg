// 주간 보스 (유저 결정 12-29): 필드 보스 다섯 마리가 매주 하나씩 돌아가며 나온다. 몇 번이든 도전, 보상은 일주일에 한 번.
// 규칙은 core/weeklyBoss.ts, 결투장은 data/areas.ts AREAS.weekly, 들어가는 곳은 5장 마을 균열 문 (ui/TownPanel.ts)

import type { Difficulty } from './difficulty';
import type { MonsterData, MonsterId } from './monsters';

/** 고를 수 있는 보상 */
export type WeeklyPick = 'protect' | 'gold';

export const WEEKLY_BOSS = {
  /** 한 주에 하나씩 이 차례로 */
  order: ['forestHorror', 'swampQueen', 'tombLord', 'frostQueen', 'fallenKing'] as MonsterId[],
  /** 보상이 강화 재료라서 균열처럼 어려움에서만 */
  difficulty: 'hard' as Difficulty,
  /** 누가 나와도 방어·피해는 균열 보스와 같고, 체력만 이만큼 더 */
  hpMul: 1.5,
  /** 결투장에서만 다른 것. 숲의 타락자는 1장에서 더 자주·멀리 때리게 바뀌었지만 (01-01) 여기서는 그 전 그대로 */
  form: {
    forestHorror: {
      attackInterval: 1.6,
      normals: [
        { anim: 'a1', windup: 0.7, recover: 0.45, shape: 'arc', range: 2.7, size: 140, damageMul: 0.9, fx: 'wood' },
        { anim: 'a2', windup: 0.8, recover: 0.5, shape: 'spot', range: 2.5, size: 1.4, damageMul: 1.15, fx: 'wood' },
      ],
    },
  } as Partial<Record<MonsterId, Partial<MonsterData>>>,
  /** 들어가서 몇 초 뒤에 깨어나기 시작하는지 / 깨어나는 데 걸리는 시간 / 노려보다가 싸우기 시작할 때까지 */
  delay: 1.2,
  wake: 1.6,
  stare: 0.9,
  /** 플레이어가 서는 자리: 보스 자리에서 화면 왼쪽으로 (옆으로 마주 봐야 큰 보스가 머리까지 보임) */
  start: 3.4,
  /** 둘 중 하나를 고름. 계정에 일주일에 한 번 */
  reward: { protect: 1, gold: 3 } as Record<WeeklyPick, number>,
  /** 창에서 보스 뒤로 비치는 빛 */
  glow: { forestHorror: '#8a9a30', swampQueen: '#4f9a3a', tombLord: '#d08a30', frostQueen: '#3a80ff', fallenKing: '#ff5a1c' } as Partial<Record<MonsterId, string>>,
  /** 쓰러지는 장면이 끝나고 보상 창이 뜰 때까지 (초) */
  rewardDelay: 0.8,
};

/** 결투장 둘레의 화로: 가운데에서 거리와 각도 (화면 위쪽 = 225도, 입구 = 45도) */
export const ARENA_FIRES = { art: 'brazier', dist: 12.4, angles: [180, 270, 135, 315, 100, 350] };
