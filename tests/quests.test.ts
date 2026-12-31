import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { claimQuest, classWeapon, onQuestKill, questState, questTarget } from '../src/core/quests';
import { SeededRng } from '../src/core/rng';
import { CLASS_IDS } from '../src/data/classes';
import { CLASS_GEAR, baseKind } from '../src/data/items';

describe('잡화상 의뢰', () => {
  it('3구역 준보스를 잡으면 ready, 보상을 받으면 done, 다시는 못 받음', () => {
    const c = createCharacter('q', 'q', 'mage');
    const rng = new SeededRng(1);
    const target = questTarget(1)!;
    expect(questState(c, 1)).toBe('active');
    expect(onQuestKill(c, 1, 'forestHorror')).toBe(false);
    expect(onQuestKill(c, 1, target)).toBe(true);
    expect(questState(c, 1)).toBe('ready');
    const item = claimQuest(c, 1, rng);
    expect(item?.slot).toBe('weapon');
    expect(item?.grade).toBe('unique');
    expect(questState(c, 1)).toBe('done');
    expect(claimQuest(c, 1, rng)).toBeNull();
  });

  it('보상 무기는 직업에 맞는 종류', () => {
    const rng = new SeededRng(7);
    for (const cls of CLASS_IDS) {
      for (let i = 0; i < 5; i++) {
        const kind = baseKind(classWeapon(20, 'rare', rng, cls).baseId);
        expect(CLASS_GEAR[cls].weapon).toContain(kind);
      }
    }
  });
});
