// 스킬 레벨에 따른 수치 계산 (설계서 6장 스킬 레벨 성장). 순수 로직.

import { PERCENT_SKILL_PARAMS } from '../data/affixes';
import { PACE } from '../data/classes';
import { SKILL_BALANCE, SKILL_MAX_LEVEL, SKILL_OVER, SKILL_TABLE_MAX, SKILLS, SYNERGIES, type LearnableSkillId, type Scaled } from '../data/skills';

/** 실제 스킬 레벨(최대 10) → 수치표 레벨(최대 20). 1→1, 10→20, 아이템으로 넘으면 계속 늘어남 */
export function tableLevel(level: number): number {
  if (level <= 0) return 0;
  return 1 + ((level - 1) * (SKILL_TABLE_MAX - 1)) / (SKILL_MAX_LEVEL - 1);
}

/** 수치표의 마일스톤 레벨(5/10/15/20) → 실제 레벨 (3/6/8/10) */
export function milestoneLevel(tableAt: number): number {
  return Math.ceil(1 + ((tableAt - 1) * (SKILL_MAX_LEVEL - 1)) / (SKILL_TABLE_MAX - 1) - 1e-9);
}

export function scaled(s: Scaled, level: number): number {
  let v = s.base + (s.perLevel ?? 0) * Math.max(0, level - 1);
  if (s.at) {
    for (const [lv, add] of Object.entries(s.at)) {
      if (level >= Number(lv)) v += add ?? 0;
    }
  }
  return v;
}

/** 지금 장비로 실제 쿨타임 (초): 공격 속도만큼 자주, 세트의 쿨타임 감소는 그 위에 (유저 결정 2027-01-02: 공격 속도는 모든 공격 스킬을 똑같이 빠르게) */
export function skillCooldown(id: LearnableSkillId, s: { attacksPerSec: number; cdrPct: number }): number {
  const L = SKILL_BALANCE.limits;
  const speed = L.cooldownFixed.includes(id) ? 1 : Math.max(1, s.attacksPerSec / PACE.base);
  return ((L.cooldown[id] ?? 0) * (1 - s.cdrPct / 100)) / speed;
}

/** 폭풍(번개·뼈) 한 발 간격: 쿨타임이 돌아오기 전에 다 떨어지게 좁힌다 (유저: 벼락이 다 떨어지기 전에 쿨이 다시 돎). cooldown = 쿨타임 감소까지 뺀 초 */
export function stormGap(count: number, interval: number, cooldown: number): number {
  return Math.min(interval, (cooldown * SKILL_BALANCE.stormWithin) / Math.max(1, Math.round(count)));
}

/** 아이템의 특정 스킬 강화 옵션: { 스킬: { 수치이름: 값 } } */
export type SkillMods = Partial<Record<LearnableSkillId, Record<string, number>>>;

export interface SkillValues {
  level: number;
  mana: number;
  p: Record<string, number>;
}

/** learned = 직접 찍은 레벨: 마나는 이 레벨만큼만 (장비로 오른 레벨은 마나를 더 안 먹는다) */
export function skillValues(id: LearnableSkillId, level: number, mods?: SkillMods, learned = level): SkillValues {
  const def = SKILLS[id];
  const p: Record<string, number> = {};
  const tl = tableLevel(level);
  const over = def.kind === 'awaken' ? 0 : Math.max(0, level - SKILL_MAX_LEVEL);
  const top = tableLevel(SKILL_MAX_LEVEL);
  const O = SKILL_OVER;
  const hurts = O.damageKeys.some((k) => k in def.params);
  for (const [k, s] of Object.entries(def.params)) {
    if (!over) p[k] = scaled(s, tl);
    else if (O.damageKeys.includes(k)) p[k] = scaled(s, top) * (1 + O.damage * over);
    else if (O.sizeKeys.includes(k)) p[k] = scaled(s, top) * (O.sameSize.includes(id) ? 1 : 1 + O.size * over);
    else p[k] = scaled(s, hurts && O.fixed.includes(k) ? top : tl);
  }
  const m = mods?.[id];
  const mana = scaled(def.mana, tableLevel(Math.min(level, learned)));
  if (m) {
    // "○○ 피해 +%" 옵션: 피해 수치 전부에 곱
    if (m.dmgPct) for (const k of ['damage', 'magMin', 'magMax', 'dmgMin', 'dmgMax']) if (p[k] !== undefined) p[k] *= 1 + m.dmgPct / 100;
    for (const [k, v] of Object.entries(m)) {
      if (k === 'dmgPct' || p[k] === undefined) continue;
      if (PERCENT_SKILL_PARAMS.has(k)) {
        // 기본값이 0인 수치(예: 10레벨 전 충격 범위)는 퍼센트 옵션이 효과 없음
        p[k] *= 1 + v / 100;
      } else {
        p[k] += v;
      }
    }
  }
  return { level, mana, p };
}

/** 시너지 보너스 % (직접 찍은 레벨 기준) */
export function synergyPct(id: LearnableSkillId, skills: Partial<Record<string, number>>): number {
  let pct = 0;
  for (const s of SYNERGIES[id] ?? []) pct += (skills[s.from] ?? 0) * s.pct;
  return pct;
}

/** 시너지를 피해 수치에 곱한다 */
export function applySynergy(v: SkillValues, pct: number): SkillValues {
  if (!pct) return v;
  const m = 1 + pct / 100;
  for (const k of ['damage', 'magMin', 'magMax', 'dmgMin', 'dmgMax']) if (v.p[k] !== undefined) v.p[k] *= m;
  return v;
}

/** 다음 레벨에서 바뀌는 마일스톤 문구 (스킬 창 표시용) */
export function nextMilestone(id: LearnableSkillId, level: number): { at: number; text: string } | null {
  const ms = SKILLS[id].milestones;
  if (!ms) return null;
  for (const at of [5, 10, 15, 20] as const) {
    const real = milestoneLevel(at);
    if (level < real && ms[at]) return { at: real, text: ms[at]! };
  }
  return null;
}
