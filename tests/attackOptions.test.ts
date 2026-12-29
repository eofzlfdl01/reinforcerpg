// 공격 옵션 줄이기 (유저 결정 2026-12-29): 추가 옵션은 장신구 기본 옵션보다 작게, 가지고 있던 아이템도 같은 운 그대로
import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { affixDef, affixValue, generateItem, type Item } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { createEmptySave, normalizeSave, SAVE_VERSION } from '../src/core/save';
import { LOW_ATTACK_V9, LOW_STATS_V9, OLD_ATTACK_V7, OLD_STATS_V8 } from '../src/data/affixes';
import { JEWEL_BASE } from '../src/data/items';

const OLD = { ...OLD_ATTACK_V7, ...OLD_STATS_V8 };
const STATS = Object.keys(OLD_STATS_V8);
const IDS = Object.keys(OLD);
const load = (items: Item[], version: number): Item[] => {
  const c = createCharacter('a');
  items.forEach((it, i) => (c.inventory[i] = it));
  return normalizeSave(JSON.parse(JSON.stringify({ ...createEmptySave(), version, characters: [c, null, null] }))).characters[0]!.inventory.slice(0, items.length) as Item[];
};
const tops = (lv: number, grade: 'rare' | 'unique'): Record<string, number> => {
  const rng = new SeededRng(7);
  const top: Record<string, number> = {};
  for (let i = 0; i < 12000; i++) for (const a of generateItem(lv, grade, rng, (['weapon', 'ring', 'gloves'] as const)[i % 3]).affixes) if (IDS.includes(a.id)) top[a.id] = Math.max(top[a.id] ?? 0, affixValue(a));
  return top;
};

describe('공격 옵션', () => {
  it('50레벨 유니크 최고: % 18, 공격 속도 14, 강타 10, 숫자 공격력 15 (반지 기본 옵션 20%보다 작음). 스탯만 30', () => {
    const t = tops(50, 'unique');
    for (const id of ['atkPct', 'magPct', 'dmgPct']) expect(t[id], id).toBeLessThanOrEqual(18);
    for (const id of STATS) {
      expect(t[id], id).toBeLessThanOrEqual(30);
      expect(t[id], id).toBeGreaterThanOrEqual(26);
    }
    expect(t.dmgPct).toBeGreaterThanOrEqual(16);
    expect(t.dmgPct).toBeLessThan(JEWEL_BASE.ring.range.unique[1]);
    expect(t.atkSpd).toBeLessThanOrEqual(14);
    expect(t.crushing).toBeLessThanOrEqual(10);
    expect(Math.max(t.atkFlat, t.magFlat)).toBeLessThanOrEqual(15);
  });

  // 유저 12-29: Ⅲ단계 스탯이 11이라 너무 쫌생이 같음
  it('스탯은 단계마다 1배·2배·3배, 다른 옵션은 1배·1.4배·1.8배', () => {
    for (const id of STATS) expect([1, 2, 3].map((tier) => affixValue({ id, tier, roll: 6 })), id).toEqual([6, 12, 18]);
    expect([1, 2, 3].map((tier) => affixValue({ id: 'dmgPct', tier, roll: 10 }))).toEqual([10, 14, 18]);
  });

  it('% 옵션과 스탯은 레벨이 낮아도 같은 값이 나온다', () => {
    const lo = tops(5, 'unique');
    const hi = tops(50, 'unique');
    for (const id of ['atkPct', 'dmgPct', 'atkSpd', 'crushing', ...STATS]) expect(Math.abs(lo[id] - hi[id]), id).toBeLessThanOrEqual(STATS.includes(id) ? 2 : 1);
  }, 20000);

  it('가지고 있던 아이템: 최고였던 것은 새 최고로, 최저는 새 최저로, 한 번만. 다른 옵션은 그대로', () => {
    const mk = (id: string, luck: number, quality: number): Item => {
      const o = OLD[id];
      const it = generateItem(50, 'unique', new SeededRng(1), 'ring');
      const roll = (o.min + (o.max - o.min) * luck + o.perLevel * 50) * o.mul * (1 + 0.3 * quality);
      return { ...it, quality, affixes: [{ id, tier: 3, roll }, { id: 'hpFlat', tier: 3, roll: 18 }, { id: 'resFire', tier: 3, roll: 40 }] };
    };
    const best = { atkPct: 18, magPct: 18, dmgPct: 18, atkSpd: 14, crushing: 10, atkFlat: 15, magFlat: 15, str: 30, dex: 30, int: 30, vit: 30 } as Record<string, number>;
    for (const id of IDS) {
      const [top, low] = load([mk(id, 1, 1), mk(id, 0, 0)], 7);
      expect(affixValue(top.affixes[0]), id).toBe(best[id]);
      const d = affixDef(id);
      expect(low.affixes[0].roll, id).toBeCloseTo(d.min + d.perLevel * 50, 5);
      expect(top.affixes.slice(1).map((a) => a.roll)).toEqual([18, 40]);
      expect(load([top], SAVE_VERSION)[0].affixes[0].roll).toBeCloseTo(top.affixes[0].roll, 8);
    }
  });

  it('하루 동안 너무 작았던 저장(버전 8 = 공격만, 9 = 스탯까지)도 최고는 새 최고, 최저는 새 최저로', () => {
    const it = generateItem(50, 'unique', new SeededRng(1), 'ring');
    const raw = (o: { min: number; max: number; perLevel: number; mul: number }, luck: number) => (o.min + (o.max - o.min) * luck + o.perLevel * 50) * o.mul;
    for (const luck of [0, 1]) for (const ver of [8, 9]) for (const [a, s] of [['dmgPct', 'str'], ['atkFlat', 'vit'], ['atkSpd', 'dex'], ['crushing', 'int']]) {
      const old = [raw(LOW_ATTACK_V9[a], luck), raw(ver === 8 ? OLD_STATS_V8[s] : LOW_STATS_V9[s], luck)];
      const [r] = load([{ ...it, quality: 0, affixes: [{ id: a, tier: 1, roll: old[0] }, { id: s, tier: 1, roll: old[1] }] }], ver);
      [a, s].forEach((id, k) => {
        const d = affixDef(id);
        expect(r.affixes[k].roll, id + ver).toBeCloseTo((luck ? d.max : d.min) + d.perLevel * 50, 5);
      });
    }
  });
});
