import { describe, expect, it } from 'vitest';
import { addBurn, addCold, addShock, newTraits, tickTraits } from '../src/core/elements';
import { SKILL_TRAIT, TRAITS } from '../src/data/elements';
import { skillValues } from '../src/core/skillcalc';
import { SKILLS } from '../src/data/skills';

const run = (s: ReturnType<typeof newTraits>, sec: number, dt = 1 / 60) => {
  const out: number[] = [];
  for (let t = 0; t < sec - 1e-9; t += dt) {
    const d = tickTraits(s, dt);
    if (d) out.push(d);
  }
  return out;
};

describe('속성 특성 (2026-12-25)', () => {
  it('화상: 3초 동안 세 번, 합계 30%. 프레임이 들쭉날쭉해도 같다', () => {
    for (const dt of [1 / 60, 1 / 30, 1 / 144, 0.05]) {
      const s = newTraits();
      addBurn(s, 1000);
      const hits = run(s, 6, dt);
      expect(hits.length, `${dt}`).toBe(3);
      expect(hits.reduce((a, b) => a + b, 0)).toBeCloseTo(300);
    }
  });

  it('화상: 겹치지 않고 제일 센 것만, 작은 불로 큰 화상을 이어가지 못한다', () => {
    const s = newTraits();
    addBurn(s, 1000);
    let sum = 0;
    for (let k = 0; k < 10; k++) {
      addBurn(s, 100);
      sum += run(s, 0.5).reduce((a, b) => a + b, 0);
    }
    // 큰 화상 300 + 그 뒤 2초 동안 작은 화상 (초당 10)
    expect(sum).toBeGreaterThanOrEqual(300);
    expect(sum).toBeLessThan(330);
  });

  it('얼리기: 5번에 얼고, 얼어 있을 때와 풀린 뒤 3초는 안 언다', () => {
    const s = newTraits();
    expect([1, 2, 3, 4, 5].map(() => addCold(s))).toEqual([false, false, false, false, true]);
    expect(s.frozenT).toBe(TRAITS.freeze.sec);
    run(s, 3.9);
    for (let k = 0; k < 10; k++) expect(addCold(s)).toBe(false);
    run(s, 0.2);
    expect([1, 2, 3, 4, 5].map(() => addCold(s))[4]).toBe(true);
  });

  it('얼리기: 한참 안 맞으면 맞은 횟수를 잊는다', () => {
    const s = newTraits();
    for (let k = 0; k < 4; k++) addCold(s);
    run(s, TRAITS.freeze.forget + 0.1);
    expect(addCold(s)).toBe(false);
  });

  it('방전: 5번에 모인 피해의 30%, 1초에 한 번까지이고 그 사이 피해는 버리지 않는다', () => {
    const s = newTraits();
    expect([1, 2, 3, 4, 5].map(() => addShock(s, 100))).toEqual([0, 0, 0, 0, 150]);
    for (let k = 0; k < 9; k++) expect(addShock(s, 100)).toBe(0);
    run(s, 1.05);
    expect(addShock(s, 100)).toBeCloseTo(300);
  });

  it('특성은 스킬 속성과 맞고, 얼음 법사의 블리자드는 불의 큰 스킬보다 세지 않다', () => {
    const want = { fire: 'burn', cold: 'freeze', light: 'shock' } as Record<string, string>;
    for (const [id, t] of Object.entries(SKILL_TRAIT)) expect(want[SKILLS[id as keyof typeof SKILLS].element ?? ''], id).toBe(t);
    const total = (id: 'blizzard' | 'meteor' | 'fireWall') => {
      const p = skillValues(id, 10, {}).p;
      return ((p.magMin + p.magMax) / 2) * (p.tickRate ? p.tickRate * p.duration : 1);
    };
    expect(total('blizzard')).toBeLessThan(total('meteor') + total('fireWall'));
    expect(Math.round(total('meteor') / 10)).toBeCloseTo(326, -1);
    expect(Math.round(total('blizzard') / 10)).toBeCloseTo(526, -1);
    expect(Math.round(total('fireWall') / 10)).toBeCloseTo(511, -1);
  });

  it('스킬은 몹이든 보스든 같은 피해: 보스 배율은 응징의 오라(반사)에만 있다', () => {
    const has = (Object.keys(SKILLS) as (keyof typeof SKILLS)[]).filter((id) => SKILLS[id].params.bossMul);
    expect(has).toEqual(['thornsAura']);
  });
});
