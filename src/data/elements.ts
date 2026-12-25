// 속성 특성 (유저 결정 2026-12-25): 불 = 탄다, 냉기 = 언다, 번개 = 감전이 쌓여 터진다.
// 계산은 core/elements.ts. 게임 안에는 횟수·초를 보여주지 않고 TRAIT_TEXT 한 줄만 보여준다 (유저: 복잡해지지 않게).

import type { LearnableSkillId } from './skills';

export type Trait = 'burn' | 'freeze' | 'shock';

/** 특성이 붙는 스킬. 해골 마법사의 냉기 화살은 여러 마리가 쏘면 계속 얼어서 뺐다 */
export const SKILL_TRAIT: Partial<Record<LearnableSkillId, Trait>> = {
  fireBolt: 'burn', fireball: 'burn', fireWall: 'burn', meteor: 'burn', fireArrow: 'burn', explosiveArrow: 'burn',
  frostBolt: 'freeze', iceShard: 'freeze', blizzard: 'freeze', coldArrow: 'freeze',
  chargedBolt: 'shock', chainLightning: 'shock', thunderStorm: 'shock',
};

export const TRAIT_TEXT: Record<Trait, string> = {
  burn: '맞은 적은 불타며 피해를 더 받는다.',
  freeze: '계속 맞으면 잠깐 얼어붙는다 (준보스·보스는 느려지기만).',
  shock: '계속 맞으면 감전이 터져 주변 적에게도 튄다.',
};

export const TRAITS = {
  /** 화상: 맞은 피해의 pct 를 sec 초에 걸쳐 (every 초마다 한 번). 겹치지 않고 제일 센 것 하나만 */
  burn: { pct: 0.3, sec: 3, every: 1 },
  /** 얼리기: hits 번 맞으면 sec 초. 풀린 뒤 immune 초는 안 얾. forget 초 동안 안 맞으면 횟수를 잊음 */
  freeze: { hits: 5, sec: 1, immune: 3, forget: 4 },
  /** 방전: hits 번 맞으면 그동안 받은 번개 피해의 pct, 가까운 적 jumps 마리에게도 같은 피해. 한 적에게 gap 초에 한 번까지 */
  shock: { hits: 5, pct: 0.3, jumps: 3, radius: 2.5, gap: 1, forget: 4, stun: 0.2 },
  /** 체인 라이트닝: 튕길 적이 없으면 처음 맞은 적을 times 번 더 (피해 mul 배) */
  chainAgain: { times: 2, mul: 0.2, delay: 0.09 },
  /** 화면: 불씨를 한 번에 몇 마리까지, 한 마리에 초당 몇 개 */
  look: { burnMobs: 10, burnPerSec: 10, frozenTint: 0x5aa8ff, burnTint: 0xffc098 },
};
