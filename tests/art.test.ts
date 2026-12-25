import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BLENDER_PROPS, BLENDER_UI, GROUND_ART } from '../src/data/art';
import { PROJECTILES } from '../src/data/monsters';
import { MOB_SHEETS, mobSheetKey } from '../src/data/mobArt';
import { FX_IMAGES, FX_SHEETS, SHOT_LOOK } from '../src/data/skillFx';

// 그림을 지웠는데 쓰는 곳이 남아 있으면 게임에서 초록 상자로 보인다 (몹 화살이 그랬음)
const file = (p: string) => existsSync(join(__dirname, '..', 'public', 'art', p));
const fx = new Set<string>([...FX_IMAGES, ...Object.keys(FX_SHEETS)]);

describe('그림', () => {
  it('불러오는 그림 파일이 모두 있다', () => {
    for (const k of fx) expect(file(`fx/${k}.${FX_SHEETS[k]?.ext ?? 'png'}`), k).toBe(true);
    for (const k of BLENDER_UI) expect(file(`ui/${k}.png`), k).toBe(true);
    for (const k of BLENDER_PROPS) expect(file(`props/${k}.png`) || file(`town/${k}.png`), k).toBe(true);
  });
  it('움직이는 몹 그림 파일이 모두 있다', () => {
    for (const t of Object.keys(MOB_SHEETS)) for (const e of ['webp', 'json']) expect(file(`mobs/${mobSheetKey(t)}.${e}`), t).toBe(true);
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
