import { describe, expect, it } from 'vitest';
import { altarAwake, altarBossDown, altarCount, guardDown, killGuard } from '../src/core/altar';
import { actProgress, createCharacter, type Character } from '../src/core/character';
import { affixDef } from '../src/core/items';
import { onQuestKill, questState, questTarget } from '../src/core/quests';
import { riftGift } from '../src/core/riftGift';
import { addRiftKeys, bossRiftKeys, lordRiftKey, riftKeyCount, riftKeyReady, useRiftKey } from '../src/core/riftKey';
import { SeededRng } from '../src/core/rng';
import { normalizeSave } from '../src/core/save';
import { ACT_COUNT, AREAS, type FieldAreaData } from '../src/data/areas';
import { CLASS_GEAR } from '../src/data/items';
import { RIFT_KEY } from '../src/data/riftKey';
import type { ClassId } from '../src/data/classes';
import type { LearnableSkillId } from '../src/data/skills';

const guards = (act: number) => (AREAS[`act${act}Field`] as FieldAreaData).subbosses.map((s) => s.id);
const hard = (): Character => Object.assign(createCharacter('k', 'k', 'mage'), { difficulty: 'hard' as const });

describe('균열 열쇠', () => {
  it('5장 보스를 잡아야 문이 열리고, 일반은 언제나 공짜', () => {
    const c = createCharacter('n', 'n', 'mage');
    expect(riftKeyReady(c)).toBe(false);
    altarBossDown(c, ACT_COUNT);
    for (let i = 0; i < 3; i++) expect(useRiftKey(c)).toBe(true);
    expect(bossRiftKeys(c, 5)).toBe(0);
    for (let i = 0; i < 50; i++) expect(lordRiftKey(c, new SeededRng(i))).toBe(false);
  });

  it('못 깬 층은 열쇠 없이, 깬 층은 1개. 열쇠가 없으면 못 들어간다', () => {
    const c = hard();
    altarBossDown(c, ACT_COUNT);
    expect(useRiftKey(c)).toBe(true);
    c.riftCleared = 3;
    c.riftPick = 4;
    expect(useRiftKey(c)).toBe(true);
    c.riftPick = 3;
    expect(useRiftKey(c)).toBe(false);
    addRiftKeys(c, 2);
    expect(useRiftKey(c)).toBe(true);
    expect(riftKeyCount(c)).toBe(1);
  });

  it('어려움 필드 보스가 장마다 정해진 만큼 주고, 최대를 넘지 않는다', () => {
    const c = hard();
    expect([1, 2, 3, 4, 5].map((a) => bossRiftKeys(c, a))).toEqual([1, 1, 2, 2, 3]);
    expect(addRiftKeys(c, 8)).toBe(8);
    expect(addRiftKeys(c, 3)).toBe(2);
    expect(riftKeyCount(c)).toBe(RIFT_KEY.maxKeys);
    for (let i = 0; i < 50; i++) expect(lordRiftKey(c, new SeededRng(i))).toBe(false);
  });
});

describe('보스 제단', () => {
  it('준보스 셋을 잡으면 깨어나고, 보스를 잡으면 다시 잠든다', () => {
    const c = createCharacter('a', 'a', 'archer');
    for (const [i, id] of guards(2).entries()) {
      expect(altarAwake(c, 2)).toBe(false);
      killGuard(c, 2, id);
      killGuard(c, 2, id);
      expect(altarCount(c, 2)).toEqual({ have: i + 1, need: 3 });
      expect(guardDown(c, 2, id)).toBe(true);
    }
    expect(altarAwake(c, 2)).toBe(true);
    expect(altarBossDown(c, 2)).toBe(true);
    expect(altarAwake(c, 2)).toBe(false);
    for (const id of guards(2)) killGuard(c, 2, id);
    expect(altarBossDown(c, 2)).toBe(false);
    expect(actProgress(c, 2).bossKills).toBe(2);
  });

  it('예전 저장: 이미 깬 장은 준보스가 다시 나오고, 하던 장은 그대로', () => {
    const c = createCharacter('a', 'a', 'archer');
    for (const act of [1, 2]) for (const id of guards(act)) killGuard(c, act, id);
    actProgress(c, 1).bossKilled = true;
    const m = normalizeSave(JSON.parse(JSON.stringify({ version: 17, characters: [c, null, null], stash: [], stashGold: 0, lastSlot: 0 }))).characters[0]!;
    expect(altarCount(m, 1).have).toBe(0);
    expect(altarAwake(m, 2)).toBe(true);
  });
});

describe('어려움에는 의뢰가 없다', () => {
  it('일반은 그대로, 어려움은 없음 (이미 잡아 둔 보상만 받을 수 있음)', () => {
    const c = createCharacter('q', 'q', 'paladin');
    expect(questState(c, 1)).toBe('active');
    c.difficulty = 'hard';
    expect(questState(c, 1)).toBe(null);
    expect(onQuestKill(c, 1, questTarget(1)!)).toBe(false);
    c.quests = { 'hard:1': 'ready' };
    expect(questState(c, 1)).toBe('ready');
  });
});

describe('일반 균열을 처음 깬 선물', () => {
  const skills: Record<ClassId, LearnableSkillId[]> = {
    berserker: ['whirlwind', 'leapSlam'], paladin: ['judgmentHammer', 'divineWrath'], mage: ['meteor', 'blizzard'], archer: ['multishot'], necromancer: ['boneSpear'],
  };
  it('캐릭터마다 한 번, 30레벨 내 직업 유니크 무기 + 배운 스킬 옵션', () => {
    for (const [i, cls] of (Object.keys(skills) as ClassId[]).entries()) {
      const c = createCharacter('g', 'g', cls);
      c.level = 31;
      for (const id of skills[cls]) c.skills[id] = 5;
      const it = riftGift(c, 31, new SeededRng(i + 1))!;
      expect(it.grade).toBe('unique');
      expect(CLASS_GEAR[cls].weapon.some((k) => it.baseId.startsWith(k))).toBe(true);
      expect(it.reqLevel).toBe(30);
      expect(it.affixes.some((a) => affixDef(a.id).stat === 'skillMod' && (c.skills[affixDef(a.id).skill as LearnableSkillId] ?? 0) > 0), cls).toBe(true);
      expect(riftGift(c, 31, new SeededRng(9))).toBe(null);
    }
  });
  it('어려움에서는 안 준다', () => expect(riftGift(hard(), 50, new SeededRng(1))).toBe(null));
});
