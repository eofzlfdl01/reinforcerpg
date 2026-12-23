// 균열 주간 순위: 누가 올릴 수 있는지, 서버에서 받은 기록을 믿을 만하게 다듬기. 순수 로직.
// 마지막 확인은 서버 규칙(firestore.rules)이 한다. 여기는 게임 안에서 막을 수 있는 것.

import type { ClassId } from '../data/classes';
import { CLASSES } from '../data/classes';
import { ITEM_BASES } from '../data/items';
import { ENHANCE_MAX } from '../data/enhance';
import { BAD_WORDS, RANK } from '../data/rank';
import type { Character } from './character';
import type { SaveData } from './save';

/** 동상이 입을 모습 */
export interface RankGear {
  weapon?: string;
  offhand?: string;
  helm?: string;
  armor?: string;
  /** 무기 강화 단계 (순위판에 보여 줌) */
  enhance: number;
}
export interface RankRow {
  uid: string;
  name: string;
  cls: ClassId;
  lv: number;
  sec: number;
  gear: RankGear;
}
/** 서버에 올릴 기록 */
export interface RankEntry {
  name: string;
  cls: ClassId;
  lv: number;
  sec: number;
  gear: string;
}

const BASES = new Map(ITEM_BASES.map((b) => [b.id, b.slot]));
const SLOTS = ['weapon', 'offhand', 'helm', 'armor', 'pants', 'gloves', 'boots'] as const;

/** 장비 → 짧은 글자: "부위=기본아이템+강화" 를 쉼표로. 수상한 기록인지 볼 때도 쓰게 모든 방어구를 담음 */
export function packGear(eq: Character['equipment']): string {
  return SLOTS.flatMap((s) => {
    const it = eq[s];
    return it ? [`${s}=${it.baseId}+${it.enhance}`] : [];
  }).join(',').slice(0, RANK.gearMax);
}

/** 남이 올린 글자라 하나하나 확인: 우리 게임에 있는 아이템만 */
export function readGear(text: string): RankGear {
  const out: RankGear = { enhance: 0 };
  for (const part of text.split(',')) {
    const m = /^(\w+)=(\w+)\+(\d+)$/.exec(part);
    if (!m) continue;
    const [, slot, base, enh] = m;
    if (BASES.get(base) !== slot) continue;
    if (slot === 'weapon') out.enhance = Math.min(ENHANCE_MAX, Number(enh));
    if (slot === 'weapon' || slot === 'offhand' || slot === 'helm' || slot === 'armor') out[slot] = base;
  }
  return out;
}

/** 순위에 보이는 이름: 이상한 글자를 빼고, 나쁜 말이면 가림 */
export function rankName(raw: string): string {
  const name = raw.replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, RANK.nameMax);
  const flat = name.toLowerCase().replace(/[^\p{L}]/gu, '');
  if (!name || BAD_WORDS.some((w) => flat.includes(w))) return '이름 모를 용사';
  return name;
}

/** 서버에서 받은 기록 하나. 모양이 이상하면 버림 */
export function readRow(uid: string, d: { name?: unknown; cls?: unknown; lv?: unknown; sec?: unknown; gear?: unknown }): RankRow | null {
  if (typeof d.name !== 'string' || typeof d.cls !== 'string' || !Object.keys(CLASSES).includes(d.cls)) return null;
  if (typeof d.sec !== 'number' || !(d.sec >= RANK.minSec) || typeof d.lv !== 'number') return null;
  return { uid, name: rankName(d.name), cls: d.cls as ClassId, lv: Math.floor(d.lv), sec: d.sec, gear: readGear(typeof d.gear === 'string' ? d.gear : '') };
}

/** 이 캐릭터가 지금 깬 기록은 순위에 못 오르나 (테스트 도구를 썼거나, 테스트로 받은 장비를 꼈거나) */
export const usedTest = (c: Character): boolean => !!c.tested || Object.values(c.equipment).some((it) => it?.test);

/** 이번 주에 올릴 기록 (캐릭터 셋 중 가장 빠른 것). 올릴 게 없거나 이미 올렸으면 null */
export function rankEntry(save: SaveData, week: number): RankEntry | null {
  if (save.edited) return null; // 밖에서 고친 저장
  let best: RankEntry | null = null;
  for (const c of save.characters) {
    const t = c?.riftRecords?.week?.hard;
    if (!c || !t || t.week !== week || t.test) continue;
    const sec = Math.round(t.sec * 100) / 100;
    const lv = Math.max(t.lv ?? c.level, 0);
    if (!(sec >= RANK.minSec && sec <= RANK.maxSec) || lv < RANK.minLevel || (best && best.sec <= sec)) continue;
    best = { name: rankName(c.name), cls: c.className, lv, sec, gear: t.gear ?? packGear(c.equipment) };
  }
  const sent = save.rankSent;
  return best && sent?.week === week && sent.sec <= best.sec ? null : best;
}
