import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { generateItem, makeBaseItem } from '../src/core/items';
import { readGear } from '../src/core/rank';
import { SeededRng } from '../src/core/rng';
import { createEmptySave, normalizeSave, SAVE_VERSION } from '../src/core/save';
import { baseKind, UNIQUE_NAMES } from '../src/data/items';

// 유저 결정 2027-01-02: 유니크 보조무기 이름은 종류에 맞게 (화살통이 '무너진 성벽'이던 것을 고침)
const NAMES: Record<string, string[]> = {
  shield: ['무너진 성벽', '망자의 방패'],
  quiver: ['피 묻은 깃털', '돌아오지 않는 화살'],
  orb: ['얼어붙은 눈물', '삼켜진 달'],
  skull: ['웃는 사형수', '이름 없는 순교자'],
};

describe('유니크 보조무기 이름', () => {
  it('종류마다 두 이름이 다 나오고, 다른 종류의 이름은 안 나온다', () => {
    const rng = new SeededRng(11);
    const seen: Record<string, Set<string>> = {};
    for (let i = 0; i < 400; i++) {
      const o = generateItem(50, 'unique', rng, 'offhand');
      (seen[baseKind(o.baseId)] ??= new Set()).add(o.name);
    }
    expect(Object.fromEntries(Object.entries(seen).map(([k, s]) => [k, [...s].sort()]))).toEqual(Object.fromEntries(Object.entries(NAMES).map(([k, n]) => [k, [...n].sort()])));
    expect(UNIQUE_NAMES.offhand.slice(0, 2)).toEqual(NAMES.shield); // 랭킹에 올라간 번호가 그대로 맞게
  });

  it('가지고 있던 것도 불러오면 맞는 이름으로 (방패는 그대로)', () => {
    const c = createCharacter('a', 'a', 'archer');
    const old = (id: string, name: string) => ({ ...makeBaseItem(id, new SeededRng(2)), uid: id, grade: 'unique' as const, name });
    c.inventory = [old('quiver5', '무너진 성벽'), old('orb3', '망자의 방패'), old('skull1', '무너진 성벽'), old('shield5', '망자의 방패')];
    const s = normalizeSave(JSON.parse(JSON.stringify({ ...createEmptySave(), version: SAVE_VERSION, characters: [c, null, null] })));
    expect(s.characters[0]!.inventory.slice(0, 4).map((x) => x?.name)).toEqual(['피 묻은 깃털', '삼켜진 달', '웃는 사형수', '망자의 방패']);
  });

  it('랭킹에 예전에 올린 화살통도 맞는 이름으로 보인다', () => {
    expect(readGear('offhand=quiver5+8u1').offhand?.name).toBe('돌아오지 않는 화살');
    expect(readGear('offhand=shield5+8u1').offhand?.name).toBe('망자의 방패');
  });
});
