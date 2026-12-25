import { describe, expect, it } from 'vitest';
import { normalizeSave, SAVE_VERSION } from '../src/core/save';
import { createCharacter } from '../src/core/character';
import { makeBaseItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { deriveStats, spellPower } from '../src/core/stats';
import { ACT_LEVELS, DIFFICULTY } from '../src/data/difficulty';
import { skillValues, stormGap } from '../src/core/skillcalc';
import { FIXED_COUNT_AFFIXES } from '../src/data/affixes';
import { MINIONS } from '../src/data/minions';
import { SKILL_BALANCE } from '../src/data/skills';

describe('어려움·균열 밸런스 (2026-12-22)', () => {
  it('어려움 레벨은 35부터 끊기지 않고 이어지고, 보스가 최고 레벨을 넘지 않게', () => {
    const h = ACT_LEVELS.hard;
    expect(h[0].min).toBe(35);
    for (let i = 1; i < h.length; i++) expect(h[i].min).toBe(h[i - 1].max + 1);
    expect(DIFFICULTY.normal.bossHpMul).toBe(1);
    expect(DIFFICULTY.hard.hpMul * DIFFICULTY.hard.bossHpMul).toBe(12);
  });

  it('예전 저장의 둔기는 한 번만 강해지고, 다른 무기는 그대로', () => {
    const rng = new SeededRng(3);
    const c = createCharacter('p', 'p', 'paladin');
    const mace = { ...makeBaseItem('mace3', rng), damage: { min: 20, max: 40 } };
    const axe = { ...makeBaseItem('greataxe3', rng), damage: { min: 20, max: 40 } };
    c.equipment.weapon = mace;
    c.inventory[0] = axe;
    const stash = [{ ...mace }];
    const v2 = normalizeSave(JSON.parse(JSON.stringify({ version: 1, characters: [c, null, null], stash, stashGold: 0, lastSlot: 0 })));
    expect(v2.version).toBe(SAVE_VERSION);
    expect(v2.characters[0]!.equipment.weapon!.damage).toEqual({ min: 27, max: 54 });
    expect(v2.stash[0]!.damage).toEqual({ min: 27, max: 54 });
    expect(v2.characters[0]!.inventory[0]!.damage).toEqual({ min: 20, max: 40 });
    const again = normalizeSave(JSON.parse(JSON.stringify(v2)));
    expect(again.characters[0]!.equipment.weapon!.damage).toEqual({ min: 27, max: 54 });
  });

  it('성기사는 활력 체력이 더 많고, 심판의 망치·천벌은 힘으로도 세진다', () => {
    const hpGain = (cls: 'paladin' | 'berserker') => {
      const c = createCharacter('x', 'x', cls);
      const a = deriveStats(c).maxHp;
      c.stats.vit += 100;
      return deriveStats(c).maxHp - a;
    };
    expect(hpGain('paladin') / hpGain('berserker')).toBeCloseTo(1.35, 1);
    const p = createCharacter('p', 'p', 'paladin');
    p.stats.str += 100;
    const s = deriveStats(p);
    for (const id of ['judgmentHammer', 'divineWrath']) expect(spellPower(s, id).statPct).toBeGreaterThan(spellPower(s).statPct);
  });

  it('번개 폭풍이 보스 하나에게 주는 피해는 메테오의 3배를 넘지 않는다', () => {
    const storm = skillValues('thunderStorm', 10, {}).p;
    const meteor = skillValues('meteor', 10, {}).p;
    const hits = Math.ceil(Math.round(storm.count) * 0.4);
    expect((storm.magMax * hits) / meteor.magMax).toBeLessThan(3);
  });

  it('폭풍은 개수 옵션·쿨타임 감소가 있어도 쿨타임 안에 다 떨어진다', () => {
    for (const [id, more] of [['thunderStorm', FIXED_COUNT_AFFIXES.vStormMore.cap], ['boneStorm', 0]] as const) {
      for (const cdr of [0, 20, 40]) {
        const p = skillValues(id, 10, { [id]: { count: more } }).p;
        const cd = SKILL_BALANCE.limits.cooldown[id]! * (1 - cdr / 100);
        expect(Math.round(p.count) * stormGap(p.count, p.interval, cd)).toBeLessThan(cd);
      }
    }
  });

  it('불·냉기 화살은 여럿을 맞히되 폭발 화살보다는 약하고, 1레벨 불화살은 정조준을 넘지 않는다', () => {
    const v = (id: 'aimedShot' | 'fireArrow' | 'coldArrow' | 'explosiveArrow', lv: number) => skillValues(id, lv, {}).p;
    const dmg = (id: Parameters<typeof v>[0], lv: number) => v(id, lv).damage * 100 + ((v(id, lv).magMin ?? 0) + (v(id, lv).magMax ?? 0)) / 2;
    expect(dmg('fireArrow', 1)).toBeLessThan(dmg('aimedShot', 1));
    for (let lv = 1; lv <= 10; lv++) {
      expect(dmg('coldArrow', lv)).toBeGreaterThan(dmg('fireArrow', lv));
      expect(dmg('explosiveArrow', lv)).toBeGreaterThan(dmg('coldArrow', lv));
      for (const id of ['fireArrow', 'coldArrow'] as const) {
        expect(v(id, lv).explodeRadius).toBeGreaterThan(1);
        expect(v(id, lv).explodeRadius).toBeLessThan(v('explosiveArrow', lv).explodeRadius);
      }
    }
  });

  it('소환수 체력: 50레벨·스킬 10레벨이면 유저와 정한 값', () => {
    const hp = (kind: keyof typeof MINIONS, id: 'raiseSkeleton' | 'skeletonMage' | 'boneGolem') => Math.round(skillValues(id, 10, {}).p.hp + MINIONS[kind].hpPerCharLevel * 50);
    expect([hp('skeleton', 'raiseSkeleton'), hp('skeletonMage', 'skeletonMage'), hp('boneGolem', 'boneGolem')]).toEqual([1140, 761, 4100]);
  });
});
