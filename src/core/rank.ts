// 균열 주간 순위: 누가 올릴 수 있는지, 서버에서 받은 기록을 믿을 만하게 다듬기. 순수 로직.
// 마지막 확인은 서버 규칙(firestore.rules)이 한다. 여기는 게임 안에서 막을 수 있는 것.

import type { ClassId } from '../data/classes';
import { CLASSES } from '../data/classes';
import { EQUIP_SLOT_KEYS, fitUniqueName, ITEM_BASES, UNIQUE_NAMES, type EquipSlot, type EquipSlotKey } from '../data/items';
import { SETS } from '../data/sets';
import { ENHANCE_MAX } from '../data/enhance';
import { BAD_WORDS, PODIUM_LINES, RANK } from '../data/rank';
import type { Character } from './character';
import { makeBaseItem, type Item } from './items';
import type { SaveData } from './save';

/** 단상에 선 사람의 장비: 그림·이름·등급·강화만 있는 아이템 (옵션 수치는 안 올림) */
export type RankGear = Partial<Record<EquipSlotKey, Item>>;
export interface RankRow {
  uid: string;
  name: string;
  cls: ClassId;
  lv: number;
  floor: number;
  sec: number;
  gear: RankGear;
}
/** 서버에 올릴 기록 */
export interface RankEntry {
  name: string;
  cls: ClassId;
  lv: number;
  floor: number;
  sec: number;
  gear: string;
}

/** 줄 세우는 점수: 층이 먼저, 같은 층이면 빠른 쪽 (유저 결정). 클수록 위. 서버가 한 줄로 세울 수 있게 숫자 하나로 */
export const rankScore = (r: Pick<RankEntry, 'floor' | 'sec'>): number => r.floor * RANK.floorScore - r.sec;

const BASES = new Map(ITEM_BASES.map((b) => [b.id, b.slot]));
const slotOf = (k: string): EquipSlot => (k.startsWith('ring') ? 'ring' : k) as EquipSlot;

/** 장비 → 짧은 글자: "부위=기본아이템+강화" 를 쉼표로. 뒤에 등급 r = 레어, u번호 = 유니크 이름, s번호 = 세트 (번호는 데이터 순서, 중간에 끼워 넣지 말 것) */
export function packGear(eq: Character['equipment']): string {
  const out = EQUIP_SLOT_KEYS.flatMap((k) => {
    const it = eq[k];
    if (!it) return [];
    const at = (n: number) => (n < 0 ? '' : String(n));
    const g =
      it.grade === 'rare' ? 'r'
      : it.grade === 'unique' ? 'u' + at(UNIQUE_NAMES[slotOf(k)].indexOf(it.name))
      : it.grade === 'set' ? 's' + at(SETS.findIndex((s) => s.id === it.setId))
      : '';
    return [`${k}=${it.baseId}+${it.enhance}${g}`];
  });
  while (out.join(',').length > RANK.gearMax) out.pop();
  return out.join(',');
}

/** 남이 올린 글자라 하나하나 확인: 우리 게임에 있는 아이템만 */
export function readGear(text: string): RankGear {
  const out: RankGear = {};
  for (const part of text.split(',')) {
    const m = /^(\w+)=(\w+)\+(\d+)(?:([rus])(\d*))?$/.exec(part);
    if (!m) continue;
    const [, slot, base, enh, grade, no] = m;
    const k = EQUIP_SLOT_KEYS.find((x) => x === slot);
    if (!k || BASES.get(base) !== slotOf(k)) continue;
    const it = makeBaseItem(base, { next: () => 0 });
    it.enhance = Math.min(ENHANCE_MAX, Number(enh));
    if (grade === 'r') it.grade = 'rare';
    if (grade === 'u') {
      it.grade = 'unique';
      const name = no && UNIQUE_NAMES[slotOf(k)][Number(no)];
      if (name) it.name = fitUniqueName({ id: base, slot: slotOf(k) }, name);
    }
    const set = grade === 's' && no ? SETS[Number(no)] : undefined;
    if (set) {
      it.grade = 'set';
      it.setId = set.id;
      it.name = set.pieces.find((p) => p.slot === slotOf(k))?.name ?? it.name;
    }
    out[k] = it;
  }
  return out;
}

/** 단상에 선 사람을 누르면 하는 말 */
export function podiumLine(row: RankRow, place: number, opts: { me: boolean; last: boolean }, rnd: number): string {
  const L = PODIUM_LINES;
  const pool = opts.me ? L.me : [...(L.place[place] ?? []), ...L.cls[row.cls], ...(opts.last ? L.last : [])];
  const s = Math.floor(row.sec);
  return pool[Math.min(pool.length - 1, Math.floor(rnd * pool.length))].replace('{t}', `${row.floor}층, ${Math.floor(s / 60)}분 ${s % 60}초`);
}

/** 순위에 보이는 이름: 이상한 글자를 빼고, 나쁜 말이면 가림 */
export function rankName(raw: string): string {
  const name = raw.replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, RANK.nameMax);
  const flat = name.toLowerCase().replace(/[^\p{L}]/gu, '');
  if (!name || BAD_WORDS.some((w) => flat.includes(w))) return '이름 모를 용사';
  return name;
}

/** 서버에서 받은 기록 하나. 모양이 이상하면 버림 */
export function readRow(uid: string, d: { name?: unknown; cls?: unknown; lv?: unknown; floor?: unknown; sec?: unknown; gear?: unknown }): RankRow | null {
  if (typeof d.name !== 'string' || typeof d.cls !== 'string' || !Object.keys(CLASSES).includes(d.cls)) return null;
  if (typeof d.sec !== 'number' || !(d.sec >= RANK.minSec) || typeof d.lv !== 'number') return null;
  if (typeof d.floor !== 'number' || !(d.floor >= 1 && d.floor <= RANK.maxFloor)) return null;
  return { uid, name: rankName(d.name), cls: d.cls as ClassId, lv: Math.floor(d.lv), floor: Math.floor(d.floor), sec: d.sec, gear: readGear(typeof d.gear === 'string' ? d.gear : '') };
}

/** 이 캐릭터가 지금 깬 기록은 순위에 못 오르나 (테스트 도구를 썼거나, 테스트로 받은 장비를 꼈거나) */
export const usedTest = (c: Character): boolean => !!c.tested || Object.values(c.equipment).some((it) => it?.test);

/** 이번 주에 올릴 기록 (캐릭터 셋 중 가장 깊이, 같은 층이면 가장 빨리 간 것). 올릴 게 없거나 이미 올렸으면 null */
export function rankEntry(save: SaveData, week: number): RankEntry | null {
  if (save.edited) return null; // 밖에서 고친 저장
  let best: RankEntry | null = null;
  for (const c of save.characters) {
    const t = c?.riftRecords?.week?.hard;
    if (!c || !t || t.week !== week || t.test) continue;
    const sec = Math.round(t.sec * 100) / 100;
    const lv = Math.max(t.lv ?? c.level, 0);
    const floor = t.floor ?? 1;
    if (!(sec >= RANK.minSec && sec <= RANK.maxSec) || floor > RANK.maxFloor || lv < RANK.minLevel || (best && rankScore(best) >= rankScore({ floor, sec }))) continue;
    best = { name: rankName(c.name), cls: c.className, lv, floor, sec, gear: t.gear ?? packGear(c.equipment) };
  }
  const sent = save.rankSent;
  return best && sent?.week === week && sent.score >= rankScore(best) ? null : best;
}
