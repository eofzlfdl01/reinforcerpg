import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { petBlocked, petTakes } from '../src/core/petPick';
import { PET_IDS, PET_SPARE, PETS } from '../src/data/pets';

const dir = join(__dirname, '..', 'public', 'art', 'pets');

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
    const got = (rule: 'good' | 'rare' | 'all') => (['normal', 'rare', 'set', 'unique'] as const).filter((g) => petTakes(g, rule, 40));
    expect(got('good')).toEqual(['set', 'unique']);
    expect(got('rare')).toEqual(['rare', 'set', 'unique']);
    expect(got('all')).toEqual(['normal', 'rare', 'set', 'unique']);
  });

  it('가방 마지막 칸들은 유니크·세트 자리로 남긴다', () => {
    expect(petTakes('rare', 'all', PET_SPARE + 1)).toBe(true);
    expect(petTakes('rare', 'all', PET_SPARE)).toBe(false);
    expect(petTakes('unique', 'good', 1)).toBe(true);
    expect(petTakes('unique', 'all', 0)).toBe(false);
  });

  it('가방 때문에 못 줍는 것이 있을 때만 알린다', () => {
    expect(petBlocked(['rare'], 'rare', 20)).toBe(null);
    expect(petBlocked(['rare'], 'rare', 3)).toBe('low');
    expect(petBlocked(['rare'], 'good', 3)).toBe(null); // 줍지 않기로 한 등급
    expect(petBlocked(['rare', 'unique'], 'rare', 0)).toBe('full');
    expect(petBlocked([], 'all', 0)).toBe(null);
  });
});
