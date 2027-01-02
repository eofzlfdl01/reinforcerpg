// 캐릭터 최종 능력치 계산: 기본 스탯 + 레벨 + 장비 옵션 + 각성. 순수 로직.

import type { StatKey } from '../data/affixes';
import { FIST_DAMAGE, EQUIP_SLOT_KEYS } from '../data/items';
import { FIND_CAP, INVENTORY, PLAYER_BASE, STAT_EFFECTS } from '../data/player';
import type { LearnableSkillId } from '../data/skills';
import { SETS, setPiecesWorn, setTierFor } from '../data/sets';
import { basicPaceMul, CLASSES, isPaced, PACE, type ClassId } from '../data/classes';
import type { Character } from './character';
import { armorEnhanceMul, enhanceBonus, enhanceMul, fullSetLevel, fullSetOf, quiverSpeed } from './enhance';
import { ENHANCE_ARMOR_PEN, ENHANCE_MAX, FINAL_TAKEN_CAP } from '../data/enhance';
import { affixDef, affixValue, itemRequirement, softDefenseMul, type Item } from './items';
import { REQUIREMENTS } from '../data/items';
import { skillValues, type SkillMods } from './skillcalc';

export interface Buffs {
  dmgPct: number;
  atkSpdPct: number;
  /** 최대(PACE.max)를 넘겨서 더해지는 공격 속도 % (불멸의 광기) */
  atkSpdOver?: number;
  moveSpdPct: number;
  crushingPct: number;
}

export const NO_BUFFS: Buffs = { dmgPct: 0, atkSpdPct: 0, moveSpdPct: 0, crushingPct: 0 };

/** 힘과 지능 중 높은 쪽으로 강해지는 마법 (성기사는 힘을 찍는데 화염 오라는 지능만 봐서 초반에 약했음) */
export const STR_OR_INT_SPELLS: ReadonlySet<string> = new Set(['holyFireAura', 'judgmentHammer', 'divineWrath', 'awPaladin']);

/** 마법 피해에 곱할 스탯·옵션 % 와 고정 추가 피해 */
export function spellPower(s: DerivedStats, skill?: string): { statPct: number; optionPct: number; flat: number } {
  const mag = { statPct: s.magStatPct, optionPct: s.magOptionPct, flat: s.magFlat };
  if (!skill || !STR_OR_INT_SPELLS.has(skill)) return mag;
  const phys = { statPct: s.physStatPct, optionPct: s.physOptionPct, flat: s.atkFlat };
  const ref = (p: typeof mag) => ((s.weaponMin + s.weaponMax) / 2 + p.flat) * (1 + (p.statPct + p.optionPct) / 100);
  return ref(phys) > ref(mag) ? phys : mag;
}

export interface DerivedStats {
  str: number;
  dex: number;
  int: number;
  vit: number;
  maxHp: number;
  maxMana: number;
  defense: number;
  /** 무기 피해 (맨손이면 주먹) */
  weaponMin: number;
  weaponMax: number;
  /** 고정 추가 피해 (수호기사는 방어력에서 온 몫까지) */
  atkFlat: number;
  magFlat: number;
  /** 방어력 덕분에 늘어난 피해 % (data/classes defenseHit 이 있는 직업만, 없으면 0) */
  defHitPct: number;
  /** 스탯 보너스 % (힘 → 물리) */
  physStatPct: number;
  magStatPct: number;
  /** 옵션 피해 증가 % (공격력% + 피해% + 버프) */
  physOptionPct: number;
  magOptionPct: number;
  attacksPerSec: number;
  /** 기본 공격 한 번의 피해 배율 (공격 박자가 느린 만큼) */
  basicMul: number;
  atkSpdPct: number;
  /** 공격 속도가 더는 안 오르는 % (불멸의 광기 동안에는 그만큼 높다) */
  atkSpdTop: number;
  moveSpeed: number;
  hpRegen: number;
  manaRegen: number;
  /** 강타 확률 0~1 */
  crushing: number;
  /** 타격 시 회복: 때리는 동안 초마다 최대 체력·마나의 % (장신구) */
  hitLifePct: number;
  hitManaPct: number;
  resist: { fire: number; cold: number; light: number; poison: number };
  /** 몹 방어 무시 0~1 (무기 강화 단계) */
  armorPen: number;
  /** 받는 피해 감소 % (목걸이 전용, 최대 30) */
  dmgReducePct: number;
  /** 정예 우두머리·준보스·보스에게 주는 피해 +% (목걸이) */
  bossDmgPct: number;
  /** 처치 시 마나·체력 (반지 전용) */
  manaOnKill: number;
  lifeOnKill: number;
  /** 물약 회복량 % */
  potionBoostPct: number;
  /** 들고 다닐 수 있는 체력·마나 물약 수 (종류마다) */
  potionMax: number;
  goldFindPct: number;
  magicFindPct: number;
  classSkills: number;
  skillBonus: Partial<Record<LearnableSkillId, number>>;
  skillMods: SkillMods;
  /** 막기 확률 0~1 (방패) */
  block: number;
  /** 세트 한 방: 강타가 터지면 최대 체력의 몇 % 회복 */
  healOnCrushPct: number;
  /** 세트 한 방: 스킬 마나 소모 감소 % (최대 50) */
  manaCostCutPct: number;
  /** 세트 한 방: 죽을 피해를 한 번 버팀 (재사용 대기는 data/combat CHEAT_DEATH) */
  cheatDeath: boolean;
  /** 편의 옵션: 경험치 % / 처치 시 골드 / 물약 재사용 대기 감소 % (최대 40) */
  expPct: number;
  /** 최종 피해 % (무기 +8·+9 완성 옵션): 모든 피해 계산 끝에 곱함 */
  finalDmgPct: number;
  /** 받는 최종 피해 감소 % (투구·갑옷·바지 강화 + 풀세트): 물리·속성 모두, 모든 계산 끝에 곱함 */
  finalTakenPct: number;
  /** 스킬 쿨타임 감소 % (세트 효과, 최대 40) */
  cdrPct: number;
  goldOnKill: number;
  potionCdCutPct: number;
}

/** 장비 옵션 합계 */
export function sumAffixes(items: (Item | null)[], cls: ClassId = 'berserker'): {
  totals: Partial<Record<StatKey, number>>;
  skillBonus: Partial<Record<LearnableSkillId, number>>;
  skillMods: SkillMods;
} {
  const totals: Partial<Record<StatKey, number>> = {};
  const skillBonus: Partial<Record<LearnableSkillId, number>> = {};
  const skillMods: SkillMods = {};
  for (const it of items) {
    if (!it) continue;
    if (it.implicit) totals[it.implicit.stat] = (totals[it.implicit.stat] ?? 0) + it.implicit.value;
    if (quiverSpeed(it)) totals.atkSpd = (totals.atkSpd ?? 0) + quiverSpeed(it);
    // 부위별 강화 효과 (투구·갑옷·바지 = 받는 최종 피해, 장갑 = 강타, 신발 = 이동 속도)
    const eb = enhanceBonus(it);
    if (eb) totals[eb.stat] = (totals[eb.stat] ?? 0) + eb.value;
    for (const a of it.affixes) {
      const d = affixDef(a.id);
      const v = affixValue(a);
      // 다른 직업의 "+직업 스킬"은 효과 없음
      if (d.stat === 'classSkills' && (d.cls ?? 'berserker') !== cls) continue;
      if (d.stat === 'skillLevel' && a.skill) {
        skillBonus[a.skill] = (skillBonus[a.skill] ?? 0) + v;
      } else if (d.stat === 'skillMod' && d.skill && d.param) {
        const s = d.skill as LearnableSkillId;
        const m = (skillMods[s] ??= {});
        m[d.param] = (m[d.param] ?? 0) + v;
        if (d.cap !== undefined) m[d.param] = Math.min(d.cap, m[d.param]);
      } else {
        totals[d.stat] = (totals[d.stat] ?? 0) + v;
      }
    }
  }
  // 세트 효과: 같은 세트를 몇 부위 입었는지 (5세트 효과는 3세트 효과를 대신함 — 이미 2배로 들어 있음)
  for (const s of SETS) {
    const tier = setTierFor(setPiecesWorn(items, s.id));
    if (tier) for (const b of s.bonuses[tier]) totals[b.stat] = (totals[b.stat] ?? 0) + b.value;
  }
  // 풀세트 강화 (+8·+9·+10)
  const full = fullSetOf(fullSetLevel(items));
  if (full) {
    totals.finalDmg = (totals.finalDmg ?? 0) + full.finalDmg;
    totals.finalTaken = (totals.finalTaken ?? 0) + full.finalTaken;
  }
  return { totals, skillBonus, skillMods };
}

export function equippedItems(c: Character): (Item | null)[] {
  return EQUIP_SLOT_KEYS.map((k) => c.equipment[k]);
}

/** 지팡이·오브 강화는 마법 피해도 올린다: 지팡이 = 강화 배율만큼, 오브 = 그 절반 (유저 결정) */
function magEnhancePct(c: Character): number {
  const w = c.equipment.weapon;
  const o = c.equipment.offhand;
  let pct = 0;
  // 지팡이 강화는 이제 지팡이 마법 공격력(staffPower)에 곱해진다. 오브 강화만 마법 피해 %
  if (o && o.implicit?.stat === 'magPct') pct += (enhanceMul(o.enhance) - 1) * 50;
  void w;
  return Math.round(pct);
}

/** 무기 강화 → 몹 방어 무시 (0~1) */
export function weaponArmorPen(c: Character): number {
  const w = c.equipment.weapon;
  if (!w) return 0;
  return ENHANCE_ARMOR_PEN[Math.max(0, Math.min(ENHANCE_MAX, w.enhance))] / 100;
}

export function deriveStats(c: Character, buffs: Buffs = NO_BUFFS): DerivedStats {
  const items = equippedItems(c);
  const { totals: t, skillBonus, skillMods } = sumAffixes(items, c.className);
  const C = CLASSES[c.className];
  const g = (k: StatKey) => t[k] ?? 0;
  const E = STAT_EFFECTS;

  const str = c.stats.str + g('str');
  const dex = c.stats.dex + g('dex');
  const int = c.stats.int + g('int');
  const vit = c.stats.vit + g('vit');

  const maxHp = Math.round(
    (C.baseHp + vit * E.vitHp * C.vitHpMul + (c.level - 1) * C.hpPerLevel + g('hpFlat')) * (1 + g('hpPct') / 100),
  );
  const maxMana = Math.round(
    (C.baseMana + int * E.intMana + (c.level - 1) * C.manaPerLevel + g('mpFlat')) * (1 + g('mpPct') / 100),
  );

  let armorDef = 0;
  for (const it of items) if (it?.defense) armorDef += it.defense * armorEnhanceMul(it.enhance) * softDefenseMul(it, vit);
  // 직업별 방어구 효율 (유저 결정): 같은 갑옷이어도 수호기사가 확실히 단단하고 마법 직업은 덜 단단
  armorDef *= C.armorEff;
  // 무거운 갑옷: 활력이 모자라면 이동속도도 조금 감소
  const body = c.equipment.armor;
  const bodyReq = body ? itemRequirement(body) : null;
  const heavyMovePct = bodyReq && bodyReq.soft && vit < bodyReq.value ? Math.min(REQUIREMENTS.softMoveMax, (bodyReq.value - vit) * REQUIREMENTS.softMovePerPoint) : 0;
  const defense = Math.round((PLAYER_BASE.defense + vit * E.vitDefense + armorDef + g('defFlat')) * (1 + g('defPct') / 100));

  const weapon = c.equipment.weapon;
  const wd = weapon?.damage ?? FIST_DAMAGE;
  const wMul = weapon ? enhanceMul(weapon.enhance) : 1;

  // 방어력도 피해가 되는 직업 (수호기사)
  const H = C.defenseHit;
  const ownMul = H?.weapon ?? 1;
  const defHit = H ? defense * H.defense : 0;
  const weaponHit = (((wd.min + wd.max) / 2) * wMul + g('atkFlat')) * ownMul + (H?.base ?? 0);

  const paced = isPaced(c.className);
  const over = buffs.atkSpdOver ?? 0;
  // 불멸의 광기: 장비로 최대까지 모았어도 그 위에 더해진다 (유저 12-31)
  const ownSpd = g('atkSpd') + dex * E.dexAtkSpdPct + buffs.atkSpdPct;
  const atkSpdTop = (PACE.max / PACE.base - 1) * 100 + over;
  const atkSpdPct = over && paced ? Math.min(atkSpdTop - over, ownSpd) + over : ownSpd + over;

  // 패시브: 이중타격 강타 확률
  const ds = effectiveSkillLevel(c, 'doubleStrike', skillBonus, g('classSkills'));
  const passiveCrush = ds > 0 ? skillValues('doubleStrike', ds).p.passiveCrushing : 0;
  const crushingPct = PLAYER_BASE.crushingPct + g('crushing') + passiveCrush + buffs.crushingPct;

  return {
    str, dex, int, vit,
    maxHp,
    maxMana,
    defense,
    weaponMin: wd.min * wMul * ownMul,
    weaponMax: wd.max * wMul * ownMul,
    atkFlat: g('atkFlat') * ownMul + defHit + (H?.base ?? 0),
    magFlat: g('magFlat') * ownMul + defHit + (H?.base ?? 0),
    defHitPct: weaponHit > 0 ? (defHit / weaponHit) * 100 : 0,
    physStatPct: str * E.strPhysicalPct,
    magStatPct: int * E.intMagicPct,
    physOptionPct: g('atkPct') + g('dmgPct') + buffs.dmgPct,
    magOptionPct: g('magPct') + g('dmgPct') + buffs.dmgPct + magEnhancePct(c),
    armorPen: weaponArmorPen(c),
    attacksPerSec: paced ? PACE.base * (1 + Math.min(atkSpdTop, atkSpdPct) / 100) : C.attacksPerSec * (1 + atkSpdPct / 100),
    basicMul: basicPaceMul(c.className),
    atkSpdPct,
    atkSpdTop,
    moveSpeed: PLAYER_BASE.moveSpeed * (1 + (g('moveSpd') + dex * E.dexMoveSpdPct + buffs.moveSpdPct - heavyMovePct) / 100),
    hpRegen: PLAYER_BASE.hpRegenPerSec + vit * E.vitHpRegen + g('hpRegen') + g('regenBoth'),
    manaRegen: C.manaRegenPerSec + int * E.intManaRegen + g('mpRegen') + g('regenBoth'),
    crushing: Math.min(0.75, crushingPct / 100),
    hitLifePct: g('lifeSteal'),
    hitManaPct: g('manaSteal'),
    resist: { fire: g('resFire') + g('allRes'), cold: g('resCold') + g('allRes'), light: g('resLight') + g('allRes'), poison: g('resPoison') + g('allRes') },
    dmgReducePct: Math.min(30, g('dmgReduce')),
    bossDmgPct: g('bossDmg'),
    manaOnKill: g('manaOnKill'),
    lifeOnKill: g('lifeOnKill'),
    potionBoostPct: g('potionBoost'),
    potionMax: INVENTORY.beltMax + g('potionCarry'),
    goldFindPct: Math.min(FIND_CAP, g('goldFind')),
    magicFindPct: Math.min(FIND_CAP, g('magicFind')),
    classSkills: g('classSkills'),
    skillBonus,
    skillMods,
    block: Math.min(0.75, (c.equipment.offhand?.defense ? C.shieldBlockPct : 0) / 100),
    healOnCrushPct: g('healOnCrush'),
    manaCostCutPct: Math.min(50, g('manaCostCut')),
    cheatDeath: g('cheatDeath') > 0,
    expPct: g('expPct'),
    finalDmgPct: g('finalDmg'),
    finalTakenPct: Math.min(FINAL_TAKEN_CAP, g('finalTaken')),
    cdrPct: Math.min(40, g('cdr')),
    goldOnKill: g('goldOnKill'),
    potionCdCutPct: Math.min(40, g('potionCdCut')),
  };
}

/** 배운 레벨 + 아이템 보너스. 배우지 않은 스킬은 아이템이 있어도 0 */
export function effectiveSkillLevel(
  c: Character,
  id: LearnableSkillId,
  skillBonus: Partial<Record<LearnableSkillId, number>>,
  classSkills: number,
): number {
  const learned = c.skills[id] ?? 0;
  if (learned <= 0) return 0;
  return learned + (skillBonus[id] ?? 0) + classSkills;
}

export function skillLevelOf(c: Character, s: DerivedStats, id: LearnableSkillId): number {
  return effectiveSkillLevel(c, id, s.skillBonus, s.classSkills);
}

