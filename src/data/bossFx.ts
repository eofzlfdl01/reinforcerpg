// 보스 기술 그림 묶음 (tools/blender/boss_fx.py → public/art/bossfx/bfx_<묶음>). 그 사냥터의 보스가 쓰는 묶음만 불러온다 (폰 메모리).

import { MONSTERS, type BossPatternId, type Element, type MonsterId } from './monsters';

export type BossFxGroup = 'coffin' | 'meteor' | 'fan' | 'ice' | 'root' | 'hand' | 'hook' | 'tear';
export const BOSS_FX_GROUPS: BossFxGroup[] = ['coffin', 'meteor', 'fan', 'ice', 'root', 'hand', 'hook', 'tear'];
export const bossFxKey = (g: BossFxGroup): string => `bfx_${g}`;

/** 기술 → 쓰는 그림. 같은 기술도 속성에 따라 다르다 (뿌리 줄기 = 얼음 보스는 얼음 기둥) */
export function fxOfPattern(id: BossPatternId, el: Element): BossFxGroup | null {
  switch (id) {
    case 'hook': return 'hook';
    case 'sink': return 'hand';
    case 'sandstorm':
    case 'wakeCoffins': return 'coffin';
    case 'freezeGround':
    case 'icePrison': return 'ice';
    case 'judgment': return 'fan';
    case 'breath': return el === 'cold' ? 'ice' : null;
    case 'meteorRain': return el === 'fire' ? 'meteor' : el === 'cold' ? 'ice' : null;
    case 'rootLine': return el === 'cold' ? 'ice' : 'root';
    default: return null;
  }
}

/** 이 보스가 쓰는 그림 묶음들 (체력 단계에서 늘어나는 기술, 균열에서 훔친 기술까지) */
export function bossFxOf(id: MonsterId, steal?: BossPatternId): BossFxGroup[] {
  const d = MONSTERS[id];
  if (!d) return [];
  const ids = [...(d.patterns ?? []), ...(d.stages ?? []).flatMap((s) => [...(s.patterns ?? []), ...(s.add ?? [])])].map((p) => p.id);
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
  coffin: { up: 0.5, down: 0.55, /** 열리기 시작 (깨어나기 몇 초 전) */ open: 0.9, linger: 0.9, size: 0.94, tall: 188 },
  wall: { up: 0.22, size: 0.82, tall: 128 },
  ground: { up: 0.2, stay: 0.7, down: 0.45 },
  spike: { up: 0.14, stay: 0.55, down: 0.3 },
  breath: { go: 0.42, life: 0.75, puffs: 16 },
  /** 공간이 갈라진 틈 (균열의 군주 등장): 긋는 시간, 벌어지기 전 멈칫, 벌어지는 시간, 닫히는 시간, 가로·세로 배율 */
  tear: { cut: 0.4, hold: 0.35, open: 0.9, close: 0.7, w: 1.55, h: 1.12 },
  hook: { size: 0.84, gap: 9.6, /** 고리에서 휜 안쪽까지 (픽셀) */ bend: 56 },
};
