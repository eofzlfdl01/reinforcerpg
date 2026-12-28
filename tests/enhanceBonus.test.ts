import { describe, expect, it } from 'vitest';
import { enhanceBonus } from '../src/core/enhance';
import { generateItem, makeBaseItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { sumAffixes } from '../src/core/stats';
import { SKILL_AFFIX_STATS } from '../src/data/affixes';
import { ARMOR_ENHANCE_MULTIPLIER, ENHANCE_ARMOR_PEN, ENHANCE_BONUS, ENHANCE_MULTIPLIER, FINAL_TAKEN_CAP, FULL_SET } from '../src/data/enhance';
import type { EquipSlot } from '../src/data/items';
import { affixDef } from '../src/core/items';

const ARMOR: EquipSlot[] = ['helm', 'armor', 'pants', 'gloves', 'boots'];
/** 한 단계 오를 때마다 느는 양이 줄지 않는지 (앞 단계보다 덜 오르는 단계가 없음) */
const grows = (v: number[]) => v.slice(1).every((x, i) => i === 0 || x - v[i] >= v[i] - v[i - 1] - 1e-9);

describe('부위별 강화 효과 (1강부터, 뒤로 갈수록 크게)', () => {
  it('방어구 다섯 부위: 1강부터 붙고, 뒤로 갈수록 더 크게 오른다', () => {
    for (const s of ARMOR) {
      const v = ENHANCE_BONUS[s]!.values;
      expect(v).toHaveLength(11);
      expect(v[0]).toBe(0);
      expect(v[1]).toBeGreaterThan(0);
      expect(grows(v)).toBe(true);
    }
    for (const m of [ENHANCE_MULTIPLIER, ARMOR_ENHANCE_MULTIPLIER, ENHANCE_ARMOR_PEN]) expect(m[10] - m[9]).toBeGreaterThan(m[9] - m[8]);
  });

  it('투구·갑옷·바지 = 받는 최종 피해, 10강 풀세트가 딱 한계', () => {
    for (const s of ['helm', 'armor', 'pants'] as const) expect(ENHANCE_BONUS[s]!.stat).toBe('finalTaken');
    expect(3 * ENHANCE_BONUS.armor!.values[10] + FULL_SET[0].finalTaken).toBe(FINAL_TAKEN_CAP);
  });

  it('입으면 능력치에 더해진다', () => {
    const rng = new SeededRng(4);
    const armor = makeBaseItem('armor2', rng);
    expect(enhanceBonus(armor)).toBeNull();
    expect(sumAffixes([armor], 'paladin').totals.finalTaken ?? 0).toBe(0);
    armor.enhance = 5;
    expect(sumAffixes([armor], 'paladin').totals.finalTaken).toBe(3);
    const boots = { ...makeBaseItem('boots2', rng), enhance: 9 };
    expect(sumAffixes([boots], 'mage').totals.moveSpd).toBe(13);
  });

  it('무기는 +8 부터 최종 피해', () => {
    const w = makeBaseItem('greataxe3', new SeededRng(3));
    expect(enhanceBonus(w, 7)).toBeNull();
    expect(enhanceBonus(w, 8)!.value).toBe(3);
    expect(enhanceBonus(w, 9)!.full).toBe(true);
  });
});

describe('방어구 기본 옵션 없음 · 보조는 랜덤 옵션만', () => {
  const skills = (it: { affixes: { id: string }[] }) => it.affixes.filter((a) => { const st = affixDef(a.id).stat; return st === 'skillMod' || SKILL_AFFIX_STATS.includes(st); }).length;
  it('방어구 다섯 부위에는 기본 옵션이 없다', () => {
    for (const s of ARMOR) for (let i = 1; i <= 20; i++) expect(generateItem(50, 'unique', new SeededRng(i), s).implicit).toBeUndefined();
  });
  it('유니크: 무기·방어구 = 랜덤 3 + 스킬 1, 보조 = 랜덤 3 (스킬 없음)', () => {
    for (let i = 1; i <= 60; i++) {
      const off = generateItem(50, 'unique', new SeededRng(i), 'offhand', 'mage');
      expect([off.affixes.length, skills(off)]).toEqual([3, 0]);
      expect(off.implicit ?? off.defense).toBeDefined();
      for (const s of ARMOR) {
        const it = generateItem(50, 'unique', new SeededRng(i), s, 'mage');
        expect([it.affixes.length, skills(it)]).toEqual([4, 1]);
      }
    }
  });
});
