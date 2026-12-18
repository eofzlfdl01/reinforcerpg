// 아이템 비교: 착용했을 때 능력치가 어떻게 바뀌는지 계산. 순수 로직.

import type { EquipSlotKey } from '../data/items';
import { canEquip, slotKeyFor, type Character } from './character';
import type { Item } from './items';
import { deriveStats, type DerivedStats } from './stats';

export interface StatLine {
  label: string;
  value: number;
  /** 표시 소수점 */
  decimals: number;
  suffix: string;
}

/** 기본 공격 한 번의 평균 피해 (방어 무시, 강타 제외) */
export function averageHit(s: DerivedStats): number {
  return ((s.weaponMin + s.weaponMax) / 2 + s.atkFlat) * (1 + (s.physStatPct + s.physOptionPct) / 100) * (1 + s.finalDmgPct / 100);
}

export function summaryLines(s: DerivedStats): StatLine[] {
  return [
    { label: '평균 피해', value: averageHit(s), decimals: 1, suffix: '' },
    { label: '초당 피해', value: averageHit(s) * s.attacksPerSec * (1 + s.crushing * 0.5), decimals: 1, suffix: '' },
    { label: '최대 체력', value: s.maxHp, decimals: 0, suffix: '' },
    { label: '최대 마나', value: s.maxMana, decimals: 0, suffix: '' },
    { label: '방어력', value: s.defense, decimals: 0, suffix: '' },
    { label: '공격 속도', value: s.atkSpdPct, decimals: 0, suffix: '%' },
    { label: '이동 속도', value: s.moveSpeed, decimals: 2, suffix: '' },
    { label: '강타 확률', value: s.crushing * 100, decimals: 0, suffix: '%' },
    { label: '체력 흡수', value: s.lifeStealPct, decimals: 0, suffix: '%' },
    { label: '마나 흡수', value: s.manaStealPct, decimals: 0, suffix: '%' },
    { label: '체력 회복', value: s.hpRegen, decimals: 1, suffix: '/초' },
    { label: '마나 회복', value: s.manaRegen, decimals: 1, suffix: '/초' },
  ];
}

export interface StatDiff {
  label: string;
  before: number;
  after: number;
  decimals: number;
  suffix: string;
}

/**
 * 가방 칸 표시용: 'up' = 좋아지기만 함, 'mixed' = 좋아지는 것도 나빠지는 것도 있음, null = 다 나빠지거나 차이 없음.
 * 모든 비교 수치는 클수록 좋다. 반지는 두 칸 중 나은 쪽 기준.
 */
export function upgradeMark(c: Character, item: Item): 'up' | 'mixed' | null {
  if (!canEquip(c, item, deriveStats(c)).ok) return null;
  if (item.slot === 'offhand' && c.equipment.weapon?.twoHanded) return null;
  const keys: EquipSlotKey[] = item.slot === 'ring' ? ['ring1', 'ring2'] : [slotKeyFor(c, item)];
  let best: 'up' | 'mixed' | null = null;
  for (const k of keys) {
    const d = compareEquip(c, item, k);
    const up = d.some((x) => x.after > x.before);
    const down = d.some((x) => x.after < x.before);
    const m = up && !down ? 'up' : up ? 'mixed' : null;
    if (m === 'up') return 'up';
    if (m === 'mixed') best = 'mixed';
  }
  return best;
}

/** 인벤토리 아이템을 착용했을 때의 변화 (바뀌는 것만) */
export function compareEquip(c: Character, item: Item, slotKey?: EquipSlotKey): StatDiff[] {
  const key = slotKey ?? slotKeyFor(c, item);
  const before = summaryLines(deriveStats(c));
  const trial: Character = { ...c, equipment: { ...c.equipment, [key]: item, ...(item.twoHanded ? { offhand: null } : {}) } };
  const after = summaryLines(deriveStats(trial));
  const out: StatDiff[] = [];
  for (let i = 0; i < before.length; i++) {
    const b = before[i];
    const a = after[i];
    const p = Math.pow(10, b.decimals);
    if (Math.round(a.value * p) !== Math.round(b.value * p)) {
      out.push({ label: b.label, before: b.value, after: a.value, decimals: b.decimals, suffix: b.suffix });
    }
  }
  return out;
}
