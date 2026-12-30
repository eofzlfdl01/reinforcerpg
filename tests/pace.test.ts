import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { addCold, addShock, newTraits } from '../src/core/elements';
import { skillValues } from '../src/core/skillcalc';
import { deriveStats } from '../src/core/stats';
import { basicPaceMul, CLASSES, CLASS_IDS, isPaced, PACE } from '../src/data/classes';
import { isPacedSkill, SKILLS } from '../src/data/skills';

// 유저 결정 12-30: 스킬은 1초에 한 번이 기본, 공격 속도가 오르면 최대 1초에 두 번. 먼저 마법사만
describe('공격 박자', () => {
  const at = (spd: number) => deriveStats(createCharacter('t', '시험', 'mage'), { dmgPct: 0, atkSpdPct: spd, moveSpdPct: 0, crushingPct: 0 });

  it('공격 속도가 없으면 1초에 한 번, 오른 만큼 그대로 자주, 2번이 끝', () => {
    const own = at(0).atkSpdPct; // 민첩이 주는 조금
    expect(at(0).attacksPerSec).toBeCloseTo(1 + own / 100, 5);
    expect(at(50).attacksPerSec).toBeCloseTo(1.5 + own / 100, 5);
    expect(at(300).attacksPerSec).toBe(PACE.max);
  });

  it('초당 피해는 예전과 같다: 뜸해진 만큼 한 번이 세다. 마나는 그보다 적게 오른다', () => {
    // 예전 값 (10레벨 한 번): 파이어볼트 140~214%, 마나 6.4, 동작 0.34초
    const v = skillValues('fireBolt', 10);
    expect(v.p.magMin * v.p.castTime).toBeCloseTo(140.5, 0);
    expect(v.mana * v.p.castTime).toBeLessThan(6.4);
    expect(basicPaceMul('mage')).toBeCloseTo(CLASSES.mage.attacksPerSec, 5);
  });

  it('쿨타임이 있는 큰 기술과 이동기는 박자를 안 따른다', () => {
    expect(['fireBolt', 'fireball', 'frostBolt', 'iceShard', 'chargedBolt', 'chainLightning'].every((id) => isPacedSkill(id as 'fireBolt'))).toBe(true);
    expect(['fireWall', 'meteor', 'blizzard', 'thunderStorm', 'teleport'].some((id) => isPacedSkill(id as 'meteor'))).toBe(false);
  });

  it('마지막 기술 한 번은 일반 스킬 한 번의 2배 넘게 세다', () => {
    const one = (id: 'meteor' | 'fireBolt' | 'fireball' | 'frostBolt' | 'iceShard') => {
      const p = skillValues(id, 10).p;
      return ((p.magMin + p.magMax) / 2) * Math.max(1, Math.round(p.count ?? 1));
    };
    for (const id of ['fireBolt', 'fireball', 'frostBolt', 'iceShard'] as const) expect(one('meteor') / one(id)).toBeGreaterThan(2);
  });

  it('뜸하게 쏴도 얼리기·감전은 두 번이면 걸린다', () => {
    const a = newTraits();
    expect(addCold(a, PACE.traitHits)).toBe(false);
    expect(addCold(a, PACE.traitHits)).toBe(true);
    const b = newTraits();
    expect(addShock(b, 100, PACE.traitHits)).toBe(0);
    expect(addShock(b, 100, PACE.traitHits)).toBeGreaterThan(0);
  });

  it('다른 직업은 아직 그대로', () => {
    for (const cls of CLASS_IDS.filter((c) => !isPaced(c))) {
      expect(basicPaceMul(cls)).toBe(1);
      expect(Object.values(SKILLS).filter((d) => (d.cls ?? 'berserker') === cls && isPacedSkill(d.id))).toEqual([]);
    }
  });
});
