// 필드 깜짝 사건 (유저: 맨날 똑같은 걸 하니 지겹다 → 군데군데 숨은 상자 + 보물 도둑). 균열에는 없음.
// 유저: 보상이 너무 좋으면 안 됨 → 발견하는 재미가 먼저. 다 찾아도 그 장에서 버는 양의 10% 안쪽 (tests/fieldEvents.test.ts)

import type { MonsterData } from './monsters';

export const CHEST = {
  /** 한 장에 숨은 상자 수 */
  count: { min: 3, max: 5 },
  /** 저주받은 상자가 될 확률 (1~5장) */
  cursedChance: [0.2, 0.3, 0.3, 0.35, 0.35],
  /** 입구·들어온 자리·웨이포인트·제단에서 떨어질 거리 / 상자끼리 떨어질 거리 (칸) */
  avoid: 24,
  apart: 32,
  /** 이 안에 들어오면 반짝임 / 이름표가 보임 (칸) */
  glintRange: 12,
  labelRange: 6,
  glintEvery: 1.3,
  /** 골드 = 같은 레벨 일반 몹 몇 마리 몫 / 동전 몇 닢으로 나눠 떨어질지 */
  goldMobs: 4,
  coins: 4,
  /** 아이템 1개 (일반 몹과 같은 등급 확률), 강화석·물약은 가끔 */
  itemChance: 0.8,
  stoneChance: 0.2,
  potionChance: 0.4,
  cursed: {
    /** 튀어나오는 몹 수 / 상자에서 떨어진 거리 (칸) */
    mobs: { min: 6, max: 9 },
    dist: { min: 2.6, max: 4.2 },
    /** 다 잡으면: 골드 몹 몇 마리 몫 + 레어 이상 1개 */
    goldMobs: 8,
    coins: 6,
    stoneChance: 0.35,
  },
  /** 저주받은 상자 색 / 다 연 상자 색 */
  cursedTint: 0xb478ff,
  openedTint: 0x8a8078,
};

export const THIEF = {
  /** 필드에 들어갈 때 나올 확률 */
  chance: 0.5,
  /** 들어온 자리·입구에서 떨어질 거리 (칸) */
  avoid: 40,
  /** 알아채는 거리 (칸) */
  notice: 8.5,
  /** 알아챈 뒤 이 시간이 지나면 사라짐 (초) */
  escapeSec: 18,
  /** 뛰는 시간 / 숨 고르는 시간 (초): 근접 직업도 따라잡을 틈 */
  run: 2.2,
  rest: 0.9,
  /** 체력이 이만큼(비율) 줄 때마다 동전을 흘림 */
  dripEvery: 0.2,
  dripGoldMobs: 1,
  /** 잡으면: 골드 몹 몇 마리 몫 + 아이템 1개 (레어 비중 조금 더) + 강화석 1개 */
  goldMobs: 12,
  coins: 8,
  rareMul: 2,
  stones: 1,
};

/** 보물 도둑 (임프 그림을 금빛으로 — render/goldThief.ts). 때리지 않고 도망만 다닌다 */
export function thiefData(base: MonsterData): MonsterData {
  return {
    ...base, id: 'thief', name: '보물 도둑', texture: 'art_thief', tint: undefined, scale: 0.6, element: 'physical',
    hp: 110, defense: 5, damage: { min: 0, max: 0 }, moveSpeed: 4.5, knockbackResist: 0.6, exp: 40, radius: 0.32,
    packSize: { min: 1, max: 1 }, flees: true, hitAndRun: undefined,
  };
}
