import { describe, expect, it } from 'vitest';
import { addToInventory, createCharacter } from '../src/core/character';
import { bulkCounts, bulkIndexes, isHidden, sortInventory, takeItems } from '../src/core/inventory';
import { generateItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';

describe('가방 정리', () => {
  it('정렬: 등급 높은 순, 빈칸은 뒤로, 아이템 수는 그대로', () => {
    const c = createCharacter('t', 't');
    c.inventory.fill(null); // 시작 장비를 빼고 빈 가방에서 시험
    const rng = new SeededRng(5);
    const grades = ['normal', 'unique', 'rare', 'normal', 'set', 'rare'] as const;
    grades.forEach((g, i) => {
      c.inventory[i * 3] = generateItem(10, g, rng);
    });
    sortInventory(c);
    const got = c.inventory.filter(Boolean).map((it) => it!.grade);
    expect(got).toEqual(['set', 'unique', 'rare', 'rare', 'normal', 'normal']);
    expect(c.inventory.slice(0, 6).every(Boolean)).toBe(true);
  });

  it('일괄 처리는 잠금·강화한 아이템을 빼고 고른 등급만', () => {
    const c = createCharacter('t', 't');
    c.inventory.fill(null); // 시작 장비를 빼고 빈 가방에서 시험
    const rng = new SeededRng(9);
    for (let i = 0; i < 6; i++) addToInventory(c, generateItem(10, 'normal', rng));
    addToInventory(c, generateItem(10, 'rare', rng));
    c.inventory[0]!.locked = true;
    c.inventory[1]!.enhance = 3;
    c.inventory[2]!.locked = true;
    expect(bulkCounts(c).normal).toBe(3);
    const idx = bulkIndexes(c, ['normal']);
    expect(idx).toEqual([3, 4, 5]);
    expect(takeItems(c, idx).length).toBe(3);
    expect(c.inventory.filter(Boolean).length).toBe(4);
    expect(bulkIndexes(c, ['normal'])).toEqual([]);
    expect(bulkIndexes(c, ['rare']).length).toBe(1);
  });
});

describe('장비 세트', () => {
  it('저장한 세트로 바꿔 끼고, 없는 아이템은 건너뛴다', async () => {
    const { saveLoadout, applyLoadout } = await import('../src/core/loadout');
    const c = createCharacter('t', 't');
    c.inventory.fill(null); // 시작 장비를 빼고 빈 가방에서 시험
    c.level = 50;
    const rng = new SeededRng(11);
    const helmA = generateItem(5, 'normal', rng, 'helm');
    const helmB = generateItem(5, 'rare', rng, 'helm');
    c.equipment.helm = helmA;
    addToInventory(c, helmB);
    saveLoadout(c, 0); // 세트1 = A
    c.equipment.helm = helmB;
    c.inventory[c.inventory.indexOf(helmB)] = helmA;
    saveLoadout(c, 1); // 세트2 = B
    const r = applyLoadout(c, 0, () => ({ str: 999, dex: 999, int: 999, vit: 999 }))!;
    expect(c.equipment.helm?.uid).toBe(helmA.uid);
    expect(c.inventory.some((it) => it?.uid === helmB.uid)).toBe(true);
    expect(r.changed).toBe(1);
    // B를 팔면 세트2는 그 칸을 건너뜀
    c.inventory[c.inventory.findIndex((it) => it?.uid === helmB.uid)] = null;
    const r2 = applyLoadout(c, 1, () => ({ str: 999, dex: 999, int: 999, vit: 999 }))!;
    expect(r2.missing).toBe(1);
    expect(c.equipment.helm?.uid).toBe(helmA.uid);
  });
});

describe('골드 소비처', () => {
  it('초기화 가격은 레벨이 오를수록 비싸고, 스킬 초기화는 포인트를 돌려준다', async () => {
    const { respecPrice, gamble, gamblePrice } = await import('../src/core/economy');
    const { learnSkill, respecSkills } = await import('../src/core/character');
    expect(respecPrice(30)).toBeGreaterThan(respecPrice(10));
    expect(gamblePrice(30)).toBeGreaterThan(gamblePrice(10));
    const c = createCharacter('t', 't');
    c.inventory.fill(null); // 시작 장비를 빼고 빈 가방에서 시험
    c.level = 5;
    c.skillPoints = 5;
    learnSkill(c, 'smash');
    learnSkill(c, 'smash');
    expect(c.skillPoints).toBe(3);
    expect(respecSkills(c)).toBe(2);
    expect(c.skillPoints).toBe(5);
    expect(c.slots.every((s) => s === null)).toBe(true);
    const rng = new SeededRng(4);
    for (let i = 0; i < 30; i++) {
      expect(['weapon', 'offhand']).toContain(gamble('weapon', 20, rng).slot);
      expect(['amulet', 'ring', 'belt']).toContain(gamble('jewel', 20, rng).slot);
    }
  });

  it('업그레이드 표시: 좋아지기만 하면 up', async () => {
    const { upgradeMark } = await import('../src/core/compare');
    const c = createCharacter('t', 't');
    c.inventory.fill(null); // 시작 장비를 빼고 빈 가방에서 시험
    c.level = 50;
    const rng = new SeededRng(8);
    const helm = generateItem(30, 'rare', rng, 'helm');
    expect(c.equipment.helm).toBeNull();
    expect(upgradeMark(c, helm)).toBe('up');
    c.equipment.helm = helm;
    expect(upgradeMark(c, helm)).toBeNull();
  });
});

describe('유니크 귀하게 + 품질', () => {
  it('유니크는 일반 몹 드랍의 1% 미만, 품질은 0~1이고 완벽은 드물다', async () => {
    const { rollGrade } = await import('../src/core/drops');
    const rng = new SeededRng(21);
    let u = 0;
    const N = 100000;
    for (let i = 0; i < N; i++) if (rollGrade(rng) === 'unique') u++;
    expect(u / N).toBeLessThan(0.01);
    let perfect = 0;
    for (let i = 0; i < 2000; i++) {
      const it = generateItem(30, 'unique', rng);
      expect(it.quality).toBeGreaterThanOrEqual(0);
      expect(it.quality).toBeLessThanOrEqual(1);
      if (it.quality! >= 0.95) perfect++;
    }
    expect(perfect / 2000).toBeLessThan(0.06);
    expect(generateItem(30, 'rare', rng, 'helm').quality).toBeUndefined();
  });
});

describe('강화 골드', () => {
  it('유니크·세트는 고강일수록 더 비싸다 (레어와 같은 아이템 레벨 기준)', async () => {
    const { enhanceCost } = await import('../src/core/enhance');
    const rng = new SeededRng(31);
    const rare = generateItem(30, 'rare', rng, 'weapon');
    const uniq = generateItem(30, 'unique', rng, 'weapon');
    rare.enhance = uniq.enhance = 0;
    const r1 = enhanceCost(rare)!.gold / enhanceCost(uniq)!.gold;
    rare.enhance = uniq.enhance = 8;
    const r9 = enhanceCost(rare)!.gold / enhanceCost(uniq)!.gold;
    expect(r1).toBeCloseTo(1 / 1.3, 2);
    expect(r9).toBeCloseTo(1 / 2.1, 2);
    expect(enhanceCost(rare)!.stones).toBe(enhanceCost(uniq)!.stones);
  });

  it('없어진 옵션은 불러올 때 지운다', async () => {
    const { normalizeSave } = await import('../src/core/save');
    const c = createCharacter('t', 't');
    c.inventory.fill(null); // 시작 장비를 빼고 빈 가방에서 시험
    const it = generateItem(10, 'rare', new SeededRng(2));
    it.affixes.push({ id: 'itemFind', tier: 1, roll: 5 });
    c.inventory[0] = it;
    const s = normalizeSave({ characters: [c], stash: [], lastSlot: 0 });
    expect(s.characters[0]!.inventory[0]!.affixes.some((a) => a.id === 'itemFind')).toBe(false);
  });
});

describe('착용 요구치', () => {
  it('무기는 스탯이 모자라면 못 끼고, 방어구는 끼지만 방어력이 준다', async () => {
    const { canEquip } = await import('../src/core/character');
    const { itemRequirement, makeBaseItem, softDefenseMul } = await import('../src/core/items');
    const c = createCharacter('m', 'm', 'mage');
    c.inventory.fill(null); // 시작 장비를 빼고 빈 가방에서 시험
    c.level = 50;
    const rng = new SeededRng(1);
    const bow = makeBaseItem('bow5', rng);
    expect(itemRequirement(bow)?.stat).toBe('str');
    expect(canEquip(c, bow, { str: 10, dex: 10, int: 99, vit: 10 }).ok).toBe(false);
    const armor = makeBaseItem('armor5', rng);
    const r = itemRequirement(armor)!;
    expect(r.stat).toBe('vit');
    expect(r.soft).toBe(true);
    expect(canEquip(c, armor, { str: 1, dex: 1, int: 1, vit: 1 }).ok).toBe(true);
    expect(softDefenseMul(armor, r.value)).toBe(1);
    expect(softDefenseMul(armor, r.value - 10)).toBeCloseTo(0.8);
    expect(softDefenseMul(armor, 0)).toBeCloseTo(0.4);
    const staff = makeBaseItem('staff3', rng);
    expect(itemRequirement(staff)?.stat).toBe('int');
  });
});

describe('장신구·요구 활력', () => {
  it('장신구 전용 옵션은 반지·목걸이에만, 장신구는 기본 능력치가 있다', async () => {
    const { affixDef } = await import('../src/core/items');
    const rng = new SeededRng(13);
    for (let i = 0; i < 400; i++) {
      const it = generateItem(45, 'rare', rng);
      for (const a of it.affixes) {
        const d = affixDef(a.id);
        if (d.slots) expect(d.slots).toContain(it.slot);
      }
      // 12-29: 반지 = 피해, 목걸이 = 보스·정예 피해, 허리띠 = 모든 저항
      if (it.slot === 'amulet') expect(it.implicit?.stat).toBe('bossDmg');
      if (it.slot === 'ring') expect(it.implicit?.stat).toBe('dmgPct');
      if (it.slot === 'belt') expect(it.implicit?.stat).toBe('allRes');
    }
  });
  it('방어구 요구 활력은 아이템마다 다르고, 높을수록 방어력도 높다', () => {
    const rng = new SeededRng(17);
    const xs = Array.from({ length: 200 }, () => generateItem(45, 'normal', rng, 'armor')).filter((x) => x.baseId === 'armor5');
    const reqs = new Set(xs.map((x) => x.reqVit));
    expect(reqs.size).toBeGreaterThan(5);
    const lo = xs.reduce((a, b) => (a.reqVit! < b.reqVit! ? a : b));
    const hi = xs.reduce((a, b) => (a.reqVit! > b.reqVit! ? a : b));
    expect(hi.defense!).toBeGreaterThan(lo.defense!);
  });
});

describe('드랍 숨기기', () => {
  it('무기·방어구와 장신구를 따로 숨긴다, 유니크·세트는 늘 떨어진다', () => {
    const at = (slot: 'weapon' | 'helm' | 'ring' | 'amulet' | 'belt', grade: 'normal' | 'rare' | 'unique' | 'set') => ({ slot, grade });
    for (const s of ['ring', 'amulet', 'belt'] as const) {
      expect(isHidden(at(s, 'normal'), 'rare', 'normal')).toBe(true);
      expect(isHidden(at(s, 'rare'), 'rare', 'normal')).toBe(false);
      expect(isHidden(at(s, 'rare'), 'none', 'rare')).toBe(true);
    }
    for (const s of ['weapon', 'helm'] as const) {
      expect(isHidden(at(s, 'rare'), 'rare', 'none')).toBe(true);
      expect(isHidden(at(s, 'rare'), 'normal', 'rare')).toBe(false);
      expect(isHidden(at(s, 'normal'), 'none', 'rare')).toBe(false);
    }
    for (const g of ['unique', 'set'] as const) for (const s of ['weapon', 'ring'] as const) expect(isHidden(at(s, g), 'rare', 'rare')).toBe(false);
  });
});
