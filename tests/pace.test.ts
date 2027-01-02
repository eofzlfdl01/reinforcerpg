import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { addCold, addShock, newTraits } from '../src/core/elements';
import { skillCooldown, skillValues } from '../src/core/skillcalc';
import { deriveStats } from '../src/core/stats';
import { basicPaceMul, CLASSES, CLASS_IDS, isPaced, PACE } from '../src/data/classes';
import { classSkills, isPacedSkill, SKILL_BALANCE } from '../src/data/skills';

// 유저 결정 12-30: 스킬은 1초에 한 번이 기본, 공격 속도가 오르면 최대 1초에 두 번. 다섯 직업 모두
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

  it('다섯 직업 모두: 기본 공격은 1초에 한 번, 느려진 만큼 세게', () => {
    for (const cls of CLASS_IDS) {
      expect(isPaced(cls)).toBe(true);
      const s = deriveStats(createCharacter('t', '시험', cls));
      expect(s.attacksPerSec).toBeGreaterThanOrEqual(1);
      expect(s.attacksPerSec).toBeLessThan(1.1);
      expect(s.basicMul).toBeCloseTo(CLASSES[cls].attacksPerSec, 5);
    }
  });

  it('쿨타임이 있는 스킬은 아무도 박자를 안 따르고, 쿨타임이 없는 근접·투사체는 다 따른다', () => {
    const paced = CLASS_IDS.flatMap((c) => classSkills(c)).filter(isPacedSkill);
    expect(paced.some((id) => SKILL_BALANCE.limits.cooldown[id])).toBe(false);
    for (const id of ['smash', 'doubleStrike', 'bloodBlade', 'shieldBash', 'justiceStrike', 'aimedShot', 'multishot', 'boneSpear'] as const) expect(paced).toContain(id);
    for (const id of ['whirlwind', 'shieldThrow', 'earthquake', 'trap', 'corpseExplosion'] as const) expect(paced).not.toContain(id);
  });

  it('마지막 스킬은 모든 직업이 기본 3.5초, 공격 속도 100% 면 절반. 도약·각성기는 그대로 (유저 결정 2027-01-02)', () => {
    const at = (id: Parameters<typeof skillCooldown>[0], attacksPerSec: number, cdrPct = 0) => skillCooldown(id, { attacksPerSec, cdrPct });
    for (const id of ['earthquake', 'warRoar', 'divineWrath', 'shieldCharge', 'meteor', 'blizzard', 'thunderStorm', 'arrowRain', 'boneStorm'] as const) {
      expect(at(id, 1)).toBe(3.5);
      expect(at(id, 2)).toBeCloseTo(1.75, 5);
      expect(at(id, 1.17)).toBeCloseTo(3, 1);
      expect(at(id, 1, 20)).toBeCloseTo(2.8, 5);
    }
    expect(at('judgmentHammer', 2)).toBeLessThan(at('judgmentHammer', 1));
    for (const id of ['leap', 'awMage', 'awPaladin'] as const) expect(at(id, 2)).toBe(at(id, 1));
    expect(at('smash', 2)).toBe(0);
  });

  it('이중타격: 1레벨도 10레벨도 초당 피해가 예전과 같다 (타수가 늘어도)', () => {
    const v = skillValues('doubleStrike', 10).p;
    expect(v.hits).toBe(4);
    expect(v.damage * v.hits).toBeCloseTo((2.18 * 4) / 0.66, 0);
    const a = skillValues('doubleStrike', 1).p;
    expect(a.damage * a.hits).toBeGreaterThan(5);
  });

  it('지진 한 번이 내려찍기 한 번보다 훨씬 세다 (유저 결정: 두 배로)', () => {
    // 방패 돌진(마지막 기술)도 첫 스킬 한 방보다 세야
    for (const lv of [1, 5, 10]) expect(skillValues('shieldCharge', lv).p.damage).toBeGreaterThan(skillValues('shieldBash', lv).p.damage);
    // 한 적에게 두 번쯤 맞는다
    expect((skillValues('earthquake', 10).p.damage * 2) / skillValues('smash', 10).p.damage).toBeGreaterThan(1.8);
  });
});
