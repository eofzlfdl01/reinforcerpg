// 균열 열쇠 진행 (data/riftKey.ts). 순수 로직.
// [ONLINE] 온라인에서는 조건 생성·진행·소모를 서버가 확정해야 한다.

import { AREAS, ACT_COUNT, type FieldAreaData } from '../data/areas';
import { MONSTERS, type MonsterId } from '../data/monsters';
import { RIFT_KEY, type RiftCondKind } from '../data/riftKey';
import type { Character } from './character';
import { randInt, weightedPick, type Rng } from './rng';

export interface RiftCond {
  kind: RiftCondKind;
  act: number;
  /** 준보스·보스 id (정예는 없음) */
  id?: MonsterId;
  need: number;
  have: number;
}

function field(act: number): FieldAreaData | null {
  return (AREAS[`act${act}Field`] as FieldAreaData | undefined) ?? null;
}

/** 서로 다른 장에서 조건 count개 */
export function newRiftKey(rng: Rng): RiftCond[] {
  const acts = Array.from({ length: ACT_COUNT }, (_, i) => i + 1);
  for (let i = acts.length - 1; i > 0; i--) {
    const j = randInt(rng, 0, i);
    [acts[i], acts[j]] = [acts[j], acts[i]];
  }
  return acts.slice(0, RIFT_KEY.count).sort((a, b) => a - b).map((act) => {
    const kind = weightedPick(rng, RIFT_KEY.kindWeights);
    const f = field(act)!;
    if (kind === 'subboss') return { kind, act, id: f.subbosses[randInt(rng, 0, f.subbosses.length - 1)].id, need: 1, have: 0 };
    if (kind === 'boss') return { kind, act, id: f.boss!.id, need: 1, have: 0 };
    return { kind, act, need: randInt(rng, RIFT_KEY.elites.min, RIFT_KEY.elites.max), have: 0 };
  });
}

/** 지금 난이도의 열쇠 (없으면 새로) */
export function riftKey(c: Character, rng: Rng): RiftCond[] {
  const keys = (c.riftKeys ??= {});
  return (keys[c.difficulty] ??= newRiftKey(rng));
}

export function riftCondText(r: RiftCond): string {
  if (r.kind === 'elites') return `${r.act}장 · 정예 무리 대장 ${r.need}마리 처치`;
  return `${r.act}장 · ${r.kind === 'boss' ? '보스' : '준보스'} ${MONSTERS[r.id!].name} 처치`;
}

/** 처치 기록: 진행한 조건 (알림용) */
export function riftKeyOnKill(c: Character, act: number, ev: { kind: 'subboss' | 'boss'; id: MonsterId } | { kind: 'elite' }): RiftCond | null {
  const key = c.riftKeys?.[c.difficulty];
  if (!key) return null;
  for (const r of key) {
    if (r.act !== act || r.have >= r.need) continue;
    const hit = ev.kind === 'elite' ? r.kind === 'elites' : r.kind === ev.kind && r.id === ev.id;
    if (hit) {
      r.have++;
      return r;
    }
  }
  return null;
}

export function riftKeyReady(c: Character): boolean {
  const key = c.riftKeys?.[c.difficulty];
  return !!key && key.every((r) => r.have >= r.need);
}

/** 균열을 열면 열쇠를 쓰고 다음 조건을 새로 낸다 */
export function useRiftKey(c: Character, rng: Rng): boolean {
  if (!riftKeyReady(c)) return false;
  (c.riftKeys ??= {})[c.difficulty] = newRiftKey(rng);
  return true;
}
