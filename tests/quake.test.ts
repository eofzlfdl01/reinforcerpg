import { describe, expect, it } from 'vitest';
import { quakeSpots } from '../src/core/quake';
import { skillValues } from '../src/core/skillcalc';

/** 캐릭터에서 앞으로 d칸, 옆으로 side칸 떨어진 몹(반지름 r)이 몇 대 맞나 */
const hits = (lv: number, d: number, r: number, side = 0) =>
  quakeSpots({ x: 0, y: 0 }, { x: 1, y: 0 }, skillValues('earthquake', lv).p).filter((q) => Math.hypot(q.x - d, side - q.y) <= q.r + r).length;

describe('지진: 바로 앞에서만 솟는다', () => {
  it('어느 레벨이든 5~6칸까지만 닿고, 앞으로 갈수록 크다', () => {
    for (const lv of [1, 5, 10, 14]) {
      const s = quakeSpots({ x: 0, y: 0 }, { x: 1, y: 0 }, skillValues('earthquake', lv).p);
      expect(s.length).toBe(3);
      const end = s[2].x + s[2].r;
      expect(end).toBeGreaterThan(5);
      expect(end).toBeLessThan(6.2);
      expect(s[2].r).toBeGreaterThan(s[0].r);
    }
  });

  it('보통 몹은 많아야 2대, 붙어 있는 보스도 많아야 3대', () => {
    for (const lv of [1, 10]) {
      for (let d = 0.6; d <= 5; d += 0.1) {
        const n = hits(lv, d, 0.3);
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(2);
      }
      expect(hits(lv, 1.4, 0.85)).toBeLessThanOrEqual(3);
      expect(hits(lv, 9, 0.3)).toBe(0);
    }
  });
});
