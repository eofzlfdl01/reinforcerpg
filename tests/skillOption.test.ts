import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { affixDef, affixValue, generateItem, type Item } from '../src/core/items';
import { topSkills } from '../src/core/riftGift';
import { SeededRng } from '../src/core/rng';
import { createEmptySave, normalizeSave, SAVE_VERSION } from '../src/core/save';
import { affixSkillId, skillAffix } from '../src/core/skillMove';
import { skillValues } from '../src/core/skillcalc';
import type { ClassId } from '../src/data/classes';
import type { EquipSlot } from '../src/data/items';
import { LEARNABLE_SKILLS, SKILL_OVER, SKILLS } from '../src/data/skills';

// 유저 결정 2027-01-02: 방어구의 스킬 옵션은 전부 스킬 레벨. 장비로 10레벨 더 오르면 피해 1.7배, 크기 1.4배, 마나는 그대로
const ARMOR: EquipSlot[] = ['helm', 'armor', 'pants', 'gloves', 'boots'];

describe('방어구 스킬 옵션은 스킬 레벨만', () => {
  it('유니크 방어구는 +1 이나 +2 스킬 레벨 하나, 각성기는 안 나온다', () => {
    const rng = new SeededRng(5);
    const seen = new Set<number>();
    for (let i = 0; i < 3000; i++) {
      const a = skillAffix(generateItem(50, 'unique', rng, ARMOR[i % 5], 'mage'))!;
      expect(a.id).toBe('skillLevel');
      expect(SKILLS[a.skill!].kind).not.toBe('awaken');
      seen.add(affixValue(a));
    }
    expect([...seen].sort()).toEqual([1, 2]);
  });

  it('붙는 스킬의 반쯤은 줍는 캐릭터 직업 것', () => {
    const rng = new SeededRng(6);
    for (const cls of ['berserker', 'paladin', 'mage', 'archer', 'necromancer'] as ClassId[]) {
      let own = 0;
      for (let i = 0; i < 3000; i++) if ((SKILLS[affixSkillId(skillAffix(generateItem(50, 'unique', rng, ARMOR[i % 5], cls))!)!].cls ?? 'berserker') === cls) own++;
      expect(own / 3000, cls).toBeGreaterThan(0.42);
      expect(own / 3000, cls).toBeLessThan(0.55);
    }
  });

  it('+2 는 열에 하나, 균열 보스 덤은 내가 많이 키운 스킬 셋 중에서만', () => {
    const rng = new SeededRng(8);
    let two = 0;
    for (let i = 0; i < 6000; i++) if (affixValue(skillAffix(generateItem(50, 'unique', rng, ARMOR[i % 5], 'mage'))!) === 2) two++;
    expect(two / 6000).toBeGreaterThan(0.08);
    expect(two / 6000).toBeLessThan(0.12);
    const c = createCharacter('a', 'a', 'mage');
    expect(topSkills(c)).toEqual([]);
    c.skills = { fireBolt: 1, fireball: 10, fireWall: 10, chargedBolt: 10, meteor: 10, chainLightning: 10, awMage: 10 };
    c.slots = ['chainLightning', 'meteor', 'fireBolt', null];
    const top = topSkills(c);
    expect(top).toEqual(['meteor', 'chainLightning', 'fireWall']);
    const seen = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      const a = skillAffix(generateItem(50, 'unique', rng, undefined, 'mage', top));
      if (a) seen.add(affixSkillId(a)!);
    }
    expect([...seen].sort()).toEqual([...top].sort());
  });

  it('가지고 있던 방어구의 스킬 옵션은 그 스킬의 레벨로, 무기는 그대로. 두 번 바뀌지 않음', () => {
    const rng = new SeededRng(7);
    const put = (slot: EquipSlot, tier: number): Item => ({ ...generateItem(50, 'unique', rng, slot), affixes: [{ id: 'vMeteorMore', tier, roll: 1 }, { id: 'vit', tier: 2, roll: 8 }] });
    const c = createCharacter('a', 'a', 'mage');
    c.equipment.helm = put('helm', 2);
    c.equipment.boots = put('boots', 3);
    c.inventory[0] = put('weapon', 2);
    const load = (version: number, ch: unknown) => normalizeSave(JSON.parse(JSON.stringify({ ...createEmptySave(), version, characters: [ch, null, null] }))).characters[0]!;
    const a = load(20, c);
    const opt = (x: typeof a, s: 'helm' | 'boots') => x.equipment[s]!.affixes[0];
    expect([opt(a, 'helm').id, opt(a, 'helm').skill, affixValue(opt(a, 'helm'))]).toEqual(['skillLevel', 'meteor', 1]);
    expect([opt(a, 'boots').id, opt(a, 'boots').skill, affixValue(opt(a, 'boots'))]).toEqual(['skillLevel', 'meteor', 2]);
    expect(a.inventory[0]!.affixes[0].id).toBe('vMeteorMore');
    expect(affixDef(a.equipment.helm!.affixes[1].id).id).toBe('vit');
    expect(load(SAVE_VERSION, a).equipment).toEqual(a.equipment);
  });
});

describe('장비로 오른 스킬 레벨', () => {
  const skills = LEARNABLE_SKILLS.filter((id) => SKILLS[id].kind !== 'awaken');

  it('10레벨 더 오르면 피해 1.7배, 크기 1.4배, 마나는 그대로', () => {
    for (const id of skills) {
      const a = skillValues(id, 10);
      const b = skillValues(id, 20, undefined, 10);
      expect(b.mana, id).toBeCloseTo(a.mana);
      for (const k of SKILL_OVER.damageKeys) if (a.p[k]) expect(b.p[k] / a.p[k], `${id} ${k}`).toBeCloseTo(1.7);
      for (const k of SKILL_OVER.sizeKeys) if (a.p[k]) expect(b.p[k] / a.p[k], `${id} ${k}`).toBeCloseTo(SKILL_OVER.sameSize.includes(id) ? 1 : 1.4);
    }
  });

  it('레벨이 오르면 어떤 수치도 줄지 않는다 (10레벨까지는 전과 같음)', () => {
    for (const id of skills) for (let lv = 1; lv < 20; lv++) {
      const a = skillValues(id, lv).p;
      const b = skillValues(id, lv + 1).p;
      for (const k of Object.keys(a)) expect(b[k], `${id} ${k} ${lv}`).toBeGreaterThanOrEqual(a[k] - 1e-9);
    }
  });
});
