// 보스의 일반 공격과 특별 기술 수치 (유저: 탄막 피하기처럼 미사일만 날리지 말고, 보스마다 특별한 기술과 일반 공격을).
// 규칙: 큰 공격 앞에는 몸짓과 바닥 표시, 끝나면 지쳐서 틈(tired)이 생긴다. 움직임은 scenes/bossSkills.ts.
// 피해 배수는 보스 피해(BOSS_TUNING)에 곱한다. 시간 = 초, 거리 = 칸.

import type { BossAnim } from './bossArt';
import type { MonsterId } from './monsters';

export interface BossNormal {
  anim: BossAnim;
  /** 때리기까지 (초) */
  windup: number;
  /** 때린 뒤 굳는 시간 */
  recover: number;
  /** arc 앞쪽 부채꼴 · line 앞으로 곧게 · spot 앞쪽 한 자리 · around 둘레 */
  shape: 'arc' | 'line' | 'spot' | 'around';
  /** 닿는 거리 (칸) */
  range: number;
  /** arc = 벌어진 각도, line = 폭, spot = 반지름 */
  size?: number;
  damageMul: number;
  /** 맞으면 느려짐 % */
  chill?: number;
  fx?: 'blood' | 'poison' | 'fire' | 'cold' | 'sand' | 'rift' | 'wood';
}

/** 보스마다 두 가지 일반 공격 (거리에 맞는 것 중에서 번갈아) */
export const BOSS_NORMALS: Record<MonsterId, BossNormal[]> = {
  forestHorror: [
    { anim: 'a1', windup: 0.7, recover: 0.45, shape: 'arc', range: 3.2, size: 140, damageMul: 0.9, fx: 'wood' }, // 가지 팔로 후려치기
    { anim: 'a2', windup: 0.8, recover: 0.5, shape: 'line', range: 5.0, size: 1.2, damageMul: 1.15, fx: 'wood' }, // 두 팔로 내려찍으면 앞으로 뿌리가 줄지어 솟음
  ],
  butcher: [
    { anim: 'a1', windup: 0.7, recover: 0.45, shape: 'spot', range: 2.3, size: 1.1, damageMul: 1.15, fx: 'blood' }, // 식칼로 내려찍기
    { anim: 'a2', windup: 0.55, recover: 0.4, shape: 'arc', range: 2.5, size: 150, damageMul: 0.9, fx: 'blood' }, // 크게 휘두르기
  ],
  swampQueen: [
    { anim: 'a1', windup: 0.55, recover: 0.35, shape: 'arc', range: 2.3, size: 130, damageMul: 0.9, fx: 'poison' }, // 손톱으로 할퀴기
    { anim: 'a2', windup: 0.75, recover: 0.4, shape: 'line', range: 4.6, size: 1.1, damageMul: 1.0, fx: 'poison' }, // 땅을 짚어 앞으로 손들이 솟음
  ],
  tombLord: [
    { anim: 'a1', windup: 0.6, recover: 0.4, shape: 'arc', range: 2.8, size: 190, damageMul: 0.9, fx: 'sand' }, // 큰 도끼로 돌려 베기
    { anim: 'a2', windup: 0.8, recover: 0.5, shape: 'spot', range: 2.6, size: 1.5, damageMul: 1.2, fx: 'sand' }, // 내려찍기
  ],
  frostQueen: [
    { anim: 'a1', windup: 0.55, recover: 0.35, shape: 'line', range: 3.8, size: 1.0, damageMul: 0.95, chill: 25, fx: 'cold' }, // 지팡이 찌르기
    { anim: 'a2', windup: 0.75, recover: 0.45, shape: 'around', range: 2.3, damageMul: 0.9, chill: 35, fx: 'cold' }, // 지팡이를 휘둘러 둘레를 얼림
  ],
  fallenKing: [
    { anim: 'a1', windup: 0.65, recover: 0.4, shape: 'arc', range: 3.6, size: 160, damageMul: 0.95, fx: 'fire' }, // 장검으로 넓게 베기
    { anim: 'a2', windup: 0.7, recover: 0.45, shape: 'line', range: 5.0, size: 1.1, damageMul: 1.1, fx: 'fire' }, // 장검 찌르기
  ],
  riftLord: [
    { anim: 'a1', windup: 0.5, recover: 0.35, shape: 'line', range: 3.4, size: 1.1, damageMul: 0.9, fx: 'rift' }, // 긴 팔로 꿰뚫기
    { anim: 'a2', windup: 0.6, recover: 0.4, shape: 'arc', range: 2.7, size: 150, damageMul: 0.95, fx: 'rift' }, // 두 손으로 찢기
  ],
};

/**
 * 끌어당기기 때 뻗어 나가는 것 (두꺼비 = 혀, 그 밖 = 낡은 붕대). 하얀 번개 줄이던 것을 바꿈.
 * from = 나오는 자리 (발에서 앞으로·위로, 픽셀), w = 굵기 (뿌리 → 끝), tip = 끝의 뭉툭한 혹, strip = 납작한 천(뒤집히며 꼬이고 감긴 자국), out·back = 뻗고 끌어오는 시간 (초)
 */
export const LASH = {
  out: 0.07,
  back: 0.26,
  tongue: { from: { x: 32, y: 12 }, w: [9, 5], tip: 5.5, edge: 0x1c0c10, body: 0x5c2a31, shine: 0x8a4a52, wave: 5, strip: false },
  wrap: { from: { x: 48, y: 52 }, w: [6, 7], tip: 0, edge: 0x14100a, body: 0x5e5238, shine: 0x7a6a48, wave: 9, strip: true },
};

// 규칙 (유저 결정 2027-01-01: 모바일 게임이니까 이동기가 없어도 피할 수 있게): 어떤 기술이든 서 있다가 보고 나서 걸어도 피할 수 있어야 한다.
// 예고 시간 = 걸어서 빠져나가는 시간 (기본 이동 속도) + 0.5초쯤. tests/bossDodge.test.ts 가 확인한다.
export const BOSS_SKILLS = {
  /** 숲의 타락자 — 두 겹 내려찍기: 안쪽 원이 터지고, 이어서 바깥 고리가 터진다 (나갔다가 다시 들어오기). 안쪽 ÷ 바깥 = 바닥 그림의 구멍 (ground_warn.py RING) */
  doubleSlam: { inner: 2.5, outer: 4.72, warn: 0.95, /** 바깥 고리가 먼저 비치기 시작 */ early: 0.25, next: 0.85, damageMul: 1.8, outerMul: 1.8, tired: 0.4 },
  /** 숲의 타락자 — 썩은 열매: 우수수 떨어졌다가 한꺼번에 터진다 (열매 사이에 서기). spacing = 열매 사이, off = 가운데가 빗나가는 정도, land = 떨어지는 때 (처음~끝), burst = 터지는 때. cast 뒤로는 보스가 계속 때린다 */
  rotFruit: { cast: 0.55, spacing: 3.5, reach: 5.6, off: 0.5, jitter: 0.15, radius: 1.1, land: [0.85, 1.4], burst: 2.55, damageMul: 1.8 },
  /** 숲의 타락자 — 옭아매는 덩굴: 덩굴이 몸에 이어진다. 보스에게서 멀리 달아나면 끊긴다. min = 적어도 이만큼 떨어져야, more = 이미 멀면 거기서 더, drag = 끌어당기는 힘 (칸/초) */
  bind: { cast: 0.7, time: 2.5, min: 6, more: 2.5, drag: 0.9, damageMul: 2.0, tired: 1.1 },
  /** 숲의 타락자 (어려움) — 뿌리 파도: 뿌리가 둥글게 퍼져 나온다. 한 군데만 빈틈, 두 번. turnDeg = 빈틈이 옆으로 도는 각도 */
  rootWave: { warn: 1.35, radius: 6.5, speed: 9, gapDeg: 25, turnDeg: [50, 80] as [number, number], waves: 2, every: 0.45, damageMul: 2.0, tired: 0.8 },
  /** 늑대 군주 (어려움) — 어둠 사냥: 어두워지고 눈빛만 맴돌다 덮친다 (눈빛 반대쪽으로 피하기). shift = 덮치는 자리가 눈빛 쪽으로 치우친 만큼 */
  darkHunt: { howl: 0.7, circle: 1.2, again: 0.6, dist: 4.4, spin: 2.3, lock: 1.0, leap: 0.3, radius: 2.2, shift: 0.7, times: 2, damageMul: 1.8, tired: 1.2 },
  /** 썩은 마녀 (어려움) — 끓는 솥: 솥이 독을 계속 뿜는다. 부수면 멈춤 */
  boilPot: { cast: 0.7, dist: 2.8, life: 9, first: 0.7, every: 1.5, blobs: 3, spread: 2.5, radius: 1.15, warn: 1.05, damageMul: 0.9, hpPct: 0.06 },
  /** 늪의 여왕 — 따라오는 독물: 독이 땅을 기어 나를 쫓아오며 지나간 자리에 고인다 (걷는 것보다 느림). step = 이만큼 갈 때마다 한 자리, stay = 고여 있는 시간, dpsMul = 밟고 있을 때 1초 피해 */
  creepPool: { cast: 0.6, time: 5, speed: 3.7, step: 1.1, radius: 1.15, warn: 0.8, stay: 4.2, dpsMul: 0.5 },
  /** 늪의 여왕 — 여왕의 물거품: 둘레에서 떠올라 느리게 쫓아온다. 때리면 터지고, 닿으면 갇힌다. 갇혀도 때려서 깰 수 있고, 못 깨면 hold초 뒤에 터진다. calm = 한 번 갇힌 뒤 다시 안 갇히는 시간 */
  bubbles: { cast: 0.8, count: 3, dist: 5, speed: 2.1, life: 7, touch: 0.5, hold: 1.8, calm: 1.2, hpPct: 0.01, damageMul: 1.3 },
  /** 늪의 여왕 (어려움) — 되돌아가는 저주: 머리 위 물방울이 burst초에 터진다. 여왕 곁(radius)에서 터지면 여왕이 맞는다 (backPct = 여왕 체력의 몫) */
  returnCurse: { cast: 0.7, down: 0.45, up: 0.35, away: 5.5, burst: 4.4, radius: 2.4, damageMul: 2.2, fly: 0.34, backPct: 0.035, tired: 2 },
  /** 거대 두꺼비 (어려움) — 배 부풀리기: 부푸는 동안 체력의 breakPct 만큼 때리면 꺼진다. 못 꺼뜨리면 터지면서 바깥으로 독 덩이가 흩어진다 */
  swell: { time: 3.2, breakPct: 0.12, radius: 3.4, damageMul: 2.2, blobs: 7, near: 4.6, far: 6.5, blobWarn: 1.05, blobRadius: 1.15, blobMul: 1, after: 0.5, tired: 1.3 },
  /** 역병 군주 (어려움) — 역병 안개: 안개를 두르고 쫓아온다. 안에 있으면 every초마다 아프다 */
  plagueFog: { cast: 1.05, radius: 2.3, time: 4.5, every: 0.5, damageMul: 0.35, tired: 1.8 },
  /** 부패의 어머니 (어려움) — 독 분수: 바둑판처럼 놓인 구멍이 두 무리로 번갈아 솟구친다 (쉬는 구멍 쪽으로) */
  venomSprings: { cast: 0.7, spacing: 3.3, reach: 7.2, beats: 5, every: 1.25, warn: 1.15, radius: 2, damageMul: 1.3 },
  /** 도살자 — 갈고리 사슬: 맞으면 끌려가 큰 칼질. 빗나가면 비틀거림 */
  hook: { length: 8.5, width: 1.2, warn: 0.85, damageMul: 0.7, pullTo: 1.6, pullSec: 0.28, chopWarn: 0.75, chopRadius: 2.0, chopMul: 1.8, tired: 1.4 },
  /** 도살자 (어려움) — 세 번 찍기: 따라오며 세 번, 마지막에 칼이 땅에 박힘 */
  tripleChop: { hits: 3, warn: 0.95, next: 0.6, step: 2.0, reach: 1.5, radius: 1.7, damageMul: 1.35, tired: 2.2 },
  /** 늪의 여왕 — 가라앉기: 물결이 쫓아오다 멈추면 죽은 손들이 솟구침 */
  sink: { down: 0.6, chase: 1.8, speed: 4.1, lock: 1.1, radius: 2.0, damageMul: 1.9, up: 0.35, tired: 1.2 },
  /** 늪의 여왕 — 세 명의 여왕: 가짜는 그림자가 없고, 잡으면 독이 터짐 */
  threeQueens: { cast: 0.8, dist: 3.8, fakes: 2, life: 9, hpPct: 0.03, fakeDamage: 0.45, poolRadius: 1.6, poolWarn: 0.6, poolSec: 3.5, poolDps: 0.4 },
  /** 무덤의 군주 — 모래폭풍: 솟은 석관 뒤에 숨어야 함 */
  sandstorm: { warn: 2.6, coffins: 2, dist: 3.2, behind: 1.25, safe: 1.3, radius: 13, /** 석관을 세울 데가 없는 좁은 곳: 대신 뛰어서 벗어날 수 있는 넓이 */ narrow: 5, damageMul: 2.2, push: 2, tired: 1.4 },
  /** 무덤의 군주 — 석관 깨우기: 빨리 부수지 않으면 미라가 나옴 */
  wakeCoffins: { cast: 0.8, count: 2, dist: 3 },
  /** 서리 여왕 — 얼어붙는 땅: 밟고 있는 자리가 계속 얼어 솟음 (멈추지 말고 걷기) */
  freezeGround: { cast: 0.6, count: 8, gap: 0.42, warn: 0.62, radius: 1.2, damageMul: 0.8, chill: 30, chillSec: 1.2, tired: 1.0 },
  /** 서리 여왕 — 얼음 감옥: 좁혀 오는 얼음 벽, 한쪽을 부수고 나가야 함 */
  icePrison: { cast: 0.6, walls: 8, radius: 3.3, end: 1.3, close: 3.8, hpPct: 0.015, gap: 0.6, damageMul: 2.2, chill: 50, chillSec: 2, tired: 1.6 },
  /** 타락의 왕 — 하늘에서 내리꽂기: 그림자가 쫓아오고, 떨어지면 땅이 갈라짐 */
  /** 균열의 군주 등장: 틈이 뒤로 몇 칸, 걸어 나오는 시간, 한 걸음 묶음, 내리찍기까지, 노려보는 시간, 틈이 닫히기 시작하는 때 (초), 카메라를 위로 올리는 높이 (px) */
  arrive: { back: 1.25, walk: 1.05, stride: 0.9, slam: 0.6, stare: 1.1, stay: 3.6, lift: 150 },
  skyDrop: { rise: 0.55, chase: 1.6, speed: 4.2, lock: 1.1, radius: 2.4, damageMul: 2.1, cracks: 6, crackLen: 3, crackStep: 1.4, crackRadius: 0.75, crackWarn: 0.7, crackMul: 1.0, tired: 1.4 },
  /** 타락의 왕 — 왕의 심판: 앞쪽 절반을 벤다. 등 뒤로 돌아가야 함 */
  judgment: { warn: 1.45, radius: 6.5, halfDeg: 95, damageMul: 2.5, tired: 1.5 },
  /** 균열의 군주 — 과거의 나: 몇 초 전의 내가 나타나 지나간 자리를 터뜨림 */
  pastMe: { cast: 0.6, delay: 2.5, gap: 0.55, count: 8, warn: 0.6, radius: 1.3, damageMul: 1.0, lastRadius: 2.3, lastMul: 1.7 },
  /** 균열의 군주 — 공간 붕괴: 가운데로 빨려 들다가 터짐 (바깥으로 뛰기) */
  collapse: { warn: 2.5, pull: 2.3, range: 11, radius: 3.3, damageMul: 2.2, tired: 1.4 },
};
