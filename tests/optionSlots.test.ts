import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { affixDef, affixValue, generateItem, type Item } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { createEmptySave, normalizeSave, SAVE_VERSION } from '../src/core/save';
import { deriveStats } from '../src/core/stats';
import { baseKind, JEWEL_BASE, JEWEL_SLOTS, type EquipSlot, type ItemGrade } from '../src/data/items';
import { FIND_CAP } from '../src/data/player';
import { SETS } from '../src/data/sets';

// 유저 결정 2027-01-02: 짝이 되는 옵션은 같은 부위에, 장신구는 레벨과 상관없이 나오고 퍼센트만
const ALL: EquipSlot[] = ['weapon', 'offhand', 'helm', 'armor', 'pants', 'gloves', 'boots', 'belt', 'amulet', 'ring'];
const HIT = ['amulet', 'gloves', 'offhand', 'ring', 'weapon'];
const BODY = ['armor', 'belt', 'boots', 'gloves', 'helm', 'offhand', 'pants'];
const seen: Record<string, Set<string>> = {};
const tops: Record<string, Record<number, number>> = {};
const rng = new SeededRng(77);
for (const slot of ALL) for (const grade of ['rare', 'unique'] as const) for (const lv of [1, 50]) for (let i = 0; i < (JEWEL_SLOTS.includes(slot) ? 6000 : 1500); i++) for (const a of generateItem(lv, grade, rng, slot).affixes) {
  (seen[a.id] ??= new Set()).add(slot);
  if (!JEWEL_SLOTS.includes(slot)) continue;
  const t = (tops[a.id] ??= {});
  t[lv] = Math.max(t[lv] ?? 0, affixValue(a));
}
const where = (id: string) => [...(seen[id] ?? [])].sort();

describe('추가 옵션이 붙는 부위', () => {
  it('공격은 무기·보조·장갑·반지·목걸이, 버티기는 보조·방어구·허리띠. 짝끼리 언제나 같은 곳', () => {
    for (const id of ['atkPct', 'magPct', 'dmgPct', 'atkSpd', 'crushing']) expect(where(id), id).toEqual(HIT);
    for (const id of ['hpPct', 'defPct']) expect(where(id), id).toEqual(BODY);
    for (const id of ['atkFlat', 'magFlat']) expect(where(id), id).toEqual(['gloves', 'offhand', 'weapon']);
    for (const id of ['hpFlat', 'defFlat']) expect(where(id), id).toEqual(BODY.filter((s) => s !== 'belt'));
  });

  it('회복은 반지·목걸이, 물약은 허리띠, 스탯·저항·마나 %·득템은 어디나', () => {
    for (const id of ['hpRegen', 'jMpRegen', 'lifeSteal', 'manaSteal', 'jLifeOnKill', 'jManaOnKill']) expect(where(id), id).toEqual(['amulet', 'ring']);
    for (const id of ['jPotion', 'potionCd', 'potionCarry']) expect(where(id), id).toEqual(['belt']);
    for (const id of ['str', 'dex', 'int', 'vit', 'mpPct', 'resFire', 'resCold', 'resLight', 'resPoison', 'goldFind', 'goldOnKill', 'magicFind', 'expPct']) expect(where(id), id).toEqual([...ALL].sort());
  });

  it('무기에는 그 무기에 맞는 공격 옵션만: 지팡이에 힘 없음, 활에 지능 없음, 철퇴는 둘 다', () => {
    const on: Record<string, Set<string>> = {};
    const r = new SeededRng(21);
    for (let i = 0; i < 9000; i++) {
      const it = generateItem(50, i % 2 ? 'unique' : 'rare', r, 'weapon');
      for (const a of it.affixes) (on[baseKind(it.baseId)] ??= new Set()).add(a.id);
    }
    const phys = ['str', 'atkFlat', 'atkPct'];
    const magic = ['int', 'magFlat', 'magPct'];
    for (const [kind, yes, no] of [['staff', magic, phys], ['bonedagger', magic, phys], ['bow', phys, magic], ['greataxe', phys, magic], ['mace', [...phys, ...magic], []]] as const) {
      for (const id of yes) expect(on[kind].has(id), `${kind} ${id}`).toBe(true);
      for (const id of no) expect(on[kind].has(id), `${kind} ${id}`).toBe(false);
    }
  });

  it('보조무기도 맞는 공격 옵션만: 구슬·해골에 힘 없음, 화살통에 지능 없음, 방패는 둘 다', () => {
    const on: Record<string, Set<string>> = {};
    const r = new SeededRng(22);
    for (let i = 0; i < 9000; i++) {
      const it = generateItem(50, i % 2 ? 'unique' : 'rare', r, 'offhand');
      for (const a of it.affixes) (on[baseKind(it.baseId)] ??= new Set()).add(a.id);
    }
    const phys = ['str', 'atkFlat', 'atkPct'];
    const magic = ['int', 'magFlat', 'magPct'];
    for (const [kind, yes, no] of [['orb', magic, phys], ['skull', magic, phys], ['quiver', phys, magic], ['shield', [...phys, ...magic], []]] as const) {
      for (const id of yes) expect(on[kind].has(id), `${kind} ${id}`).toBe(true);
      for (const id of no) expect(on[kind].has(id), `${kind} ${id}`).toBe(false);
    }
  });

  it('장신구에는 숫자로 더하는 공격력·체력·방어력·마나가 안 붙는다 (세트 장신구도)', () => {
    const flat = ['atkFlat', 'magFlat', 'hpFlat', 'defFlat', 'mpFlat'];
    for (const id of flat) for (const s of JEWEL_SLOTS) expect(where(id), id).not.toContain(s);
    for (const set of SETS) for (const p of set.pieces) if (JEWEL_SLOTS.includes(p.slot)) for (const id of p.affixes ?? []) expect(flat, `${set.id} ${p.slot}`).not.toContain(id);
  });
});

describe('장신구는 레벨과 상관없다', () => {
  it('추가 옵션의 최고가 1레벨과 50레벨이 같다 (초당 회복 둘과 처치 시 골드만 빼고)', () => {
    for (const [id, t] of Object.entries(tops)) {
      if (['hpRegen', 'mpRegen', 'goldOnKill'].includes(affixDef(id).stat)) expect(t[1], id).toBeLessThan(t[50]);
      else expect(Math.abs(t[1] - t[50]) / t[50], id).toBeLessThan(0.12);
    }
    expect(tops.str[1]).toBeGreaterThanOrEqual(19);
  });

  it('반지 기본 옵션은 허리띠와 같은 숫자', () => {
    expect(JEWEL_BASE.ring.range).toEqual(JEWEL_BASE.belt.range);
  });
});

describe('너무 큰 숫자', () => {
  it('물약 회복량은 최고 25%', () => {
    expect(tops.jPotion[50]).toBeLessThanOrEqual(25);
    expect(tops.jPotion[50]).toBeGreaterThanOrEqual(23);
  });

  it('골드 획득량과 상위 등급 확률은 250%까지', () => {
    const c = createCharacter('t');
    for (const s of ['ring1', 'ring2', 'amulet', 'helm'] as const) c.equipment[s] = { ...generateItem(50, 'rare', new SeededRng(3), s === 'ring1' || s === 'ring2' ? 'ring' : s), affixes: [{ id: 'goldFind', tier: 1, roll: 100 }, { id: 'magicFind', tier: 1, roll: 60 }] };
    const d = deriveStats(c);
    expect(d.goldFindPct).toBe(FIND_CAP);
    expect(d.magicFindPct).toBe(240);
  });
});

describe('가지고 있던 장비 (저장 버전 19 → 20)', () => {
  const load = (items: Item[], version: number): Item[] => {
    const c = createCharacter('t');
    c.inventory.fill(null);
    items.forEach((it, i) => (c.inventory[i] = it));
    return normalizeSave(JSON.parse(JSON.stringify({ ...createEmptySave(), version, characters: [c, null, null] }))).characters[0]!.inventory.slice(0, items.length) as Item[];
  };
  const ring = (grade: ItemGrade, value: number): Item => ({ ...generateItem(50, grade, new SeededRng(5), 'ring'), implicit: { stat: 'dmgPct', value, text: '' } });

  it('반지 기본 옵션은 같은 운으로 올라간다 (한 번만)', () => {
    const got = load([ring('rare', 3), ring('rare', 13), ring('unique', 7), ring('unique', 20), ring('set', 17)], 19);
    expect(got.map((x) => x.implicit!.value)).toEqual([5, 20, 10, 30, 25]);
    expect(got[3].implicit!.text).toBe('피해 +30%');
    expect(load(got, SAVE_VERSION).map((x) => x.implicit!.value)).toEqual([5, 20, 10, 30, 25]);
  });

  it('물약 회복량은 같은 운으로 줄어든다 (최고였던 것은 25%)', () => {
    const belt: Item = { ...generateItem(50, 'unique', new SeededRng(5), 'belt'), quality: 1, affixes: [{ id: 'jPotion', tier: 3, roll: 25 * 1.5 * 1.3 }] };
    expect(affixValue(belt.affixes[0])).toBe(88);
    const got = load([belt], 19);
    expect(affixValue(got[0].affixes[0])).toBe(25);
    expect(load(got, SAVE_VERSION)).toEqual(got);
  });

  it('낮은 레벨 장비와 장신구에 이미 붙은 옵션은 깎이지 않는다', () => {
    const helm: Item = { ...generateItem(1, 'unique', new SeededRng(5), 'helm'), affixes: [{ id: 'str', tier: 3, roll: 8.55 * 0.608 * 1.3 }] };
    const old: Item = { ...generateItem(50, 'unique', new SeededRng(5), 'ring'), affixes: [{ id: 'atkFlat', tier: 3, roll: 8.3 }, { id: 'hpFlat', tier: 3, roll: 77 }] };
    const got = load([helm, old], 19);
    expect(affixValue(got[0].affixes[0])).toBe(12);
    expect(got[1].affixes).toEqual(old.affixes);
  });
});
