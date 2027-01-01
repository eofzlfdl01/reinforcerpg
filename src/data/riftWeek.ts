// 균열 보스 랜덤 + 난입 보스 + 이번 주의 균열 (유저 결정: 필드 준보스가 랜덤으로 + 더 어렵게, 매주 균열이 바뀜)

import type { BossPatternId, MonsterId } from './monsters';

/** 손이나 무기가 있어야 하는 기술 (짐승·벌레·살덩이는 안 훔침) */
const HANDS: BossPatternId[] = ['hook', 'tripleChop', 'judgment'];

export const RIFT_BOSS = {
  /** 균열에 나온 준보스: 이름 앞에 붙는 말, 몸집 (유저 결정 2027-01-01: 필드보다 크고 어둡게, 찢어진 몸에서 보랏빛이). 그림 = data/bossArt.ts 의 <id>Rift */
  title: '균열에 삼켜진',
  size: 1.2,
  /** 이 중 하나가 나온다: 필드 준보스 15종 (유저 결정 12-29: 필드 보스 다섯은 주간 보스로, data/weeklyBoss.ts) */
  pool: [
    'butcher', 'wolfLord', 'witch', 'giantToad', 'plagueLord', 'rotMother', 'mummyKing', 'giantScarab', 'sandWitch',
    'yetiKing', 'frostWolf', 'iceHeart', 'gatekeeper', 'fireLord', 'demonWitch',
  ] as MonsterId[],
  /** 누가 나와도 시간 기록이 공평하게: 균열의 군주와 같은 체력·방어·피해 */
  hp: 2400,
  defense: 60,
  damage: { min: 22, max: 34 },
  /** 기술 사이 쉬는 시간 (초). 장에서 만날 때(2.6~3.2초)보다 훨씬 짧다. 체력 절반부터는 여기에 격노 배율 */
  patternInterval: 1.6,
  /** 평타 하나에 걸리는 시간 (초, 준비 + 쉬기). 필드 보스들의 평균. 준보스는 저마다 1.2~2.2초로 달라서 균열에서는 이걸로 맞춤 */
  hitEvery: 2.25,
  /** 훔친 기술이 나오는 비중 */
  stealWeight: 3,
  /** 균열의 군주가 나눠 준 기술과 이름 (그 보스가 원래 안 쓰는 것 중에서. 주간 보스는 이것을 훔쳐 쓴다) */
  steal: {
    // 다른 보스의 대표 기술 (균열의 군주가 나눠 준 힘)
    hook: '갈고리 사슬', tripleChop: '세 번 찍기', sink: '가라앉기', sandstorm: '모래폭풍', freezeGround: '얼어붙는 땅', skyDrop: '하늘에서 내리꽂기', judgment: '왕의 심판',
  } as Partial<Record<BossPatternId, string>>,
  /** 그 몸에는 안 어울려서 안 훔치는 기술. 바닥에 붙은 것은 하늘로도 안 오른다 */
  cant: {
    wolfLord: HANDS, giantToad: HANDS, giantScarab: HANDS, frostWolf: HANDS, rotMother: [...HANDS, 'skyDrop'], iceHeart: [...HANDS, 'skyDrop'],
  } as Partial<Record<MonsterId, BossPatternId[]>>,
};

/**
 * 난입 보스 (유저 결정: 균열의 군주는 랜덤에서 빼고, 보스를 다 잡으면 가끔 공간을 가르고 나온다. 확률은 나중에 조정).
 * 균열 보상·시간 기록은 이미 끝난 뒤라 져도 손해가 없다. 힘은 균열 보스와 같다
 */
export const RIFT_INTRUDER = {
  id: 'riftLord' as MonsterId,
  /** 유저 결정 12-29: 조금 더 자주 만나고 (15 → 20%) 주문서는 가끔만 */
  chance: 0.2,
  /** 보스를 다 잡고 나서 공간이 갈라지기까지 (초). 등장 장면의 빠르기는 bossSkills.ts arrive */
  delay: 5,
  /** 유니크·세트·황금 강화석이 바닥에 남아 있으면 주울 때까지 기다려 줌 (최대 초) */
  lootWait: 40,
  /** 이기면 주는 덤. 보호 주문서는 여기서만 나온다: 어려움에서 35% 로 1장 (유저 결정 12-29: 엄청 귀하게) */
  reward: { uniques: 1, stones: 5, protectChance: { hard: 0.35 } as Record<string, number> },
};

export interface RiftMod {
  id: 'fast' | 'elites' | 'twins' | 'horde' | 'claws';
  name: string;
  desc: string;
  /** 일반 몹 배율 */
  hpMul?: number;
  damageMul?: number;
  speedMul?: number;
  /** 무리 크기 배율 */
  packMul?: number;
  /** 정예 확률 배율 */
  eliteMul?: number;
  /** 보스가 둘: 한 마리마다 체력·피해·쉬는 시간 배율 */
  twins?: { hpMul: number; damageMul: number; intervalMul: number };
}

/** 한 주에 하나씩 돌아가며 */
export const RIFT_MODS: RiftMod[] = [
  { id: 'twins', name: '두 군주', desc: '보스가 두 마리 나온다 (한 마리의 힘은 조금 약함)', twins: { hpMul: 0.55, damageMul: 0.8, intervalMul: 1.5 } },
  { id: 'fast', name: '굶주린 무리', desc: '몹이 25% 더 빨리 달려든다', speedMul: 1.25 },
  { id: 'elites', name: '정예의 소굴', desc: '정예 무리가 두 배로 나온다', eliteMul: 2 },
  { id: 'horde', name: '끝없는 무리', desc: '몹이 35% 더 많다. 대신 체력이 20% 적다', packMul: 1.35, hpMul: 0.8 },
  { id: 'claws', name: '날 선 발톱', desc: '몹이 25% 더 아프게 때린다. 대신 체력이 25% 적다', damageMul: 1.25, hpMul: 0.75 },
];
