// 보스 기술은 이동기가 없어도 걸어서 피할 수 있어야 한다 (유저 결정 2027-01-01: 모바일 게임이니까).
// 서 있는 자리마다 가장 가까운 안전한 곳까지 걷는 시간을 재서, 보고 움직일 시간이 남는지 본다. 새 기술을 만들면 여기에도 넣을 것.

import { describe, expect, it } from 'vitest';
import { BOSS_SKILLS as K } from '../src/data/bossSkills';
import { BOSS_PATTERNS as P, MONSTERS } from '../src/data/monsters';
import { PLAYER_BASE } from '../src/data/player';
import { fruitSpots, gapAngle, scatterSpots, snapDist, ventSpots } from '../src/core/bossKit';
import { SeededRng } from '../src/core/rng';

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

  it('되돌아가는 저주: 여왕이 솟은 뒤 터지기 전에 곁까지 걸어갈 수 있다', () => {
    const c = K.returnCurse;
    const left = c.burst - c.cast - c.down - c.up;
    expect(left - (c.away - c.radius) / moveSpeed).toBeGreaterThanOrEqual(1);
  });

  it('쫓아오는 것들은 걷는 것보다 느리다', () => {
    const fog = MONSTERS.plagueLord.moveSpeed * P.enrage.speedMul; // 안개를 두른 역병 군주 (격노해도)
    for (const v of [K.sink.speed, K.skyDrop.speed, K.creepPool.speed, K.bubbles.speed, fog]) expect(v).toBeLessThan(moveSpeed * 0.95);
  });
});
