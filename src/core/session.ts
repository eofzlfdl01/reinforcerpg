// 플레이 중 캐릭터 소지품 (Phase 1: 골드·강화석·주운 아이템 목록만). 순수 데이터.
// [ONLINE] 저장/불러오기는 Phase 3에서 저장 계층 인터페이스로 분리하고, 온라인화 시 서버 DB로 교체한다.

import type { DroppedItem } from './drops';

export interface Session {
  gold: number;
  stones: number;
  items: DroppedItem[];
  kills: number;
}

export function createSession(): Session {
  return { gold: 0, stones: 0, items: [], kills: 0 };
}
