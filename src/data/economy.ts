// 상점·가격 (설계서 12장)

export const PRICES = {
  /**
   * 체력·마나 물약 1개 = max(min, atMax × (레벨 / 50)^exp). 레벨이 오를수록 가파르게 (유저 결정 12-31: 골드 쓸 곳은 물약, 비싸야 회복 장신구가 값짐).
   * Lv 20 80 · 30 390 · 40 1,230 · 50 3,000. 봇으로 재니 어려움 균열 1층 한 판(골드 13만)에 회복 장신구 없이 13개 = 4만, 레어 3개만 껴도 3개 = 8천.
   * 일반 장은 골드가 빠듯해서 거의 그대로 둠
   */
  potion: { min: 25, atMax: 3000, exp: 4 },
  townScroll: 60,
  /** 강화석 구매 (잡화점): base + perLevel × 레벨. 골드 소비처 + 강화석 부족 해소 (유저 결정) */
  stone: { base: 1000, perLevel: 180 }, // 유저: 50레벨 2만 → 1만 (골드 쓸 곳)
  /** (예전 고정가, 안 씀) 초기화 가격은 RESPEC 참고 */
  respec: 5000,
  /** 아이템을 팔 때 = 가치 × sellRate (골드가 넘쳐서 0.25 → 0.12, 유저 결정) */
  sellRate: 0.12,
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

/**
 * 스탯·스킬 초기화 (마을 잡화점). 가격 = base + mul × 레벨^exp (10골드 단위)
 * 예: Lv10 ≈ 6,700 · Lv30 ≈ 33,300 · Lv50 ≈ 71,100 — 골드 소비처 (유저 요청). 각각 처음 1번은 무료.
 */
export const RESPEC = { base: 400, mul: 200, exp: 1.5 };

/**
 * 운명의 상자 (도박): 종류만 고르고 골드를 내면 무작위 장비 (아이템 레벨 = 캐릭터 레벨).
 * 가격 = base + mul × 레벨^exp. 골드 소비처 (유저 요청). 대부분은 꽝, 가끔 유니크·세트.
 */
export const GAMBLE = {
  base: 300,
  mul: 40,
  exp: 1.6,
  gradeWeights: { normal: 59.7, rare: 38, unique: 1.5, set: 0.8 },
  kinds: {
    weapon: { name: '무기·보조', slots: ['weapon', 'weapon', 'offhand'] },
    armor: { name: '방어구', slots: ['helm', 'armor', 'pants', 'gloves', 'boots'] },
    jewel: { name: '장신구', slots: ['amulet', 'ring', 'ring', 'belt'] },
  },
} as const;

/** 개인창고: 캐릭터마다 (유저 결정: 처음부터 넉넉히, 안 팖) */
export const PERSONAL_STASH_SIZE = 100;
/**
 * 계정창고: 모든 캐릭터가 같이. 새로 시작하면 start 칸, 나뉘기 전부터 하던 저장은 before 칸 그대로.
 * 나중에 앱 결제로 한 탭(25칸)씩 max 까지 늘림 (유저 결정)
 */
export const ACCOUNT_STASH = { start: 25, before: 100, max: 200 };
/** 창고 탭 하나의 칸 수 */
export const STASH_TAB_SIZE = 25;
/** 창고 골드 넣기·빼기 단위 버튼 */
export const STASH_GOLD_STEPS = [1000, 10000];
