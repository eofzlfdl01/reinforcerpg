// 전투 계산 (설계서 5장). 화면과 무관한 순수 로직.
// [ONLINE] 온라인 파티 플레이 시 피해 계산은 서버(또는 호스트)에서 확정해야 한다.

import { COMBAT } from '../data/combat';
import { chance, randRange, type Rng } from './rng';

export interface AttackInput {
  /** 무기 기본 피해 범위 */
  weaponMin: number;
  weaponMax: number;
  /** 강화 배율 (Phase 3). 기본 1 */
  enhanceMul: number;
  /** 고정 추가 피해 (아이템 옵션) */
  flatBonus: number;
  /** 스탯 보너스 % (예: 힘 25 → 25) */
  statBonusPct: number;
  /** 옵션 피해 증가 % */
  optionPct: number;
  /** 스킬 배율 (마법은 무기 피해의 % ÷ 100) */
  skillMul: number;
  /** 몹 방어 무시 0~1 (무기 강화) */
  armorPen: number;
  /** 물리 공격인지 (강타는 물리만, 마법은 몹 방어를 일부만 받음) */
  physical: boolean;
  /** 강타 확률 0~1 */
  crushingChance: number;
}

export interface DefenderInput {
  defense: number;
}

export interface DamageResult {
  amount: number;
  crushing: boolean;
}

/** 몹 방어 감쇠 = 기준타 / (기준타 + armorK × 방어). 기준타가 셀수록(좋은 무기) 덜 막힌다 */
export function armorMultiplier(refHit: number, defense: number): number {
  const d = Math.max(0, defense);
  if (d <= 0) return 1;
  const r = Math.max(0.01, refHit);
  return r / (r + COMBAT.armorK * d);
}

/** 스킬 배율을 뺀 무기 한 방 (방어 판정 기준) */
export function refHit(atk: AttackInput): number {
  return (((atk.weaponMin + atk.weaponMax) / 2) * atk.enhanceMul + atk.flatBonus) * (1 + (atk.statBonusPct + atk.optionPct) / 100);
}

/** 이 공격이 받는 몹 방어 (강화 방어 무시·마법 감소·강타 반영 전) */
export function effectiveDefense(atk: AttackInput, defense: number): number {
  return defense * (1 - Math.min(0.9, atk.armorPen)) * (atk.physical ? 1 : COMBAT.magicDefenseWeight);
}

export function computeDamage(atk: AttackInput, def: DefenderInput, rng: Rng): DamageResult {
  const base = randRange(rng, atk.weaponMin, atk.weaponMax) * atk.enhanceMul + atk.flatBonus;
  const bonus = 1 + (atk.statBonusPct + atk.optionPct) / 100;
  const crushing = atk.physical && atk.crushingChance > 0 && chance(rng, atk.crushingChance);
  const d = effectiveDefense(atk, def.defense) * (crushing ? 1 - COMBAT.crushingDefenseIgnore : 1);
  let amount = base * bonus * atk.skillMul * armorMultiplier(refHit(atk), d);
  if (crushing) amount *= COMBAT.crushingDamageMul;
  return { amount: Math.max(COMBAT.minDamage, Math.round(amount)), crushing };
}

/** 플레이어가 받는 피해의 방어 감쇠 (플레이어 방어력 효율 상수 사용) */
export function playerDefenseMultiplier(defense: number, attackerLevel: number): number {
  const d = Math.max(0, defense);
  return 1 - d / (d + COMBAT.playerDefenseConstant * Math.max(1, attackerLevel));
}

/** 몬스터 → 플레이어 등 단순 공격 */
export function computeSimpleDamage(
  min: number,
  max: number,
  attackerLevel: number,
  defense: number,
  rng: Rng,
): number {
  const raw = randRange(rng, min, max) * playerDefenseMultiplier(defense, attackerLevel);
  return Math.max(COMBAT.minDamage, Math.round(raw));
}
