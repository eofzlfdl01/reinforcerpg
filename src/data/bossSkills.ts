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
  doubleSlam: { /** 어려움: 바깥이 먼저 터질 확률 */ swap: 0, inner: 2.5, outer: 4.72, warn: 0.95, /** 바깥 고리가 먼저 비치기 시작 */ early: 0.25, next: 0.85, damageMul: 1.8, outerMul: 1.8, tired: 0.4 },
  /** 숲의 타락자 — 썩은 열매: 우수수 떨어졌다가 한꺼번에 터진다 (열매 사이에 서기). spacing = 열매 사이, off = 가운데가 빗나가는 정도, land = 떨어지는 때 (처음~끝), burst = 터지는 때. cast 뒤로는 보스가 계속 때린다 */
  rotFruit: { /** 어려움: 몇 무리로 나뉘어 터지나, 무리 사이 (초) */ turns: 1, every: 1.0, cast: 0.55, spacing: 3.5, reach: 5.6, off: 0.5, jitter: 0.15, radius: 1.1, land: [0.85, 1.4], burst: 2.55, damageMul: 1.8 },
  /** 숲의 타락자 — 옭아매는 덩굴: 덩굴이 몸에 이어진다. 보스에게서 멀리 달아나면 끊긴다. min = 적어도 이만큼 떨어져야, more = 이미 멀면 거기서 더, drag = 끌어당기는 힘 (칸/초) */
  bind: { /** 어려움: 끊기는 쪽의 반각 (0 = 어디로든), 지금 선 방향에서 얼마나 옆인가 */ openDeg: 0, asideDeg: 55, cast: 0.7, time: 2.5, min: 6, more: 2.5, drag: 0.9, damageMul: 2.0, tired: 1.1 },
  /** 숲의 타락자 (어려움) — 뿌리 파도: 뿌리가 둥글게 퍼져 나온다. 한 군데만 빈틈, 두 번. turnDeg = 빈틈이 옆으로 도는 각도 */
  rootWave: { warn: 1.35, radius: 6.5, speed: 9, gapDeg: 25, turnDeg: [50, 80] as [number, number], waves: 2, every: 0.45, damageMul: 2.0, tired: 0.8 },
  /** 늑대 군주 (어려움) — 어둠 사냥: 어두워지고 눈빛만 맴돌다 덮친다 (눈빛 반대쪽으로 피하기). shift = 덮치는 자리가 눈빛 쪽으로 치우친 만큼 */
  darkHunt: { howl: 0.7, circle: 1.2, again: 0.6, dist: 4.4, spin: 2.3, lock: 1.0, leap: 0.3, radius: 2.2, shift: 0.7, times: 2, damageMul: 1.8, tired: 1.2 },
  /** 썩은 마녀 (어려움) — 끓는 솥: 솥이 독을 계속 뿜는다. 부수면 멈춤 */
  boilPot: { cast: 0.7, dist: 2.8, life: 9, first: 0.7, every: 1.5, blobs: 3, spread: 2.5, radius: 1.15, warn: 1.05, damageMul: 0.9, hpPct: 0.06 },
  /** 늪의 여왕 — 따라오는 독물: 독이 땅을 기어 나를 쫓아오며 지나간 자리에 고인다 (걷는 것보다 느림). step = 이만큼 갈 때마다 한 자리, stay = 고여 있는 시간, dpsMul = 밟고 있을 때 1초 피해 */
  creepPool: { /** 어려움: 내가 몇 초 뒤에 있을 자리로 앞질러 간다 */ lead: 0, cast: 0.6, time: 5, speed: 3.7, step: 1.1, radius: 1.15, warn: 0.8, stay: 4.2, dpsMul: 0.5 },
  /** 늪의 여왕 — 여왕의 물거품: 둘레에서 떠올라 느리게 쫓아온다. 때리면 터지고, 닿으면 갇힌다. 갇혀도 때려서 깰 수 있고, 못 깨면 hold초 뒤에 터진다. calm = 한 번 갇힌 뒤 다시 안 갇히는 시간 */
  bubbles: { /** 어려움: 몇 초마다 하나가 달려드나 (0 = 안 함), 부푸는 시간, 달려드는 거리·빠르기 */ dart: 0, dartWarn: 0.75, dartLen: 4.5, dartSpeed: 10, cast: 0.8, count: 3, dist: 5, speed: 2.1, life: 7, touch: 0.5, hold: 1.8, calm: 1.2, hpPct: 0.01, damageMul: 1.3 },
  /** 늪의 여왕 (어려움) — 되돌아가는 저주: 머리 위 물방울이 burst초에 터진다. 여왕 곁(radius)에서 터지면 여왕이 맞는다 (backPct = 여왕 체력의 몫) */
  returnCurse: { cast: 0.7, down: 0.45, up: 0.35, away: 5.5, burst: 4.4, radius: 2.4, damageMul: 2.2, fly: 0.34, backPct: 0.035, tired: 2 },
  /** 거대 두꺼비 (어려움) — 배 부풀리기: 부푸는 동안 체력의 breakPct 만큼 때리면 꺼진다. 못 꺼뜨리면 터지면서 바깥으로 독 덩이가 흩어진다 */
  swell: { time: 3.2, breakPct: 0.12, radius: 3.4, damageMul: 2.2, blobs: 7, near: 4.6, far: 6.5, blobWarn: 1.05, blobRadius: 1.15, blobMul: 1, after: 0.5, tired: 1.3 },
  /** 역병 군주 (어려움) — 역병 안개: 안개를 두르고 쫓아온다. 안에 있으면 every초마다 아프다 */
  plagueFog: { cast: 1.05, radius: 2.3, time: 4.5, every: 0.5, damageMul: 0.35, tired: 1.8 },
  /** 부패의 어머니 (어려움) — 독 분수: 바둑판처럼 놓인 구멍이 두 무리로 번갈아 솟구친다 (쉬는 구멍 쪽으로) */
  venomSprings: { cast: 0.7, spacing: 3.3, reach: 7.2, beats: 5, every: 1.25, warn: 1.15, radius: 2, damageMul: 1.3 },
  /** 도살자 — 갈고리 사슬: 맞으면 끌려가 큰 칼질. 빗나가면 비틀거림 */
  hook: { /** 어려움: 빗나가면 박힌 갈고리로 날아오기까지 (0 = 안 함), 떨어지는 반지름 */ ride: 0, rideRadius: 1.9, length: 8.5, width: 1.2, warn: 0.85, damageMul: 0.7, pullTo: 1.6, pullSec: 0.28, chopWarn: 0.75, chopRadius: 2.0, chopMul: 1.8, tired: 1.4 },
  /** 도살자 (어려움) — 세 번 찍기: 따라오며 세 번, 마지막에 칼이 땅에 박힘 */
  tripleChop: { hits: 3, warn: 0.95, next: 0.6, step: 2.0, reach: 1.5, radius: 1.7, damageMul: 1.35, tired: 2.2 },
  /** 늪의 여왕 — 가라앉기: 물결이 쫓아오다 멈추면 죽은 손들이 솟구침 */
  sink: { /** 어려움: 멈추는 척하는 시간 */ feint: 0, down: 0.6, chase: 1.8, speed: 4.1, lock: 1.1, radius: 2.0, damageMul: 1.9, up: 0.35, tired: 1.2 },
  /** 늪의 여왕 — 세 명의 여왕: 가짜는 그림자가 없고, 잡으면 독이 터짐 */
  threeQueens: { /** 어려움: 몇 초 뒤에 자리를 다시 섞나 */ shuffle: 0, cast: 0.8, dist: 3.8, fakes: 2, life: 9, hpPct: 0.03, fakeDamage: 0.45, poolRadius: 1.6, poolWarn: 0.6, poolSec: 3.5, poolDps: 0.4 },
  /** 무덤의 군주 — 잇단 도약: 내가 있는 자리로 세 번 이어서 뛰어든다. air = 떠 있는 시간, high = 높이(픽셀) */
  tripleLeap: { /** 어려움: 마지막 그림자가 나를 따라다니는 시간 */ late: 0, hits: 3, warn: 1.0, radius: 1.9, damageMul: 1.4, lastWarn: 1.15, lastRadius: 2.5, lastMul: 1.9, air: 0.42, high: 74, tired: 1.1 },
  /** 무덤의 군주 (체력 절반부터) — 돌아오는 도끼: 곧게 날아갔다가, 끝에서 wait초 맴돌고, 나를 past칸 지나 돌아온다 */
  axeBack: { /** 어려움: 돌아오는 길이 몇 칸 휘나 */ bend: 0, warn: 0.9, length: 8.5, speed: 10.5, half: 1.15, wait: 0.85, past: 1.8, damageMul: 1.5 },
  /** 꺼지는 바닥 (무덤의 군주가 쓰던 것. 유저 결정 2027-01-01: 균열의 군주에게 넘긴다): 바둑판 칸이 번갈아 꺼진다 (half = 칸의 반쪽, edge = 몸이 이만큼 걸쳐도 빠짐). 칸 크기를 바꾸면 그림도 다시 (boss_fx.py TILE) */
  sinkFloor: { cast: 0.7, half: 1.3, reach: 2, beats: 5, stomps: 2, every: 1.2, warn: 1.05, edge: 0.15, air: 0.45, fallSec: 0.34, fill: 0.5, damageMul: 1.5, chill: 30, chillSec: 0.6 },
  /**
   * 무덤의 군주 (어려움) — 파수꾼의 눈 (무궁화 꽃): 큰 석상 하나가 눈을 떴다 감았다 한다. 뜬 동안 움직이거나 때리면 들킨다. 그동안은 군주와 졸개도 멈춘다.
   * calm = 눈을 감고 있는 시간 (처음~끝에서 아무거나), warn = 천천히 뜨는 시간, open = 떠 있는 시간, grace = 다 뜬 뒤 봐주는 시간, slack = 이만큼은 움직여도 됨
   */
  watcherEyes: { cast: 0.8, rise: 0.75, dist: 5.2, /** 석상이 솟는 쪽: 화면 위에서 옆으로 돌린 각도 (앞의 것부터) */ angles: [50, 58, 42, 66, 75, 30, 90, 15, 110, 140, 180], /** 화면에서 보스와 옆으로 이만큼 벌어지면 안 겹친다 */ cover: 6.5, looks: 3, calm: [1.0, 2.0] as [number, number], warn: 1.3, open: 1.1, grace: 0.2, slack: 0.35, /** 석관 같은 것이 남아 있으면 눈 뜨기를 이만큼까지 미룬다 */ wait: 8, sink: 0.6, damageMul: 1.6, dim: 0.5 },
  /** 미라 왕 (어려움) — 붕대 그물: 바닥의 줄들이 조여든다 (half = 줄 폭의 반쪽, gap = 줄 사이). 두 번째 그물은 줄이 반 칸 어긋난다 */
  bandageNet: { cast: 0.7, nets: 2, warn: 1.25, every: 1.15, warn2: 0.95, gap: 2.6, side: 2, reach: 6.5, crossDeg: 72, half: 0.38, snap: 0.42, damageMul: 1.5, hold: 0.4 },
  /** 거대 스카라브 (어려움) — 모래공 굴리기: 나를 따라 휘며 구르고 벽에 튕긴다. turn = 휘는 빠르기 (라디안/초), straight = 이보다 가까우면 곧게 */
  sandBall: { warn: 1.0, time: 8, speed: 5.2, radius: 0.95, turn: 0.6, turnBack: 1.7, straight: 2.6, damageMul: 1.9, again: 1.2 },
  /** 모래 마녀 (어려움) — 떠도는 회오리: 내 둘레 roam칸 안을 제멋대로 떠다닌다 */
  dustDevils: { warn: 1.0, count: 2, dist: 3.4, time: 8, speed: 3.3, roam: 3.2, radius: 0.8, damageMul: 0.9, again: 0.7, chill: 25, chillSec: 0.8 },
  /** 서리 여왕 — 쓸어 가는 숨결: 부채꼴 조각들이 한쪽에서 차례로 언다. show = 다음 조각이 비치기까지, every = 다음 조각이 얼기까지 */
  sweepBreath: { /** 어려움: 가운데에서 되돌아올 확률 */ turnBack: 0, warn: 1.2, wedges: 5, spanDeg: 150, show: 0.16, every: 0.36, length: 7.5, damageMul: 1.8, chill: 40, chillSec: 1.5, tired: 0.4 },
  /** 서리 여왕 — 얼음 거울: 거울 셋에 꺾이는 창을 shots번 던진다. over = 나를 지나 더 가는 거리, gap = 던지고 나서 다음을 겨누기까지 */
  iceMirror: { /** 어려움: 선이 예고의 이만큼 지나면 사라진다 (0 = 끝까지 보임) */ fade: 0, cast: 0.8, dist: 4.4, warn: 1.25, gap: 0.5, next: 1.1, shots: 2, half: 0.5, speed: 17, over: 5, damageMul: 1.6, chill: 35, chillSec: 1.2 },
  /** 서리 여왕 (어려움) — 서리 눈꽃: 여섯 갈래 빛이 spin (라디안/초) 으로 돌다가 중간에 반대로 돈다 */
  frostStar: { cast: 1.3, time: 5.4, rays: 6, length: 8.5, half: 0.3, spin: 0.42, damageMul: 0.9, again: 0.6, tired: 1.3 },
  /** 설인 왕 (어려움) — 얼음 바위: 바위를 던지고 돌진한다. 바위에 부딪히면 stun초 기절 */
  iceBoulder: { rocks: 2, cast: 0.7, air: 0.6, every: 0.95, radius: 1.8, damageMul: 1.3, chargeWarn: 1.0, length: 11, speed: 15, half: 0.9, chargeMul: 1.9, stun: 2.4 },
  /** 빙결 늑대 (어려움) — 서리 질주: run초 동안 한 바퀴 돌며 가시를 세우고, 닫힌 뒤 burst초에 안쪽이 터진다. thorn = 가시의 반지름 */
  frostDash: { cast: 0.8, radius: 3.5, run: 2.1, step: 0.72, thorn: 0.3, thornMul: 0.7, burst: 1.4, damageMul: 2.0, chill: 40, chillSec: 1.5 },
  /** 얼음 심장 (어려움) — 심장 박동: 점점 커지며 세 번. 마지막에 얼음 조각 bolts개가 퍼진다 */
  heartBeat: { radii: [2.4, 4.0, 5.6], warn: 1.15, every: 0.95, damageMul: [1.3, 1.5, 1.8], chill: 30, chillSec: 0.8, bolts: 16, boltSpeed: 6.5, boltMul: 0.8, tired: 1.3 },
  /** 타락의 왕 — 불타는 돌진: 나를 past칸 지나쳐 달리고, 지나간 길이 burn초 탄다. 돌아서서 한 번 더 */
  fireDash: { /** 어려움: 불길이 번지는 반너비 (0 = 안 번짐), 번지기까지 */ spread: 0, spreadWarn: 0.95, warn: 1.0, warn2: 1.0, times: 2, gap: 0.25, half: 1.0, length: 12, least: 5, past: 3, speed: 17, step: 0.8, damageMul: 1.8, burn: 4.5, dpsMul: 0.55, tired: 0.7 },
  /** 타락의 왕 — 타락한 날갯짓: 내 뒤 behind칸에 불벽이 솟고, 바람이 초당 push칸씩 그쪽으로 민다. calm = 이보다 가까우면 바람이 약하다 */
  wingGale: { /** 어려움: 바람이 뒤집히면 왕 둘레 이만큼이 불탄다 (0 = 안 뒤집힘) */ turnWind: 0, warn: 1.2, time: 3.6, behind: 3.4, near: 6, spanDeg: 110, step: 0.85, thick: 0.6, flap: 0.9, push: 3.2, calm: 2.6, damageMul: 0.8, again: 0.6, tired: 1.0 },
  /** 타락의 왕 (어려움) — 처형의 순서: 문장이 show초씩 차례로 빛나고, 그 순서대로 every초마다 칼이 떨어진다 */
  executionOrder: { marks: 4, cast: 0.9, show: 0.5, pause: 0.55, every: 1.05, warn: 1.0, radius: 5.6, damageMul: 2.0, rimMul: 0.6, drop: 0.16, linger: 0.9, tired: 1.3 },
  /** 지옥문 수문장 (어려움) — 마주 선 지옥문: 두 쌍이 엇갈려 솟는다. stream초 동안 사이로 불길이 지나간다 */
  hellGates: { pairs: 2, every: 1.9, warn: 1.3, dist: 4.4, least: 2.4, half: 1.05, stream: 1.3, speed: 15, damageMul: 1.1, again: 0.45 },
  /** 불의 군주 (어려움) — 불의 삼각형: 불씨 셋이 link초마다 하나씩 이어지고, 다 이어지면 burst초 뒤 안쪽이 탄다 */
  fireTriangle: { cast: 0.7, air: 0.5, radius: 4.8, link: 0.65, burst: 1.2, damageMul: 2.2, wallMul: 0.6 },
  /** 악마 마녀 (어려움) — 영혼 뽑기: 그림자가 walk초 동안 마녀에게 걸어간다. 부수면 마녀가 stun초 휘청, 먼저 닿으면 되찾는다 */
  soulPull: { cast: 0.8, out: 3, far: 3.4, walk: 3.6, grab: 1.1, touch: 0.6, hpPct: 0.09, damageMul: 2.0, chill: 40, chillSec: 2, stun: 1.2 },
  /** 무덤의 군주 — 모래폭풍: 솟은 석관 뒤에 숨어야 함 */
  sandstorm: { warn: 2.6, coffins: 2, dist: 3.2, behind: 1.25, safe: 1.3, radius: 13, /** 석관을 세울 데가 없는 좁은 곳: 대신 뛰어서 벗어날 수 있는 넓이 */ narrow: 5, damageMul: 2.2, push: 2, tired: 1.4 },
  /** 무덤의 군주 — 석관 깨우기: 빨리 부수지 않으면 미라가 나옴 */
  wakeCoffins: { /** 어려움: 못 부순 관에서 군주가 튀어나오기까지 (0 = 안 함), 반지름, 세기 */ ambush: 0, ambushRadius: 2.2, ambushMul: 1.4, cast: 0.8, count: 2, dist: 3 },
  /** 서리 여왕 — 얼어붙는 땅: 밟고 있는 자리가 계속 얼어 솟음 (멈추지 말고 걷기) */
  freezeGround: { /** 어려움: 내가 몇 초 뒤에 있을 자리를 얼린다 */ lead: 0, cast: 0.6, count: 8, gap: 0.42, warn: 0.62, radius: 1.2, damageMul: 0.8, chill: 30, chillSec: 1.2, tired: 1.0 },
  /** 서리 여왕 — 얼음 감옥: 좁혀 오는 얼음 벽, 한쪽을 부수고 나가야 함 */
  icePrison: { /** 어려움: 금 간 벽 하나만 부술 수 있다 (나머지는 몇 배 단단한가, 0 = 다 같음) */ cracked: 0, cast: 0.6, walls: 8, radius: 3.3, end: 1.3, close: 3.8, hpPct: 0.015, gap: 0.6, damageMul: 2.2, chill: 50, chillSec: 2, tired: 1.6 },
  /** 타락의 왕 — 하늘에서 내리꽂기: 그림자가 쫓아오고, 떨어지면 땅이 갈라짐 */
  /** 균열의 군주 등장: 틈이 뒤로 몇 칸, 걸어 나오는 시간, 한 걸음 묶음, 내리찍기까지, 노려보는 시간, 틈이 닫히기 시작하는 때 (초), 카메라를 위로 올리는 높이 (px) */
  arrive: { back: 1.25, walk: 1.05, stride: 0.9, slam: 0.6, stare: 1.1, stay: 3.6, lift: 150 },
  /** 균열 준보스의 등장: 쓰러진 몹들의 빛이 모이고(gather) → 땅에서 몸을 일으키고(up) → 포효(roar). souls = 빛의 수, far = 이보다 먼 빛은 이 거리에서 날아온다 (칸) */
  riftRise: { gather: 1.25, up: 1.2, roar: 0.5, souls: 14, far: 9 },
  skyDrop: { /** 어려움: 금이 한 칸마다 휘는 각도 */ curlDeg: 0, rise: 0.55, chase: 1.6, speed: 4.2, lock: 1.1, radius: 2.4, damageMul: 2.1, cracks: 6, crackLen: 3, crackStep: 1.4, crackRadius: 0.75, crackWarn: 0.7, crackMul: 1.0, tired: 1.4 },
  /** 타락의 왕 — 왕의 심판: 앞쪽 절반을 벤다. 등 뒤로 돌아가야 함 */
  judgment: { /** 어려움: 이어서 등 뒤를 베기까지 (0 = 안 벰) */ behind: 0, warn: 1.45, radius: 6.5, halfDeg: 95, damageMul: 2.5, tired: 1.5 },
  /** 균열의 군주 — 과거의 나: 몇 초 전의 내가 나타나 지나간 자리를 터뜨림 */
  pastMe: { cast: 0.6, delay: 2.5, gap: 0.55, count: 8, warn: 0.6, radius: 1.3, damageMul: 1.0, lastRadius: 2.3, lastMul: 1.7 },
  /**
   * 균열의 군주 — 흩어진 대검 (체력 절반부터). slam = 내리쳐 부술 때, fly = 조각이 나는 시간, time = 밟을 수 있는 시간, step = 밟는 거리, ring = 군주에서 조각까지 (가까이~멀리), apart = 조각 사이 최소,
   * base·per = 벨 반지름 (조각 0개일 때 + 남은 조각마다), soon = 곧 벤다고 테가 짙어지기 시작, join = 조각이 모이는 시간, warn = 부르기 시작해서 베기까지
   */
  swordShards: { slam: 0.75, fly: 0.45, time: 5.8, count: 5, step: 0.95, ring: [2.6, 4.2] as [number, number], apart: 2, base: 2.2, per: 1.25, soon: 2, join: 0.45, warn: 1.4, damageMul: 2.2, tired: 1.3 },
  /**
   * 균열의 군주 — 마지막 별빛 (체력 절반부터). speed = 빛이 떠다니는 빠르기 (걷기 4.6보다 느리게), beat = 길을 재는 간격, turn = 방향을 트는 간격 (초)·각도, swing = 도는 빠르기 (도/초),
   * grace = 벗어나도 봐주는 시간, drain = 빛 밖에서 1초마다 새는 체력 (피해 배율), fade = 땅이 돌아오는 시간
   */
  lastLight: { cast: 1.0, sec: 8.5, radius: 2.5, speed: 2.5, beat: 0.1, turn: 1.5, turnDeg: 110, swing: 150, room: 0.8, grace: 0.35, drain: 0.5, fade: 0.6 },
  /** 균열의 군주 — 공간 붕괴: 가운데로 빨려 들다가 터짐 (바깥으로 뛰기) */
  collapse: { warn: 2.5, pull: 2.3, range: 11, radius: 3.3, damageMul: 2.2, tired: 1.4 },
};
