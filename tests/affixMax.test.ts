// 옵션 옆에 보이는 최고 값: 실제로 나오는 값이 절대 넘지 않고, 정말 닿을 수 있어야 한다
import { describe, expect, it } from 'vitest';
import { affixDef, affixMax, affixValue, generateItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { JEWEL_SLOTS, type EquipSlot, type ItemGrade } from '../src/data/items';

const best = (grade: ItemGrade, lv: number, id: string, slot?: EquipSlot) => affixMax({ grade, itemLevel: lv, slot }, { id, tier: 1, roll: 0.01 });

describe('옵션 최고 값 표시', () => {
  it('유니크 50레벨: 스탯·공격력 %·피해 %·체력 % 20, 공격 속도 10, 강타 12', () => {
    for (const id of ['str', 'dex', 'int', 'vit', 'atkPct', 'magPct', 'dmgPct', 'hpPct']) expect(best('unique', 50, id), id).toBe(20);
    expect(best('unique', 50, 'atkSpd')).toBe(10);
    expect(best('unique', 50, 'crushing')).toBe(12);
    expect([1, 10, 20, 30, 40].map((lv) => best('unique', lv, 'str'))).toEqual([5, 8, 11, 14, 17]);
    // 장신구는 1레벨에 주워도 50레벨과 같다
    for (const slot of JEWEL_SLOTS) expect([1, 10, 50].map((lv) => best('unique', lv, 'str', slot)), slot).toEqual([20, 20, 20]);
  });

  it('나온 아이템이 표시된 최고를 넘지 않고, 최고 가까이까지 나온다', () => {
    for (const grade of ['rare', 'unique', 'set'] as const) for (const lv of [5, 50]) {
      const rng = new SeededRng(7);
      const top: Record<string, number> = {};
      const n: Record<string, number> = {};
      for (let i = 0; i < 6000; i++) for (const [a, slot] of ((it) => it.affixes.map((x) => [x, it.slot] as const))(generateItem(lv, grade, rng))) {
        const max = best(grade, lv, a.id, slot);
        const key = (JEWEL_SLOTS.includes(slot) ? '장신구 ' : '') + a.id;
        if (max === null) {
          expect(affixDef(a.id).fixed, a.id).toBeDefined();
          continue;
        }
        const v = Math.min(affixDef(a.id).cap ?? Infinity, affixValue(a));
        if (v > max) throw new Error(`${grade} ${lv} ${a.id}: ${v} > ${max}`);
        // 최고와의 차이 (작은 숫자는 반올림 때문에 비율 대신 2까지 봐줌)
        top[key] = Math.min(top[key] ?? Infinity, max - v <= 2 ? 0 : 1 - v / max);
        n[key] = (n[key] ?? 0) + 1;
      }
      for (const id of Object.keys(top)) if (n[id] >= 400) expect(top[id], `${grade} ${lv} ${id}`).toBeLessThan(0.15);
    }
  }, 30000);

  it('예전 아이템이 지금 최고보다 크면 그 값을 최고로 본다', () => {
    expect(affixMax({ grade: 'unique', itemLevel: 50 }, { id: 'str', tier: 3, roll: 25 })).toBe(45);
  });
});
