// 보스 제단: 준보스 셋을 잡으면 한 번 깨어나고, 보스를 잡으면 다시 잠든다 (유저 결정 12-31, 전에는 끝없이 깨울 수 있었음).
// 잡은 준보스는 저장된다: 죽거나 앱을 껐다 켜도 그대로. 순수 로직.

import { AREAS, type FieldAreaData } from '../data/areas';
import { actProgress, type Character } from './character';

const guards = (act: number): string[] => ((AREAS[`act${act}Field`] as FieldAreaData | undefined)?.subbosses ?? []).map((s) => s.id);

/** 이번에 이미 잡은 준보스인지 (보스를 잡을 때까지 다시 안 나옴) */
export const guardDown = (c: Character, act: number, id: string): boolean => actProgress(c, act).subbossKills.includes(id);

export function altarCount(c: Character, act: number): { have: number; need: number } {
  const all = guards(act);
  return { have: all.filter((id) => guardDown(c, act, id)).length, need: all.length };
}

export function altarAwake(c: Character, act: number): boolean {
  const { have, need } = altarCount(c, act);
  return have >= need;
}

export function killGuard(c: Character, act: number, id: string): void {
  const p = actProgress(c, act);
  if (!p.subbossKills.includes(id)) p.subbossKills.push(id);
}

/** 보스를 잡음: 처음이면 true. 제단은 잠들고 준보스는 다음에 들어올 때 다시 나온다 */
export function altarBossDown(c: Character, act: number): boolean {
  const p = actProgress(c, act);
  const first = !p.bossKilled;
  p.bossKilled = true;
  p.bossKills++;
  p.subbossKills = [];
  return first;
}
