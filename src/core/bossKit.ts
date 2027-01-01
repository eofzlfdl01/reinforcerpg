// 보스가 쓰는 기술 모으기: 난이도에 따라 더하기, 썩은 열매가 떨어질 자리, 뿌리 파도의 빈틈. 순수 로직 (수치는 data/bossSkills.ts).
// [ONLINE] 기술과 자리는 서버가 정한다.

import { BOSS_SKILLS as K } from '../data/bossSkills';
import type { Difficulty } from '../data/difficulty';
import { MONSTERS, type BossPatternId, type MonsterData, type MonsterId } from '../data/monsters';
import { randRange, type Rng } from './rng';
import type { Vec2 } from './vec';

type Pattern = { id: BossPatternId; weight: number };

/** 기술을 더한다. 단계에서 기술이 통째로 바뀌는 보스(타락의 왕)도 계속 쓰게 */
export function addPatterns(m: MonsterData, extra: Pattern[]): MonsterData {
  if (!extra.length) return m;
  return {
    ...m,
    patterns: [...(m.patterns ?? []), ...extra],
    stages: m.stages?.map((s) => (s.patterns ? { ...s, patterns: [...s.patterns, ...extra] } : s)),
  };
}

/** 그 난이도에서 만나는 보스 (유저 결정 2027-01-01: 어려움에서는 보스마다 새 기술이 하나 더) */
export const bossOf = (id: MonsterId, d: Difficulty): MonsterData => addPatterns(MONSTERS[id], d === 'hard' ? MONSTERS[id].hard ?? [] : []);

/** 이 보스가 쓰는 기술 모두 (체력 단계에서 늘어나는 것까지) */
export const patternIds = (m: MonsterData): BossPatternId[] => [...(m.patterns ?? []), ...(m.stages ?? []).flatMap((s) => [...(s.patterns ?? []), ...(s.add ?? [])])].map((p) => p.id);

/** 보스 체력의 %로 정하는 가짜 여왕·얼음 벽·솥의 체력 */
export const partHp = (m: { maxHp: number; data: MonsterData }, pct: number): number => Math.max(1, Math.round(m.maxHp * pct * (m.data.partHpMul ?? 1)));

/** 썩은 열매가 떨어질 자리: 벌집처럼 고르게 놓아서 열매 사이마다 설 자리가 남는다. ok = 걸을 수 있는 곳인가 */
export function fruitSpots(rng: Rng, at: Vec2, boss: Vec2, ok: (x: number, y: number) => boolean): Vec2[] {
  const c = K.rotFruit;
  const turn = randRange(rng, 0, Math.PI / 3);
  // 플레이어 발밑 가까이에 하나가 오게
  const ox = at.x + randRange(rng, -c.off, c.off);
  const oy = at.y + randRange(rng, -c.off, c.off);
  const out: Vec2[] = [];
  const n = Math.ceil(c.reach / c.spacing) + 1;
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const u = (i + j / 2) * c.spacing;
      const v = j * c.spacing * (Math.sqrt(3) / 2);
      const x = ox + u * Math.cos(turn) - v * Math.sin(turn) + randRange(rng, -c.jitter, c.jitter);
      const y = oy + u * Math.sin(turn) + v * Math.cos(turn) + randRange(rng, -c.jitter, c.jitter);
      if (Math.hypot(x - ox, y - oy) > c.reach || Math.hypot(x - boss.x, y - boss.y) < 1.2 || !ok(x, y)) continue;
      out.push({ x, y });
    }
  }
  return out;
}

/** 배가 터지며 독 덩이가 떨어질 자리: 터지는 둘레 바깥에 고르게. 멀리 있는 사람(at)에게도 하나 */
export function scatterSpots(rng: Rng, from: Vec2, at: Vec2, ok: (x: number, y: number) => boolean): Vec2[] {
  const c = K.swell;
  const base = randRange(rng, 0, Math.PI * 2);
  const out: Vec2[] = [];
  const d = Math.hypot(at.x - from.x, at.y - from.y);
  if (d > c.radius + 0.3) out.push({ x: at.x, y: at.y });
  for (let i = 0; i < c.blobs; i++) {
    const a = base + ((i + randRange(rng, -0.15, 0.15)) / c.blobs) * Math.PI * 2;
    const r = randRange(rng, c.near, c.far);
    const q = { x: from.x + Math.cos(a) * r, y: from.y + Math.sin(a) * r };
    // 둘이 겹쳐 피할 자리가 좁아지지 않게
    if (ok(q.x, q.y) && out.every((o) => Math.hypot(o.x - q.x, o.y - q.y) > c.blobRadius * 2 + 0.7)) out.push(q);
  }
  return out;
}

/** 독 분수 구멍: 내 둘레에 바둑판처럼. turn = 먼저 솟는 무리(0)와 나중 무리(1). 처음 솟는 구멍 하나가 발밑 가까이에 온다 */
export function ventSpots(rng: Rng, at: Vec2, boss: Vec2, ok: (x: number, y: number) => boolean): (Vec2 & { turn: number })[] {
  const c = K.venomSprings;
  const a = randRange(rng, 0, Math.PI / 2);
  const ox = at.x + randRange(rng, -0.4, 0.4);
  const oy = at.y + randRange(rng, -0.4, 0.4);
  const n = Math.ceil(c.reach / c.spacing);
  const out: (Vec2 & { turn: number })[] = [];
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const x = ox + (i * Math.cos(a) - j * Math.sin(a)) * c.spacing;
    const y = oy + (i * Math.sin(a) + j * Math.cos(a)) * c.spacing;
    if (Math.hypot(x - ox, y - oy) > c.reach || Math.hypot(x - boss.x, y - boss.y) < 1.3 || !ok(x, y)) continue;
    out.push({ x, y, turn: Math.abs(i + j) % 2 });
  }
  return out;
}

/** 뿌리 파도의 빈틈 방향: 지금 방향 from 에서 옆으로 조금 돌아간 곳. 막힌 쪽이면 반대쪽 */
export function gapAngle(rng: Rng, from: number, clear: (a: number) => boolean): number {
  const [lo, hi] = K.rootWave.turnDeg;
  const side = rng.next() < 0.5 ? 1 : -1;
  const turn = (randRange(rng, lo, hi) * Math.PI) / 180;
  const a = from + side * turn;
  return clear(a) || !clear(from - side * turn) ? a : from - side * turn;
}

/** 덩굴이 끊어지는 거리 (보스에서 몇 칸). room = 그 자리에서 보스와 가장 멀어질 수 있는 거리 */
export const snapDist = (d: number, room: number): number => Math.max(d + 0.5, Math.min(Math.max(K.bind.min, d + K.bind.more), room - 0.3));
