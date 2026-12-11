// 저장 데이터 구조 (설계서 16장): 캐릭터 3슬롯 + 공유 창고.
// [ONLINE] SaveStore 인터페이스 구현을 서버 API로 바꾸면 온라인 저장이 된다.

import { STASH_SIZE } from '../data/economy';
import { createCharacter, type Character } from './character';
import type { Item } from './items';

export const SAVE_VERSION = 1;
export const CHARACTER_SLOTS = 3;

export interface SaveData {
  version: number;
  characters: (Character | null)[];
  /** 3캐릭터 공유 창고 */
  stash: (Item | null)[];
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
  if (Array.isArray(r.stash)) base.stash = base.stash.map((_, i) => r.stash![i] ?? null);
  base.lastSlot = typeof r.lastSlot === 'number' ? r.lastSlot : 0;
  return base;
}

function normalizeCharacter(c: Character): Character {
  const fresh = createCharacter(c.name, c.id, c.className ?? 'berserker');
  const merged = { ...fresh, ...c } as Character;
  merged.equipment = { ...fresh.equipment, ...(c.equipment ?? {}) };
  merged.belt = { ...fresh.belt, ...(c.belt ?? {}) };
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
  return merged;
}
