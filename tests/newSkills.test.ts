// 기본 버프 7개를 없애고 새 스킬 셋 (유저 결정 12-30)
import { describe, expect, it } from 'vitest';
import { nextBounce } from '../src/core/bounce';
import { createCharacter } from '../src/core/character';
import { affixDef, generateItem, type Affix } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { createEmptySave, normalizeSave, SAVE_VERSION } from '../src/core/save';
import { skillValues } from '../src/core/skillcalc';
import { LEARNABLE_SKILLS, REMOVED_SKILLS, SKILLS, SYNERGIES, skillClass, type LearnableSkillId } from '../src/data/skills';
import type { ClassId } from '../src/data/classes';
import type { Targetable } from '../src/core/targeting';

const mob = (x: number, y = 0): Targetable => ({ x, y, radius: 0.4, alive: true }) as Targetable;

/** 방패가 끝까지 튕기는 동안 저마다 몇 번 맞았는지 */
const bounceAll = (mobs: Targetable[], level: number, die?: Targetable): number[] => {
  const v = skillValues('shieldThrow', level).p;
  const hits = new Map<Targetable, number>();
  let now: Targetable | null = mobs[0];
  for (let left = v.hits; now && left > 0; ) {
    left--;
    hits.set(now, (hits.get(now) ?? 0) + 1);
    if (now === die) now.alive = false;
    now = left > 0 ? nextBounce(now, now, mobs, hits, v.jump, v.soloHits) : null;
  }
  return mobs.map((m) => hits.get(m) ?? 0);
};

describe('돌아오는 방패', () => {
  it('적이 여럿이면 최대 9번, 하나뿐이면 최대 3번', () => {
    expect(bounceAll([mob(0)], 10)).toEqual([3]);
    const many = bounceAll(Array.from({ length: 12 }, (_, i) => mob(i)), 10);
    expect(many.reduce((a, b) => a + b)).toBe(9);
    expect(Math.max(...many)).toBe(1);
    // 적이 적으면 골고루 다시 맞고, 한 적이 3번을 넘지 않음
    expect(bounceAll([mob(0), mob(2)], 10)).toEqual([3, 3]);
    expect(bounceAll([mob(0), mob(2), mob(4), mob(6)], 10).sort()).toEqual([2, 2, 2, 3]);
  });

  it('너무 먼 적과 죽은 적에게는 안 감', () => {
    expect(bounceAll([mob(0), mob(20)], 10)).toEqual([3, 0]);
    const a = mob(0);
    expect(bounceAll([a, mob(2)], 10, a)).toEqual([1, 3]);
  });
});

describe('없어진 버프', () => {
  it('스킬표·시너지·선행 스킬 어디에도 안 남음, 이어받는 스킬은 같은 직업', () => {
    const cls: Record<string, ClassId> = { battleCry: 'berserker', frenzy: 'berserker', holyShield: 'paladin', frostArmor: 'mage', arcanePower: 'mage', focus: 'archer', boneArmor: 'necromancer' };
    for (const [old, to] of Object.entries(REMOVED_SKILLS)) {
      expect(SKILLS[old as LearnableSkillId], old).toBeUndefined();
      expect(skillClass(to), old).toBe(cls[old]);
      expect(affixDef(`vDmg_${to}`), to).toBeTruthy();
    }
    for (const [id, list] of Object.entries(SYNERGIES)) {
      expect(SKILLS[id as LearnableSkillId], id).toBeTruthy();
      for (const s of list ?? []) expect(SKILLS[s.from], `${id} ← ${s.from}`).toBeTruthy();
    }
    for (const id of LEARNABLE_SKILLS) expect(['aura', 'area', 'melee', 'blink', 'line', 'projectile', 'leap', 'trap', 'shout', 'chain', 'storm', 'hammers', 'dash', 'channel'], id).toContain(SKILLS[id].kind);
  });

  const old = (skills: Record<string, number>, affixes: Affix[]) => {
    const c = createCharacter('a', '시험', 'necromancer');
    c.level = 40;
    c.skillPoints = 40 - 1 - Object.values(skills).reduce((a, b) => a + b, 0);
    c.skills = skills as typeof c.skills;
    c.slots = ['boneArmor' as LearnableSkillId, 'boneSpear', null, null];
    const it = generateItem(40, 'unique', new SeededRng(4), 'helm', 'necromancer');
    it.affixes = affixes;
    c.inventory[0] = it;
    return normalizeSave(JSON.parse(JSON.stringify({ ...createEmptySave(), version: 12, characters: [c, null, null] }))).characters[0]!;
  };

  it('쓴 포인트는 돌려받고 스킬 칸에서도 빠짐', () => {
    const c = old({ boneSpear: 10, boneArmor: 7 }, []);
    expect(c.skills).toEqual({ boneSpear: 10 });
    expect(c.skillPoints).toBe(40 - 1 - 10);
    expect(c.slots).not.toContain('boneArmor');
    expect(c.slots).toContain('boneSpear');
  });

  it('아이템 옵션은 이어받은 스킬 것으로. 좋은 운은 그대로, 두 번 바뀌지 않음', () => {
    const c = old({}, [
      { id: 'vBoneUpkeep', tier: 1, roll: 40 },
      { id: 'skillLevel', tier: 1, roll: 1, skill: 'boneArmor' as LearnableSkillId },
    ]);
    const a = c.inventory[0]!.affixes;
    expect(a[0]).toMatchObject({ id: 'vDmg_deathGrasp', roll: affixDef('vDmg_deathGrasp').max });
    expect(a[1].skill).toBe('deathGrasp');
    const again = normalizeSave(JSON.parse(JSON.stringify({ ...createEmptySave(), version: SAVE_VERSION, characters: [c, null, null] }))).characters[0]!;
    expect(again.inventory[0]!.affixes).toEqual(a);
  });
});

describe('피의 칼날', () => {
  it('마나 대신 체력을 쓰고, 많이 맞히면 쓴 것보다 더 돌아옴', () => {
    const v = skillValues('bloodBlade', 1);
    expect(v.mana).toBe(0);
    expect(v.p.hpCostPct).toBeGreaterThan(0);
    expect(v.p.hpBackPct).toBeLessThan(v.p.hpCostPct); // 한 마리로는 손해
    expect(v.p.hpBackMax).toBeGreaterThan(v.p.hpCostPct);
  });
});
