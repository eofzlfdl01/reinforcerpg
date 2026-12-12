// 장비 세트 저장·바꿔 끼기 (사냥용 / 보스용 등). 순수 로직.
// 아이템은 고유번호(uid)로 기억한다. 팔거나 창고에 넣은 아이템은 "없음"으로 건너뛴다.

import { EQUIP_SLOT_KEYS, type EquipSlotKey } from '../data/items';
import { INVENTORY } from '../data/player';
import { canEquip, equipFromInventory, type Character, type StatTotals } from './character';

export type Loadout = Partial<Record<EquipSlotKey, string>>;

export function saveLoadout(c: Character, n: number): void {
  const l: Loadout = {};
  for (const k of EQUIP_SLOT_KEYS) {
    const it = c.equipment[k];
    if (it) l[k] = it.uid;
  }
  c.loadouts ??= [];
  while (c.loadouts.length < INVENTORY.loadouts) c.loadouts.push(null);
  c.loadouts[n] = l;
}

export interface LoadoutResult {
  changed: number;
  /** 가방에도 몸에도 없어서 못 낀 수 (팔았거나 창고에 있음) */
  missing: number;
  /** 요구치 등으로 못 낀 이유 */
  blocked: string[];
}

/** 저장한 세트로 바꿔 낀다. 세트에 없는 칸은 그대로 둔다. stats: 지금 스탯 (장비 포함) */
export function applyLoadout(c: Character, n: number, stats: () => StatTotals): LoadoutResult | null {
  const l = c.loadouts?.[n];
  if (!l) return null;
  const res: LoadoutResult = { changed: 0, missing: 0, blocked: [] };
  // 무기 먼저 (양손 무기 ↔ 방패 규칙)
  const order: EquipSlotKey[] = ['weapon', ...EQUIP_SLOT_KEYS.filter((k) => k !== 'weapon')];
  for (const k of order) {
    const uid = l[k];
    if (!uid || c.equipment[k]?.uid === uid) continue;
    // 다른 장비 칸에 끼고 있음 (반지 1↔2)
    const other = EQUIP_SLOT_KEYS.find((x) => c.equipment[x]?.uid === uid);
    if (other) {
      [c.equipment[k], c.equipment[other]] = [c.equipment[other], c.equipment[k]];
      res.changed++;
      continue;
    }
    const idx = c.inventory.findIndex((it) => it?.uid === uid);
    if (idx < 0) {
      res.missing++;
      continue;
    }
    const chk = canEquip(c, c.inventory[idx]!, stats());
    if (!chk.ok) {
      res.blocked.push(chk.reason);
      continue;
    }
    if (equipFromInventory(c, idx, k)) res.changed++;
  }
  return res;
}
