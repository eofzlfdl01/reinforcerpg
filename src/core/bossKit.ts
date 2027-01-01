// 보스가 쓰는 기술 모으기: 난이도에 따라 더하기, 썩은 열매가 떨어질 자리, 뿌리 파도의 빈틈. 순수 로직 (수치는 data/bossSkills.ts).
// [ONLINE] 기술과 자리는 서버가 정한다.

import { BOSS_SKILLS as K } from '../data/bossSkills';
import type { Difficulty } from '../data/difficulty';
import { HARD_SKILLS } from '../data/hardSkills';
import { MONSTERS, type BossPatternId, type MonsterData, type MonsterId } from '../data/monsters';
import { PLAYER_BASE } from '../data/player';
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

/** 그 난이도의 필드에서 만나는 보스 (유저 결정 2027-01-01: 어려움에서는 보스마다 새 기술이 하나 더, 일반에서는 체력을 normalHp 배로. 얼음 벽·가짜 여왕은 두꺼워지지 않게) */
export const bossOf = (id: MonsterId, d: Difficulty): MonsterData => {
  const m = MONSTERS[id];
  if (d === 'hard') return { ...addPatterns(m, m.hard ?? []), more: true };
  const k = m.normalHp ?? 1;
  return { ...m, hp: m.hp * k, partHpMul: (m.partHpMul ?? 1) / k };
};

/** 그 보스가 쓸 때의 기술 수치 (어려움 필드에서는 피하는 법이 하나 달라진다: data/hardSkills.ts) */
export const skillOf = <T extends keyof typeof K>(m: { more?: boolean }, id: T): (typeof K)[T] => (m.more ? { ...K[id], ...HARD_SKILLS[id] } : K[id]);

/** 이 보스가 쓰는 기술 모두 (체력 단계에서 늘어나는 것까지) */
export const patternIds = (m: MonsterData): BossPatternId[] => [...(m.patterns ?? []), ...(m.stages ?? []).flatMap((s) => [...(s.patterns ?? []), ...(s.add ?? [])])].map((p) => p.id);

/** 보스 체력의 %로 정하는 가짜 여왕·얼음 벽·솥의 체력 */
export const partHp = (m: { maxHp: number; data: MonsterData }, pct: number): number => Math.max(1, Math.round(m.maxHp * pct * (m.data.partHpMul ?? 1)));

/** 썩은 열매가 떨어질 자리: 벌집처럼 고르게 놓아서 열매 사이마다 설 자리가 남는다. ok = 걸을 수 있는 곳인가. turn = 한 줄씩 번갈아 0·1 (어려움에서 먼저 터지는 무리와 나중 무리) */
export function fruitSpots(rng: Rng, at: Vec2, boss: Vec2, ok: (x: number, y: number) => boolean): (Vec2 & { turn: number })[] {
  const c = K.rotFruit;
  const turn = randRange(rng, 0, Math.PI / 3);
  // 플레이어 발밑 가까이에 하나가 오게
  const ox = at.x + randRange(rng, -c.off, c.off);
  const oy = at.y + randRange(rng, -c.off, c.off);
  const out: (Vec2 & { turn: number })[] = [];
  const n = Math.ceil(c.reach / c.spacing) + 1;
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const u = (i + j / 2) * c.spacing;
      const v = j * c.spacing * (Math.sqrt(3) / 2);
      const x = ox + u * Math.cos(turn) - v * Math.sin(turn) + randRange(rng, -c.jitter, c.jitter);
      const y = oy + u * Math.sin(turn) + v * Math.cos(turn) + randRange(rng, -c.jitter, c.jitter);
      if (Math.hypot(x - ox, y - oy) > c.reach || Math.hypot(x - boss.x, y - boss.y) < 1.2 || !ok(x, y)) continue;
      out.push({ x, y, turn: Math.abs(j) % 2 });
    }
  }
  return out;
}

/** 돌아오는 도끼가 휘어 오는 길 (어려움): from 에서 나(at)를 지나 past칸 더. side = 어느 쪽으로 배가 부르나 (1·-1) */
export function bentPath(from: Vec2, at: Vec2, past: number, bend: number, side: number, n = 7): Vec2[] {
  const d = Math.hypot(at.x - from.x, at.y - from.y) || 1;
  const q0 = d / (d + past);
  const swell = Math.min(bend, d * 0.35);
  let a = Math.atan2(at.y - from.y, at.x - from.x);
  const point = (q: number): Vec2 => {
    const u = (d + past) * q;
    const v = side * swell * Math.sin(Math.PI * q);
    return { x: from.x + Math.cos(a) * u - Math.sin(a) * v, y: from.y + Math.sin(a) * u + Math.cos(a) * v };
  };
  // 휜 길이 내 자리를 지나도록 방향을 맞춘다
  for (let i = 0; i < 4; i++) {
    const q = point(q0);
    a += Math.atan2(at.y - from.y, at.x - from.x) - Math.atan2(q.y - from.y, q.x - from.x);
  }
  return [...Array(n + 1)].map((_, i) => point(i / n));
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

/** 꺼지는 바닥: 이 자리가 어느 무리의 칸인가 (0·1). 몸이 edge 만큼 걸친 옆 칸도 친다. o = 가운데 칸의 가운데 */
export function cellOf(o: Vec2, x: number, y: number, edge = 0): number[] {
  const w = K.sinkFloor.half * 2;
  const out = new Set<number>();
  for (const [dx, dy] of [[0, 0], [edge, 0], [-edge, 0], [0, edge], [0, -edge]]) out.add(Math.abs(Math.round((x + dx - o.x) / w) + Math.round((y + dy - o.y) / w)) % 2);
  return [...out];
}

/** 이번 박자(odd)에 꺼질 칸들의 가운데: at 둘레 reach 칸까지, 걸을 수 있는 곳만 */
export function sinkCells(o: Vec2, at: Vec2, odd: number, ok: (x: number, y: number) => boolean): Vec2[] {
  const { half, reach } = K.sinkFloor;
  const w = half * 2;
  const ci = Math.round((at.x - o.x) / w);
  const cj = Math.round((at.y - o.y) / w);
  const out: Vec2[] = [];
  for (let i = ci - reach; i <= ci + reach; i++) for (let j = cj - reach; j <= cj + reach; j++) {
    if (Math.abs(i + j) % 2 !== odd) continue;
    const q = { x: o.x + i * w, y: o.y + j * w };
    if (ok(q.x, q.y)) out.push(q);
  }
  return out;
}

/** 흩어진 대검: 조각이 박힐 자리. 군주를 둘러 고르게, 군주에서 곧장 걸어갈 수 있는 데만 (막힌 쪽은 건너뛰고 빈 쪽에 더) */
export function shardSpots(rng: Rng, boss: Vec2, at: Vec2, ok: (x: number, y: number) => boolean): Vec2[] {
  const c = K.swordShards;
  const a0 = Math.atan2(at.y - boss.y, at.x - boss.x) + randRange(rng, -0.3, 0.3);
  const out: Vec2[] = [];
  const open = (a: number, d: number): boolean => {
    for (let k = 1; k <= d; k += 0.4) if (!ok(boss.x + Math.cos(a) * k, boss.y + Math.sin(a) * k)) return false;
    return ok(boss.x + Math.cos(a) * d, boss.y + Math.sin(a) * d);
  };
  for (let i = 0; i < 90 && out.length < c.count; i++) {
    const wide = i >= c.count * 4; // 고른 자리가 막혔으면 아무 데나
    const a = wide ? randRange(rng, 0, Math.PI * 2) : a0 + ((i % c.count) * Math.PI * 2) / c.count + randRange(rng, -0.25, 0.25);
    const d = randRange(rng, ...c.ring);
    const q = { x: boss.x + Math.cos(a) * d, y: boss.y + Math.sin(a) * d };
    if (open(a, d) && out.every((o) => Math.hypot(o.x - q.x, o.y - q.y) >= c.apart)) out.push(q);
  }
  return out;
}

/** 마지막 별빛: 빛이 떠다니는 길 (beat 초마다 한 점). 막힌 데를 앞에 두면 트인 쪽으로 돈다 */
export function lightPath(rng: Rng, at: Vec2, ok: (x: number, y: number) => boolean): Vec2[] {
  const c = K.lastLight;
  const free = (x: number, y: number): boolean => ok(x, y) && [0, 1, 2, 3].every((k) => ok(x + Math.cos((k * Math.PI) / 2) * c.room, y + Math.sin((k * Math.PI) / 2) * c.room));
  const q = { x: at.x, y: at.y };
  const out: Vec2[] = [{ ...q }];
  let a = randRange(rng, 0, Math.PI * 2);
  let want = a;
  const n = Math.ceil(c.sec / c.beat);
  for (let i = 1; i <= n; i++) {
    if (i % Math.round(c.turn / c.beat) === 0) want = a + (randRange(rng, -c.turnDeg, c.turnDeg) * Math.PI) / 180;
    const see = (b: number): boolean => free(q.x + Math.cos(b) * 0.4, q.y + Math.sin(b) * 0.4) && free(q.x + Math.cos(b) * 1.1, q.y + Math.sin(b) * 1.1);
    if (!see(want)) for (let k = 1; k <= 12; k++) {
      const b = [want + k * 0.26, want - k * 0.26].find(see);
      if (b !== undefined) {
        want = b;
        break;
      }
    }
    const gap = Math.atan2(Math.sin(want - a), Math.cos(want - a));
    const most = (c.swing * c.beat * Math.PI) / 180;
    a += Math.max(-most, Math.min(most, gap));
    // 천천히 움직이기 시작한다
    const v = c.speed * c.beat * Math.min(1, (i * c.beat) / 1.2);
    const to = { x: q.x + Math.cos(a) * v, y: q.y + Math.sin(a) * v };
    if (ok(to.x, to.y)) Object.assign(q, to);
    out.push({ ...q });
  }
  return out;
}

/** 파수꾼의 눈: 번번이 눈이 뜨이기 시작하는 때·다 뜬 때·감는 때 (기술 시작부터, 초). 감고 있는 시간이 들쭉날쭉해서 외울 수 없다 */
export function gazeBeats(rng: Rng): { warn: number; open: number; shut: number }[] {
  const c = K.watcherEyes;
  let t = c.cast + c.rise;
  return Array.from({ length: c.looks }, () => {
    const warn = t + randRange(rng, ...c.calm);
    const open = warn + c.warn;
    t = open + c.open;
    return { warn, open, shut: t };
  });
}

/** 석상이 솟을 자리: 화면에서 내 옆 위쪽. 보스의 큰 몸과 안 겹치는 쪽(가로 = x - y)을 고르고, 막힌 데는 피한다. 사방이 막혔으면 null */
export function guardSpot(at: Vec2, boss: Vec2, ok: (x: number, y: number) => boolean): Vec2 | null {
  const c = K.watcherEyes;
  let best: Vec2 | null = null;
  let top = -Infinity;
  for (const side of [1, -1]) for (const deg of c.angles) for (const far of [1, 1.15, 0.85]) {
    const a = ((-135 + side * deg) * Math.PI) / 180;
    const q = { x: at.x + Math.cos(a) * c.dist * far, y: at.y + Math.sin(a) * c.dist * far };
    if (!ok(q.x, q.y)) continue;
    const score = Math.min(c.cover, Math.abs(q.x - q.y - boss.x + boss.y)) * 10 - c.angles.indexOf(deg) - Math.abs(far - 1);
    if (score > top) {
      top = score;
      best = q;
    }
  }
  return best;
}

export interface Seg { x0: number; y0: number; x1: number; y1: number }

/** 붕대 그물의 줄들: 두 방향으로 나란히. 첫 그물은 내 발밑을 지나고, 다음 그물(k)은 그 사이로 지난다. 막힌 데서 줄이 끊긴다 */
export function netLines(at: Vec2, base: number, k: number, ok: (x: number, y: number) => boolean): Seg[] {
  const c = K.bandageNet;
  const out: Seg[] = [];
  for (const a of [base, base + (c.crossDeg * Math.PI) / 180]) {
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    for (let i = -c.side; i <= c.side; i++) {
      const off = (i + (k % 2) / 2) * c.gap;
      const mid = { x: at.x - dy * off, y: at.y + dx * off };
      if (!ok(mid.x, mid.y)) continue;
      const go = (sign: number): number => {
        let d = 0;
        while (d < c.reach && ok(mid.x + dx * sign * (d + 0.5), mid.y + dy * sign * (d + 0.5))) d += 0.5;
        return d * sign;
      };
      const [p, q] = [go(-1), go(1)];
      if (q - p > 1.5) out.push({ x0: mid.x + dx * p, y0: mid.y + dy * p, x1: mid.x + dx * q, y1: mid.y + dy * q });
    }
  }
  return out;
}

/** 얼음 거울 자리 셋: 첫째와 둘째는 나를 사이에 두고 마주 보고, 셋째는 옆에. 막힌 쪽이면 가까이 */
export function mirrorSpots(rng: Rng, at: Vec2, boss: Vec2, ok: (x: number, y: number) => boolean): Vec2[] {
  const c = K.iceMirror;
  const side = rng.next() < 0.5 ? 1 : -1;
  // 여왕과 나를 잇는 줄의 옆으로 마주 보게 (창이 여왕에게서 옆 거울로 간다)
  const a = Math.atan2(at.y - boss.y, at.x - boss.x) + side * randRange(rng, 1.1, 1.6);
  const out: Vec2[] = [];
  for (const b of [a, a + Math.PI, a - side * randRange(rng, 1.2, 1.7)]) {
    for (let r = c.dist; r >= 2.4; r -= 0.4) {
      const q = { x: at.x + Math.cos(b) * r, y: at.y + Math.sin(b) * r };
      if (!ok(q.x, q.y) || Math.hypot(q.x - boss.x, q.y - boss.y) < 1.6) continue;
      out.push(q);
      break;
    }
  }
  return out;
}

/** 창이 가는 길: 여왕 → 거울들 → 마지막 거울에서 나를 겨누고 over칸 더 */
export function mirrorPath(from: Vec2, mirrors: Vec2[], at: Vec2, over: number, ok: (x: number, y: number) => boolean): Seg[] {
  const pts = [{ x: from.x, y: from.y }, ...mirrors];
  const last = pts[pts.length - 1];
  const d = Math.hypot(at.x - last.x, at.y - last.y) || 1;
  const u = { x: (at.x - last.x) / d, y: (at.y - last.y) / d };
  let len = d;
  while (len < d + over && ok(last.x + u.x * (len + 0.5), last.y + u.y * (len + 0.5))) len += 0.5;
  pts.push({ x: last.x + u.x * len, y: last.y + u.y * len });
  return pts.slice(1).map((q, i) => ({ x0: pts[i].x, y0: pts[i].y, x1: q.x, y1: q.y }));
}

/** 서리 눈꽃의 빛줄기(각 a)에 몸이 닿나. (dx, dy) = 여왕에게서, pad = 여유. 여왕 가까이에서는 가늘다 */
export function onRay(dx: number, dy: number, a: number, pad: number): boolean {
  const c = K.frostStar;
  const along = dx * Math.cos(a) + dy * Math.sin(a);
  const off = Math.abs(dx * Math.sin(a) - dy * Math.cos(a));
  return along > 0.3 && along < c.length && off < c.half * Math.min(1, along / 2.2) + PLAYER_BASE.radius * 0.75 + pad;
}

/** 점에서 선분까지의 거리 */
export function nearSeg(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - dx * k, p.y - a.y - dy * k);
}

/** 삼각형 안인가 (pad 만큼 바깥까지) */
export function inTriangle(p: Vec2, v: Vec2[], pad: number): boolean {
  const s = v.map((a, i) => {
    const b = v[(i + 1) % 3];
    return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
  });
  if (s.every((q) => q >= 0) || s.every((q) => q <= 0)) return true;
  return v.some((a, i) => nearSeg(p, a, v[(i + 1) % 3]) < pad);
}

/** 불의 삼각형 꼭짓점 셋: 나를 가운데 두고. 막힌 데가 없게 돌려 보고, 없으면 줄인다 */
export function trianglePoints(rng: Rng, at: Vec2, ok: (x: number, y: number) => boolean): Vec2[] {
  const c = K.fireTriangle;
  const base = randRange(rng, 0, Math.PI * 2);
  let best: Vec2[] = [];
  for (let r = c.radius; r >= c.radius * 0.6; r -= 0.4) {
    for (let k = 0; k < 6; k++) {
      const v = [0, 1, 2].map((i) => {
        const a = base + (k * Math.PI) / 9 + (i * Math.PI * 2) / 3;
        return { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r };
      });
      best = v;
      if (v.every((q) => ok(q.x, q.y))) return v;
    }
  }
  return best;
}

/** 지옥문 한 쌍: 나를 사이에 두고 각도 a 로 마주 선다. 막힌 쪽은 당겨 온다 */
export function gatePair(at: Vec2, a: number, ok: (x: number, y: number) => boolean): [Vec2, Vec2] {
  const c = K.hellGates;
  const put = (b: number): Vec2 => {
    let r = c.dist;
    while (r > c.least && !ok(at.x + Math.cos(b) * r, at.y + Math.sin(b) * r)) r -= 0.3;
    return { x: at.x + Math.cos(b) * r, y: at.y + Math.sin(b) * r };
  };
  return [put(a), put(a + Math.PI)];
}

/** 뽑힌 그림자가 튕겨 나가는 자리: 마녀 쪽으로 out칸. 마녀가 코앞이면 마녀에게서 far칸은 떨어지게 옆으로 */
export function soulSpot(at: Vec2, boss: Vec2, ok: (x: number, y: number) => boolean): Vec2 {
  const c = K.soulPull;
  const a = Math.atan2(boss.y - at.y, boss.x - at.x);
  let best: Vec2 = { x: at.x, y: at.y };
  let far = -1;
  for (const k of [0, 0.9, -0.9, 1.5, -1.5, 2.1, -2.1, 2.7, -2.7]) {
    let r = 0;
    while (r < c.out && ok(at.x + Math.cos(a + k) * (r + 0.3), at.y + Math.sin(a + k) * (r + 0.3))) r += 0.2;
    const q = { x: at.x + Math.cos(a + k) * r, y: at.y + Math.sin(a + k) * r };
    const d = Math.hypot(q.x - boss.x, q.y - boss.y);
    if (r >= c.out - 0.3 && d >= c.far) return q;
    if (d > far) {
      far = d;
      best = q;
    }
  }
  return best;
}

/** 처형의 순서: 문장 번호를 섞는다 */
export function edictOrder(rng: Rng): number[] {
  const out = [...Array(K.executionOrder.marks).keys()];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** 덩굴이 끊어지는 거리 (보스에서 몇 칸). room = 그 자리에서 보스와 가장 멀어질 수 있는 거리 */
export const snapDist = (d: number, room: number): number => Math.max(d + 0.5, Math.min(Math.max(K.bind.min, d + K.bind.more), room - 0.3));
