import { describe, expect, it } from 'vitest';
import { affixDef, generateItem, type Item } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { normalizeSave } from '../src/core/save';
import { createCharacter } from '../src/core/character';
import { OLD_ATTACK_V7, OLD_STATS_V8 } from '../src/data/affixes';
import { UNIQUE_QUALITY } from '../src/data/items';

const MOVED = ['defFlat', 'hpFlat', ...Object.keys(OLD_ATTACK_V7), ...Object.keys(OLD_STATS_V8)];
const isSkill = (id: string) => ['skillLevel', 'classSkills', 'skillMod'].includes(affixDef(id).stat);

describe('유니크 품질 1.0~1.3배', () => {
  it('예전 유니크는 같은 품질의 새 배율로 한 번만 올라가고, 스킬 옵션과 레어는 그대로', () => {
    expect(UNIQUE_QUALITY.min).toBe(1);
    expect(UNIQUE_QUALITY.max).toBe(1.3);
    const rng = new SeededRng(8);
    // 고정 방어·체력(버전 4), 공격·스탯(버전 8·9) 옵션은 따로 줄어서 여기서는 뺌 (tests/armorRebalance · attackOptions)
    const other = (it: Item): Item => ({ ...it, affixes: it.affixes.filter((a) => !MOVED.includes(a.id)) });
    const c = createCharacter('u', 'u', 'mage');
    const low = { ...other(generateItem(40, 'unique', rng, 'helm')), quality: 0 };
    const top = { ...other(generateItem(40, 'unique', rng, 'ring')), quality: 1 };
    const rare = other(generateItem(40, 'rare', rng, 'helm'));
    expect([low, top].every((it) => it.affixes.some((a) => !isSkill(a.id))) && rare.affixes.length > 0).toBe(true); // 볼 옵션이 남아 있어야 함
    c.equipment.helm = low;
    c.inventory[0] = top;
    const raw = { version: 2, characters: [c, null, null], stash: [rare], stashGold: 0, lastSlot: 0 };
    const s = normalizeSave(JSON.parse(JSON.stringify(raw)));
    const m = s.characters[0]!;
    low.affixes.forEach((a, i) => expect(m.equipment.helm!.affixes[i].roll).toBeCloseTo(isSkill(a.id) ? a.roll : a.roll / 0.7, 5));
    top.affixes.forEach((a, i) => expect(m.inventory[0]!.affixes[i].roll).toBeCloseTo(a.roll, 5));
    expect(s.stash[0]!.affixes).toEqual(rare.affixes);
    const again = normalizeSave(JSON.parse(JSON.stringify(s)));
    expect(again.characters[0]!.equipment.helm!.affixes).toEqual(m.equipment.helm!.affixes);
  });
});
