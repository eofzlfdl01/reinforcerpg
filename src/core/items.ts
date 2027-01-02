// 아이템 생성과 옵션 계산 (설계서 9장). 순수 로직.
// [ONLINE] 아이템 생성은 서버에서 해야 한다 (복제·조작 방지). uid도 서버가 발급.

import { AFFIXES, AFFIX_TIERS, AFFIX_VALUE_MUL, CLASS_AFFIX_FAVOR, POTION_AFFIXES, SKILL_AFFIX_STATS, SKILL_AFFIX_TIER2_CHANCE, type AffixDef, type AffixStep, type StatKey, SLOT_DROP_WEIGHTS, WEAPON_NEVER } from '../data/affixes';
import { affixLevelMul, optionLevel } from './affixLevel';
import { gearStep, type GearLevel } from './gearLevel';
import { ARMOR_COLOR_COUNT, isLookPart, randomDesignCount } from '../data/armorLooks';
import { ITEM_LEVEL_BASE_PCT, GRADE_BASE_MUL, REQUIREMENTS, GRADE_RULES, ITEM_BASES, ITEM_LOOKS, UNIQUE_QUALITY, RARE_PREFIXES, UNIQUE_NAMES, type EquipSlot, type ItemBase, type ItemGrade, CLASS_GEAR, CLASS_GEAR_DROP_FAVOR, baseKind, JEWEL_SLOTS, TWO_HAND_EXTRA_OPTIONS, JEWEL_BASE, OLD_JEWEL_BASE, SKILL_OPTION_SLOTS } from '../data/items';
import { ANY_POTION, SET_AFFIX_TIER, SETS, setById } from '../data/sets';
import type { ClassId } from '../data/classes';
import { LEARNABLE_SKILLS, SKILLS, type LearnableSkillId } from '../data/skills';
import { pick, randInt, randRange, weightedPick, type Rng } from './rng';

export interface Affix {
  id: string;
  /** 단계 I~V (1~5) */
  tier: number;
  /** I단계 기준 굴린 값 */
  roll: number;
  /** 특정 스킬 레벨 옵션의 대상 */
  skill?: LearnableSkillId;
}

export interface Item {
  uid: string;
  baseId: string;
  name: string;
  grade: ItemGrade;
  slot: EquipSlot;
  itemLevel: number;
  reqLevel: number;
  reqStr: number;
  damage?: { min: number; max: number };
  defense?: number;
  /** 양손 무기 */
  twoHanded?: boolean;
  /** 기본으로 붙어 있는 능력 */
  implicit?: { stat: StatKey; value: number; text: string };
  /** 강화 단계 (Phase 3) */
  enhance: number;
  /** 스킬 옮기기에 실패한 횟수 (다음 성공 확률이 오름) / 성공한 횟수 (골드가 비싸짐) — core/skillMove.ts */
  skillFails?: number;
  skillMoves?: number;
  affixes: Affix[];
  /** 세트 아이템이면 세트 id */
  setId?: string;
  /** 잠금: 일괄 판매·파괴에서 빠진다 */
  locked?: boolean;
  /** 유니크 품질 0~1 (1 = 완벽) */
  quality?: number;
  /** 디자인 번호 (같은 종류·단계라도 모양·색이 다름). 유니크는 이름마다 고정 */
  look?: number;
  /** 방어구 요구 활력 (아이템마다 무작위). 없으면 단계 기본값 */
  reqVit?: number;
  /** 테스트 도구로 받은 아이템 (끼고 세운 기록은 순위에 못 올림) */
  test?: boolean;
}

let uidCounter = 0;
function newUid(rng: Rng): string {
  uidCounter++;
  return `${Date.now().toString(36)}-${uidCounter.toString(36)}-${Math.floor(rng.next() * 1e6).toString(36)}`;
}

export type ReqStat = 'str' | 'dex' | 'int' | 'vit';
export interface ItemRequirement {
  stat: ReqStat;
  value: number;
  /** true = 모자라도 낄 수 있음 (방어구: 방어력 감소) */
  soft: boolean;
}

const STAT_NAMES: Record<ReqStat, string> = { str: '힘', dex: '민첩', int: '지능', vit: '활력' };
export function reqStatName(s: ReqStat): string {
  return STAT_NAMES[s];
}

/** 아이템 착용 요구 스탯 (없으면 null) */
export function itemRequirement(item: Pick<Item, 'baseId' | 'slot' | 'reqStr'> & { reqVit?: number }): ItemRequirement | null {
  const kind = item.baseId.replace(/\d$/, '');
  const tier = Number(/(\d)$/.exec(item.baseId)?.[1] ?? 1);
  const R = REQUIREMENTS;
  if (JEWEL_SLOTS.includes(item.slot)) return null;
  if (kind === 'bow') return { stat: 'str', value: item.reqStr || R.casterByTier[tier], soft: false };
  if (kind === 'quiver') return { stat: 'str', value: R.casterByTier[tier], soft: false };
  if (kind === 'staff' || kind === 'orb' || kind === 'bonedagger' || kind === 'skull') return { stat: 'int', value: R.casterByTier[tier], soft: false };
  if (item.slot === 'weapon') return item.reqStr ? { stat: 'str', value: item.reqStr, soft: false } : null;
  const mul = R.armorSlotMul[item.slot] ?? 1;
  return { stat: 'vit', value: item.reqVit ?? Math.round(R.armorVitByTier[tier] * mul), soft: true };
}

/** 방어구 활력이 모자랄 때 방어력 배율 (1 = 그대로) */
export function softDefenseMul(item: Pick<Item, 'baseId' | 'slot' | 'reqStr'> & { reqVit?: number }, vit: number): number {
  const r = itemRequirement(item);
  if (!r || !r.soft || vit >= r.value) return 1;
  return 1 - Math.min(REQUIREMENTS.softDefenseMax, (r.value - vit) * REQUIREMENTS.softDefensePerPoint) / 100;
}

export function affixDef(id: string): AffixDef {
  const d = AFFIXES.find((a) => a.id === id);
  if (!d) throw new Error(`알 수 없는 옵션: ${id}`);
  return d;
}

/** 단계를 반영한 실제 옵션 값 */
export function affixValue(a: Affix): number {
  const d = affixDef(a.id);
  if (d.fixed !== undefined) return d.fixed;
  // 스킬 레벨 옵션: Ⅰ = +1, Ⅱ 이상 = +2 (유저 결정)
  if (SKILL_AFFIX_STATS.includes(d.stat)) return a.tier >= 2 ? 2 : 1;
  if (d.steps) return a.roll;
  const v = a.roll * (1 + AFFIX_TIERS.perTierBonus * (a.tier - 1));
  const p = Math.pow(10, d.decimals);
  return Math.max(d.decimals ? 1 / p : 1, Math.round(v * p) / p);
}

/** 굴림의 바탕: 레벨이 낮으면 작은 배율, 옵션 수치 배율 */
export function rollOf(def: AffixDef, itemLevel: number, base: number): number {
  // 스킬 레벨·스킬 강화 옵션은 수치 배율 없음
  const vMul = SKILL_AFFIX_STATS.includes(def.stat) || def.stat === 'skillMod' || def.noValueMul ? 1 : AFFIX_VALUE_MUL;
  return (base * affixLevelMul(def, itemLevel) + def.perLevel * itemLevel) * vMul;
}

/** 옵션에 품질 배율이 곱해지는 등급 */
export const hasQuality = (g: ItemGrade): boolean => g === 'unique' || g === 'set';

/** 품질 배율이 곱해지는 옵션인지 (스킬 옵션은 빼고) */
export const qualityApplies = (d: AffixDef): boolean => !d.steps && d.stat !== 'skillLevel' && d.stat !== 'classSkills' && d.stat !== 'skillMod';

/** 이 옵션이 같은 등급·같은 레벨 아이템에서 나올 수 있는 최고 값 (유저 12-29: 최고가 몇인지 몰라 헷갈림). 늘 같은 값인 옵션은 null */
export function affixMax(item: Pick<Item, 'grade' | 'itemLevel'> & { slot?: EquipSlot }, a: Affix): number | null {
  const d = affixDef(a.id);
  if (d.fixed !== undefined) return null;
  if (d.steps) {
    const s = stepsOf(d, item.grade);
    return Math.max(a.roll, s[s.length - 1][0]);
  }
  const weights = item.grade === 'unique' ? AFFIX_TIERS.uniqueDropWeights : AFFIX_TIERS.dropWeights;
  const tier = item.grade === 'set' ? SET_AFFIX_TIER : Math.max(...Object.keys(weights).map(Number).filter((t) => weights[t] > 0));
  const roll = rollOf(d, optionLevel(d, item.slot, item.itemLevel), d.max) * (hasQuality(item.grade) && qualityApplies(d) ? UNIQUE_QUALITY.max : 1);
  // 효과가 멈추는 곳(cap)보다 크게 붙어도 소용없으니 거기까지. 예전 아이템이 지금 최고보다 크면 그 값이 최고
  return Math.max(affixValue(a), Math.min(d.cap ?? Infinity, affixValue({ id: a.id, tier, roll })));
}

export function affixText(a: Affix): string {
  const d = affixDef(a.id);
  const skillName = a.skill ? SKILLS[a.skill].name : '';
  return d.text.replace('{v}', String(affixValue(a))).replace('{s}', skillName);
}

function poolsForGrade(grade: ItemGrade): Set<string> {
  if (grade === 'normal') return new Set(['common']);
  if (grade === 'rare') return new Set(['common', 'rare']);
  return new Set(['common', 'rare', 'unique']);
}

const stepsOf = (d: AffixDef, grade: ItemGrade): AffixStep[] => d.steps![grade === 'normal' ? 'rare' : grade];

/** 정해진 숫자로만 나오는 옵션: 운(0~1, 높을수록 좋음)에 맞는 숫자 */
export function stepAt(def: AffixDef, grade: ItemGrade, luck: number): Pick<Affix, 'tier' | 'roll'> {
  const steps = stepsOf(def, grade);
  let left = luck * steps.reduce((sum, s) => sum + s[1], 0);
  const s = steps.find((x) => (left -= x[1]) < 0) ?? steps[steps.length - 1];
  return { tier: s[2], roll: s[0] };
}

export function rollAffix(def: AffixDef, itemLevel: number, rng: Rng, grade: ItemGrade, tier?: number, favorCls?: ClassId): Affix {
  if (def.steps) return { id: def.id, ...stepAt(def, grade, rng.next()) };
  // 스킬 레벨 옵션은 단계를 따로 굴린다 (유니크 최소 Ⅱ단계 규칙과 상관없이 Ⅱ = +2는 드물게)
  const t = SKILL_AFFIX_STATS.includes(def.stat) ? (rng.next() < SKILL_AFFIX_TIER2_CHANCE ? 2 : 1) : (tier ?? Number(weightedPick(rng, AFFIX_TIERS.dropWeights as Record<string, number>)));
  const roll = rollOf(def, itemLevel, randRange(rng, def.min, def.max));
  const a: Affix = { id: def.id, tier: t, roll };
  if (def.stat === 'skillLevel') {
    // 각성기 레벨은 장비로 따로 오르지 않는다
    const all = LEARNABLE_SKILLS.filter((id) => SKILLS[id].kind !== 'awaken');
    const own = favorCls && rng.next() < CLASS_AFFIX_FAVOR ? all.filter((id) => (SKILLS[id].cls ?? 'berserker') === favorCls) : [];
    a.skill = pick(rng, own.length ? own : all);
  }
  return a;
}

/** 아이템 레벨에 맞는 기본 아이템 고르기 (가장 높은 단계 2개 중 하나) */
export function pickBase(itemLevel: number, rng: Rng, slot?: EquipSlot, favorCls?: ClassId): ItemBase {
  const s = slot ?? (weightedPick(rng, SLOT_DROP_WEIGHTS) as EquipSlot);
  // 무기·보조: 대개 내 직업 종류 (CLASS_GEAR_DROP_FAVOR), 아니면 아무 직업 종류
  const own = favorCls && (s === 'weapon' || s === 'offhand') ? CLASS_GEAR[favorCls]?.[s] ?? [] : [];
  const kinds = own.length && rng.next() < CLASS_GEAR_DROP_FAVOR ? own : null;
  const eligible = ITEM_BASES.filter((b) => b.slot === s && !b.legacy && b.levelReq <= Math.max(1, itemLevel) && b.levelReq < 999 && (!kinds || kinds.includes(baseKind(b.id))));
  const levels = [...new Set(eligible.map((b) => b.levelReq))].sort((x, y) => y - x).slice(0, 2);
  const chosenLevel = levels.length > 1 && rng.next() < 0.35 ? levels[1] : levels[0];
  return pick(rng, eligible.filter((b) => b.levelReq === chosenLevel));
}

/** 직업 전용 옵션이면 그 직업 (아니면 null) */
/** 이 아이템에 그 직업 스킬 옵션(직업 스킬·스킬 레벨·스킬 강화)이 붙어 있는지 (가방에서 ★ 표시) */
export function hasClassSkillAffix(item: Item, cls: ClassId): boolean {
  return item.affixes.some((a) => {
    const d = affixDef(a.id);
    if (d.stat === 'skillLevel') return !!a.skill && (SKILLS[a.skill].cls ?? 'berserker') === cls;
    return affixClass(d) === cls;
  });
}

function affixClass(d: AffixDef): ClassId | null {
  if (d.stat === 'classSkills') return d.cls ?? 'berserker';
  if (d.stat === 'skillMod' && d.skill) return (SKILLS[d.skill as LearnableSkillId].cls ?? 'berserker') as ClassId;
  return null;
}

type Implicit = NonNullable<Item['implicit']>;
const implicitOf = (d: { stat: StatKey; text: string }, value: number): Implicit => ({ stat: d.stat, value, text: d.text.replace('{v}', String(value)) });

/** 장신구 기본 옵션: 등급이 범위를, 품질(0~1)이 그 안의 값을 정한다. 장신구가 아니면 null */
export function jewelBase(slot: EquipSlot, grade: ItemGrade, quality: number): Implicit | null {
  const d = JEWEL_BASE[slot as keyof typeof JEWEL_BASE];
  if (!d) return null;
  const [lo, hi] = d.range[grade];
  return implicitOf(d, Math.round(lo + (hi - lo) * quality));
}

/** 이 장신구의 기본 옵션이 나올 수 있는 범위 (예전 기본 옵션이면 null) */
export function jewelRange(item: Item): [number, number] | null {
  const d = JEWEL_BASE[item.slot as keyof typeof JEWEL_BASE];
  return d && item.implicit?.stat === d.stat ? d.range[item.grade] : null;
}

/**
 * 화면에 보이는 품질 (0~1): 장신구 기본 옵션이 나올 수 있는 범위에서 어디쯤인지. 장신구가 아니거나 예전 기본 옵션이면 null
 * (유저 12-31: 무기·방어구의 기본 수치는 고정이라 품질은 장신구에만. 안에서 쓰는 item.quality 는 그대로)
 */
export function jewelQuality(item: Item): number | null {
  const range = jewelRange(item);
  if (!range || !item.implicit) return null;
  const [lo, hi] = range;
  return Math.max(0, Math.min(1, (item.implicit.value - lo) / (hi - lo)));
}

/** 불러온 장신구: 새 기본 옵션은 범위 안으로만 맞추고, 예전 것은 그 단계의 예전 값 그대로 */
export function savedJewelBase(item: Item): Implicit | undefined {
  const range = jewelRange(item);
  if (range && item.implicit) {
    const v = item.implicit.value;
    return implicitOf(JEWEL_BASE[item.slot as keyof typeof JEWEL_BASE], typeof v === 'number' && v === v ? Math.max(range[0], Math.min(range[1], Math.round(v))) : range[0]);
  }
  const old = OLD_JEWEL_BASE[item.slot as keyof typeof OLD_JEWEL_BASE];
  const tier = Number(/(\d)$/.exec(item.baseId)?.[1] ?? 0);
  return old && old.values[tier - 1] !== undefined ? implicitOf(old, old.values[tier - 1]) : undefined;
}

/** favorCls: 줍는 캐릭터 직업 (직업 전용 옵션이 그쪽으로 조금 더 붙음) */
/** onlySkills: 유니크의 스킬 옵션을 이 스킬들 중에서만 (균열 보스 덤) */
export function generateItem(level: number | GearLevel, grade: ItemGrade, rng: Rng, slot?: EquipSlot, favorCls?: ClassId, onlySkills?: LearnableSkillId[]): Item {
  const favor = (d: AffixDef, used: Set<string>, pool: AffixDef[]): AffixDef => {
    const dc = affixClass(d);
    if (!favorCls || !dc || dc === favorCls || rng.next() >= CLASS_AFFIX_FAVOR) return d;
    const alt = pool.filter((x) => x.stat === d.stat && affixClass(x) === favorCls && !used.has(x.id));
    return alt.length ? pickWeighted(alt, rng) : d;
  };
  // 세트: 세트와 부위를 먼저 고른다 (슬롯이 정해져 있으면 그 슬롯의 세트 부위만)
  let setPiece: { setId: string; name: string; slot: EquipSlot } | null = null;
  if (grade === 'set') {
    const pieces = SETS.flatMap((s) => s.pieces.map((p) => ({ setId: s.id, name: p.name, slot: p.slot }))).filter((p) => !slot || p.slot === slot);
    if (pieces.length) setPiece = pick(rng, pieces);
    else grade = 'rare';
  }
  const s = setPiece?.slot ?? slot ?? (weightedPick(rng, SLOT_DROP_WEIGHTS) as EquipSlot);
  const itemLevel = typeof level === 'number' ? level : JEWEL_SLOTS.includes(s) ? level.jewel : level.gear;
  const base = pickBase(itemLevel, rng, s, favorCls);
  const rules = GRADE_RULES[grade];
  // 유니크 무기·갑옷은 추가 옵션 말고 스킬 옵션 1개가 더 (보조무기·장신구는 추가 옵션만)
  const skillSlot = grade === 'unique' && SKILL_OPTION_SLOTS.includes(base.slot);
  const count = randInt(rng, rules.options.min, rules.options.max) + (skillSlot ? 1 : 0) + (base.twoHanded && grade !== 'normal' ? TWO_HAND_EXTRA_OPTIONS : 0);
  const pools = poolsForGrade(grade);
  const melee = base.slot === 'weapon' && !base.implicit && !base.id.startsWith('bow');
  const candidates = AFFIXES.filter((d) => !d.legacy && pools.has(d.pool) && (!d.slots || d.slots.includes(base.slot)) && (!d.meleeOnly || melee) && !(base.slot === 'weapon' && WEAPON_NEVER[baseKind(base.id)]?.includes(d.id)));
  const affixes: Affix[] = [];
  const lvOf = (d: AffixDef) => optionLevel(d, base.slot, itemLevel);
  const used = new Set<string>();
  if (skillSlot) {
    // 방어구 = 스킬 레벨만 (유저 결정 2027-01-02). 무기에 붙을 특별 옵션은 아직 이야기 중이라 전 그대로
    const only = onlySkills?.length ? onlySkills : null;
    const uniq = candidates.filter((d) => d.pool === 'unique' && (base.slot === 'weapon' || d.stat === 'skillLevel') && (!only || !d.skill || only.includes(d.skill as LearnableSkillId)));
    const d = favor(pickWeighted(uniq, rng), used, uniq);
    // 유니크 전용 옵션은 최소 Ⅱ단계
    affixes.push(rollAffix(d, lvOf(d), rng, grade, Math.max(2, Number(weightedPick(rng, AFFIX_TIERS.uniqueDropWeights as Record<string, number>))), favorCls));
    if (only && affixes[0].skill) affixes[0].skill = pick(rng, only);
    used.add(d.id);
  }
  // 스킬 관련 옵션(스킬 레벨·직업 스킬·스킬 강화·변형)은 아이템당 1개까지 (유저 결정)
  const isSkillAff = (d: AffixDef) => d.stat === 'skillLevel' || d.stat === 'classSkills' || d.stat === 'skillMod';
  let skillTaken = !skillSlot || affixes.some((a) => isSkillAff(affixDef(a.id)));
  // 세트: 부위마다 정해진 옵션 (수치·단계만 무작위)
  const fixed = setPiece ? setById(setPiece.setId)?.pieces.find((p) => p.name === setPiece!.name)?.affixes : undefined;
  if (fixed) {
    affixes.length = 0;
    for (const id of fixed) {
      const d = affixDef(id === ANY_POTION ? pick(rng, POTION_AFFIXES) : id);
      affixes.push(rollAffix(d, lvOf(d), rng, grade, SET_AFFIX_TIER, favorCls));
    }
  }
  while (!fixed && affixes.length < count) {
    const left = candidates.filter((d) => !used.has(d.id) && !(skillTaken && isSkillAff(d)));
    if (!left.length) break;
    const d = favor(pickWeighted(left, rng), used, left);
    used.add(d.id);
    if (isSkillAff(d)) skillTaken = true;
    // 유니크는 Ⅱ·Ⅲ 만 (AFFIX_TIERS.uniqueDropWeights)
    affixes.push(rollAffix(d, lvOf(d), rng, grade, grade === 'unique' ? Number(weightedPick(rng, AFFIX_TIERS.uniqueDropWeights as Record<string, number>)) : undefined, favorCls));
  }

  // 품질: 유니크·세트 = 수치 옵션 전체에 같은 배율, 장신구(모든 등급) = 기본 옵션 값
  let quality: number | undefined;
  const jewel = JEWEL_SLOTS.includes(base.slot);
  if (hasQuality(grade) || jewel) quality = Math.pow(rng.next(), UNIQUE_QUALITY.curve);
  if (hasQuality(grade) && quality !== undefined) {
    const Q = UNIQUE_QUALITY;
    const mul = Q.min + (Q.max - Q.min) * quality;
    for (const a of affixes) if (qualityApplies(affixDef(a.id))) a.roll *= mul;
  }

  let name = base.name;
  if (grade === 'rare') name = `${pick(rng, RARE_PREFIXES)} ${base.name}`;
  else if (grade === 'unique') name = pick(rng, UNIQUE_NAMES[base.slot]);
  else if (grade === 'set' && setPiece) name = setPiece.name;

  // 요구 레벨은 5 단위 (유저 결정 12-31: 1 · 5 · 10 … 50)
  // 장신구는 요구 레벨이 없다 (유저 결정 12-29: 누구나 바로 낄 수 있게)
  const reqLevel = jewel ? 1 : gearStep(itemLevel);

  // 방어구(투구·갑옷·장갑·신발)는 디자인 × 색이 무작위 (액트와 상관없이, 유저 결정)
  const looks = isLookPart(base.slot) ? randomDesignCount(base.slot) * ARMOR_COLOR_COUNT : JEWEL_SLOTS.includes(base.slot) ? ITEM_LOOKS.jewel : ITEM_LOOKS.gear;
  let look = randInt(rng, 0, looks - 1);
  if (grade === 'unique' || grade === 'set') {
    let h = 0;
    for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    look = h % looks;
  }
  const gm = GRADE_BASE_MUL[grade];
  // 방어구: 요구 활력 무작위, 높게 나오면 방어력도 높게
  let reqVit: number | undefined;
  let defRoll = 1;
  if (base.defense !== undefined && base.slot !== 'weapon') {
    const R = REQUIREMENTS;
    const t = Number(/(\d)$/.exec(base.id)?.[1] ?? 1);
    const f = randRange(rng, R.vitRoll.low, R.vitRoll.high);
    reqVit = Math.max(1, Math.round(R.armorVitByTier[t] * (R.armorSlotMul[base.slot] ?? 1) * f));
    defRoll = R.vitRoll.defLow + ((R.vitRoll.defHigh - R.vitRoll.defLow) * (f - R.vitRoll.low)) / (R.vitRoll.high - R.vitRoll.low);
  }
  const ilvMul = 1 + (ITEM_LEVEL_BASE_PCT / 100) * Math.max(0, itemLevel - base.levelReq);
  return {
    uid: newUid(rng),
    baseId: base.id,
    look,
    name,
    grade,
    slot: base.slot,
    itemLevel,
    reqLevel,
    reqStr: base.strReq,
    damage: base.damage ? { min: Math.round(base.damage.min * gm * ilvMul), max: Math.round(base.damage.max * gm * ilvMul) } : undefined,
    defense: base.defense !== undefined ? Math.round(base.defense * gm * defRoll * ilvMul) : undefined,
    reqVit,
    twoHanded: base.twoHanded,
    implicit: jewelBase(base.slot, grade, quality ?? 0) ?? (base.implicit ? { ...base.implicit } : undefined),
    enhance: 0,
    affixes,
    setId: setPiece?.setId,
    quality,
  };
}

/** 옵션 없는 일반 등급 아이템 (새 캐릭터 시작 무기 등) */
export function makeBaseItem(baseId: string, rng: Rng): Item {
  const base = ITEM_BASES.find((b) => b.id === baseId);
  if (!base) throw new Error('unknown base ' + baseId);
  const quality = JEWEL_SLOTS.includes(base.slot) ? Math.pow(rng.next(), UNIQUE_QUALITY.curve) : undefined;
  return {
    uid: newUid(rng),
    baseId: base.id,
    name: base.name,
    grade: 'normal',
    slot: base.slot,
    itemLevel: 1,
    reqLevel: JEWEL_SLOTS.includes(base.slot) ? 1 : base.levelReq,
    reqStr: base.strReq,
    damage: base.damage ? { ...base.damage } : undefined,
    defense: base.defense,
    twoHanded: base.twoHanded,
    implicit: jewelBase(base.slot, 'normal', quality ?? 0) ?? (base.implicit ? { ...base.implicit } : undefined),
    enhance: 0,
    affixes: [],
    ...(quality !== undefined ? { quality } : {}),
  };
}

function pickWeighted(defs: AffixDef[], rng: Rng): AffixDef {
  const total = defs.reduce((s, d) => s + d.weight, 0);
  let r = rng.next() * total;
  for (const d of defs) {
    r -= d.weight;
    if (r < 0) return d;
  }
  return defs[defs.length - 1];
}
