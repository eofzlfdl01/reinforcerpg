// 저장 데이터 구조 (설계서 16장): 캐릭터 3슬롯(저마다 개인창고) + 계정창고.
// [ONLINE] SaveStore 인터페이스 구현을 서버 API로 바꾸면 온라인 저장이 된다.

import { SET_AFFIX_TIER, SET_MERGE } from '../data/sets';
import { ACCOUNT_STASH, STASH_TAB_SIZE } from '../data/economy';
import { INVENTORY } from '../data/player';
import { AFFIX_LEVEL_SCALE, AFFIX_TIERS, AFFIXES, HP_REGEN_MUL, OLD_MILD_FLOOR, OLD_POTION_V19, LOW_ATTACK_V9, LOW_STATS_V9, OLD_ATTACK_V7, OLD_FLAT_V3, OLD_STATS_V8, RANGES_V11, SKILL_AFFIX_STATS, type OldRange } from '../data/affixes';
import { REMOVED_SKILLS, SKILLS, hasOwnButton, type LearnableSkillId } from '../data/skills';
import { createCharacter, respecSkills, type Character } from './character';
import { affixDef, hasQuality, jewelBase, jewelRange, qualityApplies, rollOf, savedJewelBase, stepAt, type Item } from './items';
import { SeededRng } from './rng';
import { fixCharacter, fixItem, maxRoll, within } from './saveCheck';
import { checkSeal } from './saveSeal';
import { SAVE_CHECK } from '../data/saveCheck';
import type { WeeklyDone } from './weeklyBoss';
import { ARMOR_BASE_MUL, CLASS_GEAR, ITEM_BASES, JEWEL_SLOTS, LEGACY_TO, MACE_DAMAGE_MUL, OLD_RING_V19, SET_BASE_MUL_V11, GRADE_BASE_MUL, UNIQUE_QUALITY, baseKind, fitUniqueName } from '../data/items';

/** 예전 저장은 불러올 때 한 번만 고침. 2 = 둔기 피해 1.35배, 3 = 유니크 품질 0.7~1.3배 → 1.0~1.3배, 4 = 고정 방어·체력 옵션 줄임 + 방어구 본체 1.35배, 5 = 처음 안내를 캐릭터마다 기억, 6 = 저장 도장(saveSeal), 7 = 개인창고가 생김 (그전부터 하던 저장은 계정창고 100칸 그대로), 8 = 공격 옵션 줄임, 9 = 스탯 옵션 줄임, 10 = 줄인 옵션을 조금 올림, 11 = 세트 옵션에도 품질, 12 = 레어 < 세트 < 유니크 규칙 (단계·옵션 범위·세트 방어력과 장신구 기본 옵션), 13 = 기본 버프 7개가 없어짐 (아이템의 그 스킬 옵션은 다른 스킬 것으로), 14 = 활은 힘 (궁수의 민첩 → 힘), 15 = 체력·마나 회복 옵션 정리 (흡수 % → 타격 시·처치 시, 반지·목걸이에만), 16 = 초당 체력 회복 옵션 1/3, 17 = 주간 보스 기록을 캐릭터마다, 18 = 보스 제단이 준보스 셋, 19 = 캐릭터 5칸 (옛 버전 게임이 열어서 4·5번을 지우지 못하게) */
export const SAVE_VERSION = 21;
export const CHARACTER_SLOTS = 5;

export interface SaveData {
  version: number;
  characters: (Character | null)[];
  /** 계정창고 (모든 캐릭터 공유). 배열 길이 = 열린 칸 수 */
  stash: (Item | null)[];
  /** 창고 골드 (모든 캐릭터 공유: 본캐가 번 골드로 부캐 지원) */
  stashGold: number;
  lastSlot: number;
  /** 밖에서 고친 적이 있는 저장. 게임은 그대로 되지만 [ONLINE] 순위에는 못 올림 */
  edited?: boolean;
  /** 이번 주 순위에 이미 올린 기록 (core/rank.ts) */
  rankSent?: { week: number; score: number };
}

export interface SaveStore {
  load(): Promise<SaveData | null>;
  save(data: SaveData): Promise<void>;
  /** 통째로 바꾸기 전 저장을 남겨 둠 */
  keep?(data: SaveData): Promise<void>;
}

export function createEmptySave(): SaveData {
  return {
    version: SAVE_VERSION,
    characters: new Array(CHARACTER_SLOTS).fill(null),
    stash: new Array(ACCOUNT_STASH.start).fill(null),
    stashGold: 0,
    lastSlot: 0,
  };
}

/** 예전 버전 저장이나 빠진 값을 채워서 항상 올바른 모양으로 만든다 */
export function normalizeSave(raw: unknown): SaveData {
  const base = createEmptySave();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<SaveData>;
  // 도장이 안 맞음 = 게임 밖에서 고침 (아래에서 옛 저장을 고치기 전에 확인). 도장은 버전 6부터 언제나 있음
  const seal = checkSeal(r);
  if (r.edited || seal === 'bad' || (seal === 'none' && (r.version ?? 1) >= 6)) base.edited = true;
  if ((r.version ?? 1) < 2) boostOldMaces(r);
  if ((r.version ?? 1) < 3) raiseOldUniques(r);
  if ((r.version ?? 1) < 4) {
    rebalanceArmor(r);
    // 하루 동안 균열 시계가 느리게 가서 잘못 남은 기록은 지움 (하던 균열은 이번 판만 안 잼)
    for (const c of Array.isArray(r.characters) ? r.characters : []) {
      if (!c) continue;
      delete c.riftRecords;
      if (c.riftRun) delete c.riftRun.sec;
    }
  }
  if ((r.version ?? 1) < 5) {
    // 이미 키우던 캐릭터에게는 처음 안내를 다시 띄우지 않음 (갓 만든 1레벨은 새로 보여 줌)
    for (const c of Array.isArray(r.characters) ? r.characters : []) if (c && (c.level > 1 || c.guide?.length)) c.tutorialDone = c.coachOff = true;
  }
  const ver = r.version ?? 1;
  if (ver < 10) moveToV11(r, { ...(ver < 8 ? OLD_ATTACK_V7 : LOW_ATTACK_V9), ...(ver < 9 ? OLD_STATS_V8 : LOW_STATS_V9) });
  if (ver < 11) addSetQuality(r);
  if (ver < 12) applyGradeRule(r, ver === 11);
  if (ver < 13) moveRemovedSkills(r);
  if (ver < 14) archerToStrength(r);
  if (ver < 15) moveRecovery(r);
  if (ver < 16) for (const it of allItems(r)) for (const a of Array.isArray(it?.affixes) ? it.affixes : []) if (a.id === 'hpRegen') a.roll *= HP_REGEN_MUL;
  const chars = Array.isArray(r.characters) ? r.characters : [];
  // 보스 제단이 준보스 셋을 잡아야 깨어나게 바뀜: 이미 깬 장은 처음부터
  if (ver < 18) for (const ch of chars) for (const p of Object.values(ch?.progress ?? {})) if (p?.bossKilled) p.subbossKills = [];
  if (ver < 20) moveJewelsV20(r, ver >= 12);
  if (ver < 21) skillOptionsToLevels(r);
  if (ver < 17) weeklyToHero(r);
  // 이미 하던 캐릭터에게는 버튼 설명을 띄우지 않음
  if (ver < 19) for (const ch of chars) if (ch && (ch.tutorialDone || ch.level > 1)) ch.fieldTips = true;
  base.characters = base.characters.map((_, i) => (chars[i] ? fixCharacter(normalizeCharacter(chars[i] as Character)) : null));
  // 계정창고 칸 수: 나뉘기 전 저장은 100칸, 그 뒤로는 저장된 만큼 (탭 단위) // [ONLINE] 산 칸 수는 결제 기록으로 확인
  const S = ACCOUNT_STASH;
  const old = Array.isArray(r.stash) ? r.stash : [];
  const size = (r.version ?? 1) < 7 ? S.before : Math.max(S.start, Math.min(S.max, Math.ceil(old.length / STASH_TAB_SIZE) * STASH_TAB_SIZE));
  base.stash = Array.from({ length: size }, (_, i) => fixItem(cleanItem(old[i] ?? null)));
  base.stashGold = Math.floor(within(r.stashGold, 0, SAVE_CHECK.maxGold));
  base.lastSlot = typeof r.lastSlot === 'number' ? r.lastSlot : 0;
  // 층이 생기기 전에 올린 기록은 자리가 바뀌어서 다시 올림
  if (typeof r.rankSent?.week === 'number' && typeof r.rankSent.score === 'number') base.rankSent = { week: r.rankSent.week, score: r.rankSent.score };
  return base;
}

/** 주간 보스 기록이 계정에 하나이던 저장: 마지막으로 하던 캐릭터가 받은 것으로 */
function weeklyToHero(r: Partial<SaveData> & { weekly?: WeeklyDone }): void {
  const list = Array.isArray(r.characters) ? r.characters : [];
  const c = list[r.lastSlot ?? 0] ?? list.find((x) => x);
  if (c && r.weekly) c.weekly = r.weekly;
}

/** 저장 안의 모든 아이템 (창고 + 캐릭터마다 가방·장비 + 하던 균열 바닥) */
function allItems(r: Partial<SaveData>): (Item | null | undefined)[] {
  const items: (Item | null | undefined)[] = [...(Array.isArray(r.stash) ? r.stash : [])];
  for (const c of Array.isArray(r.characters) ? r.characters : []) {
    if (!c) continue;
    items.push(...(c.inventory ?? []), ...(c.stash ?? []), ...(c.shelf?.items ?? []), ...Object.values(c.equipment ?? {}));
    for (const g of c.riftRun?.items ?? []) if (g.drop.kind === 'item') items.push(g.drop.item);
  }
  return items;
}

/** 가지고 있던 유니크도 같은 품질 %의 새 배율로 (예전 0.7~1.3배) */
function raiseOldUniques(r: Partial<SaveData>): void {
  const Q = UNIQUE_QUALITY;
  for (const it of allItems(r)) {
    if (!it || it.grade !== 'unique' || typeof it.quality !== 'number' || !Array.isArray(it.affixes)) continue;
    const k = (Q.min + (Q.max - Q.min) * it.quality) / (0.7 + 0.6 * it.quality);
    for (const a of it.affixes) {
      const st = AFFIXES.find((d) => d.id === a.id)?.stat;
      if (st && st !== 'skillLevel' && st !== 'classSkills' && st !== 'skillMod') a.roll *= k;
    }
  }
}

/**
 * 가지고 있던 세트에도 품질을 (한 번만): 굴려서 옵션에 곱한다.
 * 품질은 아이템 고유 번호로 정해서, 저장하기 전에 몇 번을 불러와도 (다른 기기에서도) 같은 값
 */
function addSetQuality(r: Partial<SaveData>): void {
  const Q = UNIQUE_QUALITY;
  for (const it of allItems(r)) {
    if (!it || it.grade !== 'set' || !Array.isArray(it.affixes)) continue;
    if (typeof it.quality !== 'number') {
      let h = 0;
      for (const ch of String(it.uid)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      it.quality = Math.pow(new SeededRng(h).next(), Q.curve);
    }
    const q = within(it.quality, 0, 1);
    for (const a of it.affixes) if (AFFIX_IDS.has(a.id) && (qualityApplies(affixDef(a.id)) || affixDef(a.id).steps)) a.roll *= Q.min + (Q.max - Q.min) * q;
  }
}

/** 가지고 있던 아이템도 새 수치로: 방어·체력 옵션은 같은 운(무작위 정도) 그대로 줄이고, 방어구 본체는 올림 (한 번만) */
function rebalanceArmor(r: Partial<SaveData>): void {
  for (const it of allItems(r)) {
    if (!it || !Array.isArray(it.affixes)) continue;
    if (it.defense) it.defense = Math.round(it.defense * ARMOR_BASE_MUL);
    const mid = (d: Omit<OldRange, 'mul'>) => oldSpan(d, it.itemLevel ?? 1).reduce((x, y) => x + y) / 2;
    for (const a of it.affixes) {
      const old = OLD_FLAT_V3[a.id];
      if (old) a.roll *= mid(RANGES_V11[a.id]) / mid(old);
    }
  }
}

/** 저장 버전 11까지의 굴림 범위 (배율 곱하기 전): 레벨당 증가가 있는 옵션만 레벨을 탔다 */
function oldSpan(d: Omit<OldRange, 'mul'>, L: number): [number, number] {
  const S = AFFIX_LEVEL_SCALE;
  const lv = d.perLevel > 0 ? S.floor + (1 - S.floor) * Math.min(1, L / S.fullAt) : 1;
  return [d.min * lv + d.perLevel * L, d.max * lv + d.perLevel * L];
}
/** 예전 범위에서 어디쯤 나왔는지 (운, 0~1) */
const luckIn = (roll: number, d: OldRange, L: number): number => {
  const [lo, hi] = oldSpan(d, L);
  return within((roll / d.mul - lo) / (hi - lo), 0, 1);
};
const qualityMul = (it: Item): number => UNIQUE_QUALITY.min + (UNIQUE_QUALITY.max - UNIQUE_QUALITY.min) * within(it.quality, 0, 1);

/** 가지고 있던 아이템의 공격 옵션·스탯을 같은 운 그대로 버전 11 범위로 (한 번만) */
function moveToV11(r: Partial<SaveData>, olds: Record<string, OldRange>): void {
  for (const it of allItems(r)) {
    if (!it || !Array.isArray(it.affixes)) continue;
    const L = it.itemLevel ?? 1;
    const q = it.grade === 'unique' ? qualityMul(it) : 1;
    for (const a of it.affixes) {
      if (!olds[a.id]) continue;
      const [lo, hi] = oldSpan(RANGES_V11[a.id], L);
      a.roll = (lo + (hi - lo) * luckIn(a.roll / q, olds[a.id], L)) * RANGES_V11[a.id].mul * q;
    }
  }
}

/**
 * 가지고 있던 아이템도 새 규칙으로 (한 번만, 유저 결정 12-30): 옵션은 같은 운 그대로 새 범위로,
 * 단계는 레어 Ⅰ·Ⅱ / 세트 Ⅱ / 유니크 Ⅱ·Ⅲ 로, 세트의 방어력과 장신구 기본 옵션은 레어와 유니크 가운데로
 */
function applyGradeRule(r: Partial<SaveData>, setsWereHigh: boolean): void {
  for (const it of allItems(r)) {
    if (!it || !Array.isArray(it.affixes)) continue;
    const L = it.itemLevel ?? 1;
    const q = hasQuality(it.grade) ? qualityMul(it) : 1;
    for (const a of it.affixes) {
      if (!AFFIX_IDS.has(a.id)) continue;
      const d = affixDef(a.id);
      const old = RANGES_V11[a.id];
      if (old) a.roll = rollOf(d, L, d.min + (d.max - d.min) * luckIn(a.roll / q, old, L)) * q;
      // 스킬 레벨 옵션의 단계는 다른 뜻 (Ⅰ = +1, Ⅱ = +2). 재련하던 때의 Ⅳ·Ⅴ 는 그대로
      if (d.fixed !== undefined || SKILL_AFFIX_STATS.includes(d.stat) || a.tier > 3) continue;
      if (it.grade === 'unique') a.tier = Math.max(2, a.tier);
      else a.tier = it.grade === 'set' ? SET_AFFIX_TIER : Math.min(2, a.tier);
    }
    if (it.grade !== 'set') continue;
    if (it.defense && setsWereHigh) it.defense = Math.round((it.defense * GRADE_BASE_MUL.set) / SET_BASE_MUL_V11);
    // 장신구: 12-29에 생긴 기본 옵션만 (그 전 것은 예전 값 그대로)
    if (jewelRange(it)) it.implicit = jewelBase(it.slot, 'set', within(it.quality, 0, 1)) ?? it.implicit;
  }
}

/** 없어진 버프의 유지비 옵션 → 그 자리를 이어받은 스킬의 "피해 +%" */
const UPKEEP_OPTIONS: Record<string, string> = {
  vCryUpkeep: 'battleCry', vFrenzyUpkeep: 'frenzy', vShieldUpkeep: 'holyShield', vArmorUpkeep: 'frostArmor', vArcaneUpkeep: 'arcanePower', vFocusUpkeep: 'focus', vBoneUpkeep: 'boneArmor',
};
/** 없어진 버프 7개의 스킬 옵션을 같은 직업의 다른 스킬 것으로 (한 번만, 유저 결정 12-30) */
function moveRemovedSkills(r: Partial<SaveData>): void {
  for (const it of allItems(r)) {
    if (!it || !Array.isArray(it.affixes)) continue;
    for (const a of it.affixes) {
      const to = REMOVED_SKILLS[UPKEEP_OPTIONS[a.id] ?? ''];
      if (to && !it.affixes.some((o) => o.id === `vDmg_${to}`)) {
        // 유지비 25~40% → 피해 15~25%: 같은 운 그대로
        const d = affixDef(`vDmg_${to}`);
        a.id = d.id;
        a.roll = d.min + (d.max - d.min) * within((a.roll - 25) / 15, 0, 1);
      }
      if (a.skill && REMOVED_SKILLS[a.skill]) a.skill = REMOVED_SKILLS[a.skill];
    }
  }
}

/**
 * 활은 이제 힘 (유저 결정 12-30, 한 번만): 궁수가 찍은 민첩과 힘을 서로 바꾸고, 궁수가 가진 장비와
 * 어디에 있든 활·화살통·사냥꾼 세트의 민첩 옵션은 힘으로. 힘 옵션이 이미 있으면 그대로 둔다 (민첩도 공속으로 쓸모 있음)
 */
function archerToStrength(r: Partial<SaveData>): void {
  const swap = (it: Item | null | undefined) => {
    if (!it || !Array.isArray(it.affixes) || it.affixes.some((a) => a.id === 'str')) return;
    for (const a of it.affixes) if (a.id === 'dex') a.id = 'str';
  };
  for (const it of allItems(r)) if (it?.baseId && (['bow', 'quiver'].includes(baseKind(it.baseId)) || it.setId === 'hunter')) swap(it);
  for (const c of Array.isArray(r.characters) ? r.characters : []) {
    if (c?.className !== 'archer') continue;
    if (c.stats) c.stats = { ...c.stats, str: c.stats.dex, dex: c.stats.str };
    for (const it of [...(c.inventory ?? []), ...(c.stash ?? []), ...Object.values(c.equipment ?? {})]) swap(it);
  }
}

/** 장신구가 아닌 곳에 붙어 있던 흡수가 바뀌는 옵션 (앞에서부터, 이미 붙어 있는 것은 건너뜀) */
const STEAL_TO: Record<string, string[]> = {
  weapon: ['dmgPct', 'crushing', 'atkPct', 'atkSpd'],
  normal: ['atkPct', 'atkFlat', 'atkSpd'], // 일반 무기에는 레어 옵션이 안 붙음
  gloves: ['hpPct', 'hpFlat', 'vit'],
};
/**
 * 회복 옵션을 새 숫자로 (한 번만, 유저 결정 12-30): 장신구는 같은 운 그대로 정해진 숫자 중 하나로,
 * 무기·장갑에 붙은 체력 흡수는 같은 운의 다른 옵션으로
 */
function moveRecovery(r: Partial<SaveData>): void {
  for (const it of allItems(r)) {
    if (!it || !Array.isArray(it.affixes)) continue;
    const L = it.itemLevel ?? 1;
    const q = hasQuality(it.grade) ? qualityMul(it) : 1;
    for (const a of it.affixes) {
      if (!AFFIX_IDS.has(a.id)) continue;
      const d = affixDef(a.id);
      if (!d.steps && a.id !== 'mLifeSteal') continue;
      const lo = rollOf(d, L, d.min) * q;
      const luck = within((a.roll - lo) / (rollOf(d, L, d.max) * q - lo), 0, 1);
      if (JEWEL_SLOTS.includes(it.slot)) {
        // 단계까지 합친 운: 높은 단계가 나올 확률만큼이 위쪽
        const w = it.grade === 'unique' ? AFFIX_TIERS.uniqueDropWeights : AFFIX_TIERS.dropWeights;
        const high = it.grade === 'set' ? 0 : w[it.grade === 'unique' ? 3 : 2] / 100;
        const isHigh = high > 0 && a.tier >= (it.grade === 'unique' ? 3 : 2);
        Object.assign(a, stepAt(d, it.grade, isHigh ? 1 - high + high * luck : (1 - high) * luck));
        continue;
      }
      const list = STEAL_TO[it.slot === 'weapon' && it.grade === 'normal' ? 'normal' : it.slot] ?? STEAL_TO.gloves;
      const to = affixDef(list.find((id) => !it.affixes.some((o) => o.id === id)) ?? list[0]);
      a.id = to.id;
      a.roll = rollOf(to, L, to.min + (to.max - to.min) * luck) * q;
    }
  }
}

/**
 * 반지 기본 옵션은 올라간 새 범위로, 물약 회복량은 줄어든 새 범위로, 둘 다 같은 운 그대로 (한 번만, 유저 결정 2027-01-02)
 * graded = 버전 12 이상. 그 전 저장은 applyGradeRule 이 세트 반지와 물약 회복량을 이미 지금 범위로 옮겼다
 */
function moveJewelsV20(r: Partial<SaveData>, graded: boolean): void {
  for (const it of allItems(r)) {
    if (!it || !Array.isArray(it.affixes)) continue;
    const old = OLD_RING_V19[it.grade];
    if (it.slot === 'ring' && it.implicit?.stat === 'dmgPct' && old && (graded || it.grade !== 'set')) it.implicit = jewelBase('ring', it.grade, within((it.implicit.value - old[0]) / (old[1] - old[0]), 0, 1)) ?? it.implicit;
    const q = hasQuality(it.grade) ? qualityMul(it) : 1;
    for (const a of it.affixes) {
      if (a.id !== 'jPotion' || !graded) continue;
      const O = OLD_POTION_V19;
      const lv = (OLD_MILD_FLOOR + (1 - OLD_MILD_FLOOR) * Math.min(1, (it.itemLevel ?? 1) / 50)) * O.mul * q;
      const d = affixDef(a.id);
      a.roll = (d.min + (d.max - d.min) * within((a.roll / lv - O.min) / (O.max - O.min), 0, 1)) * q;
    }
  }
}

/**
 * 스킬 옵션을 새 규칙으로 (한 번만, 유저 결정 2027-01-02): 방어구에 붙은 것은 전부 그 스킬의 레벨로. 무기는 그대로.
 * 제일 높은 단계(Ⅲ)였으면 +2, 아니면 +1
 */
function skillOptionsToLevels(r: Partial<SaveData>): void {
  for (const it of allItems(r)) {
    if (!it || it.slot === 'weapon' || !Array.isArray(it.affixes)) continue;
    for (const a of it.affixes) {
      if (!AFFIX_IDS.has(a.id)) continue;
      const d = affixDef(a.id);
      if (d.stat !== 'skillMod' || !d.skill) continue;
      const tier = a.tier >= 3 ? 2 : 1;
      Object.assign(a, { id: 'skillLevel', tier, roll: tier, skill: d.skill });
    }
  }
}

/** 저장된 둔기는 피해 숫자를 아이템이 갖고 있어서 새 배율을 직접 곱한다 (한 번만: 저장 버전 2부터는 안 함) */
function boostOldMaces(r: Partial<SaveData>): void {
  for (const it of allItems(r)) {
    if (!it?.damage || !it.baseId || baseKind(it.baseId) !== 'mace') continue;
    it.damage = { min: Math.round(it.damage.min * MACE_DAMAGE_MUL), max: Math.round(it.damage.max * MACE_DAMAGE_MUL) };
  }
}

/** 없어진 옵션(예: 잠깐 있었던 '아이템 드랍 확률')은 지운다 */
function cleanItem(it: Item | null): Item | null {
  if (!it) return null;
  // 망가진 아이템(옵션 목록이 없음)은 버린다
  if (!Array.isArray(it.affixes) || !it.baseId) return null;
  it.affixes = it.affixes.filter((a) => AFFIX_IDS.has(a.id));
  convertLegacyWeapon(it);
  // 양손 여부는 지금 기본 아이템을 따름 (활·지팡이가 양손 → 한손으로 바뀜)
  const base = ITEM_BASES.find((b) => b.id === it.baseId);
  if (base && base.slot === 'weapon') it.twoHanded = base.twoHanded;
  if (base && it.grade === 'unique') it.name = fitUniqueName(base, it.name);
  // 장비 개편: 기본 옵션(부위별)은 언제나 지금 기본 아이템 것 / 허리띠는 장신구 (방어력·요구 활력 없음)
  // 장신구는 아이템마다 값이 달라서 저장된 것을 지킨다 (범위를 벗어난 값만 고침)
  if (base) it.implicit = JEWEL_SLOTS.includes(base.slot) ? savedJewelBase({ ...it, slot: base.slot }) : base.implicit ? { ...base.implicit } : undefined;
  if (JEWEL_SLOTS.includes(it.slot)) it.reqLevel = 1; // 장신구는 요구 레벨 없음 (12-29)
  delete (it as { goldFails?: number }).goldFails; // +10 실패할 때마다 쌓이던 확률은 없어짐 (12-29)
  if (it.slot === 'belt') {
    delete it.defense;
    delete it.reqVit;
  }
  // 세트 개편 (9종 → 6종): 없어진 세트 조각은 합쳐진 세트로 (조각 이름·옵션은 그대로)
  if (it.setId && SET_MERGE[it.setId]) it.setId = SET_MERGE[it.setId];
  return it;
}

/** 예전 무기 (한손 도끼·검·양손 망치) → 같은 단계 새 무기. 옵션·강화·등급은 그대로, 피해는 기본 아이템 비율만큼 */
function convertLegacyWeapon(it: Item): void {
  const kind = baseKind(it.baseId);
  const to = LEGACY_TO[kind];
  if (!to) return;
  const tier = it.baseId.slice(kind.length);
  const oldB = ITEM_BASES.find((b) => b.id === it.baseId);
  const newB = ITEM_BASES.find((b) => b.id === to + tier);
  if (!oldB || !newB) return;
  if (it.damage && oldB.damage && newB.damage) {
    const k = (newB.damage.min + newB.damage.max) / Math.max(1, oldB.damage.min + oldB.damage.max);
    it.damage = { min: Math.max(1, Math.round(it.damage.min * k)), max: Math.max(1, Math.round(it.damage.max * k)) };
  }
  if (it.name.includes(oldB.name)) it.name = it.name.replace(oldB.name, newB.name);
  it.baseId = newB.id;
  it.reqStr = newB.strReq;
  it.twoHanded = newB.twoHanded;
}

/** 직업이 쓸 수 없는 무기·보조를 끼고 있으면 가방으로 (빈칸이 있을 때) */
function unequipForeignGear(c: Character): void {
  for (const k of ['weapon', 'offhand'] as const) {
    const it = c.equipment[k];
    if (!it || CLASS_GEAR[c.className]?.[k].includes(baseKind(it.baseId))) continue;
    const free = c.inventory.indexOf(null);
    if (free < 0) continue;
    c.inventory[free] = it;
    c.equipment[k] = null;
  }
}
const AFFIX_IDS = new Set(AFFIXES.map((a) => a.id));

function normalizeCharacter(c: Character): Character {
  const fresh = createCharacter(c.name, c.id, c.className ?? 'berserker');
  const merged = { ...fresh, ...c } as Character;
  merged.equipment = { ...fresh.equipment, ...(c.equipment ?? {}) };
  merged.belt = { ...fresh.belt, ...(c.belt ?? {}) };
  // 벨트 최대 개수를 넘지 않게 (끼고 있는 허리띠의 물약 소지량만큼은 더)
  const carry = Object.values(merged.equipment).flatMap((it) => (Array.isArray(it?.affixes) ? it.affixes : [])).reduce((n, a) => n + (a.id === 'potionCarry' ? within(a.roll, 0, maxRoll(a.id, 1)) : 0), 0);
  merged.belt.hp = Math.min(merged.belt.hp, INVENTORY.beltMax + carry);
  merged.belt.mp = Math.min(merged.belt.mp, INVENTORY.beltMax + carry);
  merged.stats = { ...fresh.stats, ...(c.stats ?? {}) };
  // 예전 저장: 진행 키가 "1" → "normal:1"
  const prog: Character['progress'] = {};
  for (const [k, v] of Object.entries(c.progress ?? {})) prog[k.includes(':') ? k : `normal:${k}`] = v;
  // 1장 준보스 자리가 숲의 타락자 → 도살자로 바뀜: 이미 잡은 자리는 잡은 채로
  for (const [k, v] of Object.entries(prog)) if (k.endsWith(':1') && v?.subbossKills?.includes('forestHorror')) v.subbossKills = [...new Set(v.subbossKills.map((id) => (id === 'forestHorror' ? 'butcher' : id)))];
  merged.progress = prog;
  if (!Array.isArray(merged.inventory) || merged.inventory.length !== fresh.inventory.length) {
    const inv = fresh.inventory;
    (c.inventory ?? []).forEach((it, i) => {
      if (i < inv.length) inv[i] = it ?? null;
    });
    merged.inventory = inv;
  }
  merged.inventory = merged.inventory.map(cleanItem);
  const weekly: WeeklyDone = {};
  for (const k of ['won', 'got'] as const) if (Number.isInteger(merged.weekly?.[k])) weekly[k] = merged.weekly![k];
  if (Object.keys(weekly).length) merged.weekly = weekly;
  else delete merged.weekly;
  const own = Array.isArray(c.stash) ? c.stash : [];
  merged.stash = fresh.stash.map((_, i) => cleanItem(own[i] ?? null));
  if (Array.isArray(merged.shelf?.items)) merged.shelf.items = merged.shelf.items.map(cleanItem);
  else delete merged.shelf;
  delete (merged as { riftKeys?: unknown }).riftKeys; // 균열 열쇠 조건은 없어짐 (12-31, 필드 보스가 줌)
  // 스킬 최대 레벨이 20 → 10으로 바뀜: 예전 캐릭터는 스킬 포인트를 모두 돌려받는다
  if (c.skillScale !== 10) {
    if (Object.keys(merged.skills ?? {}).length) respecSkills(merged);
    merged.skillScale = 10;
  }
  // 없어진 스킬에 쓴 포인트는 돌려받는다 (12-30: 기본 버프 7개)
  merged.skills = { ...(merged.skills ?? {}) };
  for (const id of Object.keys(merged.skills) as LearnableSkillId[]) {
    if (SKILLS[id]) continue;
    merged.skillPoints += merged.skills[id] ?? 0;
    delete merged.skills[id];
  }
  // 켜두기 스킬(오라)은 스킬 칸 대신 오라 버튼에 나온다
  merged.slots = (merged.slots ?? [null, null, null, null]).map((id) => (id && SKILLS[id] && !hasOwnButton(id) ? id : null));
  for (const k of Object.keys(merged.equipment) as (keyof Character['equipment'])[]) merged.equipment[k] = cleanItem(merged.equipment[k]);
  unequipForeignGear(merged);
  return merged;
}
