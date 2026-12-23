import { describe, expect, it } from 'vitest';
import { bossMul, DIFFICULTY } from '../src/data/difficulty';

describe('일반 난이도 보스는 뒤 장일수록 오래 버틴다', () => {
  it('장마다 체력은 늘고 한 방은 줄며, 1장은 예전 그대로', () => {
    for (const rank of ['subboss', 'boss'] as const) {
      const v = [1, 2, 3, 4, 5].map((a) => bossMul('normal', a, rank));
      expect(v[0]).toEqual({ hp: 1, damage: 1 });
      for (let i = 1; i < 5; i++) {
        expect(v[i].hp).toBeGreaterThan(v[i - 1].hp);
        expect(v[i].damage).toBeLessThan(v[i - 1].damage);
      }
    }
    expect(bossMul('normal', 5, 'boss').hp).toBeGreaterThan(bossMul('normal', 5, 'subboss').hp);
  });
  it('어려움과 균열은 그대로', () => {
    const h = { hp: DIFFICULTY.hard.bossHpMul, damage: DIFFICULTY.hard.bossDamageMul };
    expect(bossMul('hard', 1, 'boss')).toEqual(h);
    expect(bossMul('hard', 5, 'subboss', true)).toEqual(h);
    expect(bossMul('normal', 5, 'subboss', true)).toEqual({ hp: 1, damage: 1 });
  });
});
