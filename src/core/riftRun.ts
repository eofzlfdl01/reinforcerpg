// 하던 균열 이어하기 (유저 결정: 모바일이라 균열 도중 앱이 꺼지면 처음부터 다시 하게 되던 것). 순수 로직.
// 캐릭터 저장에 같이 들어간다. undefined = 기록 없음, null = 균열이 닫힘 (나갔거나 죽음)
// [ONLINE] 온라인에서는 서버가 균열 상태를 갖고 있고, 다시 접속하면 내려준다.

import type { Difficulty } from '../data/difficulty';
import { RIFT } from '../data/spawn';
import type { DropResult } from './drops';
import { riftRollOk, type RiftRoll } from './riftRoll';
import type { RiftBoss } from './riftWeek';
import type { PointSnapshot } from './spawner';

export interface RiftItem {
  drop: DropResult;
  x: number;
  y: number;
  life: number;
}

export interface RiftRun {
  difficulty: Difficulty;
  /** 몇 층 (core/riftFloor.ts). 층이 생기기 전 균열은 없음 = 1층 */
  floor?: number;
  /** 뽑힌 땅·맵·몹 */
  roll?: RiftRoll;
  x: number;
  y: number;
  points: PointSnapshot[];
  /** 보스를 모두 잡음 */
  lordDead: boolean;
  /** 옛 저장: 싸우던 군주의 남은 체력 비율 (지금은 bosses) */
  lordHp?: number;
  /** 이번 균열의 보스들 */
  bosses?: RiftBoss[];
  /** 난입 보스가 아직 남아 있음 (data/riftWeek.ts RIFT_INTRUDER) */
  intruder?: boolean;
  /** 시작한 주 (이번 주의 균열 조건) */
  week?: number;
  /** 남은 체력·마나 (껐다 켜면 가득 차서 악용할 수 있던 것) */
  hp?: number;
  mana?: number;
  /** 지금까지 걸린 시간 (초). 없으면 재기 전의 옛 균열 → 기록 안 함 */
  sec?: number;
  items: RiftItem[];
}

/** 이어하기: 저장해 둔 체력·마나 (옛 저장이거나 이상한 값이면 가득. 체력은 최소 1) */
export function riftVitals(run: RiftRun, maxHp: number, maxMana: number): { hp: number; mana: number } {
  const v = (n: number | undefined, lo: number, max: number): number => (typeof n === 'number' && Number.isFinite(n) ? Math.max(lo, Math.min(max, n)) : max);
  return { hp: v(run.hp, 1, maxHp), mana: v(run.mana, 0, maxMana) };
}

/** 저장할 바닥 아이템: 일반 등급은 빼고, 너무 많으면 최근 것만 (저장이 무거워지지 않게) */
export function riftItemsToKeep(items: RiftItem[]): RiftItem[] {
  return items.filter((g) => !(g.drop.kind === 'item' && g.drop.item.grade === 'normal')).slice(-RIFT.saveItems);
}

/**
 * 게임을 켰을 때 마지막 자리가 균열이면: 'resume' 이어하기 / 'closed' 이미 닫힌 균열 → 마을로 / 'fresh' 새 균열
 * (기록이 없거나 맵이 바뀐 저장은 열쇠를 잃지 않게 새 균열로)
 */
export function riftOnStart(run: RiftRun | null | undefined, difficulty: Difficulty): 'resume' | 'closed' | 'fresh' {
  if (run === null) return 'closed';
  if (!run || run.difficulty !== difficulty || !riftRollOk(run.roll) || !Array.isArray(run.points) || !run.points.length) return 'fresh';
  return 'resume';
}
