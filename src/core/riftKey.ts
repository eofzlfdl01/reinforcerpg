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
  for (const r of keys[c.difficulty] ?? []) fixCond(r);
  return (keys[c.difficulty] ??= newRiftKey(rng));
}

/** 보스와 준보스 자리가 바뀐 업데이트 전의 조건: 지금 그 자리에 있는 이름으로 (안 고치면 못 채우는 조건이 됨) */
function fixCond(r: RiftCond): void {
  const f = field(r.act);
  if (!f?.boss || r.kind === 'elites') return;
  if (r.kind === 'boss') r.id = f.boss.id;
  else if (!f.subbosses.some((s) => s.id === r.id)) r.id = f.subbosses.find((s) => s.id in OLD_BOSSES)?.id ?? f.subbosses[0].id;
}
const OLD_BOSSES: Record<MonsterId, true> = { butcher: true, rotMother: true, iceHeart: true };

export function riftCondText(r: RiftCond): string {
  if (r.kind === 'elites') return `${r.act}장 · 정예 무리 대장 ${r.need}마리 처치`;
  return `${r.act}장 · ${r.kind === 'boss' ? '보스' : '준보스'} ${MONSTERS[r.id!].name} 처치`;
}

/** 처치 기록: 진행한 조건 (알림용) */
export function riftKeyOnKill(c: Character, act: number, ev: { kind: 'subboss' | 'boss'; id: MonsterId } | { kind: 'elite' }): RiftCond | null {
  const key = c.riftKeys?.[c.difficulty];
  if (!key) return null;
  key.forEach(fixCond);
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

/** 지금 조건을 다 채웠는지 (= 다음 열쇠 하나) */
export function riftCondsDone(c: Character): boolean {
  const key = c.riftKeys?.[c.difficulty];
  return !!key && key.every((r) => r.have >= r.need);
}

/** 모아 둔 열쇠 수 */
export function riftKeyCount(c: Character): number {
  return c.riftKeyCount?.[c.difficulty] ?? 0;
}

function addKey(c: Character, n: number): void {
  const m = (c.riftKeyCount ??= {});
  m[c.difficulty] = Math.min(RIFT_KEY.maxKeys, (m[c.difficulty] ?? 0) + n);
}

/**
 * 조건을 다 채웠으면 열쇠 1개로 바꾸고 다음 조건을 새로 낸다 (유저 결정: 열쇠 모아 두기, 최대 maxKeys).
 * 열쇠가 꽉 찼으면 조건은 다 채운 채로 기다림 (열쇠를 쓰면 그때 바뀜). 바꿨으면 true
 */
export function collectRiftKey(c: Character, rng: Rng): boolean {
  if (!riftCondsDone(c) || riftKeyCount(c) >= RIFT_KEY.maxKeys) return false;
  addKey(c, 1);
  (c.riftKeys ??= {})[c.difficulty] = newRiftKey(rng);
  return true;
}

/** 균열을 열 수 있는지 (모아 둔 열쇠가 있거나 조건을 다 채움) */
export function riftKeyReady(c: Character): boolean {
  return riftKeyCount(c) > 0 || riftCondsDone(c);
}

/** 균열을 열면 열쇠 1개를 씀 */
export function useRiftKey(c: Character, rng: Rng): boolean {
  collectRiftKey(c, rng);
  if (riftKeyCount(c) <= 0) return false;
  (c.riftKeyCount ??= {})[c.difficulty] = riftKeyCount(c) - 1;
  collectRiftKey(c, rng); // 꽉 차서 기다리던 조건이 있으면 이제 열쇠로
  return true;
}

/** 5장을 처음 깬 선물: 균열 맛보기 열쇠 (유저 결정). 받았으면 true */
export function firstClearRiftKey(c: Character): boolean {
  if (riftKeyCount(c) >= RIFT_KEY.maxKeys) return false;
  addKey(c, RIFT_KEY.firstClear);
  return true;
}

/** 균열의 군주가 떨어뜨린 열쇠 (최대를 넘으면 못 받음). 받았으면 true */
export function lordRiftKey(c: Character, rng: Rng): boolean {
  if (riftKeyCount(c) >= RIFT_KEY.maxKeys || rng.next() >= RIFT_KEY.lordDropChance) return false;
  addKey(c, 1);
  return true;
}
