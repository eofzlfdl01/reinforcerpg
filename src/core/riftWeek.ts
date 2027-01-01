// 균열 보스 뽑기 · 이번 주의 균열 · 시간 기록. 순수 로직.
// [ONLINE] 몇째 주인지는 서버 시간으로 정하고, 기록은 서버가 확인한 뒤 주간 순위(전체 + 직업별)에 올린다. 보상도 순위에 따라 서버가 지급.

import type { Difficulty } from '../data/difficulty';
import { MONSTERS, type BossPatternId, type MonsterData, type MonsterId } from '../data/monsters';
import { RIFT_BOSS, RIFT_INTRUDER, RIFT_MODS, type RiftMod } from '../data/riftWeek';
import { addPatterns, bossOf, patternIds } from './bossKit';
import type { Rng } from './rng';

/** 이번 균열의 보스 하나 */
export interface RiftBoss {
  id: MonsterId;
  /** 훔친 기술 */
  steal?: BossPatternId;
  /** 남은 체력 비율 (0 = 잡음) */
  hp: number;
}

const DAY = 86400000;
/** 한국 시간 월요일 0시에 바뀐다. 누구에게나 같은 주 */
export const kstDays = (now: number) => (now + 9 * 3600000) / DAY - 4;
export const riftWeek = (now: number): number => Math.floor(kstDays(now) / 7);
/** 다음 주까지 남은 날 (올림, 1~7) */
export const riftWeekDaysLeft = (now: number): number => Math.max(1, Math.ceil(7 - (kstDays(now) - riftWeek(now) * 7)));
export const riftMod = (week: number): RiftMod => RIFT_MODS[((week % RIFT_MODS.length) + RIFT_MODS.length) % RIFT_MODS.length];

/** 자기 기술 (어려움에서만 쓰는 것까지: 제 기술을 훔쳤다고 하지 않게) */
const ownPatterns = (id: MonsterId): Set<BossPatternId> => new Set(patternIds(bossOf(id, 'hard')));

/** 그 보스가 훔칠 수 있는 기술: 자기가 원래 쓰는 것과 몸에 안 어울리는 것은 빼고 */
export function stealable(id: MonsterId): BossPatternId[] {
  const own = ownPatterns(id);
  return (Object.keys(RIFT_BOSS.steal) as BossPatternId[]).filter((p) => !own.has(p) && !RIFT_BOSS.cant[id]?.includes(p));
}

/** 이번 균열에 나올 보스 (둘이면 서로 다르게) + 저마다 다른 보스의 기술 하나 */
export function rollRiftBosses(rng: Rng, count: number): RiftBoss[] {
  const pool = [...RIFT_BOSS.pool];
  const out: RiftBoss[] = [];
  for (let i = 0; i < count && pool.length; i++) {
    const [id] = pool.splice(Math.floor(rng.next() * pool.length), 1);
    const can = stealable(id);
    out.push({ id, steal: can[Math.floor(rng.next() * can.length)], hp: 1 });
  }
  return out;
}

/** 난입 보스가 나올 균열인가 (들어갈 때 미리 정함: 그림을 그때 불러오려고) */
export const rollIntruder = (rng: Rng): boolean => rng.next() < RIFT_INTRUDER.chance;

/** 균열에 삼켜진 모습으로 나오는 준보스인가 (균열의 군주와 주간 보스는 제 모습 그대로) */
export const isSwallowed = (id: MonsterId): boolean => RIFT_BOSS.pool.includes(id);
/** 그 보스의 균열판 그림 (data/bossArt.ts) */
export const riftSheet = (id: MonsterId): string => (isSwallowed(id) ? `${id}Rift` : id);

/** 균열판 보스: 힘은 모두 같게, 나눠 받은 기술은 어느 단계에서나. hard = 어려움 균열 (어려움 필드에서 쓰는 기술까지, 유저 결정 2027-01-01) */
export function riftBossData(b: RiftBoss, twins?: RiftMod['twins'], hard = false): MonsterData {
  const m = addPatterns(hard ? bossOf(b.id, 'hard') : MONSTERS[b.id], b.steal ? [{ id: b.steal, weight: RIFT_BOSS.stealWeight }] : []);
  const dm = twins?.damageMul ?? 1;
  return {
    ...m,
    ...(isSwallowed(b.id) ? { name: `${RIFT_BOSS.title} ${m.name}`, sheet: riftSheet(b.id) } : {}),
    rank: 'boss', // 준보스도 여기서는 보스 (방어·격노·전리품)
    hp: RIFT_BOSS.hp * (twins?.hpMul ?? 1),
    defense: RIFT_BOSS.defense,
    damage: { min: RIFT_BOSS.damage.min * dm, max: RIFT_BOSS.damage.max * dm },
    exp: MONSTERS.riftLord.exp,
    patternInterval: RIFT_BOSS.patternInterval * (twins?.intervalMul ?? 1),
    ...(m.normals ? {} : { attackInterval: RIFT_BOSS.hitEvery - m.attackWindup }),
  };
}

export interface RiftTime {
  /** 걸린 시간 (초, 창을 연 시간 제외) */
  sec: number;
  /** 몇 층 (층이 생기기 전 기록은 1층, 일반 균열은 없음) */
  floor?: number;
  bosses: MonsterId[];
  /** 깼을 때의 레벨·장비 (순위와 단상, core/rank.ts) */
  lv?: number;
  gear?: string;
  /** 테스트 도구를 쓴 기록 (순위에 못 올림) */
  test?: boolean;
}
export interface RiftRecords {
  best?: Partial<Record<Difficulty, RiftTime>>;
  week?: Partial<Record<Difficulty, RiftTime & { week: number }>>;
}

/** 층이 먼저, 같은 층이면 빠른 쪽 (유저 결정) */
export const betterTime = (a: Pick<RiftTime, 'floor' | 'sec'>, b: Pick<RiftTime, 'floor' | 'sec'>): boolean => ((a.floor ?? 1) !== (b.floor ?? 1) ? (a.floor ?? 1) > (b.floor ?? 1) : a.sec < b.sec);

/** 기록하기. 이번 주에 시작한 균열만 주간 기록에 들어간다. prev = 지난 최고 기록 */
export function recordRift(rec: RiftRecords, d: Difficulty, t: RiftTime, runWeek: number, nowWeek: number): { best: boolean; week: boolean; prev?: RiftTime } {
  const old = rec.best?.[d];
  const best = !old || betterTime(t, old);
  if (best) (rec.best ??= {})[d] = t;
  const w = weekTime(rec, d, nowWeek);
  const week = runWeek === nowWeek && (!w || betterTime(t, w));
  if (week) (rec.week ??= {})[d] = { ...t, week: nowWeek };
  return { best, week, prev: old };
}

export function weekTime(rec: RiftRecords | undefined, d: Difficulty, nowWeek: number): RiftTime | null {
  const w = rec?.week?.[d];
  return w && w.week === nowWeek ? w : null;
}

/** 기록 글: '8층 4:05' (층이 없는 일반 균열은 시간만) */
export const fmtRiftRecord = (t: Pick<RiftTime, 'floor' | 'sec'>): string => `${t.floor ? `${t.floor}층 ` : ''}${fmtRiftTime(t.sec)}`;

export function fmtRiftTime(sec: number): string {
  const s = Math.floor(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
