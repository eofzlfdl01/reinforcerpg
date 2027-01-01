// 보스 기술은 이동기가 없어도 걸어서 피할 수 있어야 한다 (유저 결정 2027-01-01: 모바일 게임이니까).
// 서 있는 자리마다 가장 가까운 안전한 곳까지 걷는 시간을 재서, 보고 움직일 시간이 남는지 본다. 새 기술을 만들면 여기에도 넣을 것.

import { describe, expect, it } from 'vitest';
import { BOSS_SKILLS as K } from '../src/data/bossSkills';
import { BOSS_PATTERNS as P } from '../src/data/monsters';
import { PLAYER_BASE } from '../src/data/player';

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
    ['왕의 심판', (x, y) => Math.abs(Math.atan2(y, x)) <= (K.judgment.halfDeg * Math.PI) / 180 && Math.hypot(x, y) <= K.judgment.radius + body, 6.7, K.judgment.warn],
  ];
  it.each(list)('%s', (_name, hit, to, warn) => {
    expect(warn - worst(hit, to)).toBeGreaterThanOrEqual(REACT);
  });

  it('공간 붕괴: 빨려 드는 힘을 이기고 걸어 나갈 수 있다', () => {
    const c = K.collapse;
    expect(c.warn - (c.radius + body) / (moveSpeed - c.pull)).toBeGreaterThanOrEqual(REACT);
  });

  it('쫓아오는 물결과 그림자는 걷는 것보다 느리다', () => {
    for (const v of [K.sink.speed, K.skyDrop.speed]) expect(v).toBeLessThan(moveSpeed);
  });
});
