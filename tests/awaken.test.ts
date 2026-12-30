import { describe, expect, it } from 'vitest';
import { canLearn, createCharacter, learnSkill, setSlot } from '../src/core/character';
import { awakenBlock, awakeningOf, fusePartner, isAwakening, lastSkills } from '../src/core/awaken';
import { rollAffix } from '../src/core/items';
import { skillValues } from '../src/core/skillcalc';
import { deriveStats, skillLevelOf } from '../src/core/stats';
import { affixDef } from '../src/core/items';
import { AWAKEN } from '../src/data/awakenings';
import { CLASSES, type ClassId } from '../src/data/classes';
import { SKILL_BALANCE, SKILLS, type LearnableSkillId } from '../src/data/skills';

const ALL = Object.keys(CLASSES) as ClassId[];
const hero = (cls: ClassId, level = 50) => {
  const c = createCharacter('a', '시험', cls);
  c.level = level;
  c.skillPoints = 50;
  c.skills = {};
  return c;
};

describe('각성기', () => {
  it('직업마다 하나, 40레벨부터, 1분에 한 번 10초', () => {
    const want: Record<string, string> = { berserker: 'awBerserker', paladin: 'awPaladin', mage: 'awMage', archer: 'awArcher', necromancer: 'awNecro' };
    for (const cls of ALL) {
      const id = awakeningOf(cls);
      expect(id).toBe(want[cls]);
      expect(SKILLS[id].reqLevel).toBe(40);
      expect(SKILL_BALANCE.limits.cooldown[id]).toBe(60);
      expect(skillValues(id, 1).p.duration).toBe(10);
      expect(skillValues(id, 10).p.duration).toBe(10);
    }
  });

  it('갈래마다 마지막 스킬', () => {
    expect(lastSkills('berserker')).toEqual(['bloodBlade', 'warRoar', 'earthquake']);
    expect(lastSkills('paladin')).toEqual(['shieldCharge', 'blessingAura', 'divineWrath']);
    expect(lastSkills('mage')).toEqual(['meteor', 'blizzard', 'thunderStorm']);
    expect(lastSkills('archer')).toEqual(['arrowRain', 'explosiveArrow', 'trap']);
    expect(lastSkills('necromancer')).toEqual(['boneGolem', 'boneStorm', 'lifeSiphon']);
  });

  it('마지막 스킬 하나에 직접 10포인트를 찍어야 배운다 (장비로 오른 것은 안 침)', () => {
    for (const cls of ALL) {
      const id = awakeningOf(cls);
      for (const last of lastSkills(cls)) {
        const c = hero(cls);
        const other = lastSkills(cls).find((x) => x !== last)!;
        c.skills = { [last]: 9, [other]: 9 };
        expect(canLearn(c, id).ok, `${cls} 9`).toBe(false);
        // 스킬 +3 장비를 껴도 마찬가지
        c.equipment.amulet = { uid: 'x', baseId: 'amulet1', name: '', grade: 'rare', slot: 'amulet', itemLevel: 50, reqLevel: 1, enhance: 0, affixes: [{ id: 'skillLevel', tier: 2, roll: 3, skill: last }] } as never;
        expect(canLearn(c, id).ok, `${cls} 장비`).toBe(false);
        c.skills[last] = AWAKEN.lastSkillPoints;
        expect(canLearn(c, id).ok, `${cls} 10`).toBe(true);
        c.level = 39;
        expect(canLearn(c, id).ok, `${cls} 39레벨`).toBe(false);
      }
    }
  });

  it('마법사는 합칠 다른 속성의 마지막 스킬도 배워야 한다', () => {
    expect(awakenBlock('mage', { meteor: 10 })).toBeTruthy();
    expect(awakenBlock('mage', { meteor: 10, blizzard: 1 })).toBeNull();
  });

  it('융합: 더 많이 올린 다른 속성, 같으면 번갈아', () => {
    const lv = (o: Record<string, number>) => (id: LearnableSkillId) => o[id] ?? 0;
    expect(fusePartner('meteor', lv({ meteor: 10, blizzard: 5, thunderStorm: 3 }), 0)).toBe('blizzard');
    expect(fusePartner('meteor', lv({ meteor: 10, thunderStorm: 1 }), 0)).toBe('thunderStorm');
    const both = lv({ meteor: 10, blizzard: 5, thunderStorm: 5 });
    expect(new Set([0, 1].map((t) => fusePartner('meteor', both, t)))).toEqual(new Set(['blizzard', 'thunderStorm']));
    expect(fusePartner('fireball', both, 0)).toBeNull();
    expect(fusePartner('meteor', lv({ meteor: 10 }), 0)).toBeNull();
  });

  it('스킬 네 칸에는 들어가지 않고 따로 있는 버튼으로 쓴다', () => {
    const c = hero('archer');
    c.skills = { arrowRain: 10 };
    expect(learnSkill(c, 'awArcher')).toBe(true);
    expect(c.slots).not.toContain('awArcher');
    setSlot(c, 0, 'awArcher');
    expect(c.slots).not.toContain('awArcher');
    expect(skillLevelOf(c, deriveStats(c), 'awArcher')).toBe(1);
  });

  it('장비의 스킬 레벨 옵션으로는 나오지 않는다', () => {
    const def = affixDef('skillLevel')!;
    let s = 1;
    const rng = { next: () => ((s = (s * 16807) % 2147483647) / 2147483647) };
    for (let i = 0; i < 3000; i++) expect(isAwakening(rollAffix(def, 50, rng as never, 'unique').skill!)).toBe(false);
  });

  it('불멸의 광기: 공격 속도는 최대를 넘겨서 +70% 를 다 받고, 끝나는 순간 체력이 찬다', () => {
    const over = skillValues('awBerserker', 1).p.atkSpd;
    const at = (own: number, atkSpdOver = 0) => {
      const c = hero('berserker');
      const zero = deriveStats(c, { dmgPct: 0, atkSpdPct: 0, moveSpdPct: 0, crushingPct: 0 }).atkSpdPct;
      return deriveStats(c, { dmgPct: 0, atkSpdPct: own - zero, atkSpdOver, moveSpdPct: 0, crushingPct: 0 });
    };
    expect(at(50).attacksPerSec).toBeCloseTo(1.5);
    expect(at(50, over).attacksPerSec).toBeCloseTo(2.2);
    expect(at(100, over).attacksPerSec).toBeCloseTo(2.7);
    // 최대를 넘게 모은 것은 각성 중에도 버려진다
    expect(at(160, over).attacksPerSec).toBeCloseTo(2.7);
    expect(at(160).attacksPerSec).toBe(2);
    expect(skillValues('awBerserker', 1).p.endHealPct).toBeCloseTo(50);
    expect(skillValues('awBerserker', 10).p.endHealPct).toBeCloseTo(100);
  });

  it('레벨이 오르면 세진다', () => {
    const key: Record<string, string> = { awBerserker: 'awDmgPct', awPaladin: 'magMin', awMage: 'fusePct', awArcher: 'echoPct', awNecro: 'mergePct' };
    for (const [id, k] of Object.entries(key)) expect(skillValues(id as LearnableSkillId, 10).p[k]).toBeGreaterThan(skillValues(id as LearnableSkillId, 1).p[k]);
    // 메아리는 끝까지 원래 화살보다 약하다
    expect(skillValues('awArcher', 10).p.echoPct).toBeLessThan(100);
  });
});
