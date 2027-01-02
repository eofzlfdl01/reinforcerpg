import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { SeededRng } from '../src/core/rng';
import { normalizeSave, SAVE_VERSION } from '../src/core/save';
import { buyShelf, holdShelf, shelfItem, shelfPrice, shelfTier, todayShelf, usefulOptions } from '../src/core/shelf';
import { baseKind, CLASS_GEAR } from '../src/data/items';
import type { ClassId } from '../src/data/classes';
import { SHELF } from '../src/data/shelf';

const DAY = 86400000;
const NOW = Date.UTC(2026, 11, 31, 3);
const hero = (level: number, cls: ClassId = 'mage') => Object.assign(createCharacter('s', 's', cls), { level });

describe('오늘의 유니크', () => {
  it('내 직업·내 레벨 단계 유니크만, 열 번에 한 번쯤 셋 다 쓸 만하다', () => {
    const rng = new SeededRng(3);
    let good = 0;
    let n = 0;
    for (const cls of Object.keys(CLASS_GEAR) as ClassId[]) {
      for (const s of SHELF.order) for (let i = 0; i < 40; i++, n++) {
        const it = shelfItem(s, 37, cls, rng);
        expect(it.grade).toBe('unique');
        expect(it.reqLevel).toBe(s === 'jewel' ? 1 : 35);
        if (s === 'weapon') expect(CLASS_GEAR[cls].weapon).toContain(baseKind(it.baseId));
        if (shelfTier(it, cls) >= 2) {
          good++;
          expect(usefulOptions(it, cls).length).toBeGreaterThanOrEqual(3);
        }
      }
    }
    expect(good / n).toBeGreaterThan(0.06);
    expect(good / n).toBeLessThan(0.17);
  });

  it('좋을수록, 레벨이 높을수록 비싸다', () => {
    const rng = new SeededRng(5);
    const at = (lv: number) => {
      const p: number[] = [];
      while (p.filter(Boolean).length < 3) {
        const it = shelfItem('weapon', lv, 'archer', rng);
        p[shelfTier(it, 'archer')] = shelfPrice(it, 'archer');
      }
      return p;
    };
    const top = at(50);
    expect(top.slice(0, 3)).toEqual([150_000, 400_000, 1_700_000]);
    expect(at(30)[0]).toBeLessThan(top[0] / 2);
    expect(at(1)[0]).toBeGreaterThan(3000);
  });

  it('장신구는 40부터 언제나 같은 값, 그 전에는 서로 다른 방어구 둘', () => {
    const kind = (lv: number, seed: number) => {
      const c = hero(lv);
      return todayShelf(c, NOW, new SeededRng(seed)).items.map((it) => it!.slot);
    };
    for (let s = 1; s <= 30; s++) {
      const low = kind(39, s);
      expect(low[0]).toBe('weapon');
      for (const p of low.slice(1)) expect(SHELF.parts.armor).toContain(p);
      expect(low[1]).not.toBe(low[2]);
      expect(SHELF.parts.jewel).toContain(kind(40, s)[2]);
    }
    const rng = new SeededRng(11);
    for (let i = 0; i < 20; i++) {
      const it = shelfItem('jewel', 40, 'mage', rng);
      expect(shelfPrice(it, 'mage')).toBe(SHELF.price.jewel[shelfTier(it, 'mage')]);
    }
    // 39 에서 찜한 방어구는 40 이 되어도 남고, 나머지는 새로
    const c = hero(39);
    todayShelf(c, NOW, new SeededRng(2));
    holdShelf(c.shelf!, 2);
    const held = c.shelf!.items[2]!.uid;
    c.level = 40;
    expect(todayShelf(c, NOW, rng).items[2]!.uid).toBe(held);
  });

  it('하루에 한 번, 레벨 단계가 오를 때 바뀌고 찜한 것은 살 때까지 남는다', () => {
    const rng = new SeededRng(7);
    const c = hero(44);
    const ids = () => c.shelf!.items.map((it) => it?.uid ?? null);
    todayShelf(c, NOW, rng);
    const first = ids();
    todayShelf(c, NOW + 3600000, rng);
    expect(ids()).toEqual(first);
    holdShelf(c.shelf!, 1);
    todayShelf(c, NOW + DAY, rng);
    expect(ids()[1]).toBe(first[1]);
    expect(ids()[0]).not.toBe(first[0]);
    c.level = 45;
    const second = ids();
    todayShelf(c, NOW + DAY, rng);
    expect(ids()[1]).toBe(first[1]);
    expect(ids()[2]).not.toBe(second[2]);

    const it = c.shelf!.items[1]!;
    c.gold = shelfPrice(it, 'mage') - 1;
    expect(buyShelf(c, 1)).toBe(false);
    c.gold++;
    expect(buyShelf(c, 1)).toBe(true);
    expect(c.gold).toBe(0);
    expect(c.inventory.some((x) => x?.uid === it.uid)).toBe(true);
    expect(c.shelf!.items[1]).toBe(null);
    expect(c.shelf!.hold).toBe(undefined);
    todayShelf(c, NOW + DAY * 2, rng);
    expect(c.shelf!.items.every(Boolean)).toBe(true);
  });

  it('저장했다 불러와도 진열된 것과 찜이 그대로', () => {
    const c = hero(50);
    todayShelf(c, NOW, new SeededRng(9));
    holdShelf(c.shelf!, 2);
    const m = normalizeSave(JSON.parse(JSON.stringify({ version: SAVE_VERSION, characters: [c, null, null], stash: [], stashGold: 0, lastSlot: 0 }))).characters[0]!;
    expect(m.shelf).toEqual(JSON.parse(JSON.stringify(c.shelf)));
  });
});
