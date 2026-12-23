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
  },
  mage: {
    id: 'mage', name: '마법사', desc: '원거리 광역 최강 · 체력 낮음',
    stats: { str: 10, dex: 15, int: 35, vit: 15 },
    baseHp: 50, hpPerLevel: 3, baseMana: 50, manaPerLevel: 2, manaRegenPerSec: 2,
    basic: 'magicMissile', attacksPerSec: 1.6, shieldBlockPct: 5, defaultWeapon: 'staff1', armorEff: 0.7, vitHpMul: 1,
  },
  archer: {
    id: 'archer', name: '궁수', desc: '단일 딜 최강 · 원거리 물리',
    stats: { str: 15, dex: 35, int: 15, vit: 18 },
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

export const CLASS_IDS: ClassId[] = ['berserker', 'paladin', 'mage', 'archer', 'necromancer'];
/** 지팡이를 두 손으로 드는 마법 직업 (기본 무기 두 손·이동하며 시전) */
export const CASTER_CLASSES: ClassId[] = ['mage', 'archer', 'necromancer'];

/** 쏘는 동안에도 천천히 걷는 직업 (유저 결정: 지금은 모두 멈춰서 쏨. 되돌리려면 여기에 'mage'·'necromancer'·'archer' 를 넣기) */
export const MOVE_WHILE_CAST: ClassId[] = [];

/** 원거리 기본 공격 */
export const RANGED_BASIC = {
  magicMissile: { speed: 13, range: 9, radius: 0.3, magMin: 90, magMax: 130, perLevel: 0, element: 'light' as const, tint: 0xb0a0ff },
  arrow: { speed: 16, range: 10, radius: 0.25, damageMul: 1.0, tint: 0xffffff },
};
