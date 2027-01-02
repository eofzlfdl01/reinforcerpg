// 일반 균열을 처음 깬 선물: 30레벨 내 직업 유니크 무기 + 내가 키운 스킬의 옵션 (유저 결정 12-31). 캐릭터마다 한 번.
// [ONLINE] 보상은 서버가 확정해야 한다.

import { LEARNABLE_SKILLS, SKILLS } from '../data/skills';
import { dropLevel } from './gearLevel';
import type { Item } from './items';
import type { Character } from './character';
import { classWeapon } from './quests';
import type { Rng } from './rng';
import { affixSkillId, skillAffix } from './skillMove';

/** 포인트를 가장 많이 준 스킬 몇 개 안에서 옵션을 고르는지 */
const TOP_SKILLS = 3;

/** 많이 키운 순서대로 (각성기는 무기 옵션이 없어서 뺌) */
function mainSkills(c: Character): string[] {
  return LEARNABLE_SKILLS.filter((id) => (c.skills[id] ?? 0) > 0 && SKILLS[id].kind !== 'awaken')
    .sort((a, b) => (c.skills[b] ?? 0) - (c.skills[a] ?? 0));
}

const forSkill = (it: Item, ids: string[]): boolean => {
  const a = skillAffix(it);
  const id = a && affixSkillId(a);
  return !!id && ids.includes(id);
};

/** 처음 깬 것이면 무기를 만들어 준다 (아니면 null) */
export function riftGift(c: Character, monsterLevel: number, rng: Rng): Item | null {
  if (c.difficulty !== 'normal' || c.riftGift) return null;
  c.riftGift = true;
  const lv = dropLevel(monsterLevel, c.level, true);
  const all = mainSkills(c);
  let it = classWeapon(lv, 'unique', rng, c.className);
  // 많이 키운 스킬부터, 옵션이 없는 스킬뿐이면 배운 것 아무거나
  for (const ids of [all.slice(0, TOP_SKILLS), all]) for (let t = 0; t < 400 && !forSkill(it, ids); t++) it = classWeapon(lv, 'unique', rng, c.className);
  return it;
}
