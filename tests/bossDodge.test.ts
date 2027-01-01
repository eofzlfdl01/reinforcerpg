// 보스 기술은 이동기가 없어도 걸어서 피할 수 있어야 한다 (유저 결정 2027-01-01: 모바일 게임이니까).
// 서 있는 자리마다 가장 가까운 안전한 곳까지 걷는 시간을 재서, 보고 움직일 시간이 남는지 본다. 새 기술을 만들면 여기에도 넣을 것.

import { describe, expect, it } from 'vitest';
import { BOSS_NORMALS, BOSS_SKILLS as K } from '../src/data/bossSkills';
import { BOSS_PATTERNS as P, MONSTERS } from '../src/data/monsters';
import { PLAYER_BASE } from '../src/data/player';
import { cellOf, edictOrder, fruitSpots, gapAngle, gatePair, gazeBeats, guardSpot, inTriangle, lightPath, mirrorPath, mirrorSpots, nearSeg, netLines, onRay, scatterSpots, shardSpots, sinkCells, snapDist, soulSpot, trianglePoints, ventSpots } from '../src/core/bossKit';
import { randRange, SeededRng } from '../src/core/rng';

const { moveSpeed, radius: body } = PLAYER_BASE;
/** 보고 나서 움직이기까지 (초). 약속은 0.5초쯤 (줄기 솟기가 0.45초로 가장 빠듯함) */
const REACT = 0.44;
/** 보스 몸이 막고 있는 넓이 */
const BOSS_BODY = 1;

type Hit = (x: number, y: number) => boolean;
const circles = (cs: { x: number; r: number; y?: number }[]): Hit => (x, y) => cs.some((c) => Math.hypot(x - c.x, y - (c.y ?? 0)) <= c.r + body);
const lane = (len: number, half: number): Hit => (x, y) => Math.hypot(x - Math.max(0, Math.min(len, x)), y) <= half + body;

/** 보스(0,0)에서 오른쪽으로 d칸 떨어져 서 있을 때, 걸어서 벗어나는 데 걸리는 시간 */
function walk(hit: Hit, d: number): number {
  if (!hit(d, 0)) return 0;
  for (let r = 0.05; r < 10; r += 0.05) for (let a = 0; a < 72; a++) {
    const x = d + Math.cos((a * Math.PI) / 36) * r;
    const y = Math.sin((a * Math.PI) / 36) * r;
    if (Math.hypot(x, y) > BOSS_BODY && !hit(x, y)) return r / moveSpeed;
  }
  return Infinity;
}
const worst = (hit: Hit, to: number): number => {
  let t = 0;
  for (let d = BOSS_BODY + 0.2; d <= to; d += 0.25) t = Math.max(t, walk(hit, d));
  return t;
};

const breath: Hit = (() => {
  const c = P.breath;
  const out: { x: number; y: number; r: number }[] = [];
  for (let k = 0; k < 3; k++) {
    const a = ((-c.spreadDeg / 2 + (c.spreadDeg * k) / 2) * Math.PI) / 180;
    for (let d = 1.2; d <= c.length; d += 1.2) out.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: 0.55 + d * 0.12 });
  }
  return circles(out);
})();

describe('보스 기술은 걸어서 피할 수 있다', () => {
  // [이름, 맞는 자리, 어디까지 서 볼지, 예고 시간]
  const list: [string, Hit, number, number][] = [
    ['둘레 찍기', circles([{ x: 0, r: P.slam.radius }]), 3, P.slam.warn],
    ['도약', circles([{ x: 3, r: P.leapAt.radius }]), 3.2, P.leapAt.warn],
    ['땅속 기습', circles([{ x: 3, r: P.burrow.radius }]), 3.2, P.burrow.warn],
    ['돌진', lane(P.charge.length, P.charge.width / 2 + 0.3), 9, P.charge.warn],
    ['끌어당기기', lane(P.pull.length, P.pull.width / 2 + 0.3), 8, P.pull.warn],
    ['줄기 솟기', circles([...Array(P.rootLine.count)].map((_, k) => ({ x: 1.5 + k * P.rootLine.spacing, r: P.rootLine.radius }))), 4, P.rootLine.warn],
    ['숨결', breath, 7, P.breath.warn],
    ['갈고리 사슬', lane(K.hook.length, K.hook.width / 2), 8, K.hook.warn],
    ['세 번 찍기', circles([{ x: K.tripleChop.reach, r: K.tripleChop.radius }]), 3, K.tripleChop.warn],
    ['가라앉기', circles([{ x: 3, r: K.sink.radius }]), 3.2, K.sink.lock],
    ['하늘에서 내리꽂기', circles([{ x: 3, r: K.skyDrop.radius }]), 3.2, K.skyDrop.lock],
    ['내리꽂은 뒤 갈라지는 땅', circles([{ x: 3, r: K.skyDrop.crackRadius }]), 3.2, K.skyDrop.crackWarn],
    ['두 겹 내려찍기 (안쪽)', circles([{ x: 0, r: K.doubleSlam.inner }]), 3, K.doubleSlam.warn],
    // 안쪽이 터진 뒤 바깥에 있다가 다시 들어오거나 더 나가기
    ['두 겹 내려찍기 (바깥)', (x, y) => Math.hypot(x, y) > K.doubleSlam.inner && Math.hypot(x, y) <= K.doubleSlam.outer + body, 5.2, K.doubleSlam.next],
    ['어둠 사냥', circles([{ x: 3 + K.darkHunt.shift, r: K.darkHunt.radius }]), 3.2, K.darkHunt.lock],
    ['끓는 솥이 뱉은 독', circles([{ x: 3, r: K.boilPot.radius }, { x: 3 - K.boilPot.spread * 0.7, y: K.boilPot.spread * 0.7, r: K.boilPot.radius }, { x: 3 - K.boilPot.spread * 0.7, y: -K.boilPot.spread * 0.7, r: K.boilPot.radius }]), 3.2, K.boilPot.warn],
    ['따라오는 독물', circles([{ x: 3, r: K.creepPool.radius }]), 3.2, K.creepPool.warn],
    ['배 부풀리기', circles([{ x: 0, r: K.swell.radius }]), 3.6, K.swell.time],
    ['역병 안개가 퍼질 때', circles([{ x: 0, r: K.plagueFog.radius }]), 2.6, K.plagueFog.cast],
    ['잇단 도약', circles([{ x: 3, r: K.tripleLeap.radius }]), 3.2, K.tripleLeap.warn],
    ['잇단 도약 (마지막)', circles([{ x: 3, r: K.tripleLeap.lastRadius }]), 3.2, K.tripleLeap.lastWarn],
    ['도끼가 날아갈 때', lane(K.axeBack.length, K.axeBack.half), 8, K.axeBack.warn],
    ['도끼가 돌아올 때', lane(K.axeBack.length, K.axeBack.half), 8, K.axeBack.wait],
    ['모래공이 굴러 나올 때', lane(7, K.sandBall.radius), 6, K.sandBall.warn],
    ['회오리가 일 때', circles([{ x: 3, r: K.dustDevils.radius }]), 3.2, K.dustDevils.warn],
    ['불타는 돌진', lane(K.fireDash.length, K.fireDash.half), 9, K.fireDash.warn],
    ['불타는 돌진 (돌아올 때)', lane(K.fireDash.length, K.fireDash.half), 9, K.fireDash.warn2],
    ['왕의 심판', (x, y) => Math.abs(Math.atan2(y, x)) <= (K.judgment.halfDeg * Math.PI) / 180 && Math.hypot(x, y) <= K.judgment.radius + body, 6.7, K.judgment.warn],
  ];
  it.each(list)('%s', (_name, hit, to, warn) => {
    expect(warn - worst(hit, to)).toBeGreaterThanOrEqual(REACT);
  });

  it('공간 붕괴: 빨려 드는 힘을 이기고 걸어 나갈 수 있다', () => {
    const c = K.collapse;
    expect(c.warn - (c.radius + body) / (moveSpeed - c.pull)).toBeGreaterThanOrEqual(REACT);
  });

  it('썩은 열매: 어디에 서 있어도 마지막 열매가 떨어진 뒤 열매 사이로 갈 수 있다', () => {
    const c = K.rotFruit;
    const rng = new SeededRng(5);
    for (let i = 0; i < 40; i++) {
      const spots = fruitSpots(rng, { x: 20, y: 20 }, { x: 17, y: 20 }, () => true);
      expect(spots.length).toBeGreaterThan(5);
      // 발밑 가까이에 하나는 떨어진다 (가만히 있으면 맞는 기술)
      expect(Math.min(...spots.map((s) => Math.hypot(s.x - 20, s.y - 20)))).toBeLessThan(1);
      const hit = circles(spots.map((s) => ({ x: s.x - 17, y: s.y - 20, r: c.radius + 0.2 }))); // 0.2칸 여유 있게 설 자리
      expect(c.burst - c.land[1] - walk(hit, 3)).toBeGreaterThanOrEqual(REACT);
    }
  });

  it('옭아매는 덩굴: 보스 코앞에서 묶여도 걸어서 끊을 수 있다', () => {
    const c = K.bind;
    for (let d = 1.2; d < 8; d += 0.4) expect(c.time - (snapDist(d, 99) - d) / (moveSpeed - c.drag), `${d}칸`).toBeGreaterThanOrEqual(REACT);
    // 구석에 몰리면 갈 수 있는 데까지만
    expect(snapDist(2, 4)).toBeLessThan(4);
  });

  it('뿌리 파도: 첫 번째도 두 번째도 빈틈까지 걸어갈 수 있다', () => {
    const c = K.rootWave;
    const rng = new SeededRng(8);
    for (let i = 0; i < 60; i++) {
      const a = gapAngle(rng, 0, () => true);
      const hit: Hit = (x, y) => Math.hypot(x, y) <= c.radius + body && Math.abs(Math.atan2(Math.sin(Math.atan2(y, x) - a), Math.cos(Math.atan2(y, x) - a))) > (c.gapDeg * Math.PI) / 180 - 0.1;
      for (let d = 1.3; d <= c.radius; d += 0.4) expect(c.warn + Math.max(0, d - 1.8) / c.speed - walk(hit, d), `${d.toFixed(1)}칸`).toBeGreaterThanOrEqual(REACT);
    }
  });

  it('배가 터진 뒤: 흩어지는 독 덩이 사이로 비켜설 수 있다', () => {
    const c = K.swell;
    const rng = new SeededRng(3);
    for (let i = 0; i < 40; i++) for (const d of [1.2, 3, 4.2, 5.5, 7]) {
      const spots = scatterSpots(rng, { x: 20, y: 20 }, { x: 20 + d, y: 20 }, () => true);
      expect(spots.length).toBeGreaterThan(3);
      const hit = circles(spots.map((s) => ({ x: s.x - 20, y: s.y - 20, r: c.blobRadius })));
      expect(c.blobWarn - walk(hit, d), `${d}칸`).toBeGreaterThanOrEqual(REACT);
    }
  });

  it('독 분수: 솟는 무리에서 쉬는 무리 쪽으로 번번이 걸어갈 수 있다', () => {
    const c = K.venomSprings;
    const rng = new SeededRng(4);
    for (let i = 0; i < 30; i++) {
      const spots = ventSpots(rng, { x: 20, y: 20 }, { x: 12, y: 20 }, () => true);
      expect(Math.min(...spots.filter((s) => s.turn === 0).map((s) => Math.hypot(s.x - 20, s.y - 20)))).toBeLessThan(0.6);
      for (const turn of [0, 1]) {
        const hit = circles(spots.filter((s) => s.turn === turn).map((s) => ({ x: s.x - 20, y: s.y - 20, r: c.radius })));
        for (let d = 0; d <= 5; d += 0.5) {
          // 어디에 서 있든 (여기서는 벗어날 자리를 보스 몸이 막지 않음)
          let t = hit(d, 0) ? Infinity : 0;
          for (let r = 0.05; r < 4 && t === Infinity; r += 0.05) for (let a = 0; a < 48; a++) if (!hit(d + Math.cos((a * Math.PI) / 24) * r, Math.sin((a * Math.PI) / 24) * r)) { t = r / moveSpeed; break; }
          expect(c.warn - t, `${turn}무리 ${d}칸`).toBeGreaterThanOrEqual(REACT);
        }
      }
      expect(c.every).toBeGreaterThanOrEqual(c.warn); // 앞 무리가 터진 뒤에 다음 무리가 비친다
    }
  });

  it('꺼지는 바닥: 어느 칸 어디에 서 있어도 다음에 안 꺼지는 칸까지 걸어갈 수 있다', () => {
    const c = K.sinkFloor;
    const o = { x: 20, y: 20 };
    // 앞 박자가 꺼진 뒤 다시 차오를 때까지 걸을 수 없는 건 아니지만, 구멍이 메워진 뒤에 다음 칸이 꺼진다
    expect(c.every).toBeGreaterThanOrEqual(c.fallSec + c.fill + 0.3);
    expect(c.every).toBeGreaterThanOrEqual(c.warn);
    for (let x = -c.half; x <= c.half; x += 0.2) for (let y = -c.half; y <= c.half; y += 0.2) {
      let t = Infinity;
      for (let r = 0; r < 4 && t === Infinity; r += 0.05) for (let a = 0; a < 48; a++) {
        if (!cellOf(o, 20 + x + Math.cos((a * Math.PI) / 24) * r, 20 + y + Math.sin((a * Math.PI) / 24) * r, c.edge).includes(0)) { t = r / moveSpeed; break; }
      }
      expect(c.warn - t).toBeGreaterThanOrEqual(REACT);
    }
    // 그려지는 칸 = 꺼지는 칸
    for (const odd of [0, 1]) for (const q of sinkCells(o, { x: 23, y: 21 }, odd, () => true)) expect(cellOf(o, q.x, q.y, c.edge)).toEqual([odd]);
  });

  it('흩어진 대검: 걸어서 다섯 조각을 다 밟을 수 있고, 셋을 밟았으면 군주 코앞에서도 걸어 나갈 수 있다', () => {
    const c = K.swordShards;
    const rng = new SeededRng(12);
    for (let i = 0; i < 60; i++) for (const d of [1.3, 3, 6]) {
      const at = { x: 20 + d, y: 20 };
      const left = shardSpots(rng, { x: 20, y: 20 }, at, () => true);
      expect(left.length).toBe(c.count);
      // 늘 가장 가까운 조각부터 밟으며 돈다
      let q = at;
      let far = 0;
      while (left.length) {
        left.sort((a, b) => Math.hypot(a.x - q.x, a.y - q.y) - Math.hypot(b.x - q.x, b.y - q.y));
        const n = left.shift()!;
        far += Math.max(0, Math.hypot(n.x - q.x, n.y - q.y) - c.step);
        q = n;
      }
      expect(c.time - far / moveSpeed).toBeGreaterThanOrEqual(REACT);
    }
    for (const live of [0, 1, 2]) expect(c.warn - worst(circles([{ x: 0, r: c.base + c.per * live }]), 6), `${live}조각`).toBeGreaterThanOrEqual(REACT);
    // 하나도 안 밟아도, 테가 보이는 동안 밖으로 걸어 나갈 시간은 넉넉하다
    expect(c.time + c.warn - worst(circles([{ x: 0, r: c.base + c.per * c.count }]), 9)).toBeGreaterThan(3);
    // 한쪽이 막혀도 설 수 있는 데만
    for (let i = 0; i < 20; i++) for (const q of shardSpots(rng, { x: 20, y: 20 }, { x: 22, y: 20 }, (x) => x > 19)) expect(q.x).toBeGreaterThan(19);
  });

  it('마지막 별빛: 빛은 걸음보다 훨씬 느리고, 설 수 있는 데로만 떠다닌다', () => {
    const c = K.lastLight;
    const rng = new SeededRng(13);
    const ok = (x: number, y: number): boolean => x > 0 && y > 0 && x < 16 && y < 16 && Math.hypot(x - 8, y - 8) > 2;
    expect(c.speed).toBeLessThan(moveSpeed * 0.6);
    for (let i = 0; i < 60; i++) {
      const path = lightPath(rng, { x: 4, y: 4 }, ok);
      expect(path[0]).toEqual({ x: 4, y: 4 });
      expect(path.length * c.beat).toBeGreaterThanOrEqual(c.sec);
      let go = 0;
      path.forEach((q, k) => {
        expect(ok(q.x, q.y)).toBe(true);
        if (!k) return;
        const d = Math.hypot(q.x - path[k - 1].x, q.y - path[k - 1].y);
        expect(d / c.beat).toBeLessThanOrEqual(c.speed + 0.01);
        go += d;
      });
      expect(go).toBeGreaterThan(c.speed * c.sec * 0.5); // 제자리에 서 있지 않는다
    }
  });

  it('파수꾼의 눈: 보고 나서 멈출 시간이 넉넉하고, 눈을 뜨기 전에 군주의 공격이 끝나 있다', () => {
    const c = K.watcherEyes;
    const rng = new SeededRng(9);
    for (let i = 0; i < 40; i++) {
      const beats = gazeBeats(rng);
      expect(beats.length).toBe(c.looks);
      let last = c.cast + c.rise;
      for (const b of beats) {
        // 눈을 감은 동안은 마음껏 싸운다
        expect(b.warn - last).toBeGreaterThanOrEqual(1);
        expect(b.open - b.warn).toBeCloseTo(c.warn);
        last = b.shut;
      }
    }
    expect(c.warn + c.grace).toBeGreaterThanOrEqual(REACT * 3);
    // 눈이 뜨이기 시작하면 군주는 새로 때리지 않는다: 이미 시작한 공격은 눈이 다 뜨이기 전에 떨어져서, 그때까지는 걸어서 피해도 된다
    for (const n of BOSS_NORMALS.tombLord) expect(n.windup).toBeLessThan(c.warn - 0.3);
    // 멈추려다 한 걸음 미끄러진 것은 봐준다
    expect(c.slack / moveSpeed).toBeGreaterThan(0.07);
  });

  it('파수꾼의 눈: 석상은 보스와 안 겹치고 나를 가리지 않는 옆 위쪽에 솟는다. 벽이 있으면 비켜 솟는다', () => {
    const c = K.watcherEyes;
    const at = { x: 20, y: 20 };
    for (let a = 0; a < 24; a++) for (const d of [1.5, 3, 5]) {
      const boss = { x: 20 + Math.cos((a * Math.PI) / 12) * d, y: 20 + Math.sin((a * Math.PI) / 12) * d };
      const q = guardSpot(at, boss, () => true)!;
      expect(Math.abs(q.x - q.y - boss.x + boss.y), `${a * 15}도 ${d}칸`).toBeGreaterThanOrEqual(c.cover - 0.1);
      expect(q.x + q.y).toBeLessThan(40.5); // 내 앞을 막지 않고
      expect(q.x + q.y).toBeGreaterThan(34); // 얼굴이 화면 위로 안 잘린다
    }
    for (const boss of [{ x: 17, y: 17 }, { x: 22, y: 18 }, { x: 18, y: 22 }]) for (const ok of [(x: number) => x > 19, (_x: number, y: number) => y > 19, (x: number, y: number) => x + y > 40]) {
      const q = guardSpot(at, boss, ok)!;
      expect(ok(q.x, q.y)).toBe(true);
    }
    expect(guardSpot(at, at, () => false)).toBeNull();
  });

  it('붕대 그물: 두 그물 모두 줄 사이로 걸어갈 수 있다', () => {
    const c = K.bandageNet;
    const rng = new SeededRng(6);
    for (let i = 0; i < 20; i++) {
      const base = rng.next() * Math.PI;
      for (const [k, warn] of [[0, c.warn], [1, c.warn2]]) {
        const lines = netLines({ x: 20, y: 20 }, base, k, () => true);
        expect(lines.length).toBe((c.side * 2 + 1) * 2);
        const hit: Hit = (x, y) => lines.some((l) => {
          const len = Math.hypot(l.x1 - l.x0, l.y1 - l.y0);
          const u = Math.max(0, Math.min(len, ((x + 20 - l.x0) * (l.x1 - l.x0) + (y + 20 - l.y0) * (l.y1 - l.y0)) / len));
          return Math.hypot(x + 20 - l.x0 - ((l.x1 - l.x0) * u) / len, y + 20 - l.y0 - ((l.y1 - l.y0) * u) / len) <= c.half + body;
        });
        if (!k) expect(hit(0, 0)).toBe(true); // 가만히 있으면 맞는다
        for (let x = -3; x <= 3; x += 0.5) for (let y = -3; y <= 3; y += 0.5) {
          let t = Infinity;
          for (let r = 0; r < 4 && t === Infinity; r += 0.05) for (let a = 0; a < 48; a++) if (!hit(x + Math.cos((a * Math.PI) / 24) * r, y + Math.sin((a * Math.PI) / 24) * r)) { t = r / moveSpeed; break; }
          // 첫 그물에 걸려 잠깐 묶였어도 두 번째는 피할 수 있다
          expect(warn - t - (k ? Math.max(0, c.hold - (c.every - c.warn2)) : 0)).toBeGreaterThanOrEqual(REACT);
        }
      }
    }
  });

  /** (x, y)에서 안 맞는 곳까지 걷는 시간 (보스 몸이 막는 것은 안 봄) */
  const away = (hit: Hit, x: number, y: number): number => {
    for (let r = 0; r < 7; r += 0.05) for (let a = 0; a < 48; a++) if (!hit(x + Math.cos((a * Math.PI) / 24) * r, y + Math.sin((a * Math.PI) / 24) * r)) return r / moveSpeed;
    return Infinity;
  };

  it('쓸어 가는 숨결: 숨결이 지나간 쪽으로 걸어서 넘어갈 수 있다', () => {
    const c = K.sweepBreath;
    const half = ((c.spanDeg / c.wedges / 2) * Math.PI) / 180;
    const wedge = (k: number): Hit => (x, y) => {
      const d = Math.hypot(x, y);
      const a = Math.atan2(y, x) - (k - (c.wedges - 1) / 2) * half * 2;
      return d <= c.length + body && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * d <= half * d + body;
    };
    // 가운데 조각에서 시작: 앞 조각과의 금까지 미리 가 있다가, 앞 조각이 언 뒤 금을 넘는다
    for (let d = 1.3; d <= c.length; d += 0.3) {
      const k = (c.wedges - 1) / 2;
      expect(wedge(k)(d, 0)).toBe(true);
      const edge = Math.sin(half) * d + 0.01;
      expect(c.warn + (k - 1) * c.every - (edge - body) / moveSpeed, `${d}칸: 금까지`).toBeGreaterThanOrEqual(REACT);
      expect(c.every - (body * 2 + 0.05) / moveSpeed, '금을 넘기').toBeGreaterThan(0.15);
    }
  });

  it('얼음 거울: 창이 지나는 선 밖으로 비켜설 수 있다', () => {
    const c = K.iceMirror;
    const rng = new SeededRng(9);
    for (let i = 0; i < 60; i++) for (const n of [0, 1]) {
      const me = { x: 20, y: 20 };
      const q = { x: 20 - randRange(rng, 1.5, 7), y: 20 };
      const spots = mirrorSpots(rng, me, q, () => true);
      expect(spots.length).toBeGreaterThanOrEqual(2);
      const back = [...spots].reverse(); // 두 번째 창은 마지막 거울에서 나온다
      const path = mirrorPath(n ? back[0] : q, n ? back.slice(1) : spots, me, c.over, () => true);
      const hit: Hit = (x, y) => path.some((l) => {
        const len = Math.hypot(l.x1 - l.x0, l.y1 - l.y0);
        const u = Math.max(0, Math.min(len, ((x - l.x0) * (l.x1 - l.x0) + (y - l.y0) * (l.y1 - l.y0)) / len));
        return Math.hypot(x - l.x0 - ((l.x1 - l.x0) * u) / len, y - l.y0 - ((l.y1 - l.y0) * u) / len) <= c.half + body;
      });
      expect(hit(me.x, me.y)).toBe(true); // 가만히 있으면 맞는다
      expect((n ? c.next : c.warn) - away(hit, me.x, me.y)).toBeGreaterThanOrEqual(REACT);
    }
  });

  it('서리 눈꽃: 빛 사이에 설 자리가 있고, 추위에 느려져도 같이 돌 수 있다', () => {
    const c = K.frostStar;
    for (let d = 1.2; d < c.length; d += 0.3) {
      const a = Math.PI / c.rays;
      for (let i = 0; i < c.rays; i++) expect(onRay(Math.cos(a) * d, Math.sin(a) * d, (i / c.rays) * Math.PI * 2, 0), `${d}칸`).toBe(false);
      expect(onRay(d, 0, 0, 0)).toBe(true);
      expect(c.spin * d).toBeLessThan(moveSpeed * 0.75 * 1.05); // 얼음 공격에 맞으면 25% 느려진다
    }
  });

  it('얼음 바위: 떨어지는 바위도, 이어지는 돌진도 비켜설 수 있다', () => {
    const c = K.iceBoulder;
    expect(c.every - (c.radius + body) / moveSpeed).toBeGreaterThanOrEqual(REACT);
    expect(c.chargeWarn - worst(lane(c.length, c.half), 9)).toBeGreaterThanOrEqual(REACT);
  });

  it('서리 질주: 고리가 닫히기 전에도, 닫힌 뒤 터지기 전에도 걸어서 나갈 수 있다', () => {
    const c = K.frostDash;
    const out = (c.radius + 0.6) / moveSpeed;
    expect(c.cast + c.run * 0.75 - out).toBeGreaterThanOrEqual(1);
    expect(c.burst - out).toBeGreaterThanOrEqual(REACT);
  });

  it('심장 박동: 한 박동에 한 걸음씩 물러날 수 있다', () => {
    const c = K.heartBeat;
    c.radii.forEach((r, i) => {
      const from = i ? c.radii[i - 1] + body : BOSS_BODY + 0.2;
      expect((i ? c.every : c.warn) - (r + body - from) / moveSpeed).toBeGreaterThanOrEqual(REACT);
    });
  });

  it('불타는 돌진: 돌아오는 길을 비키려고 먼저 탄 길을 다시 밟지 않아도 된다', () => {
    const c = K.fireDash;
    // 첫 길 옆으로 비켜선 사람(길에서 half + 몸)은 반대쪽으로 더 가면 된다: 두 길이 겹쳐도 바깥은 비어 있다
    expect(c.gap + c.warn2 - (c.half + body) / moveSpeed).toBeGreaterThanOrEqual(REACT);
    expect(c.burn).toBeLessThan(6); // 길이 오래 남아 설 자리가 없어지지 않게
  });

  it('타락한 날갯짓: 바람이 가장 셀 때도 거슬러 걸어 나아갈 수 있고, 불벽까지 밀리기 전에 움직일 시간이 있다', () => {
    const c = K.wingGale;
    expect(moveSpeed - c.push).toBeGreaterThan(1);
    expect((c.behind - c.thick - body) / c.push).toBeGreaterThanOrEqual(REACT);
  });

  it('처형의 순서: 빛난 차례를 안 외워도 예고를 보고 옆 칸으로 갈 수 있고, 외우면 넉넉하다', () => {
    const c = K.executionOrder;
    const n = c.marks;
    const half = Math.PI / n;
    const wedge = (i: number): Hit => (x, y) => {
      const d = Math.hypot(x, y);
      const a = Math.atan2(y, x) - (i / n) * Math.PI * 2;
      return d < c.radius + body && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * d <= half * d + body;
    };
    for (let d = 0.4; d < c.radius - 1.4; d += 0.2) expect(c.warn - away(wedge(0), d, 0), `${d.toFixed(1)}칸`).toBeGreaterThanOrEqual(REACT - 0.15);
    for (let d = 0.4; d < c.radius; d += 0.2) expect(c.warn + c.pause - away(wedge(0), d, 0)).toBeGreaterThanOrEqual(REACT);
    const rng = new SeededRng(4);
    for (let i = 0; i < 20; i++) expect([...edictOrder(rng)].sort()).toEqual([...Array(n).keys()]);
  });

  it('마주 선 지옥문: 두 문 사이에서 걸어서 비킬 수 있고, 문은 나를 사이에 둔다', () => {
    const c = K.hellGates;
    const rng = new SeededRng(6);
    for (let i = 0; i < 40; i++) {
      const me = { x: 20, y: 20 };
      const [A, B] = gatePair(me, randRange(rng, 0, 6), () => true);
      const hit: Hit = (x, y) => nearSeg({ x, y }, A, B) < c.half + body;
      expect(hit(20, 20)).toBe(true);
      expect(c.warn - away(hit, 20, 20)).toBeGreaterThanOrEqual(REACT);
    }
    expect(c.every).toBeGreaterThanOrEqual(c.stream + 0.5); // 첫 불길이 그치고 나서 둘째를 피한다
  });

  it('불의 삼각형: 어디에 서 있어도 안쪽이 타기 전에 걸어 나갈 수 있다', () => {
    const c = K.fireTriangle;
    const rng = new SeededRng(7);
    for (let i = 0; i < 20; i++) {
      const v = trianglePoints(rng, { x: 20, y: 20 }, () => true);
      const hit: Hit = (x, y) => inTriangle({ x, y }, v, body + 0.4);
      expect(hit(20, 20)).toBe(true);
      expect(inTriangle({ x: 20 + c.radius, y: 20 + c.radius }, v, 0)).toBe(false);
      expect(c.air + c.link - away(hit, 20, 20)).toBeGreaterThanOrEqual(REACT); // 첫 줄이 이어지기 전에도
      expect(c.burst - away(hit, 20, 20)).toBeGreaterThanOrEqual(REACT); // 다 이어진 뒤에도 (불을 한 번 밟고)
    }
  });

  it('영혼 뽑기: 공격이 약해도 걸어가서 그림자를 붙잡을 수 있다', () => {
    const c = K.soulPull;
    for (let d = 1.2; d < 11; d += 0.5) {
      const q = soulSpot({ x: 20, y: 20 }, { x: 20 + d, y: 20 }, () => true);
      const left = Math.hypot(q.x - 20 - d, q.y - 20) - c.grab;
      expect(left, `${d}칸`).toBeGreaterThan(1);
      const v = left / c.walk;
      expect(c.walk - (c.out - c.touch) / (moveSpeed - v)).toBeGreaterThanOrEqual(1.5);
    }
  });

  it('되돌아가는 저주: 여왕이 솟은 뒤 터지기 전에 곁까지 걸어갈 수 있다', () => {
    const c = K.returnCurse;
    const left = c.burst - c.cast - c.down - c.up;
    expect(left - (c.away - c.radius) / moveSpeed).toBeGreaterThanOrEqual(1);
  });

  it('쫓아오는 것들은 걷는 것보다 느리다', () => {
    const fog = MONSTERS.plagueLord.moveSpeed * P.enrage.speedMul; // 안개를 두른 역병 군주 (격노해도)
    // 모래공은 걷는 것보다 빠르지만, 비켜설 만큼 멀리서부터 곧게 온다
    expect((K.sandBall.straight - K.sandBall.radius) / K.sandBall.speed).toBeGreaterThan((K.sandBall.radius + body) / moveSpeed);
    for (const v of [K.sink.speed, K.skyDrop.speed, K.creepPool.speed, K.bubbles.speed, K.dustDevils.speed, fog]) expect(v).toBeLessThan(moveSpeed * 0.95);
  });
});
