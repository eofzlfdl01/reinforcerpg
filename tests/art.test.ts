import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BLENDER_PREFIX, BLENDER_PROPS, BLENDER_UI, GROUND_ART } from '../src/data/art';
import { MONSTERS, PROJECTILES } from '../src/data/monsters';
import { BOSS_SHEETS } from '../src/data/bossArt';
import { bossFxKey, bossFxOf } from '../src/data/bossFx';
import { RIFT_BOSS } from '../src/data/riftWeek';
import { MINIONS } from '../src/data/minions';
import { MOB_SHEETS, mobSheetKey } from '../src/data/mobArt';
import { AREAS } from '../src/data/areas';
import { fieldMobs, mobTexturesOf } from '../src/render/mobLoad';
import { FX_IMAGES, FX_SHEETS, SHOT_LOOK } from '../src/data/skillFx';
import { DENT, WARN_SHEETS } from '../src/data/warnFx';

// 그림을 지웠는데 쓰는 곳이 남아 있으면 게임에서 초록 상자로 보인다 (몹 화살이 그랬음)
const file = (p: string) => existsSync(join(__dirname, '..', 'public', 'art', p));
const fx = new Set<string>([...FX_IMAGES, ...Object.keys(FX_SHEETS)]);

describe('그림', () => {
  it('불러오는 그림 파일이 모두 있다', () => {
    for (const k of fx) expect(file(`fx/${k}.${FX_SHEETS[k]?.ext ?? 'png'}`), k).toBe(true);
    for (const k of [...WARN_SHEETS.map((s) => s.key), DENT.key, 'fx_wave', 'fx_aim']) expect(file(`fx/${k}.webp`), k).toBe(true);
    for (const k of BLENDER_UI) expect(file(`ui/${k}.png`), k).toBe(true);
    for (const k of BLENDER_PROPS) expect(file(`props/${k}.png`) || file(`town/${k}.png`), k).toBe(true);
  });
  it('움직이는 몹 그림 파일이 모두 있다', () => {
    for (const t of [...Object.keys(MOB_SHEETS), ...Object.values(MINIONS).map((d) => d.art)].filter((k) => k !== 'art_thief')) for (const e of ['webp', 'json']) expect(file(`mobs/${mobSheetKey(t)}.${e}`), t).toBe(true);
  });
  it('움직이는 보스 그림이 모두 있고, 동작마다 장 수가 맞다 (균열에 삼켜진 준보스까지)', () => {
    for (const [id, S] of Object.entries(BOSS_SHEETS)) {
      const names = new Set((JSON.parse(readFileSync(join(__dirname, '..', 'public', 'art', `bosses/boss_${id}.json`), 'utf8')) as { textures: { image: string; frames: { filename: string }[] }[] }).textures.flatMap((t) => {
        expect(file(`bosses/${t.image.split('?')[0]}`), t.image).toBe(true);
        return t.frames.map((f) => f.filename);
      }));
      for (const [a, d] of Object.entries(S!.anims)) for (let i = 0; i < d!.n; i++) expect(names.has(`${a}_f_${i}`), `${id} ${a} ${i}`).toBe(true);
    }
  });
  it('보스 기술 그림 묶음이 모두 있다 (훔친 기술까지)', () => {
    const ids = Object.keys(MONSTERS).filter((id) => MONSTERS[id].patterns);
    const steals = Object.keys(RIFT_BOSS.steal) as Parameters<typeof bossFxOf>[1][];
    const groups = new Set([...ids.flatMap((id) => bossFxOf(id, undefined, true)), ...steals.flatMap((s) => bossFxOf('fallenKing', s))]);
    expect(groups.size).toBe(26); // 기술 25묶음 (열매·솥은 1장, 물거품·분수·안개는 2장, 도끼·모래공·회오리·붕대는 3장, 거울·바위·빛줄기는 4장, 땅불·지옥문·문장은 5장, 대검 조각과 별빛 바닥은 균열의 군주) + 균열의 군주 등장 틈
    for (const g of groups) for (const e of ['webp', 'json']) expect(file(`bossfx/${bossFxKey(g)}.${e}`), g).toBe(true);
    expect(bossFxOf('tombLord').sort()).toEqual(['axe', 'coffin']);
    expect(bossFxOf('fallenKing').sort()).toEqual(['blaze', 'fan']);
    expect(bossFxOf('riftLord').sort()).toEqual(['blade', 'tear']);
    expect(bossFxOf('riftLord', undefined, true).sort()).toEqual(['blade', 'floor', 'tear']);
    expect(bossFxOf('fallenKing', undefined, true).sort()).toEqual(['blaze', 'edict', 'fan']);
  });
  it('사냥터에 나오는 몹의 그림을 모두 미리 불러온다', () => {
    for (const [id, a] of Object.entries(AREAS)) {
      if (a.kind !== 'field') continue;
      const got = mobTexturesOf(fieldMobs(a.spawn, [...a.subbosses.map((s) => s.id), ...(a.boss ? [a.boss.id] : [])]));
      for (const m of [...Object.keys(a.spawn.packWeights), ...Object.keys(a.spawn.escort?.weights ?? {})]) expect(got, `${id} ${m}`).toContain(MONSTERS[m].texture);
    }
  });
  it('모든 몹에 그림이 있다', () => {
    const still = new Set(BLENDER_PROPS.map((k) => BLENDER_PREFIX + k));
    for (const [id, m] of Object.entries(MONSTERS)) expect(!!MOB_SHEETS[m.texture] || !!BOSS_SHEETS[id] || still.has(m.texture), `${id} ${m.texture}`).toBe(true);
  });
  it('몹이 쏘는 것·내가 쏘는 것·떨어진 것의 그림이 모두 불러오는 목록에 있다', () => {
    for (const [k, p] of Object.entries(PROJECTILES)) expect(fx.has(p.texture), `몹 ${k}`).toBe(true);
    for (const [k, s] of Object.entries(SHOT_LOOK)) {
      expect(s.tex === 'zap' || fx.has(s.tex), k).toBe(true);
      if (s.behind) expect(fx.has(s.behind.tex), k).toBe(true);
    }
    for (const g of Object.values(GROUND_ART)) expect(BLENDER_UI).toContain(g!.key);
  });
});
