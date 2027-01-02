import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { makeBaseItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { createEmptySave, normalizeSave, SAVE_VERSION } from '../src/core/save';
import { deriveStats } from '../src/core/stats';

// 유저 결정 2027-01-02: 화살통 기본 옵션은 공격력이 아니라 공격 속도 (5~15%, 단계마다 2~3%), 강화 1단계마다 +0.5%
const rng = new SeededRng(3);
const quiver = (tier: number, enhance = 0) => ({ ...makeBaseItem(`quiver${tier}`, rng), enhance });
const archer = (off: ReturnType<typeof quiver> | null) => {
  const c = createCharacter('a', 'a', 'archer');
  c.level = 50;
  c.equipment.offhand = off;
  return c;
};

describe('화살통은 공격 속도', () => {
  it('10레벨마다 5 · 7 · 9 · 12 · 15%', () => {
    expect([1, 2, 3, 4, 5].map((t) => [quiver(t).implicit?.stat, quiver(t).implicit?.value])).toEqual([5, 7, 9, 12, 15].map((v) => ['atkSpd', v]));
  });

  it('강화 1단계마다 0.5%씩 더, 그만큼 정말 빨라진다', () => {
    const none = deriveStats(archer(null)).atkSpdPct;
    expect(deriveStats(archer(quiver(5))).atkSpdPct - none).toBeCloseTo(15);
    expect(deriveStats(archer(quiver(5, 8))).atkSpdPct - none).toBeCloseTo(19);
    expect(deriveStats(archer(quiver(5, 10))).attacksPerSec).toBeCloseTo(deriveStats(archer(null)).attacksPerSec + 0.2);
  });

  it('가지고 있던 화살통(공격력)도 불러오면 공격 속도로', () => {
    const old = { ...quiver(5, 7), implicit: { stat: 'atkPct' as const, value: 26, text: '공격력 +26%' } };
    const c = normalizeSave(JSON.parse(JSON.stringify({ ...createEmptySave(), version: SAVE_VERSION, characters: [archer(old), null, null] }))).characters[0]!;
    expect(c.equipment.offhand?.implicit).toEqual({ stat: 'atkSpd', value: 15, text: '공격 속도 +15%' });
    expect(c.equipment.offhand?.enhance).toBe(7);
  });
});
