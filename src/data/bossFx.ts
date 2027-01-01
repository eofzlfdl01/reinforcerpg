// 보스 기술 그림 묶음 (tools/blender/boss_fx.py → public/art/bossfx/bfx_<묶음>). 그 사냥터의 보스가 쓰는 묶음만 불러온다 (폰 메모리).

import { MONSTERS, type BossPatternId, type Element, type MonsterId } from './monsters';

export type BossFxGroup = 'coffin' | 'meteor' | 'fan' | 'ice' | 'root' | 'hand' | 'hook' | 'tear' | 'fruit' | 'pot' | 'bubble' | 'spring' | 'fog' | 'axe' | 'floor' | 'ball' | 'twister' | 'wrap' | 'mirror' | 'boulder' | 'ray' | 'blaze' | 'gate' | 'edict' | 'guard' | 'blade';
export const BOSS_FX_GROUPS: BossFxGroup[] = ['coffin', 'meteor', 'fan', 'ice', 'root', 'hand', 'hook', 'tear', 'fruit', 'pot', 'bubble', 'spring', 'fog', 'axe', 'floor', 'ball', 'twister', 'wrap', 'mirror', 'boulder', 'ray', 'blaze', 'gate', 'edict', 'guard', 'blade'];
export const bossFxKey = (g: BossFxGroup): string => `bfx_${g}`;

/** 기술 → 쓰는 그림. 같은 기술도 속성에 따라 다르다 (뿌리 줄기 = 얼음 보스는 얼음 기둥) */
export function fxOfPattern(id: BossPatternId, el: Element): BossFxGroup | null {
  switch (id) {
    case 'doubleSlam':
    case 'rootWave': return 'root';
    case 'rotFruit':
    case 'bind': return 'fruit';
    case 'boilPot':
    case 'swell': return 'pot';
    case 'hook': return 'hook';
    case 'sink':
    case 'creepPool': return 'hand';
    case 'bubbles':
    case 'returnCurse': return 'bubble';
    case 'plagueFog': return 'fog';
    case 'venomSprings': return 'spring';
    case 'axeBack': return 'axe';
    case 'sinkFloor': return 'floor';
    case 'watcherEyes': return 'guard';
    case 'swordShards': return 'blade';
    case 'sandBall': return 'ball';
    case 'dustDevils': return 'twister';
    case 'bandageNet': return 'wrap';
    case 'sandstorm':
    case 'wakeCoffins': return 'coffin';
    case 'fireDash':
    case 'wingGale':
    case 'fireTriangle': return 'blaze';
    case 'hellGates': return 'gate';
    case 'executionOrder': return 'edict';
    case 'iceMirror': return 'mirror';
    case 'iceBoulder': return 'boulder';
    case 'frostStar': return 'ray';
    case 'sweepBreath':
    case 'frostDash':
    case 'heartBeat':
    case 'freezeGround':
    case 'icePrison': return 'ice';
    case 'judgment': return 'fan';
    case 'breath': return el === 'cold' ? 'ice' : null;
    case 'meteorRain': return el === 'fire' ? 'meteor' : el === 'cold' ? 'ice' : null;
    case 'rootLine': return el === 'cold' ? 'ice' : 'root';
    default: return null;
  }
}

/** 이 보스가 쓰는 그림 묶음들 (체력 단계에서 늘어나는 기술, 어려움에서 더 쓰는 기술, 균열에서 훔친 기술까지) */
export function bossFxOf(id: MonsterId, steal?: BossPatternId, hard = false): BossFxGroup[] {
  const d = MONSTERS[id];
  if (!d) return [];
  const ids = [...(d.patterns ?? []), ...(d.stages ?? []).flatMap((s) => [...(s.patterns ?? []), ...(s.add ?? [])]), ...(hard ? d.hard ?? [] : [])].map((p) => p.id);
  const out = new Set<BossFxGroup>();
  if (id === 'riftLord') out.add('tear'); // 난입할 때 공간을 가르고 나옴
  for (const p of steal ? [...ids, steal] : ids) {
    const g = fxOfPattern(p, d.element);
    if (g) out.add(g);
  }
  for (const n of d.normals ?? []) {
    if (n.fx === 'cold') out.add('ice');
    if (n.fx === 'poison' && n.shape === 'line') out.add('hand');
  }
  return [...out];
}

/** 크기와 빠르기 (초). 그림 1배 = 한 칸이 약 51픽셀 */
export const BOSS_FX = {
  /** 떨어지는 불바위: 떨어지는 시간, 높이(픽셀), 땅에서 타다 식는 시간 */
  meteor: { fall: 0.62, dist: 560, burn: 1.25, fade: 0.5, size: 0.98 },
  /** 왕의 심판: 불길이 지나가는 장면 하나하나의 길이 */
  fan: { steps: [0.07, 0.07, 0.09, 0.11, 0.13] },
  root: { up: 0.2, stay: 0.45, down: 0.34, size: 0.74 },
  hand: { up: 0.22, stay: 0.4, down: 0.28 },
  /** 썩은 열매: 떨어지는 시간, 높이(픽셀), 크기, 터지는 장면이 지나가는 시간, 남았다 사라지는 시간 */
  fruit: { fall: 0.42, high: 430, size: 0.92, pop: 0.34, fade: 0.4, popSize: 1.05 },
  /** 몸을 감는 덩굴의 크기, 끓는 솥: 크기·키(픽셀)·장면 빠르기, 깨지는 시간, 뱉은 독이 나는 높이 */
  coil: { size: 0.95 },
  pot: { size: 0.92, tall: 96, fps: 9, crack: 0.5, linger: 1.2, lob: 120 },
  /** 물거품: 떠다닐 때·나를 가뒀을 때의 크기, 키(픽셀), 장면 빠르기, 갇혔을 때 내리는 높이(픽셀), 터지는 시간 */
  bubble: { size: 1.35, trap: 1.85, tall: 46, fps: 8, low: -42, pop: 0.32 },
  /** 머리 위 저주: 처음·터질 때 크기, 머리 위 높이(픽셀), 여왕에게 쏟아지는 크기 */
  orb: { from: 0.5, to: 1.25, over: 84, fps: 7, splash: 1.9 },
  /** 독 분수: 구멍과 물기둥의 크기, 구멍이 벌어지는 시간, 물기둥 시간 */
  spring: { size: 1.15, jet: 1.35, fps: 7, open: 0.35, rise: 0.6 },
  /** 역병 안개: 뭉치 수, 크기, 짙기, 바닥으로 내리는 높이·떠오르는 높이(픽셀) */
  fog: { puffs: 24, size: 1.7, alpha: 0.62, low: 44, up: 30 },
  /** 도는 도끼, 꺼지는 바닥 칸, 모래공, 회오리: 크기와 장면 빠르기 */
  axe: { size: 0.74, fps: 26 },
  floor: { size: 1 },
  /** 흩어진 대검 조각의 크기, 치켜든 칼자루의 자리 (발밑에서, 픽셀) */
  blade: { size: 1, hilt: { x: 40, y: 200 } },
  ball: { size: 1.1 },
  /** 파수꾼 석상: 크기, 그림에서 두 눈 사이의 자리와 눈까지의 반 (발밑에서, 픽셀), 내 머리 위에 뜨는 눈의 높이와 반너비 (픽셀) */
  guard: { size: 1.7, eye: { x: 13, y: 53, half: 12.5 }, mark: { up: 122, w: 21, h: 11 } },
  twister: { size: 1.25, fps: 15 },
  /** 바닥에 깔리는 붕대: 그림 한 장의 길이(칸, boss_fx.py WRAP_LEN), 폭 배율, 조여들 때 떠오르는 높이(픽셀) */
  wrap: { len: 6.5, wide: 1.1, lift: 14 },
  /** 얼음 거울과 꺾이는 창의 크기, 얼음 바위, 빛줄기의 폭 */
  mirror: { size: 1.05, lance: 0.8 },
  boulder: { size: 1.05 },
  ray: { wide: 1.15 },
  /** 땅불과 떠 있는 불씨, 지옥문, 처형의 문장과 칼 */
  blaze: { size: 1, seed: 1, fps: 14, tint: 0xd8a890 },
  gate: { size: 1.1, fps: 11 },
  edict: { mark: 1.05, sword: 1 },
  coffin: { up: 0.5, down: 0.55, /** 열리기 시작 (깨어나기 몇 초 전) */ open: 0.9, linger: 0.9, size: 0.94, tall: 188 },
  wall: { up: 0.22, size: 0.82, tall: 128 },
  ground: { up: 0.2, stay: 0.7, down: 0.45 },
  spike: { up: 0.14, stay: 0.55, down: 0.3 },
  breath: { go: 0.42, life: 0.75, puffs: 16 },
  /** 공간이 갈라진 틈 (균열의 군주 등장): 긋는 시간, 벌어지기 전 멈칫, 벌어지는 시간, 닫히는 시간, 가로·세로 배율 */
  tear: { cut: 0.4, hold: 0.35, open: 0.9, close: 0.7, w: 1.55, h: 1.12 },
  hook: { size: 0.84, gap: 9.6, /** 고리에서 휜 안쪽까지 (픽셀) */ bend: 56 },
};
