import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { claimQuest, classWeapon, onQuestKill, questState, questTarget } from '../src/core/quests';
import { newRiftKey, riftKey, riftKeyOnKill, riftKeyReady, useRiftKey } from '../src/core/riftKey';
import { SeededRng } from '../src/core/rng';
import { CLASS_IDS } from '../src/data/classes';

describe('잡화상 의뢰', () => {
  it('3구역 준보스를 잡으면 ready, 보상을 받으면 done, 다시는 못 받음', () => {
    const c = createCharacter('q', 'q', 'mage');
    const rng = new SeededRng(1);
    const target = questTarget(1)!;
    expect(questState(c, 1)).toBe('active');
    expect(onQuestKill(c, 1, 'butcher')).toBe(false);
    expect(onQuestKill(c, 1, target)).toBe(true);
    expect(questState(c, 1)).toBe('ready');
    const item = claimQuest(c, 1, rng);
    expect(item?.slot).toBe('weapon');
    expect(['rare', 'unique', 'set']).toContain(item?.grade);
    expect(questState(c, 1)).toBe('done');
    expect(claimQuest(c, 1, rng)).toBeNull();
  });

  it('보상 무기는 직업에 맞는 종류', () => {
    const rng = new SeededRng(7);
    for (const cls of CLASS_IDS) {
      for (let i = 0; i < 5; i++) {
        const kind = classWeapon(20, 'rare', rng, cls).baseId.replace(/\d$/, '');
        if (cls === 'mage' || cls === 'necromancer') expect(kind).toBe('staff');
        else if (cls === 'archer') expect(kind).toBe('bow');
        else expect(['staff', 'bow']).not.toContain(kind);
      }
    }
  });
});

describe('균열 열쇠', () => {
  it('서로 다른 장에서 조건 3개, 다 채우면 열리고 새 조건이 나온다', () => {
    const rng = new SeededRng(3);
    const key = newRiftKey(rng);
    expect(key.length).toBe(3);
    expect(new Set(key.map((r) => r.act)).size).toBe(3);

    const c = createCharacter('r', 'r', 'archer');
    const k = riftKey(c, rng);
    expect(riftKeyReady(c)).toBe(false);
    for (const r of k) {
      for (let i = 0; i < r.need; i++) riftKeyOnKill(c, r.act, r.kind === 'elites' ? { kind: 'elite' } : { kind: r.kind, id: r.id! });
    }
    expect(riftKeyReady(c)).toBe(true);
    expect(useRiftKey(c, rng)).toBe(true);
    expect(riftKeyReady(c)).toBe(false);
  });
});
