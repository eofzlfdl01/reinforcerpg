import { describe, expect, it } from 'vitest';
import { bossOf, patternIds } from '../src/core/bossKit';
import { riftBossData, stealable } from '../src/core/riftWeek';
import { weeklyBossData } from '../src/core/weeklyBoss';
import { AREAS, type FieldAreaData } from '../src/data/areas';
import { bossFxOf } from '../src/data/bossFx';
import { MONSTERS } from '../src/data/monsters';

const act1 = AREAS.act1Field as FieldAreaData;

describe('보스 기술 모으기', () => {
  it('어려움에서는 1장 보스마다 새 기술이 하나 더 (유저 결정 2027-01-01)', () => {
    for (const id of [...act1.subbosses.map((s) => s.id), act1.boss!.id]) {
      const normal = patternIds(bossOf(id, 'normal'));
      const hard = patternIds(bossOf(id, 'hard'));
      expect(hard.length, id).toBe(normal.length + 1);
      expect(new Set(hard).size, id).toBe(hard.length);
    }
    expect(bossOf('butcher', 'normal')).toBe(MONSTERS.butcher);
  });

  it('숲의 타락자: 기본 기술 넷, 넷째는 체력 절반부터', () => {
    const m = bossOf('forestHorror', 'normal');
    expect(m.patterns!.map((p) => p.id)).toEqual(['rootLine', 'doubleSlam', 'rotFruit']);
    expect(m.stages![0]).toMatchObject({ hpPct: 0.5, add: [{ id: 'bind' }] });
  });

  it('균열과 주간 보스는 어려움 기술 대신 훔친 기술을 쓴다. 제 기술은 훔치지 않는다', () => {
    expect(stealable('butcher')).not.toContain('tripleChop');
    const rift = patternIds(riftBossData({ id: 'butcher', steal: 'judgment', hp: 1 }));
    expect(rift).toContain('judgment');
    expect(rift).not.toContain('tripleChop');
    const week = patternIds(weeklyBossData({ id: 'forestHorror', steal: 'hook' }));
    expect(week).toEqual(expect.arrayContaining(['rootLine', 'doubleSlam', 'rotFruit', 'bind', 'hook']));
    expect(week).not.toContain('rootWave');
  });

  it('쓰는 기술의 그림만 불러온다', () => {
    expect(bossFxOf('forestHorror')).toEqual(expect.arrayContaining(['root', 'fruit']));
    expect(bossFxOf('witch')).not.toContain('pot');
    expect(bossFxOf('witch', undefined, true)).toContain('pot');
  });
});
