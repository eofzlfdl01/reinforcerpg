// 장별 의뢰 진행 (data/quests.ts). 순수 로직.
// [ONLINE] 온라인에서는 의뢰 상태·보상 지급을 서버가 확정해야 한다 (보상 중복 수령 방지).

import { AREAS, type FieldAreaData } from '../data/areas';
import { ACT_LEVELS } from '../data/difficulty';
import { MONSTERS, type MonsterId } from '../data/monsters';
import { QUESTS, QUEST_REWARD, QUEST_TARGET_INDEX } from '../data/quests';
import type { ClassId } from '../data/classes';
import type { ItemGrade } from '../data/items';
import { addToInventory, type Character } from './character';
import { generateItem, type Item } from './items';
import { weightedPick, type Rng } from './rng';

/** active = 받음(아직 못 잡음), ready = 잡음(보상 안 받음), done = 보상 받음 */
export type QuestState = 'active' | 'ready' | 'done';

function key(c: Character, act: number): string {
  return `${c.difficulty}:${act}`;
}

export function questTarget(act: number): MonsterId | null {
  const f = AREAS[`act${act}Field`] as FieldAreaData | undefined;
  return f?.subbosses[QUEST_TARGET_INDEX]?.id ?? null;
}

export function questState(c: Character, act: number): QuestState | null {
  if (!QUESTS[act]) return null;
  return c.quests?.[key(c, act)] ?? 'active';
}

/** 의뢰 문구 ({boss} 채움) */
export function questText(act: number, which: 'ask' | 'thanks'): string {
  const t = questTarget(act);
  return QUESTS[act][which].replace('{boss}', t ? MONSTERS[t].name : '');
}

/** 준보스를 잡았을 때: 의뢰 대상이면 ready 로 (true = 방금 완료) */
export function onQuestKill(c: Character, act: number, id: MonsterId): boolean {
  if (questState(c, act) !== 'active' || questTarget(act) !== id) return false;
  (c.quests ??= {})[key(c, act)] = 'ready';
  return true;
}

/** 내 직업이 쓰는 무기 (마법사·강령술사 = 지팡이, 궁수 = 활, 나머지 = 근접 무기) */
export function classWeapon(level: number, grade: ItemGrade, rng: Rng, cls: ClassId): Item {
  const want = cls === 'mage' || cls === 'necromancer' ? 'staff' : cls === 'archer' ? 'bow' : null;
  let it = generateItem(level, grade, rng, 'weapon', cls);
  for (let t = 0; t < 60; t++) {
    const kind = it.baseId.replace(/\d$/, '');
    if (want ? kind === want : kind !== 'staff' && kind !== 'bow') break;
    it = generateItem(level, grade, rng, 'weapon', cls);
  }
  return it;
}

/** 보상 받기: 가방에 빈칸이 없으면 null */
export function claimQuest(c: Character, act: number, rng: Rng): Item | null {
  if (questState(c, act) !== 'ready' || !c.inventory.includes(null)) return null;
  const lv = ACT_LEVELS[c.difficulty][act - 1].max + QUEST_REWARD.levelBonus;
  const grade = weightedPick(rng, QUEST_REWARD.gradeWeights as Record<ItemGrade, number>);
  const item = classWeapon(lv, grade, rng, c.className);
  addToInventory(c, item);
  (c.quests ??= {})[key(c, act)] = 'done';
  return item;
}
