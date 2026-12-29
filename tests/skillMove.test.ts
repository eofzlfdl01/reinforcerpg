import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { affixDef, affixText, affixValue, generateItem, type Item } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { createEmptySave, normalizeSave, SAVE_VERSION } from '../src/core/save';
import { sealSave } from '../src/core/saveSeal';
import { donorAffix, moveChance, moveGold, receiveBlock, skillAffix, tryMoveSkill } from '../src/core/skillMove';
import { sortItems } from '../src/core/inventory';

const rng = new SeededRng(11);
const uni = (slot: Item['slot']) => generateItem(40, 'unique', rng, slot, 'berserker');
const pair = (slot: Item['slot']): [Item, Item] => {
  for (;;) {
    const [a, b] = [uni(slot), uni(slot)];
    if (donorAffix(a, b)) return [a, b];
  }
};
const yes = { next: () => 0 } as SeededRng;
const no = { next: () => 0.9999 } as SeededRng;
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));

describe('스킬 옮기기', () => {
  it('성공하면 스킬 옵션만 바뀌고 품질·강화·나머지 옵션은 그대로', () => {
    const [t, d] = pair('helm');
    t.enhance = 9;
    const before = copy(t);
    const want = affixText(donorAffix(t, d)!);
    expect(tryMoveSkill(t, d, yes)).toBe(true);
    expect(affixText(skillAffix(t)!)).toBe(want);
    expect([t.uid, t.name, t.enhance, t.quality, t.defense]).toEqual([before.uid, before.name, 9, before.quality, before.defense]);
    const i = before.affixes.findIndex((a) => affixText(a) === affixText(skillAffix(before)!));
    expect(t.affixes.filter((_, k) => k !== i)).toEqual(before.affixes.filter((_, k) => k !== i));
    expect(t.affixes.length).toBe(before.affixes.length);
    // 재료와 옵션을 같이 쓰지 않음
    expect(skillAffix(t)).not.toBe(skillAffix(d));
  });

  it('40 → 60 → 80 → 100%, 실패해도 내 아이템은 그대로. 성공하면 처음부터', () => {
    const [t, d] = pair('pants');
    const before = copy(t.affixes);
    const seen: number[] = [];
    for (let i = 0; i < 3; i++) {
      seen.push(moveChance(t));
      expect(tryMoveSkill(t, d, no)).toBe(false);
      expect(t.affixes).toEqual(before);
    }
    seen.push(moveChance(t));
    expect(seen.map((x) => Math.round(x * 100))).toEqual([40, 60, 80, 100]);
    expect(tryMoveSkill(t, d, no)).toBe(true);
    expect(Math.round(moveChance(t) * 100)).toBe(40);
  });

  it('골드는 옮긴 횟수마다 두 배, 8배에서 멈춤. 실패로는 안 오름', () => {
    const [t] = pair('boots');
    const g = moveGold(t);
    t.skillFails = 2;
    expect(moveGold(t)).toBe(g);
    expect([1, 2, 3, 4, 9].map((n) => moveGold({ ...t, skillMoves: n }) / g)).toEqual([2, 4, 8, 8, 8]);
  });

  it('안 되는 것: 세트·레어, 다른 부위, 잠근 재료, 자기 자신, 더 낮은 같은 옵션', () => {
    const [t, d] = pair('weapon');
    expect(receiveBlock(t)).toBeNull();
    expect(receiveBlock(generateItem(40, 'set', rng))).toBeTruthy();
    expect(receiveBlock(generateItem(40, 'rare', rng))).toBeTruthy();
    expect(donorAffix(t, uni('helm'))).toBeNull();
    expect(donorAffix(t, { ...d, locked: true })).toBeNull();
    expect(donorAffix(t, t)).toBeNull();
    const same = copy(t);
    same.uid = 'x';
    expect(donorAffix(t, same)).toBeNull();
  });

  it('유니크 무기·갑옷에는 옮길 수 있는 스킬 옵션이 언제나 하나, 보조무기·장신구에는 없음', () => {
    for (let i = 0; i < 400; i++) {
      const it = uni((['weapon', 'offhand', 'helm', 'armor', 'pants', 'gloves', 'boots', 'belt', 'amulet', 'ring'] as const)[i % 10]);
      const skills = it.affixes.filter((a) => ['skillLevel', 'skillMod', 'classSkills'].includes(affixDef(a.id).stat));
      const has = !['offhand', 'belt', 'amulet', 'ring'].includes(it.slot);
      expect(skills.length).toBe(has ? 1 : 0);
      if (has) expect(affixValue(skills[0])).toBeGreaterThan(0);
      else expect(receiveBlock(it)).toBeTruthy();
    }
  });
});

describe('개인창고 · 계정창고', () => {
  const save = (version: number, extra: object = {}) => {
    const c = createCharacter('a');
    return { ...createEmptySave(), version, characters: [c, null, null], ...extra };
  };

  it('새로 시작하면 계정창고 25칸, 캐릭터마다 개인창고 100칸', () => {
    expect(createEmptySave().stash.length).toBe(25);
    expect(createCharacter('a').stash.length).toBe(100);
  });

  it('나뉘기 전부터 하던 저장은 100칸과 아이템이 그대로, 다시 저장하고 불러와도 그대로', () => {
    const stash = new Array(100).fill(null);
    stash[99] = uni('helm');
    const c = createCharacter('a') as Partial<ReturnType<typeof createCharacter>>;
    delete c.stash;
    const old = sealSave({ version: 6, characters: [c, null, null], stash, stashGold: 5, lastSlot: 0 });
    const a = normalizeSave(copy(old));
    expect([a.stash.length, a.stash[99]?.uid, a.edited, a.version]).toEqual([100, stash[99].uid, undefined, SAVE_VERSION]);
    expect(a.characters[0]!.stash.length).toBe(100);
    const b = normalizeSave(copy(sealSave(a)));
    expect([b.stash.length, b.stash[99]?.uid, b.edited]).toEqual([100, stash[99].uid, undefined]);
  });

  it('개인창고 아이템이 저장되고, 새 저장의 계정창고는 25칸을 지킨다 (손댄 칸 수는 200칸까지)', () => {
    const s = save(SAVE_VERSION);
    const it1 = uni('ring');
    s.characters[0]!.stash[42] = it1;
    const a = normalizeSave(copy(sealSave(s)));
    expect([a.stash.length, a.characters[0]!.stash[42]?.uid]).toEqual([25, it1.uid]);
    expect(normalizeSave(copy(save(SAVE_VERSION, { stash: new Array(5000).fill(null) }))).stash.length).toBe(200);
    sortItems(a.characters[0]!.stash);
    expect(a.characters[0]!.stash[0]?.uid).toBe(it1.uid);
  });
});
