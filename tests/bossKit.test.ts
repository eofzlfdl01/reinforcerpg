import { describe, expect, it } from 'vitest';
import { bossOf, patternIds } from '../src/core/bossKit';
import { riftBossData, stealable } from '../src/core/riftWeek';
import { weeklyBossData } from '../src/core/weeklyBoss';
import { AREAS, type FieldAreaData } from '../src/data/areas';
import { bossFxOf } from '../src/data/bossFx';
import { MONSTERS } from '../src/data/monsters';

const acts = [AREAS.act1Field, AREAS.act2Field, AREAS.act3Field, AREAS.act4Field, AREAS.act5Field] as FieldAreaData[]; // 새 기술을 만든 장

describe('보스 기술 모으기', () => {
  it('어려움에서는 보스마다 새 기술이 하나 더 (유저 결정 2027-01-01)', () => {
    for (const id of acts.flatMap((a) => [...a.subbosses.map((s) => s.id), a.boss!.id])) {
      const normal = patternIds(bossOf(id, 'normal'));
      const hard = patternIds(bossOf(id, 'hard'));
      expect(hard.length, id).toBe(normal.length + 1);
      expect(new Set(hard).size, id).toBe(hard.length);
    }
    expect(patternIds(bossOf('butcher', 'normal'))).toEqual(patternIds(MONSTERS.butcher));
  });

  it('체력은 일반 필드에서만 늘어난다: 어려움·균열·주간 보스와 얼음 벽은 그대로 (유저 결정 2027-01-01)', () => {
    for (const id of acts.flatMap((a) => [...a.subbosses.map((s) => s.id), a.boss!.id])) {
      const n = bossOf(id, 'normal');
      expect(n.hp, id).toBeGreaterThan(MONSTERS[id].hp);
      expect(n.hp * n.partHpMul!, id).toBeCloseTo(MONSTERS[id].hp);
      expect(n.damage, id).toEqual(MONSTERS[id].damage);
      expect(bossOf(id, 'hard').hp, id).toBe(MONSTERS[id].hp);
    }
  });

  it('숲의 타락자: 기본 기술 넷, 넷째는 체력 절반부터', () => {
    const m = bossOf('forestHorror', 'normal');
    expect(m.patterns!.map((p) => p.id)).toEqual(['rootLine', 'doubleSlam', 'rotFruit']);
    expect(m.stages![0]).toMatchObject({ hpPct: 0.5, add: [{ id: 'bind' }] });
  });

  it('늪의 여왕: 기본 기술 넷, 넷째는 체력 70%부터. 부패의 어머니는 셋', () => {
    expect(patternIds(bossOf('swampQueen', 'normal'))).toEqual(['sink', 'creepPool', 'bubbles', 'threeQueens']);
    expect(MONSTERS.swampQueen.stages![0]).toMatchObject({ hpPct: 0.7, add: [{ id: 'threeQueens' }] });
    expect(patternIds(bossOf('rotMother', 'normal'))).toEqual(['eggs', 'pools', 'meteorRain']);
  });

  it('무덤의 군주: 기본 기술 넷, 돌아오는 도끼는 체력 절반부터', () => {
    expect(patternIds(bossOf('tombLord', 'normal'))).toEqual(['sandstorm', 'wakeCoffins', 'tripleLeap', 'axeBack']);
    expect(MONSTERS.tombLord.stages![0]).toMatchObject({ hpPct: 0.5, add: [{ id: 'axeBack' }] });
  });

  it('서리 여왕: 기본 기술 넷, 얼음 감옥은 체력 70%부터', () => {
    expect(patternIds(bossOf('frostQueen', 'normal'))).toEqual(['freezeGround', 'sweepBreath', 'iceMirror', 'icePrison']);
    expect(MONSTERS.frostQueen.stages![0]).toMatchObject({ hpPct: 0.7, add: [{ id: 'icePrison' }] });
  });

  it('타락의 왕: 체력 66%에 내리꽂기, 33%에 날갯짓', () => {
    expect(patternIds(bossOf('fallenKing', 'normal'))).toEqual(['judgment', 'fireDash', 'skyDrop', 'wingGale', 'summon']);
    expect(MONSTERS.fallenKing.stages!.map((s) => [s.hpPct, s.add![0].id])).toEqual([[0.66, 'skyDrop'], [0.33, 'wingGale']]);
  });

  it('어려움 균열에서는 어려움 기술에 나눠 받은 기술을 더 쓴다. 일반 균열과 주간 보스는 나눠 받은(훔친) 기술만. 제 기술은 안 받는다', () => {
    expect(stealable('butcher')).not.toContain('tripleChop');
    const rift = patternIds(riftBossData({ id: 'butcher', steal: 'judgment', hp: 1 }));
    expect(rift).toContain('judgment');
    expect(rift).not.toContain('tripleChop');
    const hard = riftBossData({ id: 'butcher', steal: 'judgment', hp: 1 }, undefined, true);
    expect(patternIds(hard)).toEqual(expect.arrayContaining(['judgment', 'tripleChop']));
    expect(hard.more).toBe(true);
    const week = patternIds(weeklyBossData({ id: 'forestHorror', steal: 'hook' }));
    expect(week).toEqual(expect.arrayContaining(['rootLine', 'doubleSlam', 'rotFruit', 'bind', 'hook']));
    expect(week).not.toContain('rootWave');
  });

  it('쓰는 기술의 그림만 불러온다', () => {
    expect(bossFxOf('forestHorror')).toEqual(expect.arrayContaining(['root', 'fruit']));
    expect(bossFxOf('witch')).not.toContain('pot');
    expect(bossFxOf('witch', undefined, true)).toContain('pot');
    expect(bossFxOf('swampQueen').sort()).toEqual(['bubble', 'hand']);
    expect(bossFxOf('rotMother')).not.toContain('spring');
    expect(bossFxOf('rotMother', undefined, true)).toContain('spring');
    expect(bossFxOf('tombLord').sort()).toEqual(['axe', 'coffin']);
    expect(bossFxOf('tombLord', undefined, true)).toContain('guard');
  });
});
