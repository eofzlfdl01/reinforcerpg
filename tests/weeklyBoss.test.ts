import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { isWalkable } from '../src/core/collision';
import { generateFieldMap } from '../src/core/mapgen';
import { reachableFrom } from '../src/core/placement';
import { riftWeek, stealable } from '../src/core/riftWeek';
import { SeededRng } from '../src/core/rng';
import { createEmptySave, normalizeSave } from '../src/core/save';
import { placeFires, weeklyArea, weeklyBoss, weeklyBossData, weeklyState, weeklyTake, weeklyWin } from '../src/core/weeklyBoss';
import { AREAS, type FieldAreaData } from '../src/data/areas';
import { MONSTERS } from '../src/data/monsters';
import { RIFT_BOSS } from '../src/data/riftWeek';
import { ARENA_FIRES, WEEKLY_BOSS } from '../src/data/weeklyBoss';

const WEEK = riftWeek(Date.parse('2026-12-29T12:00:00+09:00'));

describe('주간 보스', () => {
  it('필드 보스 다섯이 다섯 주에 한 바퀴 돌고, 힘은 같고, 원래 안 쓰는 기술 하나를 훔친다', () => {
    expect([0, 1].map((i) => weeklyBoss(WEEK + i).id)).toEqual(['frostQueen', 'fallenKing']);
    const field = Object.values(AREAS).flatMap((a) => (a.kind === 'field' && a.boss ? [a.boss.id] : []));
    expect([0, 1, 2, 3, 4].map((i) => weeklyBoss(WEEK + i).id).sort()).toEqual([...new Set(field)].sort());
    for (let w = WEEK; w < WEEK + 35; w++) {
      const b = weeklyBoss(w);
      expect(weeklyBoss(w + 5).id).toBe(b.id);
      expect(weeklyBoss(w + 5).steal, b.id).not.toBe(b.steal); // 같은 보스가 다시 와도 싸움이 다르게
      expect(stealable(b.id)).toContain(b.steal);
      expect(MONSTERS[b.id].patterns!.some((p) => p.id === b.steal), `${b.id} ${b.steal}`).toBe(false);
      const d = weeklyBossData(b);
      expect([d.id, d.rank, d.hp, d.defense, d.damage]).toEqual([b.id, 'boss', RIFT_BOSS.hp * WEEKLY_BOSS.hpMul, RIFT_BOSS.defense, RIFT_BOSS.damage]);
      expect(d.hp * d.partHpMul!).toBeCloseTo(RIFT_BOSS.hp); // 얼음 벽·가짜 여왕은 균열에서만큼만 단단하게
    }
    // 숲의 타락자: 1장에서는 더 자주·멀리 때리지만 결투장에서는 예전 박자 그대로
    const tree = weeklyBossData({ id: 'forestHorror', steal: stealable('forestHorror')[0] });
    expect([tree.attackInterval, tree.normals!.map((n) => n.range)]).toEqual([1.6, [2.7, 2.5]]);
    expect(MONSTERS.forestHorror.attackInterval).toBeLessThan(tree.attackInterval);
  });

  it('몇 번을 이겨도 보상은 캐릭터마다 일주일에 한 번, 안 고르고 주가 바뀌어도 사라지지 않는다', () => {
    const c = createCharacter('t');
    const alt = createCharacter('a');
    const has = () => [c.protectScrolls, c.goldStones ?? 0];
    const [p0, g0] = has();
    expect(weeklyState(c.weekly, WEEK)).toBe('fight');
    expect(weeklyTake(c, 'gold')).toBe(false); // 이기지 않으면 못 받음
    expect([weeklyWin(c, WEEK), weeklyWin(c, WEEK)]).toEqual([true, true]);
    expect(weeklyState(c.weekly, WEEK)).toBe('pick');
    expect(weeklyTake(c, 'protect')).toBe(true);
    expect(weeklyTake(c, 'protect')).toBe(false);
    expect(has()).toEqual([p0 + WEEKLY_BOSS.reward.protect, g0]);
    // 부캐도 따로 받는다 (유저 결정)
    expect(weeklyState(alt.weekly, WEEK)).toBe('fight');
    expect([weeklyWin(alt, WEEK), weeklyTake(alt, 'gold')]).toEqual([true, true]);
    expect(weeklyState(c.weekly, WEEK)).toBe('done');
    expect(weeklyWin(c, WEEK)).toBe(false); // 또 이겨도 그 주 보상은 끝
    // 다음 주에 이기고 안 고른 채로 그다음 주
    expect(weeklyState(c.weekly, WEEK + 1)).toBe('fight');
    weeklyWin(c, WEEK + 1);
    expect(weeklyState(c.weekly, WEEK + 2)).toBe('pick');
    expect(weeklyTake(c, 'gold')).toBe(true);
    expect(has()).toEqual([p0 + WEEKLY_BOSS.reward.protect, g0 + WEEKLY_BOSS.reward.gold]);
    expect([weeklyState(c.weekly, WEEK + 1), weeklyState(c.weekly, WEEK + 2)]).toEqual(['done', 'fight']);
  });

  it('저장하고 불러와도 그대로고, 이상한 값은 버린다. 계정에 하나이던 저장은 마지막으로 하던 캐릭터에게', () => {
    const save = { ...createEmptySave(), characters: [createCharacter('a'), createCharacter('b'), null], lastSlot: 1 };
    const load = (weekly: unknown) => normalizeSave(JSON.parse(JSON.stringify({ ...save, characters: [{ ...save.characters[0]!, weekly }, null, null] }))).characters[0]!.weekly;
    const old = normalizeSave(JSON.parse(JSON.stringify({ ...save, version: 16, weekly: { got: WEEK } })));
    expect(old.characters.slice(0, 3).map((x) => x?.weekly)).toEqual([undefined, { got: WEEK }, undefined]);
    expect(load({ won: WEEK, got: WEEK - 1 })).toEqual({ won: WEEK, got: WEEK - 1 });
    expect(load({ got: WEEK })).toEqual({ got: WEEK });
    for (const bad of [undefined, null, 5, {}, { won: 'x' }, { got: 1.5 }]) expect(load(bad)).toBeUndefined();
  });

  it('결투장은 그 보스가 살던 땅이고, 몹 없이 넓게 비어 있고, 입구까지 걸어갈 수 있다', () => {
    const base = AREAS.weekly as FieldAreaData;
    expect([base.arena, base.spawn.pointCount, base.subbosses.length, base.boss, base.next]).toEqual([true, 0, 0, null, null]);
    for (let i = 0; i < 5; i++) {
      const b = weeklyBoss(WEEK + i);
      const home = Object.values(AREAS).find((a) => a.kind === 'field' && a.boss?.id === b.id) as FieldAreaData;
      const a = weeklyArea(base, b);
      expect([a.name, a.theme, a.town]).toEqual([MONSTERS[b.id].name, home.theme, 'act5Town']);
      expect(existsSync(`public/art/bosses/card_${b.id}.webp`), b.id).toBe(true);
      expect(WEEKLY_BOSS.glow[b.id], b.id).toBeTruthy();
    }
    const map = generateFieldMap({ ...base.map, startLandmark: 'gate', spawnPointCount: 0, minSpawnDistanceFromStart: 16, landmarkClearance: 9 }, new SeededRng(base.map.seed));
    const o = map.landmarks.altar;
    const props = map.props.length;
    placeFires(map);
    expect(map.props.length - props).toBe(ARENA_FIRES.angles.length);
    let shut = 0;
    for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) if (Math.hypot(x, y) <= 10 && !isWalkable(map, o.x + x, o.y + y)) shut++;
    expect(shut).toBe(0);
    const start = { x: o.x - WEEKLY_BOSS.start, y: o.y + WEEKLY_BOSS.start };
    const reach = reachableFrom(map, map.landmarks.gate);
    for (const p of [o, start]) expect(reach[Math.floor(p.y) * map.width + Math.floor(p.x)]).toBe(1);
  });
});
