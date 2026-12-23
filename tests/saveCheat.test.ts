import { describe, expect, it } from 'vitest';
import { createCharacter, levelUp } from '../src/core/character';
import { generateItem, type Item } from '../src/core/items';
import { SAVE_VERSION, createEmptySave, exportSave, importSave, normalizeSave, type SaveData } from '../src/core/save';
import { fixItem } from '../src/core/saveCheck';
import { sealSave } from '../src/core/saveSeal';
import { LocalSaveStore, type Kv } from '../src/save/localStore';
import { mathRng } from '../src/core/rng';
import { GRADES, type ItemGrade } from '../src/data/items';

const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const mine = () => {
  const s = createEmptySave();
  const c = createCharacter('용사', 'a', 'mage');
  while (c.level < 30) levelUp(c);
  c.gold = 5000;
  c.inventory[5] = generateItem(30, 'unique', mathRng);
  s.characters[0] = c;
  return s;
};

describe('저장 도장', () => {
  it('저장했다 읽으면 고친 표시가 없다', () => {
    expect(normalizeSave(copy(sealSave(mine()))).edited).toBeUndefined();
  });

  it('밖에서 고친 저장은 표시가 남고, 다시 저장해도 안 지워진다 (캐릭터는 그대로)', () => {
    const raw = copy(sealSave(mine()));
    raw.characters[0]!.gold = 999999;
    const s = normalizeSave(raw);
    expect(s.edited).toBe(true);
    expect(s.characters[0]!.name).toBe('용사');
    expect(normalizeSave(copy(sealSave(s))).edited).toBe(true);
    const cut = copy(sealSave(mine())) as SaveData & { seal?: string };
    delete cut.seal;
    expect(normalizeSave(cut).edited).toBe(true);
  });

  it('도장이 생기기 전 저장과 파일은 그대로 받는다', () => {
    const old = { ...copy(mine()), version: 5 };
    expect(normalizeSave(copy(old)).edited).toBeUndefined();
    const r = importSave(JSON.stringify({ tag: 'darkreinforce-save', save: old }));
    expect(r.ok && r.data.edited).toBeUndefined();
    expect(r.ok).toBe(true);
  });

  it('고친 파일은 불러오지 않는다', () => {
    const t = exportSave(mine());
    expect(importSave(t).ok).toBe(true);
    expect(importSave(t.replace('"gold":5000', '"gold":5000000')).ok).toBe(false);
  });

  it('기기 저장도 도장이 찍히고, 고치면 표시된다', async () => {
    const m = new Map<string, unknown>();
    const kv: Kv = { get: async (k) => structuredClone(m.get(k)), put: async (k, v) => void m.set(k, structuredClone(v)) };
    const st = new LocalSaveStore(kv, 0);
    await st.save(mine());
    expect((await st.load())!.edited).toBeUndefined();
    (m.get('main') as SaveData).characters[0]!.gold = 1;
    expect((await st.load())!.edited).toBe(true);
  });
});

describe('있을 수 없는 값 거르기', () => {
  it('제대로 얻은 아이템은 하나도 안 바뀐다', () => {
    for (let lv = 1; lv <= 70; lv += 3) {
      for (const g of Object.keys(GRADES) as ItemGrade[]) {
        for (let i = 0; i < 60; i++) {
          const it = generateItem(lv, g, mathRng);
          it.enhance = i % 11;
          expect(fixItem(copy(it))).toEqual(copy(it));
        }
      }
    }
  });

  it('제대로 키운 캐릭터는 안 바뀐다', () => {
    const s = normalizeSave(copy(sealSave(mine())));
    expect(normalizeSave(copy(sealSave(s)))).toEqual(s);
    expect(s.characters[0]!.statPoints).toBe(29 * 5);
    expect(s.characters[0]!.gold).toBe(5000);
  });

  it('말이 안 되는 값은 가능한 만큼으로 깎는다', () => {
    const raw = copy(mine());
    const c = raw.characters[0]!;
    c.level = 999;
    c.stats.int = 99999;
    c.skillPoints = 500;
    c.gold = -5;
    c.stones = NaN;
    const it = c.inventory[5] as Item;
    it.enhance = 77;
    for (const a of it.affixes) a.roll = 1e9;
    if (it.defense) it.defense = 1e9;
    if (it.damage) it.damage.max = 1e9;
    c.riftRecords = { best: { normal: { sec: 3 } as never, hard: { sec: 700 } as never } };
    const f = normalizeSave({ ...raw, version: SAVE_VERSION }).characters[0]!;
    expect(f.level).toBe(50);
    expect(f.stats.int).toBeLessThan(100);
    expect(f.statPoints).toBe(49 * 5);
    expect(f.skillPoints).toBe(50);
    expect([f.gold, f.stones]).toEqual([0, 0]);
    const g = f.inventory[5]!;
    expect(g.enhance).toBe(10);
    expect(Math.max(...g.affixes.map((a) => a.roll), g.defense ?? 0, g.damage?.max ?? 0)).toBeLessThan(5000);
    expect(Object.keys(f.riftRecords!.best!)).toEqual(['hard']);
  });

  it('도장 찍기는 순식간이다 (가득 찬 저장)', () => {
    const s = mine();
    s.stash = new Array(100).fill(null).map(() => generateItem(45, 'unique', mathRng));
    s.characters = [0, 1, 2].map((i) => ({ ...copy(mine().characters[0]!), id: 'c' + i, inventory: new Array(40).fill(0).map(() => generateItem(45, 'unique', mathRng)), stash: new Array(100).fill(0).map(() => generateItem(45, 'unique', mathRng)) }));
    sealSave(s);
    const t = performance.now();
    for (let i = 0; i < 10; i++) sealSave(s);
    const ms = (performance.now() - t) / 10;
    console.log('도장 ms', ms.toFixed(1), '크기', JSON.stringify(s).length);
    expect(ms).toBeLessThan(60);
  });
});
