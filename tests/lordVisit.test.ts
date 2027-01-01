import { describe, expect, it } from 'vitest';
import { actProgress, createCharacter } from '../src/core/character';
import { riftOpen, riftWaiting } from '../src/core/riftKey';
import { GUIDE_STEPS, RIFT_CALL } from '../src/data/guide';
import { lordVisitDue, openHard, switchDifficulty } from '../src/core/lordVisit';
import { generateTownMap } from '../src/core/mapgen';
import { isWalkable } from '../src/core/collision';
import { SeededRng } from '../src/core/rng';
import { townBlocks } from '../src/core/town';
import { AREAS, type AreaId } from '../src/data/areas';
import { VISIT, VISIT_SPOT } from '../src/data/lordVisit';
import { NPC_TALK, NPC_TALK_HARD, npcLines, type TalkNpc } from '../src/data/npcTalk';

describe('일반 균열로 가는 길', () => {
  it('5장 보스를 잡은 뒤부터 처음 깰 때까지만 균열 문이 부른다', () => {
    const c = createCharacter();
    expect(riftWaiting(c)).toBe(false);
    c.progress['normal:5'] = { ...actProgress(c, 5), bossKilled: true };
    expect(riftOpen(c)).toBe(true);
    expect(riftWaiting(c)).toBe(true);
    c.riftGift = true;
    expect(riftWaiting(c)).toBe(false);
    c.riftGift = false;
    c.riftRecords = { best: { normal: { week: 1, ms: 1000 } } } as never;
    expect(riftWaiting(c)).toBe(false);
  });

  it('어려움에서는 부르지 않는다', () => {
    const c = createCharacter();
    openHard(c);
    switchDifficulty(c, 'hard');
    c.progress['hard:5'] = { ...actProgress(c, 5), bossKilled: true };
    expect(riftWaiting(c)).toBe(false);
  });

  it('어려움이 있다는 것을 미리 말하지 않는다', () => {
    for (const t of [RIFT_CALL.title, ...RIFT_CALL.lines, RIFT_CALL.todo, ...GUIDE_STEPS.map((s) => s.text)]) expect(t).not.toContain('어려움');
    for (const act of Object.values(NPC_TALK)) for (const lines of Object.values(act)) expect(lines.join()).not.toContain('어려움');
  });
});

describe('마을에 나타난 균열의 군주', () => {
  it('일반 균열을 깬 뒤 한 번만 나온다', () => {
    const c = createCharacter();
    expect(lordVisitDue(c)).toBe(false);
    c.riftGift = true;
    expect(lordVisitDue(c)).toBe(true);
    openHard(c);
    expect(c.hardUnlocked).toBe(true);
    expect(lordVisitDue(c)).toBe(false);
  });

  it('이 장면이 생기기 전에 균열을 깬 캐릭터도 한 번은 보고, 어려움 마을에서는 안 나온다', () => {
    const c = createCharacter();
    c.hardUnlocked = true;
    c.riftRecords = { best: { normal: { week: 1, ms: 1000 } } } as never;
    expect(lordVisitDue(c)).toBe(true);
    c.difficulty = 'hard';
    expect(lordVisitDue(c)).toBe(false);
  });

  it('어려움은 열린 뒤에만 고를 수 있고, 1장 마을부터 시작한다', () => {
    const c = createCharacter();
    c.lastArea = 'act5Town';
    expect(switchDifficulty(c, 'hard')).toBe(false);
    expect(c.difficulty).toBe('normal');
    openHard(c);
    c.fieldPortal = { area: 'act5Field', x: 1, y: 1 };
    expect(switchDifficulty(c, 'hard')).toBe(true);
    expect([c.difficulty, c.lastArea, c.fieldPortal]).toEqual(['hard', 'act1Town', null]);
    expect(switchDifficulty(c, 'hard')).toBe(false);
  });

  it('대검을 꽂는 자리는 다섯 마을 모두 비어 있다', () => {
    for (let a = 1; a <= 5; a++) {
      const A = AREAS[`act${a}Town` as AreaId];
      if (A.kind !== 'town') throw new Error('마을이 아님');
      const m = generateTownMap(A.width, A.height, A.spawn, townBlocks(A), A.decos, new SeededRng(a * 101), A);
      const o = m.landmarks.origin;
      const { scar, hero } = VISIT_SPOT;
      const tear = { x: scar.x - VISIT.back, y: scar.y - VISIT.back };
      for (const p of [scar, hero, tear]) expect(isWalkable(m, o.x + p.x, o.y + p.y), `${a}장 ${p.x},${p.y}`).toBe(true);
      for (let i = 0; i < 8; i++) expect(isWalkable(m, o.x + scar.x + Math.cos(i * 0.785) * 1.2, o.y + scar.y + Math.sin(i * 0.785) * 1.2), `${a}장 둘레 ${i}`).toBe(true);
      for (const n of A.npcs) expect(Math.hypot(n.x - scar.x, n.y - scar.y), `${a}장 ${n.id}`).toBeGreaterThan(2);
    }
  });

  it('어려움 마을의 상인은 첫마디가 다르고 나머지는 같다', () => {
    for (let a = 1; a <= 5; a++)
      for (const who of Object.keys(NPC_TALK[a]) as TalkNpc[]) {
        const hard = npcLines(a, who, true);
        expect(hard[0]).toBe(NPC_TALK_HARD[a][who]);
        expect(hard[0]).not.toBe(NPC_TALK[a][who][0]);
        expect(hard.slice(1)).toEqual(NPC_TALK[a][who].slice(1));
        expect(npcLines(a, who, false)).toEqual(NPC_TALK[a][who]);
      }
  });
});
