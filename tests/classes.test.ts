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
