// 상점·가격 (설계서 12장)

export const PRICES = {
  hpPotion: 25,
  mpPotion: 25,
  townScroll: 60,
  /** 스탯 초기화 (1회 무료) */
  respec: 5000,
  /** 아이템을 팔 때 = 가치 × sellRate */
  sellRate: 0.25,
};

/** 아이템 가치 = (base + 아이템레벨 × perLevel) × 등급배율 × (1 + 옵션 수 × perAffix) */
export const ITEM_VALUE = {
  base: 40,
  perLevel: 14,
  gradeMul: { normal: 1, rare: 3, unique: 8, set: 6 } as Record<string, number>,
  perAffix: 0.25,
  perEnhance: 0.35,
};

/** 무기점·방어구점 */
export const SHOP = {
  /** 목록 갱신 주기 (초) — 또는 액트를 옮길 때 */
  refreshSeconds: 600,
  itemCount: 12,
  /** 판매 아이템 레벨 = 캐릭터 레벨 + 이 범위 */
  levelOffset: { min: -2, max: 1 },
  gradeWeights: { normal: 70, rare: 30, unique: 0, set: 0 },
  /** 상점가 = 가치 × buyMul */
  buyMul: 1.4,
};

export const STASH_SIZE = 100;
/** 창고 탭 하나의 칸 수 (100칸 = 탭 4개) */
export const STASH_TAB_SIZE = 25;
