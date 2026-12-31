import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { petBlocked, petTakes, type PetPick } from '../src/core/petPick';
import type { ItemGrade } from '../src/data/items';
import { PET_IDS, PET_SPARE, PETS } from '../src/data/pets';

const dir = join(__dirname, '..', 'public', 'art', 'pets');

const gear = (...g: ItemGrade[]) => g.map((grade) => ({ slot: 'armor', grade }) as const);
const jewel = (...g: ItemGrade[]) => g.map((grade) => ({ slot: 'ring', grade }) as const);
const same = (p: PetPick) => ({ gear: p, jewel: p });

describe('펫', () => {
  it('세 마리 모두 그림 파일과 움직임 장면이 빠짐없이 있다', () => {
    expect(PET_IDS).toEqual(['crow', 'skull', 'dragon']);
    for (const id of PET_IDS) {
      const p = PETS[id];
      expect(existsSync(join(dir, `${p.file}.webp`)), id).toBe(true);
      const frames = Object.keys(JSON.parse(readFileSync(join(dir, `${p.file}.json`), 'utf8')).frames);
      for (const [act, n] of Object.entries(p.frames)) for (let i = 0; i < n; i++) expect(frames, `${id} ${act}`).toContain(`${act}_${i}`);
    }
  });

  it('설정대로 줍는다: 유니크·세트만 / 레어까지 / 전부', () => {
    const got = (rule: PetPick) => gear('normal', 'rare', 'set', 'unique').filter((it) => petTakes(it, same(rule), 40)).map((it) => it.grade);
    expect(got('good')).toEqual(['set', 'unique']);
    expect(got('rare')).toEqual(['rare', 'set', 'unique']);
    expect(got('all')).toEqual(['normal', 'rare', 'set', 'unique']);
  });

  it('무기·방어구와 장신구를 따로 고른다', () => {
    const rule = { gear: 'good', jewel: 'rare' } as const;
    expect(gear('normal', 'rare', 'unique').map((it) => petTakes(it, rule, 40))).toEqual([false, false, true]);
    expect(jewel('normal', 'rare', 'set').map((it) => petTakes(it, rule, 40))).toEqual([false, true, true]);
    expect((['ring', 'amulet', 'belt', 'weapon', 'offhand', 'helm'] as const).map((slot) => petTakes({ slot, grade: 'rare' }, rule, 40))).toEqual([true, true, true, false, false, false]);
    // 줍지 않기로 한 쪽이 바닥에 있어도 가방 알림은 안 뜸
    expect(petBlocked(gear('rare'), rule, 3)).toBe(null);
    expect(petBlocked(jewel('rare'), rule, 3)).toBe('low');
  });

  it('가방 마지막 칸들은 유니크·세트 자리로 남긴다', () => {
    expect(petTakes(gear('rare')[0], same('all'), PET_SPARE + 1)).toBe(true);
    expect(petTakes(gear('rare')[0], same('all'), PET_SPARE)).toBe(false);
    expect(petTakes(gear('unique')[0], same('good'), 1)).toBe(true);
    expect(petTakes(gear('unique')[0], same('all'), 0)).toBe(false);
  });

  it('가방 때문에 못 줍는 것이 있을 때만 알린다', () => {
    expect(petBlocked(gear('rare'), same('rare'), 20)).toBe(null);
    expect(petBlocked(gear('rare'), same('rare'), 3)).toBe('low');
    expect(petBlocked(gear('rare'), same('good'), 3)).toBe(null); // 줍지 않기로 한 등급
    expect(petBlocked(gear('rare', 'unique'), same('rare'), 0)).toBe('full');
    expect(petBlocked(gear(), same('all'), 0)).toBe(null);
  });
});
