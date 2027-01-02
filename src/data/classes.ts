// 직업 (설계서 6장): 기본 스탯·체력·마나·공격 방식

export type ClassId = 'berserker' | 'paladin' | 'mage' | 'archer' | 'necromancer';

export interface ClassData {
  id: ClassId;
  name: string;
  desc: string;
  /** 1레벨 기본 스탯 */
  stats: { str: number; dex: number; int: number; vit: number };
  baseHp: number;
  hpPerLevel: number;
  baseMana: number;
  manaPerLevel: number;
  manaRegenPerSec: number;
  /** 기본 공격: 근접 or 원거리 (마법 화살 / 화살) */
  basic: 'melee' | 'magicMissile' | 'arrow';
  /** 초당 기본공격 횟수 */
  attacksPerSec: number;
  /** 방패를 들었을 때 기본 막기 확률 % */
  shieldBlockPct: number;
  /** 무기가 없을 때 손에 보이는 기본 무기 그림 */
  defaultWeapon: string;
  /** 방어구 효율: 장비 방어력 배율 (유저 결정: 활력·갑옷만으로 모든 직업이 똑같이 단단해지지 않게) */
  armorEff: number;
  /** 활력 1당 체력 배율 (유저 결정: 성기사는 맞으면서 버티는 직업) */
  vitHpMul: number;
  /**
   * 방어력도 피해가 되는 직업 (유저 결정 2027-01-02: 수호기사는 튼튼하게 입으면 반밖에 못 때렸다).
   * 공격 한 방의 바탕 = (무기 + 고정 공격력) × weapon + 방어력 × defense + base. 모든 공격(기본 공격·스킬·오라·각성)이 이 값을 쓴다.
   * weapon 은 보통 장비에서 전과 똑같이 세지도록 맞춘 값, base 는 갑옷이 없는 1레벨이 약해지지 않게.
   * 잰 값(50레벨 유니크 +8): 보통 장비 100 → 103, 방어만 모은 장비 50 → 87, 부위마다 15개 중 제일 센 것 244 → 270.
   * defense 0.03 이면 제일 센 것이 307 까지 올라가 다른 직업(221~241)보다 너무 세져서 0.02 로
   */
  defenseHit?: { weapon: number; defense: number; base: number };
}

export const CLASSES: Record<ClassId, ClassData> = {
  berserker: {
    id: 'berserker', name: '광전사', desc: '근접 광역 최강',
    stats: { str: 25, dex: 15, int: 10, vit: 20 },
    baseHp: 70, hpPerLevel: 3.5, baseMana: 30, manaPerLevel: 1, manaRegenPerSec: 1.2,
    basic: 'melee', attacksPerSec: 1.7, shieldBlockPct: 8, defaultWeapon: 'greataxe1', armorEff: 1, vitHpMul: 1,
  },
  paladin: {
    id: 'paladin', name: '수호기사', desc: '생존 최강 · 오라',
    stats: { str: 22, dex: 15, int: 15, vit: 25 },
    baseHp: 80, hpPerLevel: 4, baseMana: 32, manaPerLevel: 1, manaRegenPerSec: 1.3,
    basic: 'melee', attacksPerSec: 1.5, shieldBlockPct: 20, defaultWeapon: 'mace1', armorEff: 1.3, vitHpMul: 1.35,
    defenseHit: { weapon: 0.77, defense: 0.02, base: 1 },
  },
  mage: {
    id: 'mage', name: '마법사', desc: '원거리 광역 최강 · 체력 낮음',
    stats: { str: 10, dex: 15, int: 35, vit: 15 },
    baseHp: 50, hpPerLevel: 3, baseMana: 50, manaPerLevel: 2, manaRegenPerSec: 2,
    basic: 'magicMissile', attacksPerSec: 1.6, shieldBlockPct: 5, defaultWeapon: 'staff1', armorEff: 0.7, vitHpMul: 1,
  },
  archer: {
    id: 'archer', name: '궁수', desc: '단일 딜 최강 · 원거리 물리',
    stats: { str: 35, dex: 15, int: 15, vit: 18 },
    baseHp: 60, hpPerLevel: 3.5, baseMana: 34, manaPerLevel: 1.2, manaRegenPerSec: 1.4,
    basic: 'arrow', attacksPerSec: 1.9, shieldBlockPct: 5, defaultWeapon: 'bow1', armorEff: 0.85, vitHpMul: 1,
  },
  necromancer: {
    id: 'necromancer', name: '강령술사', desc: '소환수 · 저주 · 시체 폭발',
    stats: { str: 12, dex: 15, int: 30, vit: 20 },
    baseHp: 58, hpPerLevel: 3.3, baseMana: 44, manaPerLevel: 1.8, manaRegenPerSec: 1.8,
    basic: 'magicMissile', attacksPerSec: 1.5, shieldBlockPct: 5, defaultWeapon: 'bonedagger1', armorEff: 0.7, vitHpMul: 1,
  },
};

/**
 * 공격 박자 (유저 결정 12-30): 기본 1초에 한 번, 공격 속도가 오르면 그만큼 자주 (100% = 1초에 2번이 최대).
 * 기본 공격과 재사용 대기가 없는 공격 스킬이 같은 박자를 나눠 쓴다. 쿨타임이 있는 큰 기술은 상관없이 나간다.
 * 드물게 나가는 만큼 한 번의 피해를 키워서 초당 세기는 예전과 같다. 마나는 덜 올린다 (data/skills.ts 맨 아래).
 * 유저 결정: 다섯 직업 모두.
 */
export const PACE = {
  classes: ['berserker', 'paladin', 'mage', 'archer', 'necromancer'] as ClassId[],
  /** 공격 속도 0% 일 때와 최대일 때 1초에 몇 번 */
  base: 1,
  max: 2,
  /** 쏘거나 휘두르는 자세로 멈춰 있는 시간(초). 나머지 시간은 걸을 수 있다 */
  pose: 0.4,
  /** 박자를 기다리는 동안 누른 것은 이 시간(초)까지 기억했다가 바로 나간다 */
  remember: 0.6,
  /** 얼리기·감전: 한 번 맞은 것을 몇 번으로 셀지 (드물게 쏘는 만큼) */
  traitHits: 2.5,
  /** 터지는 한 방에 맞은 적이 멈칫하는 시간(초). 예전 0.2초 × 1초에 2.4번 = 같은 만큼 (안 맞추면 보스가 기술을 30% 더 자주 써서 훨씬 많이 맞음) */
  heavyStun: 0.5,
};
export const isPaced = (cls: ClassId): boolean => PACE.classes.includes(cls);
/** 기본 공격 한 번의 피해 배율: 느려진 만큼 세게 */
export const basicPaceMul = (cls: ClassId): number => (isPaced(cls) ? CLASSES[cls].attacksPerSec / PACE.base : 1);

export const CLASS_IDS: ClassId[] = ['berserker', 'paladin', 'mage', 'archer', 'necromancer'];
/** 지팡이를 두 손으로 드는 마법 직업 (기본 무기 두 손·이동하며 시전) */
export const CASTER_CLASSES: ClassId[] = ['mage', 'archer', 'necromancer'];

/** 쏘는 동안에도 천천히 걷는 직업 (유저 결정 2026-12-28: 궁수만. 마법사·강령술사는 멈춰서 씀) */
export const MOVE_WHILE_CAST: ClassId[] = ['archer'];

/** 원거리 기본 공격 */
export const RANGED_BASIC = {
  magicMissile: { speed: 13, range: 9, radius: 0.3, magMin: 90, magMax: 130, perLevel: 0, element: 'light' as const, tint: 0xb0a0ff },
  arrow: { speed: 16, range: 10, radius: 0.25, damageMul: 1.0, tint: 0xffffff },
};
