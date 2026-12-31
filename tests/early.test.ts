// 초반 손보기 (2026-12-22): 첫 강화 +4, 장별 시간, 가방 화살표, 유니크 옵션, 몹 방어, 스킬 세기
import { describe, expect, it } from 'vitest';
import { actProgress, actTimeText, createCharacter, tickActTime } from '../src/core/character';
import { upgradeMark } from '../src/core/compare';
import { applyFirstEnhance, firstEnhanceReady } from '../src/core/enhance';
import { affixDef, generateItem, makeBaseItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { skillValues } from '../src/core/skillcalc';
import { CLASS_IDS } from '../src/data/classes';
import { MONSTERS, monsterDefense } from '../src/data/monsters';

describe('초반 손보기', () => {
  it('첫 강화: 무기만, 공짜로 +4, 캐릭터마다 한 번', () => {
    const c = createCharacter('t', 't');
    const w = c.equipment.weapon!;
    expect(firstEnhanceReady(c, c.inventory[0]!)).toBe(false);
    expect(applyFirstEnhance(c, w)).toBe(true);
    expect(w.enhance).toBe(4);
    expect(c.gold).toBe(0);
    const w2 = makeBaseItem(w.baseId, new SeededRng(1));
    c.equipment.weapon = w2;
    expect(applyFirstEnhance(c, w2)).toBe(false);
    // 이미 강화를 해 본 캐릭터는 못 받음
    const d = createCharacter('d', 'd');
    d.guide = ['equip', 'skill', 'enhance'];
    expect(firstEnhanceReady(d, d.equipment.weapon!)).toBe(false);
  });

  it('장별 시간: 보스를 잡으면 멈춤, 예전부터 하던 장은 표시', () => {
    const c = createCharacter('t', 't');
    for (let i = 0; i < 60; i++) tickActTime(c, 1, 60);
    expect(actTimeText(actProgress(c, 1))).toBe('1시간 0분째');
    actProgress(c, 1).bossKilled = true;
    tickActTime(c, 1, 600);
    expect(actTimeText(actProgress(c, 1))).toBe('1시간 0분');
    actProgress(c, 2).bossKilled = true;
    expect(actTimeText(actProgress(c, 2))).toBe('기록 없음');
    const old = createCharacter('o', 'o');
    old.kills = 100;
    tickActTime(old, 1, 120);
    expect(actTimeText(actProgress(old, 1))).toContain('중간부터');
  });

  it('가방 화살표: 훨씬 높은 단계 무기는 ▲, 훨씬 낮은 단계는 표시 없음 (모든 직업)', () => {
    const rng = new SeededRng(5);
    for (const cls of CLASS_IDS) {
      const c = createCharacter('t', 't', cls);
      c.level = 60;
      c.stats = { str: 150, dex: 150, int: 150, vit: 60 };
      const low = c.equipment.weapon!;
      const hi = makeBaseItem(low.baseId.replace(/\d$/, '4'), rng);
      expect(upgradeMark(c, hi), cls).toBe('up');
      c.equipment.weapon = hi;
      expect(upgradeMark(c, low), cls).toBeNull();
    }
  });

  it('유니크에는 직업 스킬 전부 +1 이 안 붙음', () => {
    const rng = new SeededRng(9);
    for (let i = 0; i < 400; i++) for (const a of generateItem(40, 'unique', rng).affixes) expect(affixDef(a.id)!.stat).not.toBe('classSkills');
  });

  it('몹 방어가 갑자기 뛰지 않음 (8레벨부터 한 레벨에 1.5배 이하, 10레벨에 40 이하)', () => {
    const d = (l: number) => monsterDefense(MONSTERS.ghoul.defense, l);
    for (let l = 8; l < 30; l++) expect(d(l + 1) / d(l), `${l}→${l + 1}`).toBeLessThan(1.5);
    expect(d(10)).toBeLessThan(40);
  });

  it('늦게 배우는 스킬이 1레벨부터 앞 스킬보다 셈', () => {
    const dmg = (id: 'pierceShot' | 'explosiveArrow' | 'smash' | 'leapSlam' | 'warRoar') => skillValues(id, 1).p.damage;
    expect(dmg('leapSlam')).toBeGreaterThan(dmg('smash'));
    expect(dmg('warRoar')).toBeGreaterThan(dmg('leapSlam'));
    const P = skillValues('multishot', 1).p;
    expect(P.spreadDeg).toBe(24);
    expect(P.repeatMul).toBeCloseTo(0.45);
    // 전격도 같은 규칙 (유저 결정 12-31)
    expect(skillValues('chargedBolt', 10).p.repeatMul).toBeCloseTo(0.4);
  });
});
