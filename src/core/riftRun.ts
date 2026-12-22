// 하던 균열 이어하기 (유저 결정: 모바일이라 균열 도중 앱이 꺼지면 처음부터 다시 하게 되던 것). 순수 로직.
// 캐릭터 저장에 같이 들어간다. undefined = 기록 없음, null = 균열이 닫힘 (나갔거나 죽음)
// [ONLINE] 온라인에서는 서버가 균열 상태를 갖고 있고, 다시 접속하면 내려준다.

import type { Difficulty } from '../data/difficulty';
import { RIFT } from '../data/spawn';
import type { DropResult } from './drops';
import type { PointSnapshot } from './spawner';

export interface RiftItem {
  drop: DropResult;
  x: number;
  y: number;
  life: number;
}

export interface RiftRun {
  difficulty: Difficulty;
  /** 균열 맵 크기: 업데이트로 맵이 바뀌면 이어할 수 없다 */
  size: number;
  x: number;
  y: number;
  points: PointSnapshot[];
  /** 군주를 이미 잡음 */
  lordDead: boolean;
  /** 싸우던 군주의 남은 체력 비율 (아직 안 나왔으면 1) */
  lordHp: number;
  items: RiftItem[];
}

/** 저장할 바닥 아이템: 일반 등급은 빼고, 너무 많으면 최근 것만 (저장이 무거워지지 않게) */
export function riftItemsToKeep(items: RiftItem[]): RiftItem[] {
  return items.filter((g) => !(g.drop.kind === 'item' && g.drop.item.grade === 'normal')).slice(-RIFT.saveItems);
}

/**
 * 게임을 켰을 때 마지막 자리가 균열이면: 'resume' 이어하기 / 'closed' 이미 닫힌 균열 → 마을로 / 'fresh' 새 균열
 * (기록이 없거나 맵이 바뀐 저장은 열쇠를 잃지 않게 새 균열로)
 */
export function riftOnStart(run: RiftRun | null | undefined, difficulty: Difficulty, size: number): 'resume' | 'closed' | 'fresh' {
  if (run === null) return 'closed';
  if (!run || run.difficulty !== difficulty || run.size !== size || !Array.isArray(run.points) || !run.points.length) return 'fresh';
  return 'resume';
}
