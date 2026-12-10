// 플레이어(광전사) 기본 수치 — Phase 1 임시값

export const PLAYER_BASE = {
  level: 1,
  /** 기본 스탯 */
  stats: { str: 25, dex: 15, int: 10, vit: 20 },
  /** 체력 = baseHp + 활력 × hpPerVit */
  baseHp: 60,
  /** 체력 초당 회복 */
  hpRegenPerSec: 1.5,
  defense: 8,
  /** 이동 속도 (월드 칸/초) */
  moveSpeed: 4.6,
  /** 충돌 반지름 (칸) */
  radius: 0.32,
  /** 무기(임시: 녹슨 도끼) 기본 피해 */
  weapon: { min: 6, max: 10 },
  /** 공격 속도 (초당 기본공격 횟수) */
  attacksPerSec: 1.7,
  /** 강타 확률 (Phase 2에서 아이템/패시브로 얻음) */
  crushingChance: 0,
  /** 사망 후 부활까지 (초) */
  respawnDelay: 2.5,
  /** 피격 후 무적 시간 없음. 피격 번쩍임 시간 (초) */
  hurtFlash: 0.12,
};

/** 스탯 1포인트당 효과 (설계서 4장) */
export const STAT_EFFECTS = {
  strPhysicalPct: 1,
  dexDefense: 1,
  dexRangedPct: 0.5,
  intMagicPct: 1,
  intMana: 2,
  vitHp: 3,
};

/** 마나 (Phase 2부터 실제 소모. Phase 1에서는 표시만) */
export const MANA_BASE = {
  baseMana: 30,
};
