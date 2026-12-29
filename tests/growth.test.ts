import { describe, expect, it } from 'vitest';
import { addExp, canLearn, createCharacter, equipFromInventory, addToInventory, expToNext, learnSkill } from '../src/core/character';
import { affixDef, affixValue, generateItem, type Item } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { skillValues } from '../src/core/skillcalc';
import { deriveStats } from '../src/core/stats';
import { GRADE_RULES, SKILL_OPTION_SLOTS } from '../src/data/items';

describe('아이템 생성', () => {
  it('등급별 옵션 수를 지킨다', () => {
    const rng = new SeededRng(7);
    for (const grade of ['normal', 'rare', 'unique'] as const) {
      for (let i = 0; i < 200; i++) {
        const it = generateItem(10, grade, rng);
        const r = GRADE_RULES[grade];
        expect(it.affixes.length).toBeGreaterThanOrEqual(r.options.min);
        // 광전사 양손 무기는 레어 이상이면 옵션 +1 (보조 칸 보정), 유니크 무기·갑옷은 스킬 옵션 +1
        const skill = grade === 'unique' && SKILL_OPTION_SLOTS.includes(it.slot);
        expect(it.affixes.length).toBe(r.options.max + (skill ? 1 : 0) + (it.twoHanded && grade !== 'normal' ? 1 : 0));
        expect(new Set(it.affixes.map((a) => a.id)).size).toBe(it.affixes.length);
        expect(it.affixes.filter((a) => affixDef(a.id).pool === 'unique').length).toBe(skill ? 1 : 0);
        if (grade === 'normal') expect(it.affixes.every((a) => affixDef(a.id).pool === 'common')).toBe(true);
      }
    }
  });

  it('옵션 단계가 오를수록 값이 40%씩 커진다 (V = 2.6배)', () => {
    expect(affixValue({ id: 'hpFlat', tier: 1, roll: 20 })).toBe(20);
    expect(affixValue({ id: 'hpFlat', tier: 3, roll: 20 })).toBe(36);
    expect(affixValue({ id: 'hpFlat', tier: 5, roll: 20 })).toBe(52);
  });
});

describe('성장', () => {
  it('레벨업 시 스탯 5, 스킬 1 포인트', () => {
    const c = createCharacter();
    c.inventory.fill(null); // 시작 장비를 빼고 빈 가방에서 시험
    const levels = addExp(c, expToNext(1) + expToNext(2));
    expect(levels).toBe(2);
    expect(c.level).toBe(3);
    expect(c.statPoints).toBe(10);
    expect(c.skillPoints).toBe(1 + 2);
  });

  it('선행 스킬과 요구 레벨을 확인한다', () => {
    const c = createCharacter();
    c.inventory.fill(null); // 시작 장비를 빼고 빈 가방에서 시험
    expect(canLearn(c, 'doubleStrike').ok).toBe(false);
    expect(learnSkill(c, 'smash')).toBe(true);
    expect(c.slots[0]).toBe('smash'); // 빈 칸에 자동 등록
    c.level = 6;
    c.skillPoints = 1;
    expect(canLearn(c, 'doubleStrike').ok).toBe(true);
  });

  it('스킬 마일스톤: 이중타격 6레벨 3연타, 10레벨 4연타 (최대 10레벨)', () => {
    expect(skillValues('doubleStrike', 5).p.hits).toBe(2);
    expect(skillValues('doubleStrike', 6).p.hits).toBe(3);
    expect(skillValues('doubleStrike', 10).p.hits).toBe(4);
  });

  it('장비 옵션이 능력치에 반영된다', () => {
    const c = createCharacter();
    c.inventory.fill(null); // 시작 장비를 빼고 빈 가방에서 시험
    const ring: Item = {
      uid: 't', baseId: 'ring', name: '반지', grade: 'rare', slot: 'ring', itemLevel: 1, reqLevel: 1, reqStr: 0,
      enhance: 0,
      affixes: [{ id: 'str', tier: 1, roll: 10 }, { id: 'skillLevel', tier: 1, roll: 1, skill: 'smash' }],
    };
    const before = deriveStats(c);
    addToInventory(c, ring);
    equipFromInventory(c, 0);
    const after = deriveStats(c);
    expect(after.str).toBe(before.str + 10);
    expect(after.skillBonus.smash).toBe(1);
  });
});

describe('스킬 레벨 옵션', () => {
  it('Ⅰ단계 = +1, Ⅱ단계 이상 = +2', async () => {
    const { affixValue } = await import('../src/core/items');
    expect(affixValue({ id: 'skillLevel', tier: 1, roll: 2.4, skill: 'smash' })).toBe(1);
    expect(affixValue({ id: 'skillLevel', tier: 2, roll: 1 })).toBe(2);
    expect(affixValue({ id: 'classSkills', tier: 5, roll: 1.4 })).toBe(2);
  });
});
