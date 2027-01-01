// 어려움 필드의 보스: 일반에도 있는 기술마다 피하는 법이 하나씩 달라진다.
// 유저 결정 2027-01-01: "단순히 횟수, 개수만 늘어나는 건 좀 그래" → 개수·횟수·피해는 그대로, 피하는 법만 다르게.
// 걸어서 피할 수 있어야 하는 것은 같다 (tests/hardSkills.test.ts). 균열과 주간 보스는 일반과 같다.

import type { BOSS_SKILLS } from './bossSkills';

type Skills = typeof BOSS_SKILLS;

/** 보스마다 가진 기술: 바뀌는 숫자만 (뜻은 data/bossSkills.ts) */
export const HARD_SKILLS: { [T in keyof Skills]?: Partial<Skills[T]> } = {
  hook: { ride: 0.95 }, // 빗나가면 갈고리가 땅에 박히고, 사슬을 타고 날아온다
  doubleSlam: { swap: 0.5 }, // 바깥이 먼저 터지기도 한다
  rotFruit: { turns: 2, radius: 1.7 }, // 열매 사이에는 설 자리가 없고, 두 무리로 나뉘어 터진다 (터진 자리로 옮기기)
  bind: { openDeg: 40 }, // 둘레의 한쪽으로만 끊긴다
  sink: { feint: 0.5 }, // 한 번 멈추는 척한다
  creepPool: { lead: 0.8 }, // 뒤를 쫓지 않고 앞을 막아선다
  bubbles: { dart: 1.7 }, // 하나씩 부풀었다가 확 달려든다
  threeQueens: { shuffle: 3.2 }, // 도중에 자리를 다시 섞는다
  sandstorm: { coffins: 1 }, // 숨을 관이 하나뿐
  wakeCoffins: { ambush: 1.05 }, // 못 부순 관에서 군주가 튀어나온다
  tripleLeap: { late: 0.7 }, // 마지막만 한 박자 늦게, 나를 따라오다가 떨어진다
  axeBack: { bend: 2.6 }, // 돌아올 때 휘어서 온다
  freezeGround: { lead: 0.85, warn: 0.85 }, // 발밑이 아니라 걸어가는 앞이 언다
  sweepBreath: { turnBack: 0.5 }, // 쓸고 가다가 되돌아오기도 한다
  iceMirror: { fade: 0.6 }, // 선이 사라진 뒤에 날아온다 (본 자리를 기억하기)
  icePrison: { cracked: 60 }, // 금 간 벽만 부술 수 있다
  fireDash: { spread: 1.9 }, // 불길이 양옆으로 번진다
  wingGale: { turnWind: 2.4, time: 4.4 }, // 바람이 중간에 뒤집혀 왕 쪽으로 빨아들인다
  skyDrop: { curlDeg: 26 }, // 금이 휘어 돈다
  judgment: { behind: 1.3 }, // 앞을 벤 다음 바로 뒤를 벤다
};

/** 여러 보스가 같이 쓰는 기술 (대본: scenes/bossMoves/hard.ts, pools·summon·eggs·meteorRain 은 WorldScene.onPattern) */
export const HARD_SHARED = {
  /** 돌진: 내 옆에서 미끄러지며 한 번 꺾는다. past = 나를 지나 몇 칸에서, turn = 꺾기까지 */
  charge: { past: 1.2, turn: 0.8 },
  /** 도약: 뛰어오른 뒤 공중에서 내가 옮겨 간 자리를 다시 노린다. look = 첫 자리가 비치는 시간, lock = 바뀐 자리가 터지기까지 */
  leapAt: { look: 0.55, lock: 1.0, high: 96, drop: 0.3 },
  /** 둘레 찍기: 고리 모양이 섞인다 (안으로 붙어야 안 맞는다). hole = 바깥 반지름의 몇 배가 비어 있나 (바닥 그림과 같아야 함) */
  slam: { ring: 0.5, outer: 4.5, hole: 0.53 },
  /** 부채꼴 탄: 날아오다 허공에 멈췄다가 나를 다시 겨눈다. part = 나까지 거리의 몇 배에서 */
  volley: { part: 0.5, wait: 0.65, speed: 9 },
  /** 사방 탄: 멀리 나갔다가 되돌아온다. near = 여기까지 오면 사라짐 (보스 곁은 안전) */
  ring: { far: 5.4, wait: 0.4, near: 2.4 },
  /** 웅덩이: 나를 따라 천천히 흐른다 (초당 몇 칸) */
  pools: { flow: 0.9 },
  /** 졸개: 쓰러진 자리가 터진다 */
  summon: { radius: 1.6, delay: 0.9, damageMul: 0.7 },
  /** 알: 하나는 다 부풀어 있어서 먼저 깨어난다 (몇 초에) */
  eggs: { early: 2.8 },
  /** 바위비: 바깥부터 떨어지며 안으로 좁혀 온다 (이미 떨어진 자리로 옮기기) */
  meteorRain: { around: 2.5 },
  /** 땅속 기습: 솟은 뒤 흙이 바깥 고리로 쏟아진다 (비켰다가 다시 안으로) */
  burrow: { outer: 4.4, early: 0.2, next: 0.85, damageMul: 1.5 },
  /** 숨결: 세 갈래가 먼저 얼고, 이어서 그 사이가 언다 (자리 바꾸기) */
  breath: { halfDeg: 12, next: 0.8 },
  /** 줄기 솟기: 곧게 가지 않고 나를 향해 휘며 쫓아온다 */
  rootLine: { step: 0.16, turnDeg: 26, warn: 0.8 },
  /** 끌어당기기: 빗나간 줄이 땅에 남는다. 밟으면 끌려간다 */
  pull: { stay: 3.5, half: 0.4 },
};
