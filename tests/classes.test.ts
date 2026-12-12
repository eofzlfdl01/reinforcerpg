import { describe, expect, it } from 'vitest';
import { canLearn, createCharacter, learnSkill } from '../src/core/character';
import { skillValues } from '../src/core/skillcalc';
import { deriveStats } from '../src/core/stats';
import { CLASS_IDS, CLASSES } from '../src/data/classes';
import { classSkills, SKILL_TREES, SKILLS, type LearnableSkillId } from '../src/data/skills';
import { AFFIXES } from '../src/data/affixes';

describe('직업', () => {
  it('직업마다 스킬 트리 3개, 트리마다 스킬이 있고 선행 스킬은 같은 직업', () => {
    for (const cls of CLASS_IDS) {
      expect(SKILL_TREES[cls].length).toBe(3);
      const ids = classSkills(cls);
      expect(ids.length).toBeGreaterThanOrEqual(9);
      for (const id of ids) {
        const def = SKILLS[id];
        expect(SKILL_TREES[cls].some((t) => t.id === def.tree)).toBe(true);
        if (def.prereq) expect(SKILLS[def.prereq as LearnableSkillId].cls ?? 'berserker').toBe(cls);
      }
    }
  });

  it('다른 직업의 스킬은 배울 수 없다', () => {
    const mage = createCharacter('m', 'm1', 'mage');
    expect(canLearn(mage, 'whirlwind').ok).toBe(false);
    expect(canLearn(mage, 'aimedShot').ok).toBe(false);
    expect(learnSkill(mage, 'fireBolt')).toBe(true);
    const arc = createCharacter('a', 'a1', 'archer');
    expect(learnSkill(arc, 'fireBolt')).toBe(false);
    expect(learnSkill(arc, 'aimedShot')).toBe(true);
  });

  it('직업별 기본 능력치·체력·마나가 다르다', () => {
    const hp = CLASS_IDS.map((cls) => deriveStats(createCharacter('x', 'x', cls)).maxHp);
    const mana = CLASS_IDS.map((cls) => deriveStats(createCharacter('x', 'x', cls)).maxMana);
    // 수호기사가 체력 최고, 마법사가 마나 최고
    expect(Math.max(...hp)).toBe(hp[CLASS_IDS.indexOf('paladin')]);
    expect(Math.max(...mana)).toBe(mana[CLASS_IDS.indexOf('mage')]);
    for (const cls of CLASS_IDS) expect(createCharacter('x', 'x', cls).stats).toEqual(CLASSES[cls].stats);
  });

  it('멀티샷 화살 수: 1·3·6·8·10레벨에서 3→5→7→9→11 (스킬 최대 10레벨)', () => {
    expect(skillValues('multishot', 1).p.count).toBe(3);
    expect(skillValues('multishot', 2).p.count).toBe(3);
    expect(skillValues('multishot', 3).p.count).toBe(5);
    expect(skillValues('multishot', 6).p.count).toBe(7);
    expect(skillValues('multishot', 8).p.count).toBe(9);
    expect(skillValues('multishot', 10).p.count).toBe(11);
  });

  it('직업 전용 스킬 옵션은 해당 직업 스킬만 가리킨다', () => {
    for (const a of AFFIXES) {
      if (!('skill' in a) || !a.skill) continue;
      const cls = SKILLS[a.skill as LearnableSkillId].cls ?? 'berserker';
      if ('cls' in a && a.cls) expect(a.cls).toBe(cls);
    }
  });
});

describe('스킬 변형 옵션', () => {
  it('같은 변형 옵션은 여러 부위에 껴도 상한까지만 (메테오 운석 최대 +2)', async () => {
    const { sumAffixes } = await import('../src/core/stats');
    const mk = (n: number) => ({ uid: 'u' + n, baseId: 'ring', name: 'r', grade: 'unique', slot: 'ring', itemLevel: 40, reqLevel: 1, reqStr: 0, enhance: 0, refineLeft: 0, refineMax: 0, affixes: [{ id: 'vMeteorMore', tier: 1, roll: 1 }] }) as any;
    const s = sumAffixes([mk(1), mk(2), mk(3), mk(4)], 'mage');
    expect(s.skillMods.meteor?.count).toBe(2);
    expect(skillValues('meteor', 10, s.skillMods).p.count).toBe(3);
  });
  it('피해 +% 옵션은 마법 피해에도 적용', () => {
    const base = skillValues('fireball', 5).p.magMax;
    expect(skillValues('fireball', 5, { fireball: { dmgPct: 50 } }).p.magMax).toBeCloseTo(base * 1.5);
  });
});

describe('스킬 레벨 규칙', () => {
  it('스킬 레벨은 캐릭터 레벨 - 배우는 레벨 + 1 까지', () => {
    const c = createCharacter('t', 't');
    c.skillPoints = 20;
    c.level = 10;
    expect(learnSkill(c, 'smash')).toBe(true);
    // 내려찍기(1레벨 스킬)는 10레벨에 최대 10까지
    for (let i = 0; i < 12; i++) learnSkill(c, 'smash');
    expect(c.skills.smash).toBe(10);
    // 10레벨 스킬(회전베기)은 10레벨엔 1까지만
    c.skills.doubleStrike = 1;
    expect(learnSkill(c, 'whirlwind')).toBe(true);
    expect(learnSkill(c, 'whirlwind')).toBe(false);
  });
});
