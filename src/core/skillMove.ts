// 스킬 옮기기: 재료 유니크의 스킬 옵션을 같은 부위의 내 유니크로. 순수 로직. 숫자는 data/skillMove.ts
// [ONLINE] 성공 판정·재료 삭제·골드 차감은 서버에서.

import { SKILL_AFFIX_STATS } from '../data/affixes';
import { SKILL_MOVE as K } from '../data/skillMove';
import type { LearnableSkillId } from '../data/skills';
import { affixDef, affixValue, type Affix, type Item } from './items';
import { chance, type Rng } from './rng';

const isSkillAffix = (a: Affix): boolean => {
  const st = affixDef(a.id).stat;
  return st === 'skillMod' || SKILL_AFFIX_STATS.includes(st);
};

/** 그 옵션이 어느 스킬 것인지 */
export function affixSkillId(a: Affix): LearnableSkillId | null {
  return (a.skill ?? (affixDef(a.id).skill as LearnableSkillId | undefined)) ?? null;
}

/** 아이템에 붙은 스킬 옵션 (유니크는 언제나 1개. 옛 아이템은 여러 개일 수 있어 첫 번째) */
export function skillAffix(item: Item): Affix | null {
  return item.affixes.find(isSkillAffix) ?? null;
}

/** 스킬을 받을 수 없는 이유 (받을 수 있으면 null) */
export function receiveBlock(item: Item): string | null {
  if (item.grade === 'set') return '세트는 옵션이 정해져 있어서 바꿀 수 없어요';
  if (item.grade !== 'unique') return '유니크만 할 수 있어요';
  if (!skillAffix(item)) return '스킬 옵션이 없는 아이템이에요';
  return null;
}

/** 재료로 쓰면 옮겨질 옵션. 쓸 수 없으면 null */
export function donorAffix(target: Item, donor: Item): Affix | null {
  if (donor.uid === target.uid || donor.grade !== 'unique' || donor.slot !== target.slot || donor.locked) return null;
  // 없어진 옵션(옛 아이템)은 옮길 수 없음
  const a = donor.affixes.find((x) => isSkillAffix(x) && !affixDef(x.id).legacy);
  if (!a) return null;
  // 이미 같은 옵션이 있으면 더 좋을 때만
  const now = skillAffix(target);
  for (const b of target.affixes) {
    if (b.id !== a.id || b.skill !== a.skill) continue;
    if (b !== now || affixValue(a) <= affixValue(b)) return null;
  }
  return a;
}

export function moveChance(item: Item): number {
  return Math.min(1, K.base + (item.skillFails ?? 0) * K.failBonus);
}

export function moveGold(item: Item): number {
  return (K.gold + K.perLevel * item.itemLevel) * Math.pow(2, Math.min(K.maxDouble, item.skillMoves ?? 0));
}

/** 옮기기 시도. target 을 직접 바꾼다. 재료를 없애고 골드를 빼는 일은 부르는 쪽에서 (성공이든 실패든) */
export function tryMoveSkill(target: Item, donor: Item, rng: Rng): boolean {
  const a = donorAffix(target, donor);
  const now = skillAffix(target);
  if (receiveBlock(target) || !a || !now) throw new Error('옮길 수 없는 아이템');
  if (!chance(rng, moveChance(target))) {
    target.skillFails = (target.skillFails ?? 0) + 1;
    return false;
  }
  target.affixes[target.affixes.indexOf(now)] = { ...a };
  if (donor.test) target.test = true;
  delete target.skillFails;
  target.skillMoves = (target.skillMoves ?? 0) + 1;
  return true;
}
