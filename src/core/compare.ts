// 아이템 비교: 착용했을 때 능력치가 어떻게 바뀌는지 계산. 순수 로직.

import { PACE } from '../data/classes';
import { JEWEL_SLOTS, type EquipSlotKey } from '../data/items';
import { COMPARE } from '../data/display';
import { playerDefenseMultiplier } from './combat';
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
  return ((s.weaponMin + s.weaponMax) / 2 + s.atkFlat) * (1 + (s.physStatPct + s.physOptionPct) / 100) * (1 + s.finalDmgPct / 100) * s.basicMul;
}

/** 공격 속도가 더는 안 오르는 % (data/classes.ts PACE) */
const ATK_SPD_TOP = (PACE.max / PACE.base - 1) * 100;

export function summaryLines(s: DerivedStats): StatLine[] {
  return [
    { label: '평균 피해', value: averageHit(s), decimals: 1, suffix: '' },
    { label: '초당 피해', value: averageHit(s) * s.attacksPerSec * (1 + s.crushing * 0.5), decimals: 1, suffix: '' },
    { label: '최대 체력', value: s.maxHp, decimals: 0, suffix: '' },
    { label: '최대 마나', value: s.maxMana, decimals: 0, suffix: '' },
    { label: '방어력', value: s.defense, decimals: 0, suffix: '' },
    { label: '최종 피해 감소', value: s.finalTakenPct, decimals: 1, suffix: '%' },
    // 1초에 2번이 끝이라 그 위로는 버려진다 → 더 올려도 소용없는 것이 보이게
    { label: '공격 속도', value: Math.min(ATK_SPD_TOP, s.atkSpdPct), decimals: 0, suffix: s.atkSpdPct >= ATK_SPD_TOP ? '% (최대)' : '%' },
    { label: '이동 속도', value: s.moveSpeed, decimals: 2, suffix: '' },
    { label: '강타 확률', value: s.crushing * 100, decimals: 0, suffix: '%' },
    { label: '보스·정예 피해', value: s.bossDmgPct, decimals: 0, suffix: '%' },
    { label: '타격 시 체력', value: s.hitLifePct, decimals: 1, suffix: '%/초' },
    { label: '타격 시 마나', value: s.hitManaPct, decimals: 1, suffix: '%/초' },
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

/** 직업에 맞는 공격력 (초당, 강타 포함). 스킬 레벨 옵션도 어림해서 더함 */
function offence(s: DerivedStats, c: Character): number {
  const magic = c.className === 'mage' || c.className === 'necromancer';
  const stat = magic ? s.magStatPct + s.magOptionPct : s.physStatPct + s.physOptionPct;
  const hit = ((s.weaponMin + s.weaponMax) / 2 + (magic ? s.magFlat : s.atkFlat)) * (1 + stat / 100) * (1 + s.finalDmgPct / 100);
  const used = c.slots.filter((id): id is NonNullable<typeof id> => !!id);
  const lv = s.classSkills + (used.length ? used.reduce((a, id) => a + (s.skillBonus[id] ?? 0), 0) / used.length : 0);
  return hit * s.attacksPerSec * (1 + s.crushing * 0.5) * (1 + lv * COMPARE.perSkillLevel) * (1 + (s.bossDmgPct / 100) * COMPARE.bossWeight);
}

/** 버티는 힘: 최대 체력 ÷ (내 레벨 몹에게 받는 비율 × 받는 최종 피해), 저항은 평균만큼 조금 */
function toughness(s: DerivedStats, c: Character): number {
  const r = (s.resist.fire + s.resist.cold + s.resist.light + s.resist.poison) / 4;
  return (s.maxHp / playerDefenseMultiplier(s.defense, c.level) / (1 - s.finalTakenPct / 100)) * (1 + (r / 100) * COMPARE.resistWeight);
}

/**
 * 가방 칸 표시용: 'up' = 끼면 더 셈, 'mixed' = 공격은 오르는데 방어는 크게 내려가는 식이라 취향, null = 지금 것이 나음.
 * 유저: 레벨 높은 장비인데도 ↕ 로만 나옴 — 예전에는 12가지 수치 중 하나만 내려가도 ↕ 였음.
 * 이제 무기는 공격력, 나머지는 버티는 힘을 중심으로 합친 점수로 판단. 반지는 두 칸 중 나은 쪽 기준.
 */
export function upgradeMark(c: Character, item: Item): 'up' | 'mixed' | null {
  if (!canEquip(c, item, deriveStats(c)).ok) return null;
  if (item.slot === 'offhand' && c.equipment.weapon?.twoHanded) return null;
  const keys: EquipSlotKey[] = item.slot === 'ring' ? ['ring1', 'ring2'] : [slotKeyFor(c, item)];
  const W = item.slot === 'weapon' ? COMPARE.weights.weapon : JEWEL_SLOTS.includes(item.slot) ? COMPARE.weights.jewel : COMPARE.weights.armor;
  const now = deriveStats(c);
  let best: 'up' | 'mixed' | null = null;
  for (const k of keys) {
    const s = deriveStats({ ...c, equipment: { ...c.equipment, [k]: item, ...(item.twoHanded ? { offhand: null } : {}) } });
    const off = offence(s, c) / Math.max(0.01, offence(now, c)) - 1;
    const def = toughness(s, c) / Math.max(0.01, toughness(now, c)) - 1;
    const score = off * W.off + def * W.def;
    const clash = Math.min(off, def) < -COMPARE.clash && Math.max(off, def) > COMPARE.clash;
    if (score > COMPARE.minGain && !clash) return 'up';
    if (clash) best = 'mixed';
  }
  return best;
}

/** 인벤토리 아이템을 착용했을 때의 변화 (바뀌는 것만) */
export function compareEquip(c: Character, item: Item, slotKey?: EquipSlotKey): StatDiff[] {
  const key = slotKey ?? slotKeyFor(c, item);
  const now = deriveStats(c);
  const before = summaryLines(now);
  const trial: Character = { ...c, equipment: { ...c.equipment, [key]: item, ...(item.twoHanded ? { offhand: null } : {}) } };
  const next = deriveStats(trial);
  const after = summaryLines(next);
  const out: StatDiff[] = [];
  for (let i = 0; i < before.length; i++) {
    const b = before[i];
    const a = after[i];
    const p = Math.pow(10, b.decimals);
    if (Math.round(a.value * p) !== Math.round(b.value * p)) {
      out.push({ label: b.label, before: b.value, after: a.value, decimals: b.decimals, suffix: b.suffix });
    }
  }
  // 저항: 네 가지가 똑같이 바뀌면 한 줄로 (능력치 창에는 따로 있어서 summaryLines 에는 없음)
  const names = { fire: '화염 저항', cold: '냉기 저항', light: '번개 저항', poison: '독 저항' } as const;
  const keys = Object.keys(names) as (keyof typeof names)[];
  const same = keys.every((k) => next.resist[k] - now.resist[k] === next.resist.fire - now.resist.fire);
  for (const k of same ? keys.slice(0, 1) : keys) {
    if (next.resist[k] !== now.resist[k]) out.push({ label: same ? '모든 저항' : names[k], before: now.resist[k], after: next.resist[k], decimals: 0, suffix: '%' });
  }
  // 허리띠의 물약 옵션 (이것도 능력치 창 목록에는 없음)
  const potion: [string, number, number, string][] = [['물약 소지량', now.potionMax, next.potionMax, '개'], ['물약 회복량', now.potionBoostPct, next.potionBoostPct, '%'], ['물약 대기 감소', now.potionCdCutPct, next.potionCdCutPct, '%']];
  for (const [label, b, a, suffix] of potion) if (Math.round(a) !== Math.round(b)) out.push({ label, before: b, after: a, decimals: 0, suffix });
  return out;
}
