// 플레이어(광전사) 기본 수치와 성장 규칙 (설계서 4장)

export const PLAYER_BASE = {
  /** 1레벨 기본 스탯 */
  stats: { str: 25, dex: 15, int: 10, vit: 20 },
  /** 체력 = baseHp + 활력 × vitHp + 레벨당 hpPerLevel */
  baseHp: 60,
  hpPerLevel: 2,
  /** 마나 = baseMana + 지능 × intMana + 레벨당 manaPerLevel */
  baseMana: 30,
  manaPerLevel: 1,
  /** 초당 회복 */
  hpRegenPerSec: 1.0,
  manaRegenPerSec: 1.2,
  defense: 8,
  /** 이동 속도 (월드 칸/초) */
  moveSpeed: 4.6,
  /** 충돌 반지름 (칸) */
  radius: 0.32,
  /** 공격 속도 (초당 기본공격 횟수) */
  attacksPerSec: 1.7,
  /** 기본 강타 확률 % (설계서: 기본 0%, 아이템·패시브로 획득) */
  crushingPct: 0,
  /** 사망 후 부활까지 (초) */
  respawnDelay: 2.5,
  hurtFlash: 0.12,
};

/** 스탯 1포인트당 효과 (유저 결정 12-30: 힘 = 물리 공격, 지능 = 마법 공격, 민첩 = 공속·이속, 활력 = 체력·방어) */
export const STAT_EFFECTS = {
  strPhysicalPct: 1, // 힘: 물리 피해 +1% (활도)
  dexAtkSpdPct: 0.5, // 민첩: 공격 속도 +0.5% (유저 결정 2027-01-02, 예전 0.4: 다른 공격 옵션 한 줄보다 약했음)
  dexMoveSpdPct: 0.1, // 민첩: 이동 속도 +0.1%
  intMagicPct: 1, // 지능: 마법 피해 +1%
  intMana: 2, // 지능: 최대 마나 +2
  intManaRegen: 0.02, // 지능: 마나 회복 소폭
  vitHp: 3, // 활력: 최대 체력 +3
  vitDefense: 1, // 활력: 방어력 +1
  vitHpRegen: 0.03, // 활력: 체력 회복 소폭
};

/** 레벨·경험치 규칙 */
export const PROGRESSION = {
  maxLevel: 50,
  statPointsPerLevel: 5,
  skillPointsPerLevel: 1,
  /** 1레벨에 주는 스킬 포인트 */
  startingSkillPoints: 1,
  /** 다음 레벨까지 필요 경험치 = base × 레벨^exponent */
  expCurve: { base: 60, exponent: 1.86 },
  /**
   * from 레벨부터 필요 경험치 × (first + perLevel × (레벨 − from)) (유저 결정 12-31: 40·45·50 장비를 오래 쓰며 강화할 만하게).
   * 40 ×1.3 · 45 ×3.8 · 49 ×5.8. 어려움 5장까지 한 바퀴씩이면 42, 거기서 50까지 균열 서른 판과 필드 네댓 바퀴쯤 (봇으로 잼)
   */
  expLate: { from: 40, first: 1.3, perLevel: 0.5 },
  /** 캐릭터가 몹보다 freeGap 레벨 넘게 높으면, 넘은 1레벨당 perLevel 감소, 최저 floor */
  expPenalty: { freeGap: 5, perLevel: 0.15, floor: 0.1 },
};

/** 인벤토리·벨트 */
export const INVENTORY = {
  size: 40,
  /** 벨트 물약 최대 개수 (허리띠의 물약 소지량 옵션만큼 늘어남: core/stats.ts potionMax) */
  beltMax: 10,
  startingPotions: { hp: 5, mp: 5, town: 1 }, // 유저: 시작할 때 포탈 1개
  /** 장비 세트 저장 칸 수 */
  loadouts: 2,
};

/** 사망 패널티 (유저 결정): 들고 있는 골드의 % 를 잃음 (창고 골드는 안전), 균열이면 그 균열은 실패. 레벨·경험치는 안 잃음 */
/** 골드 획득량·상위 등급 확률은 아무리 모아도 여기까지 % (유저 결정 2027-01-02: 득템용 장비는 막지 않되 끝은 있게) */
export const FIND_CAP = 250;

export const DEATH_PENALTY = { goldPct: 10 };
