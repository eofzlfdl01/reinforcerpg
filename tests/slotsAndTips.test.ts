// 캐릭터 5칸과 처음 조작 설명 (유저 결정 2026-12-31)
import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { CHARACTER_SLOTS, SAVE_VERSION, createEmptySave, normalizeSave } from '../src/core/save';
import { COACHED, GUIDE_STEPS } from '../src/data/guide';

const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

describe('캐릭터 5칸', () => {
  it('3칸이던 저장은 그대로 두고 빈 칸 둘이 늘어난다', () => {
    const three = [createCharacter('가', 'a', 'mage'), null, createCharacter('다', 'c', 'archer')];
    const s = normalizeSave(copy({ ...createEmptySave(), version: 18, characters: three }));
    expect(s.characters.map((c) => c?.name ?? null)).toEqual(['가', null, '다', null, null]);
  });

  it('4·5번 칸 캐릭터도 저장했다 불러오면 남아 있다', () => {
    const s = createEmptySave();
    expect(s.characters.length).toBe(CHARACTER_SLOTS);
    s.characters[3] = createCharacter('라', 'd', 'paladin');
    s.characters[4] = createCharacter('마', 'e', 'necromancer');
    expect(normalizeSave(copy(s)).characters.map((c) => c?.name ?? null)).toEqual([null, null, null, '라', '마']);
  });
});

describe('처음 조작 설명', () => {
  const load = (version: number, lv: number, seen: boolean) => {
    const c = createCharacter('x', 'x', 'mage');
    c.level = lv;
    if (seen) c.tutorialDone = true;
    return normalizeSave(copy({ ...createEmptySave(), version, characters: [c] })).characters[0]!;
  };

  it('새 캐릭터는 보고, 이미 하던 캐릭터에게는 다시 안 뜬다', () => {
    expect(createCharacter('x', 'x', 'mage').fieldTips).toBeFalsy();
    expect(load(18, 40, true).fieldTips).toBe(true);
    expect(load(18, 1, true).fieldTips).toBe(true);
    expect(load(SAVE_VERSION, 3, true).fieldTips).toBeFalsy(); // 마을 것만 본 새 캐릭터는 사냥터에서 볼 차례
  });

  it('할 일은 짧다: 태그를 빼고 두 줄(75자) 안', () => {
    for (const g of GUIDE_STEPS) expect(g.text.replace(/<[^>]+>/g, '').length, g.id).toBeLessThanOrEqual(75);
    expect(COACHED.every((id) => GUIDE_STEPS.some((g) => g.id === id))).toBe(true);
  });
});
