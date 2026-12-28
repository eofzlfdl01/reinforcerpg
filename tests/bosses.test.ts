import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { riftKey, riftKeyOnKill } from '../src/core/riftKey';
import { rollIntruder } from '../src/core/riftWeek';
import { SeededRng } from '../src/core/rng';
import { createEmptySave, normalizeSave } from '../src/core/save';
import { AREAS, type FieldAreaData } from '../src/data/areas';
import { BOSS_SHEETS } from '../src/data/bossArt';
import { BOSS_NORMALS } from '../src/data/bossSkills';
import { MONSTERS } from '../src/data/monsters';
import { RIFT_INTRUDER } from '../src/data/riftWeek';

const FIELD = ['forestHorror', 'swampQueen', 'tombLord', 'frostQueen', 'fallenKing'];
/** 움직이는 그림과 일반 공격 두 가지가 있는 보스 (도살자는 1장 준보스) */
const BIG = [...FIELD, 'riftLord', 'butcher'];

describe('필드 보스', () => {
  it('1장은 나무, 2~5장은 사람꼴. 수치는 자리를 따라간다', () => {
    const acts = [1, 2, 3, 4, 5].map((a) => AREAS[`act${a}Field`] as FieldAreaData);
    expect(acts.map((a) => a.boss!.id)).toEqual(FIELD);
    expect(acts.map((a) => MONSTERS[a.boss!.id].hp)).toEqual([900, 1100, 1250, 1400, 1600]);
    for (const a of acts) {
      expect(MONSTERS[a.boss!.id].rank).toBe('boss');
      for (const s of a.subbosses) expect(MONSTERS[s.id].rank, s.id).toBe('subboss');
    }
    expect([MONSTERS.butcher.hp, MONSTERS.rotMother.hp, MONSTERS.iceHeart.hp]).toEqual([360, 300, 340]);
  });

  it('미사일을 쏘아 대지 않고, 저마다 다른 기술과 일반 공격 두 가지', () => {
    const first = new Set<string>();
    for (const id of BIG) {
      const m = MONSTERS[id];
      const all = [...m.patterns!, ...(m.stages ?? []).flatMap((s) => [...(s.patterns ?? []), ...(s.add ?? [])])].map((p) => p.id);
      for (const bullet of ['volley', 'ring', 'blink']) expect(all, id).not.toContain(bullet);
      expect(m.ranged).toBeUndefined();
      expect(BOSS_NORMALS[id]).toHaveLength(2);
      first.add(m.patterns![0].id);
    }
    expect(first.size).toBe(BIG.length);
  });

  it('그림 묶음에 모든 동작·방향·장면이 있고, 한 쪽이 2048 을 넘지 않는다', () => {
    const subs = Object.values(AREAS).flatMap((a) => (a.kind === 'field' ? a.subbosses.map((s) => s.id) : []));
    expect(new Set(subs.filter((id) => id !== 'riftLord')).size).toBe(15);
    for (const id of new Set([...BIG, ...subs])) {
      const f = `public/art/bosses/boss_${id}.json`;
      expect(existsSync(f), f).toBe(true);
      const j = JSON.parse(readFileSync(f, 'utf8')) as { textures: { image: string; size: { w: number; h: number }; frames: { filename: string }[] }[] };
      const names = new Set(j.textures.flatMap((t) => t.frames.map((x) => x.filename)));
      let want = 0;
      for (const [an, d] of Object.entries(BOSS_SHEETS[id]!.anims)) for (const dir of an === 'death' || BOSS_SHEETS[id]!.oneSide ? ['f'] : ['f', 'b']) for (let i = 0; i < d.n; i++) {
        want++;
        expect(names.has(`${an}_${dir}_${i}`), `${id} ${an}_${dir}_${i}`).toBe(true);
      }
      expect(names.size).toBe(want);
      for (const t of j.textures) {
        expect(Math.max(t.size.w, t.size.h)).toBeLessThanOrEqual(2048);
        expect(existsSync('public/art/bosses/' + t.image.split('?')[0])).toBe(true);
      }
    }
  });

  it('보스 자리가 바뀌기 전에 받은 균열 열쇠 조건도 지금 보스로 채울 수 있다', () => {
    const c = createCharacter('a', 'x', 'berserker');
    c.riftKeys = { normal: [{ kind: 'boss', act: 1, id: 'butcher', need: 1, have: 0 }, { kind: 'subboss', act: 1, id: 'forestHorror', need: 1, have: 0 }, { kind: 'subboss', act: 4, id: 'frostQueen', need: 1, have: 0 }] };
    expect(riftKey(c, new SeededRng(1)).map((r) => r.id)).toEqual(['forestHorror', 'butcher', 'iceHeart']);
    expect(riftKeyOnKill(c, 1, { kind: 'boss', id: 'forestHorror' })?.have).toBe(1);
    expect(riftKeyOnKill(c, 1, { kind: 'subboss', id: 'butcher' })?.have).toBe(1);
  });

  it('1장 준보스로 숲의 타락자를 잡은 기록은 도살자 자리로 옮겨진다', () => {
    const c = createCharacter('a', 'x', 'berserker');
    c.progress = { 'normal:1': { subbossKills: ['forestHorror', 'witch'], bossKilled: false, bossKills: 0 } };
    const s = normalizeSave({ ...createEmptySave(), characters: [c, null, null] });
    expect(s!.characters[0]!.progress['normal:1'].subbossKills).toEqual(['butcher', 'witch']);
  });

  it('난입 보스는 정해 둔 확률로', () => {
    const rng = new SeededRng(9);
    const n = Array.from({ length: 4000 }, () => rollIntruder(rng)).filter(Boolean).length / 4000;
    expect(Math.abs(n - RIFT_INTRUDER.chance)).toBeLessThan(0.02);
  });
});
