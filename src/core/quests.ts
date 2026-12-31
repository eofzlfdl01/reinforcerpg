// 장별 의뢰 진행 (data/quests.ts). 순수 로직.
// [ONLINE] 온라인에서는 의뢰 상태·보상 지급을 서버가 확정해야 한다 (보상 중복 수령 방지).

import { josa } from './josa';
import { AREAS, type FieldAreaData } from '../data/areas';
import { ACT_LEVELS } from '../data/difficulty';
import { MONSTERS, type MonsterId } from '../data/monsters';
import { QUESTS, QUEST_REWARD, QUEST_TARGET_INDEX } from '../data/quests';
import type { ClassId } from '../data/classes';
import { CLASS_GEAR, baseKind, type ItemGrade } from '../data/items';
import { addToInventory, type Character } from './character';
import { wearLevel, type GearLevel } from './gearLevel';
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
  const s = c.quests?.[key(c, act)];
  // 어려움은 의뢰 없음 (유저 결정 12-31: 이때부터는 다 아니까). 잡아 놓고 아직 안 받은 보상만 줌
  if (c.difficulty === 'hard') return s === 'ready' ? s : null;
  return s ?? 'active';
}

/** 의뢰 문구 ({boss} 채움) */
export function questText(act: number, which: 'ask' | 'thanks'): string {
  const t = questTarget(act);
  return josa(QUESTS[act][which].replace('{boss}', t ? MONSTERS[t].name : ''));
}

/** 준보스를 잡았을 때: 의뢰 대상이면 ready 로 (true = 방금 완료) */
export function onQuestKill(c: Character, act: number, id: MonsterId): boolean {
  if (questState(c, act) !== 'active' || questTarget(act) !== id) return false;
  (c.quests ??= {})[key(c, act)] = 'ready';
  return true;
}

/** 내 직업이 쓰는 무기 (data/items.ts CLASS_GEAR: 직업당 한 종류) */
export function classWeapon(level: number | GearLevel, grade: ItemGrade, rng: Rng, cls: ClassId): Item {
  const kinds = CLASS_GEAR[cls]?.weapon ?? [];
  let it = generateItem(level, grade, rng, 'weapon', cls);
  for (let t = 0; t < 60 && kinds.length && !kinds.includes(baseKind(it.baseId)); t++) it = generateItem(level, grade, rng, 'weapon', cls);
  return it;
}

/** 보상 받기: 가방에 빈칸이 없으면 null */
export function claimQuest(c: Character, act: number, rng: Rng): Item | null {
  if (questState(c, act) !== 'ready' || !c.inventory.includes(null)) return null;
  const lv = ACT_LEVELS[c.difficulty][act - 1].max + QUEST_REWARD.levelBonus;
  const grade = weightedPick(rng, QUEST_REWARD.gradeWeights as Record<ItemGrade, number>);
  const item = classWeapon(wearLevel(lv, c.level), grade, rng, c.className);
  addToInventory(c, item);
  (c.quests ??= {})[key(c, act)] = 'done';
  return item;
}
