// 각성기: 배우는 조건과 원소 융합의 짝 고르기. 순수 로직.

import { AWAKEN } from '../data/awakenings';
import type { ClassId } from '../data/classes';
import { classSkills, SKILL_TREES, SKILLS, type LearnableSkillId } from '../data/skills';

export const isAwakening = (id: LearnableSkillId): boolean => SKILLS[id].kind === 'awaken';

/** 이 직업의 각성기 */
export function awakeningOf(cls: ClassId): LearnableSkillId {
  return classSkills(cls).find(isAwakening)!;
}

/** 갈래마다 맨 마지막에 배우는 스킬 */
export function lastSkills(cls: ClassId): LearnableSkillId[] {
  return SKILL_TREES[cls].map((t) => classSkills(cls).filter((id) => SKILLS[id].tree === t.id).reduce((a, b) => (SKILLS[b].reqLevel >= SKILLS[a].reqLevel ? b : a)));
}

/** 각성기를 아직 못 배우는 까닭 (null = 조건이 됨). skills = 직접 찍은 포인트만 (유저 12-31) */
export function awakenBlock(cls: ClassId, skills: Partial<Record<string, number>>): string | null {
  const last = lastSkills(cls);
  if (!last.some((id) => (skills[id] ?? 0) >= AWAKEN.lastSkillPoints)) return `마지막 스킬 하나를 ${AWAKEN.lastSkillPoints}까지 찍기`;
  // 원소 융합은 합칠 다른 속성이 있어야 한다
  if (cls === 'mage' && last.filter((id) => (skills[id] ?? 0) > 0).length < 2) return '다른 속성의 마지막 스킬도 배우기';
  return null;
}

/** 원소 융합: 마지막 스킬 id 와 합쳐질 다른 속성의 마지막 스킬. 더 많이 올린 쪽, 같으면 번갈아 */
export function fusePartner(id: LearnableSkillId, levelOf: (id: LearnableSkillId) => number, turn: number): LearnableSkillId | null {
  const last = lastSkills('mage');
  if (!last.includes(id)) return null;
  const list = last.filter((x) => x !== id && levelOf(x) > 0);
  if (!list.length) return null;
  const top = Math.max(...list.map(levelOf));
  const best = list.filter((x) => levelOf(x) === top);
  return best[turn % best.length];
}
