// 어려움 필드: 기본 기술마다 피하는 법이 하나씩 달라진다 (유저 결정 2027-01-01: 개수·횟수만 늘리지 않기). 걸어서 피할 수 있어야 한다.

import { describe, expect, it } from 'vitest';
import { bentPath, bossOf, fruitSpots, nearSeg, patternIds, skillOf, snapDist } from '../src/core/bossKit';
import { riftBossData } from '../src/core/riftWeek';
import { weeklyBoss, weeklyBossData } from '../src/core/weeklyBoss';
import { AREAS, type FieldAreaData } from '../src/data/areas';
import { BOSS_SKILLS as K } from '../src/data/bossSkills';
import { HARD_SHARED as H, HARD_SKILLS } from '../src/data/hardSkills';
import { BOSS_PATTERNS as P, MONSTERS } from '../src/data/monsters';
import { PLAYER_BASE } from '../src/data/player';
import { randRange, SeededRng } from '../src/core/rng';

const { moveSpeed, radius: body } = PLAYER_BASE;
const REACT = 0.44; // 보고 나서 움직이기까지 (tests/bossDodge.test.ts 와 같음)
const DEG = Math.PI / 180;
const hard = { more: true };
const acts = [AREAS.act1Field, AREAS.act2Field, AREAS.act3Field, AREAS.act4Field, AREAS.act5Field] as FieldAreaData[];
const bosses = acts.flatMap((a) => [...a.subbosses.map((s) => s.id), a.boss!.id]);

type Hit = (x: number, y: number) => boolean;
const disc = (x0: number, y0: number, r: number): Hit => (x, y) => Math.hypot(x - x0, y - y0) <= r + body;
const ringOf = (outer: number, inner: number): Hit => (x, y) => Math.hypot(x, y) <= outer + body && Math.hypot(x, y) > inner;
const lane = (ax: number, ay: number, bx: number, by: number, half: number): Hit => (x, y) => nearSeg({ x, y }, { x: ax, y: ay }, { x: bx, y: by }) <= half + body;
const any = (...hs: Hit[]): Hit => (x, y) => hs.some((h) => h(x, y));
const cone = (a: number, half: number, len: number): Hit => (x, y) => {
  const d = Math.hypot(x, y);
  const da = Math.atan2(y, x) - a;
  return d <= len + body && Math.abs(Math.atan2(Math.sin(da), Math.cos(da))) * d <= half * d + body;
};
/** (x, y) 에서 걸어서 벗어나는 시간. 보스(0,0)의 몸 속으로는 못 간다 */
const away = (hit: Hit, x: number, y: number, bossBody = 0): number => {
  if (!hit(x, y)) return 0;
  for (let r = 0.05; r < 8; r += 0.05) for (let a = 0; a < 72; a++) {
    const u = x + Math.cos((a * Math.PI) / 36) * r;
    const v = y + Math.sin((a * Math.PI) / 36) * r;
    if (Math.hypot(u, v) >= bossBody && !hit(u, v)) return r / moveSpeed;
  }
  return Infinity;
};
/** 보스 둘레 어디에 서 있든 가장 오래 걸리는 경우 */
const worst = (hit: Hit, to: number, bossBody = 1): number => {
  let t = 0;
  for (let d = bossBody + 0.15; d <= to; d += 0.3) for (let a = 0; a < 24; a++) t = Math.max(t, away(hit, Math.cos((a * Math.PI) / 12) * d, Math.sin((a * Math.PI) / 12) * d, bossBody));
  return t;
};

describe('어려움: 피하는 법이 달라진다', () => {
  it('보스 스무 마리의 기본 기술이 모두 꼭 한 가지씩 달라진다', () => {
    expect(bosses.length).toBe(20);
    const tables = [HARD_SKILLS, H].map((t) => new Set(Object.keys(t)));
    for (const id of bosses) for (const p of patternIds(bossOf(id, 'normal'))) expect(tables.filter((t) => t.has(p)).length, `${id} ${p}`).toBe(1);
    // 어려움에서만 나오는 기술은 그대로
    for (const id of bosses) for (const p of MONSTERS[id].hard!) expect(tables.some((t) => t.has(p.id)), p.id).toBe(false);
  });

  it('개수·횟수는 안 늘고 피해는 안 세진다', () => {
    for (const [id, v] of Object.entries(HARD_SKILLS)) for (const [k, n] of Object.entries(v!)) {
      if (/^(count|hits|shots|times|fakes|wedges|walls|cracks|coffins)$/.test(k)) expect(n, `${id} ${k}`).toBeLessThanOrEqual((K as unknown as Record<string, Record<string, number>>)[id][k]);
      expect(/mul|damage|dps|chill/i.test(k), `${id} ${k}`).toBe(false);
    }
    expect(H.burrow.damageMul).toBeLessThanOrEqual(P.burrow.damageMul);
    expect(H.summon.damageMul).toBeLessThanOrEqual(1);
  });

  it('어려움 필드에서만: 일반·균열·주간 보스는 그대로', () => {
    expect(bossOf('tombLord', 'hard').more).toBe(true);
    expect(bossOf('tombLord', 'normal').more).toBeUndefined();
    expect(weeklyBossData(weeklyBoss(3)).more).toBeUndefined();
    expect(riftBossData({ id: 'tombLord', steal: 'hook', hp: 1 } as unknown as Parameters<typeof riftBossData>[0]).more).toBeUndefined();
    expect(skillOf({}, 'sandstorm')).toBe(K.sandstorm);
    expect(skillOf(hard, 'sandstorm').coffins).toBe(1);
  });
});

describe('어려움: 걸어서 피할 수 있다', () => {
  const far = P.charge.length;
  const list: [string, number, number][] = [
    ['돌진이 꺾일 때', worst(lane(0, 0, far, 0, P.charge.width / 2 + 0.3), 8), H.charge.turn],
    ['공중에서 바뀐 자리', away(disc(0, 0, P.leapAt.radius), 0, 0), H.leapAt.lock],
    ['고리 모양 둘레 찍기', worst(ringOf(H.slam.outer, H.slam.outer * H.slam.hole), 4.8), P.slam.warn],
    ['땅속 기습 뒤 바깥 고리', worst(ringOf(H.burrow.outer, H.burrow.outer * H.slam.hole), 4.7), H.burrow.next],
    ['졸개가 터질 때', away(disc(0, 0, H.summon.radius), 0, 0), H.summon.delay],
    ['휘어 오는 줄기', away(disc(0, 0, P.rootLine.radius), 0, 0), H.rootLine.warn],
    ['갈고리를 타고 날아올 때', away(disc(0, 0, K.hook.rideRadius), 0, 0), skillOf(hard, 'hook').ride],
    ['바깥이 먼저 터질 때', worst(ringOf(K.doubleSlam.outer, K.doubleSlam.inner), 5), K.doubleSlam.warn],
    ['그다음 안쪽', worst(disc(0, 0, K.doubleSlam.inner), 3), K.doubleSlam.next + K.doubleSlam.early],
    ['관에서 튀어나올 때', away(disc(0, 0, K.wakeCoffins.ambushRadius), 0, 0), skillOf(hard, 'wakeCoffins').ambush],
    ['부푼 물거품이 달려들 때', worst(lane(0, 0, K.bubbles.dartLen, 0, K.bubbles.touch), 5, 0), K.bubbles.dartWarn],
    ['불길이 번질 때', worst(lane(0, 0, 10, 0, skillOf(hard, 'fireDash').spread), 9), K.fireDash.spreadWarn],
    ['왕 둘레가 불탈 때', worst(disc(0, 0, skillOf(hard, 'wingGale').turnWind), 3), 1.0],
    ['등 뒤를 벨 때', worst(cone(0, K.judgment.halfDeg * DEG, K.judgment.radius), 6.7), skillOf(hard, 'judgment').behind],
  ];
  it.each(list)('%s', (_n, t, warn) => expect(warn - t).toBeGreaterThanOrEqual(REACT));

  it('숨결: 세 갈래도, 이어지는 사이도 피할 수 있다', () => {
    const half = H.breath.halfDeg * DEG;
    const R = P.breath.length + 1.1;
    const first = any(...[-2, 0, 2].map((k) => cone(k * half * 2, half, R)));
    const then = any(...[-1, 1].map((k) => cone(k * half * 2, half, R)));
    expect(P.breath.warn - worst(first, 7, 0.9)).toBeGreaterThanOrEqual(REACT);
    expect(H.breath.next - worst(then, 7, 0.9)).toBeGreaterThanOrEqual(REACT);
  });

  it('되돌아온 사방 탄: 사라지는 곳까지 탄 사이로 빠질 수 있다', () => {
    const gap = (2 * Math.PI * (H.ring.near + 0.35)) / P.ring.count;
    expect(gap).toBeGreaterThan(body * 2 + 0.5);
  });

  it('썩은 열매: 먼저 터지는 무리도 나중 무리도 걸어서 피한다. 가만히 서 있으면 맞는다', () => {
    const c = skillOf(hard, 'rotFruit');
    const rng = new SeededRng(5);
    for (let i = 0; i < 40; i++) {
      const spots = fruitSpots(rng, { x: 20, y: 20 }, { x: 17, y: 20 }, () => true);
      const of = (n: number): Hit => (x, y) => spots.some((s) => s.turn === n && Math.hypot(x - s.x, y - s.y) <= c.radius + 0.1 + body);
      const t0 = away(of(0), 20, 20);
      expect(t0).toBeGreaterThan(0);
      expect(c.burst - c.land[1] - t0).toBeGreaterThanOrEqual(REACT);
      for (let k = 0; k < 30; k++) expect(c.every - away(of(1), 20 + randRange(rng, -3, 3), 20 + randRange(rng, -3, 3))).toBeGreaterThanOrEqual(REACT);
    }
  });

  it('옭아매는 덩굴: 한쪽으로만 끊겨도 걸어서 끊을 수 있다', () => {
    const c = skillOf(hard, 'bind');
    for (let d = 1.2; d < 8; d += 0.4) for (const k of [0.75, 1, 1.4]) {
      const a = (c.asideDeg * k - c.openDeg + 4) * DEG;
      const R = snapDist(d, 99);
      expect(c.time - Math.hypot(Math.cos(a) * R - d, Math.sin(a) * R) / (moveSpeed - c.drag), `${d}칸 ${k}`).toBeGreaterThanOrEqual(REACT);
    }
  });

  it('휘어 오는 도끼: 내 자리를 지나고, 비켜설 수 있다', () => {
    const c = skillOf(hard, 'axeBack');
    const rng = new SeededRng(7);
    for (let i = 0; i < 200; i++) {
      const me = { x: randRange(rng, 1.5, 9), y: randRange(rng, -3, 3) };
      const path = bentPath({ x: 0, y: 0 }, me, c.past, c.bend, i % 2 ? 1 : -1);
      const hit = any(...path.slice(1).map((q, k) => lane(path[k].x, path[k].y, q.x, q.y, c.half)));
      expect(Math.min(...path.slice(1).map((q, k) => nearSeg(me, path[k], q)))).toBeLessThan(0.35);
      expect(c.wait - away(hit, me.x, me.y)).toBeGreaterThanOrEqual(REACT);
    }
  });

  it('얼어붙는 땅: 곧장 걸으면 맞고, 보고 나서 멈추거나 꺾으면 안 맞는다', () => {
    const c = skillOf(hard, 'freezeGround');
    const at = c.lead * moveSpeed; // 내가 그대로 걸으면 있을 자리
    expect(Math.abs(at - c.warn * moveSpeed)).toBeLessThan(c.radius);
    expect(at - REACT * moveSpeed).toBeGreaterThan(c.radius + body);
  });

  it('휘어 도는 금: 떨어진 자리에서 비켜선 사람이 금 사이로 갈 수 있다', () => {
    const c = skillOf(hard, 'skyDrop');
    const cracks: Hit[] = [];
    for (let i = 0; i < c.cracks; i++) {
      const at = (k: number) => {
        const a = (i / c.cracks) * Math.PI * 2 + (k - 1) * c.curlDeg * DEG;
        const r = c.radius * 0.7 + k * c.crackStep;
        return { x: Math.cos(a) * r, y: Math.sin(a) * r };
      };
      for (let k = 1; k < c.crackLen; k++) cracks.push(lane(at(k).x, at(k).y, at(k + 1).x, at(k + 1).y, c.crackRadius));
    }
    expect(c.crackWarn - worst(any(...cracks), 7)).toBeGreaterThanOrEqual(REACT - 0.05);
  });

  it('좁혀 오는 바위비: 먼저 떨어진 자리로 옮길 수 있다', () => {
    const c = P.meteorRain;
    const spot = (k: number) => ({ x: Math.cos((k / (c.count - 1)) * Math.PI * 2) * H.meteorRain.around, y: Math.sin((k / (c.count - 1)) * Math.PI * 2) * H.meteorRain.around });
    // 한가운데에서 첫 바위 자리로: 떨어진 뒤 들어가서, 가운데 바위와 옆 바위가 떨어지기 전에
    const first = c.warn;
    const into = (H.meteorRain.around - 0.2) / moveSpeed;
    expect(c.warn + (c.count - 1) * c.step - first).toBeGreaterThan((H.meteorRain.around - c.radius - body) / moveSpeed);
    expect(into).toBeLessThan(c.warn + (c.count - 1) * c.step);
    expect(Math.hypot(spot(0).x - 0, spot(0).y)).toBeGreaterThan(c.radius + body);
  });

  it('되돌아오는 숨결: 어느 쪽이든 끝까지 안 맞고 걸을 수 있다', () => {
    const c = skillOf(hard, 'sweepBreath');
    const half = (c.spanDeg * DEG) / c.wedges / 2;
    const order = [0, 1, 2, 1, 0];
    for (let d = 1.6; d <= 7; d += 0.6) {
      // 살아남을 수 있는 자리들을 차례로 좁혀 간다 (0.25칸 격자)
      let alive = [{ x: d, y: 0 }];
      let t = REACT;
      order.forEach((w, i) => {
        const fire = c.warn + i * c.every;
        const reach = (fire - t) * moveSpeed;
        t = fire;
        const hit = cone((w - 2) * half * 2, half, c.length);
        const next: { x: number; y: number }[] = [];
        for (let x = -3; x <= 9; x += 0.25) for (let y = -7; y <= 7; y += 0.25) {
          if (Math.hypot(x, y) < 1 || hit(x, y)) continue;
          if (alive.some((q) => Math.hypot(q.x - x, q.y - y) <= reach + 0.13)) next.push({ x, y });
        }
        alive = next;
      });
      expect(alive.length, `${d}칸`).toBeGreaterThan(0);
    }
  });
});
