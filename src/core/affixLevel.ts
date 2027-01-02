// 아이템 레벨에 따른 옵션 세기 (숫자는 data/affixes.ts AFFIX_LEVEL_SCALE)

import { AFFIX_LEVEL_SCALE, JEWEL_OPTION, SKILL_AFFIX_STATS, type AffixDef } from '../data/affixes';
import { JEWEL_SLOTS, type EquipSlot } from '../data/items';

/** 옵션 크기를 정하는 레벨: 장신구는 레벨이 없어서 언제나 50레벨 것처럼 */
export const optionLevel = (def: Pick<AffixDef, 'stat'>, slot: EquipSlot | undefined, itemLevel: number): number =>
  slot && JEWEL_SLOTS.includes(slot) && !JEWEL_OPTION.leveled.includes(def.stat) ? JEWEL_OPTION.level : itemLevel;

/** 이 레벨 아이템에서 기본 무작위값에 곱하는 배율 */
export function affixLevelMul(def: Pick<AffixDef, 'stat' | 'perLevel'>, itemLevel: number): number {
  // 스킬 레벨·스킬 강화 옵션은 레벨과 상관없음
  if (SKILL_AFFIX_STATS.includes(def.stat) || def.stat === 'skillMod') return 1;
  const S = def.perLevel > 0 ? AFFIX_LEVEL_SCALE : AFFIX_LEVEL_SCALE.mild;
  return S.floor + (1 - S.floor) * Math.min(1, itemLevel / S.fullAt);
}
