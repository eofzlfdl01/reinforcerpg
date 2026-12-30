// 물약 (설계서 13장): 수 초에 걸쳐 회복. 같은 종류를 연달아 마시면 겹치지 않고 남은 시간만 갱신.

export type PotionKind = 'hp' | 'mp';

/** 자동 물약 기준 (설정에서 켜고 끔): 남은 비율이 이 아래면 마신다. 이미 효과가 도는 중이면 안 마신다. */
export const AUTO_POTION = { hpPct: 0.35, mpPct: 0.15 };

/**
 * 물약 재사용 대기 (초). 유저 결정: 물약은 "급할 때 한 모금",
 * 계속 버티고 계속 스킬을 쓰려면 장신구의 회복 옵션이 필요하게 (12-30: 체력 물약에도 대기).
 */
export const POTION_COOLDOWN: Record<PotionKind, number> = { hp: 6, mp: 8 };

export const POTIONS: Record<PotionKind, { name: string; color: string; colorNum: number; pct: number; restore: number; perLevel: number; duration: number }> = {
  /** 회복량 = 최대치의 pct% + restore + perLevel × 캐릭터 레벨, duration초 동안 나눠서 회복 */
  hp: { name: '체력 물약', color: '#e04848', colorNum: 0xe04848, pct: 40, restore: 0, perLevel: 0, duration: 4 },
  mp: { name: '마나 물약', color: '#5878f0', colorNum: 0x5878f0, pct: 0, restore: 40, perLevel: 5, duration: 4 },
};
