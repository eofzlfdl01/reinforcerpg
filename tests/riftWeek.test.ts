import { describe, expect, it } from 'vitest';
import { fmtRiftTime, recordRift, riftBossData, riftMod, riftWeek, riftWeekDaysLeft, rollRiftBosses, weekTime, type RiftRecords } from '../src/core/riftWeek';
import { SeededRng } from '../src/core/rng';
import { MONSTERS } from '../src/data/monsters';
import { RIFT_BOSS, RIFT_INTRUDER, RIFT_MODS } from '../src/data/riftWeek';

describe('균열 보스 랜덤 · 이번 주의 균열', () => {
  it('장 보스 다섯이 모두 나오고 (균열의 군주는 난입 보스라 빠짐), 원래 안 쓰는 기술 하나를 훔친다', () => {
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
        expect([d.id, d.hp, d.defense]).toEqual([x.id, RIFT_BOSS.hp, RIFT_BOSS.defense]);
        for (const list of [d.patterns!, ...(d.stages ?? []).flatMap((s) => (s.patterns ? [s.patterns] : []))]) expect(list.some((p) => p.id === x.steal)).toBe(true);
      }
    }
    expect(seen.size).toBe(RIFT_BOSS.pool.length);
    expect(seen.has(RIFT_INTRUDER.id)).toBe(false);
    expect(MONSTERS.forestHorror.hp).toBe(900); // 장에서 만나는 보스는 그대로
  });

  it('난입 보스는 황금 강화석을 어려움에서만 꼭 준다', () => {
    expect(RIFT_INTRUDER.reward.goldStones).toEqual({ hard: 1 });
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
    expect(recordRift(r, 'hard', t(800), 10, 10)).toEqual({ best: false, week: false, prev: 700 });
    expect(weekTime(r, 'hard', 11)).toBeNull();
    expect(recordRift(r, 'hard', t(750), 11, 11)).toEqual({ best: false, week: true, prev: 700 });
    // 지난주에 시작한 균열은 최고 기록만
    expect(recordRift(r, 'hard', t(600), 11, 12)).toEqual({ best: true, week: false, prev: 700 });
    expect(r.best!.hard!.sec).toBe(600);
    expect(weekTime(r, 'normal', 11)).toBeNull();
    expect(fmtRiftTime(725.9)).toBe('12:05');
  });
});
