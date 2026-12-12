// 저장 데이터 구조 (설계서 16장): 캐릭터 3슬롯 + 공유 창고.
// [ONLINE] SaveStore 인터페이스 구현을 서버 API로 바꾸면 온라인 저장이 된다.

import { STASH_SIZE } from '../data/economy';
import { INVENTORY } from '../data/player';
import { AFFIXES } from '../data/affixes';
import { SKILLS, isToggleSkill } from '../data/skills';
import { createCharacter, respecSkills, type Character } from './character';
import type { Item } from './items';

export const SAVE_VERSION = 1;
export const CHARACTER_SLOTS = 3;

export interface SaveData {
  version: number;
  characters: (Character | null)[];
  /** 3캐릭터 공유 창고 */
  stash: (Item | null)[];
  /** 창고 골드 (모든 캐릭터 공유: 본캐가 번 골드로 부캐 지원) */
  stashGold: number;
  lastSlot: number;
}

export interface SaveStore {
  load(): Promise<SaveData | null>;
  save(data: SaveData): Promise<void>;
}

export function createEmptySave(): SaveData {
  return {
    version: SAVE_VERSION,
    characters: new Array(CHARACTER_SLOTS).fill(null),
    stash: new Array(STASH_SIZE).fill(null),
    stashGold: 0,
    lastSlot: 0,
  };
}

/** 예전 버전 저장이나 빠진 값을 채워서 항상 올바른 모양으로 만든다 */
export function normalizeSave(raw: unknown): SaveData {
  const base = createEmptySave();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<SaveData>;
  const chars = Array.isArray(r.characters) ? r.characters : [];
  base.characters = base.characters.map((_, i) => (chars[i] ? normalizeCharacter(chars[i] as Character) : null));
  if (Array.isArray(r.stash)) base.stash = base.stash.map((_, i) => cleanItem(r.stash![i] ?? null));
  base.stashGold = typeof r.stashGold === 'number' && r.stashGold > 0 ? Math.floor(r.stashGold) : 0;
  base.lastSlot = typeof r.lastSlot === 'number' ? r.lastSlot : 0;
  return base;
}

/** 없어진 옵션(예: 잠깐 있었던 '아이템 드랍 확률')은 지운다 */
function cleanItem(it: Item | null): Item | null {
  if (!it) return null;
  // 망가진 아이템(옵션 목록이 없음)은 버린다
  if (!Array.isArray(it.affixes) || !it.baseId) return null;
  it.affixes = it.affixes.filter((a) => AFFIX_IDS.has(a.id));
  return it;
}
const AFFIX_IDS = new Set(AFFIXES.map((a) => a.id));

function normalizeCharacter(c: Character): Character {
  const fresh = createCharacter(c.name, c.id, c.className ?? 'berserker');
  const merged = { ...fresh, ...c } as Character;
  merged.equipment = { ...fresh.equipment, ...(c.equipment ?? {}) };
  merged.belt = { ...fresh.belt, ...(c.belt ?? {}) };
  // 벨트 최대 개수가 줄었으면 맞춘다 (20 → 10)
  merged.belt.hp = Math.min(merged.belt.hp, INVENTORY.beltMax);
  merged.belt.mp = Math.min(merged.belt.mp, INVENTORY.beltMax);
  merged.stats = { ...fresh.stats, ...(c.stats ?? {}) };
  // 예전 저장: 진행 키가 "1" → "normal:1"
  const prog: Character['progress'] = {};
  for (const [k, v] of Object.entries(c.progress ?? {})) prog[k.includes(':') ? k : `normal:${k}`] = v;
  merged.progress = prog;
  if (!Array.isArray(merged.inventory) || merged.inventory.length !== fresh.inventory.length) {
    const inv = fresh.inventory;
    (c.inventory ?? []).forEach((it, i) => {
      if (i < inv.length) inv[i] = it ?? null;
    });
    merged.inventory = inv;
  }
  merged.inventory = merged.inventory.map(cleanItem);
  // 스킬 최대 레벨이 20 → 10으로 바뀜: 예전 캐릭터는 스킬 포인트를 모두 돌려받는다
  if (c.skillScale !== 10) {
    if (Object.keys(merged.skills ?? {}).length) respecSkills(merged);
    merged.skillScale = 10;
  }
  // 켜두기 스킬(버프·오라)은 이제 스킬 칸 대신 버프 버튼에 나온다
  merged.slots = (merged.slots ?? [null, null, null, null]).map((id) => (id && SKILLS[id] && !isToggleSkill(id) ? id : null));
  for (const k of Object.keys(merged.equipment) as (keyof Character['equipment'])[]) merged.equipment[k] = cleanItem(merged.equipment[k]);
  return merged;
}
