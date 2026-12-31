// 오늘의 유니크 (유저 결정 12-31: 골드로는 균열이 못 주는 것 = "옵션을 보고 고르기" 를 판다).
// 무기상·방어구상 맨 윗줄 세 칸: 무기 · 방어구 · 장신구 (40 전에는 장신구 대신 방어구 하나 더). 내 직업·내 레벨 단계 것만, 하루에 한 번 바뀐다. 사냥에서 나오는 것보다 세지는 않음

import type { EquipSlot } from './items';

export type ShelfSlot = 'weapon' | 'armor' | 'jewel';

const PHYS = ['atkPct', 'atkFlat', 'str', 'dmgPct', 'crushing', 'atkSpd'];
const MAGIC = ['magPct', 'magFlat', 'int', 'dmgPct', 'crushing', 'atkSpd'];

export const SHELF = {
  order: ['weapon', 'armor', 'jewel'] as ShelfSlot[],
  /** 장신구는 이 레벨부터 (유저 결정 12-31: 요구 레벨이 없어서 초반에 싸게 사면 만렙까지 낌). 그 전 순서는 early */
  jewelFrom: 40,
  early: ['weapon', 'armor', 'armor'] as ShelfSlot[],
  parts: {
    weapon: ['weapon'],
    armor: ['helm', 'armor', 'pants', 'gloves', 'boots'],
    jewel: ['ring', 'ring', 'amulet'],
  } as Record<ShelfSlot, EquipSlot[]>,
  /** 좋은 정도가 나올 확률 (%, 아래 값과 같은 순서): 보통은 평범하고, 셋 다 쓸 만한 건 열 번에 한 번쯤 */
  chance: { 0: 46, 1: 43, 2: 9, 3: 2 } as Record<number, number>,
  /**
   * 레벨 50 값 (골드). 순서 = 쓸 만한 옵션 1개까지 · 2개 · 3개 · 3개인데 그중 하나가 금색.
   * 유니크 하나를 15만(장신구 30만)으로 치고, 그런 물건이 몇 개에 하나 나오는지 뽑아 본 값 (부위마다 20만 개). 균열 1층 한 판이 13만쯤
   */
  price: {
    weapon: [150_000, 400_000, 1_700_000, 8_200_000],
    armor: [150_000, 260_000, 750_000, 3_600_000],
    jewel: [300_000, 500_000, 1_800_000, 4_900_000],
  } as Record<ShelfSlot, number[]>,
  /** 무기·방어구 값 × (아이템 레벨 / 50)^exp. 장신구는 레벨이 낮아도 힘이 거의 같아서 언제나 50 레벨 값. 어느 레벨이든 평범한 것 하나가 그때 사냥터 한 바퀴 벌이쯤 */
  exp: 2,
  /** 아주 낮은 레벨에서 거저가 되지 않게 */
  minLevel: 8,
  /** 직업마다 쓸 만한 공격 옵션 */
  attack: { berserker: PHYS, paladin: PHYS, archer: PHYS, mage: MAGIC, necromancer: MAGIC } as Record<string, string[]>,
  /** 방어구·장신구는 체력·방어·회복도 쓸 만함 */
  guard: ['vit', 'hpPct', 'hpFlat', 'defPct', 'defFlat', 'lifeSteal', 'jLifeOnKill', 'jManaOnKill', 'manaSteal'],
};
