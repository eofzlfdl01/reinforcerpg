import { describe, expect, it } from 'vitest';
import { fmtRiftRecord, fmtRiftTime, recordRift, riftBossData, riftMod, riftWeek, riftWeekDaysLeft, riftSheet, rollRiftBosses, stealable, weekTime, type RiftRecords } from '../src/core/riftWeek';
import { SeededRng } from '../src/core/rng';
import { AREAS } from '../src/data/areas';
import { BOSS_SHEETS } from '../src/data/bossArt';
import { MONSTERS } from '../src/data/monsters';
import { RIFT_BOSS, RIFT_INTRUDER, RIFT_MODS } from '../src/data/riftWeek';

describe('균열 보스 랜덤 · 이번 주의 균열', () => {
  it('필드 준보스 열다섯이 모두 나오고, 힘과 박자가 같고, 원래 안 쓰는 기술 하나를 훔친다', () => {
    const subs = Object.values(AREAS).flatMap((a) => (a.kind === 'field' ? a.subbosses.map((s) => s.id) : []));
    expect([...RIFT_BOSS.pool].sort()).toEqual([...new Set(subs)].filter((id) => id !== RIFT_INTRUDER.id).sort());
    const rng = new SeededRng(3);
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const [a, b] = rollRiftBosses(rng, 2);
      expect(a.id).not.toBe(b.id);
      for (const x of [a, b]) {
        seen.add(x.id);
        expect(x.steal).toBeTruthy();
        expect(MONSTERS[x.id].patterns!.some((p) => p.id === x.steal)).toBe(false);
        const d = riftBossData(x);
        expect([d.id, d.rank, d.hp, d.defense, d.damage]).toEqual([x.id, 'boss', RIFT_BOSS.hp, RIFT_BOSS.defense, RIFT_BOSS.damage]);
        if (!d.normals) expect(d.attackWindup + d.attackInterval).toBeCloseTo(RIFT_BOSS.hitEvery);
        for (const list of [d.patterns!, ...(d.stages ?? []).flatMap((s) => (s.patterns ? [s.patterns] : []))]) expect(list.some((p) => p.id === x.steal)).toBe(true);
      }
    }
    expect(seen.size).toBe(RIFT_BOSS.pool.length);
    expect(seen.has(RIFT_INTRUDER.id)).toBe(false);
    expect([MONSTERS.butcher.hp, MONSTERS.butcher.rank]).toEqual([360, 'subboss']); // 필드에서 만나는 준보스는 그대로
  });

  it('준보스는 균열에 삼켜진 모습과 이름으로 나온다. 동작은 필드와 같고, 균열의 군주는 제 모습', () => {
    for (const id of RIFT_BOSS.pool) for (const hard of [false, true]) {
      const d = riftBossData({ id, hp: 1 }, undefined, hard);
      expect([d.id, d.name, d.sheet]).toEqual([id, `균열에 삼켜진 ${MONSTERS[id].name}`, riftSheet(id)]);
      expect(BOSS_SHEETS[d.sheet!]!.anims, id).toEqual(BOSS_SHEETS[id]!.anims);
      expect([d.hp, d.defense, d.patternInterval]).toEqual([RIFT_BOSS.hp, RIFT_BOSS.defense, RIFT_BOSS.patternInterval]);
    }
    const lord = riftBossData({ id: 'riftLord', hp: 1 }, undefined, true);
    expect([lord.name, lord.sheet]).toEqual([MONSTERS.riftLord.name, undefined]);
  });

  it('훔친 기술마다 어울리는 동작이 정해져 있다 (짐승은 손 쓰는 기술을 안 훔침)', () => {
    for (const id of RIFT_BOSS.pool) {
      const can = stealable(id);
      expect(can.length, id).toBeGreaterThanOrEqual(3);
      const S = BOSS_SHEETS[id]!;
      for (const p of can) {
        const k = S.skill?.[p];
        expect(k && S.anims[k], `${id} ${p}`).toBeTruthy();
        if (p !== 'sink') expect(S.anims[k!]!.hit, `${id} ${p}`).toBeGreaterThan(0.5);
      }
    }
    expect(RIFT_BOSS.cant.wolfLord).toContain('hook');
  });

  it('한국 시간 월요일 0시에 바뀌고, 다섯 주에 한 바퀴', () => {
    const sun = Date.parse('2026-12-27T23:59:59+09:00');
    const mon = Date.parse('2026-12-28T00:00:00+09:00');
    expect(riftWeek(mon)).toBe(riftWeek(sun) + 1);
    expect([riftWeekDaysLeft(sun), riftWeekDaysLeft(mon)]).toEqual([1, 7]);
    expect(new Set([0, 1, 2, 3, 4].map((i) => riftMod(riftWeek(mon) + i).id)).size).toBe(RIFT_MODS.length);
  });

  it('더 빠를 때만 기록이 바뀌고, 주가 바뀌면 주간 기록은 새로', () => {
    const r: RiftRecords = {};
    const t = (sec: number) => ({ sec, bosses: ['iceHeart'] });
    expect(recordRift(r, 'hard', t(700), 10, 10)).toEqual({ best: true, week: true, prev: undefined });
    expect(recordRift(r, 'hard', t(800), 10, 10)).toEqual({ best: false, week: false, prev: t(700) });
    expect(weekTime(r, 'hard', 11)).toBeNull();
    expect(recordRift(r, 'hard', t(750), 11, 11)).toEqual({ best: false, week: true, prev: t(700) });
    // 지난주에 시작한 균열은 최고 기록만
    expect(recordRift(r, 'hard', t(600), 11, 12)).toEqual({ best: true, week: false, prev: t(700) });
    expect(r.best!.hard!.sec).toBe(600);
    expect(weekTime(r, 'normal', 11)).toBeNull();
    expect(fmtRiftTime(725.9)).toBe('12:05');
  });

  it('층이 먼저, 같은 층이면 빠른 쪽 (층이 없는 옛 기록은 1층)', () => {
    const r: RiftRecords = { best: { hard: { sec: 200, bosses: [] } } };
    expect(recordRift(r, 'hard', { sec: 250, floor: 1, bosses: [] }, 1, 1)).toMatchObject({ best: false, week: true });
    expect(recordRift(r, 'hard', { sec: 900, floor: 2, bosses: [] }, 1, 1)).toMatchObject({ best: true, week: true, prev: { sec: 200 } });
    expect(recordRift(r, 'hard', { sec: 180, floor: 1, bosses: [] }, 1, 1)).toMatchObject({ best: false, week: false });
    expect(recordRift(r, 'hard', { sec: 800, floor: 2, bosses: [] }, 1, 1)).toMatchObject({ best: true, week: true });
    expect([fmtRiftRecord(r.best!.hard!), fmtRiftRecord({ sec: 245 })]).toEqual(['2층 13:20', '4:05']);
  });
});
