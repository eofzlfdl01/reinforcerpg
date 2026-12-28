// 명예의 단상에 선 캐릭터 (유저 결정: 모습·색·강화 빛 그대로). 선택창과 같은 정면 그림을 겹쳐 세우고 천천히 숨쉰다.

import Phaser from 'phaser';
import type { RankRow } from '../core/rank';
import { HERO_SHEETS, heroHelmOf, heroLooksOf, heroOffKey, weaponTierOf } from '../data/art';
import { heroBreath } from './heroBreath';
import { HeroGlow } from './heroGlow';
import { heroSkin } from './heroLoad';

export class PodiumHero {
  private sprites: Phaser.GameObjects.Sprite[] = [];
  private glow: HeroGlow | null = null;
  private scale = 1;

  /** x, y = 발 자리 (화면), height = 사람 키, depth = 받침 바로 위 */
  constructor(scene: Phaser.Scene, row: RankRow, x: number, y: number, height: number, private depth: number, private phase: number) {
    const cls = row.cls;
    const g = row.gear;
    const S = HERO_SHEETS[cls];
    const P = S?.portrait;
    const looks = heroLooksOf(g);
    const only = 'idle_p_0';
    if (!P) return;
    this.scale = height / (P.frameH * 0.62);
    const make = (key: string | null, d: number): Phaser.GameObjects.Sprite | undefined => {
      if (!key || !scene.textures.exists(key)) return undefined;
      const s = scene.add.sprite(x, y, key, 'idle_p_0').setOrigin(0.5, 1 - P.foot / P.frameH).setScale(this.scale).setDepth(depth + d);
      this.sprites.push(s);
      return s;
    };
    if (!make(heroSkin(scene, cls, looks, 'podium', { portrait: true, only }).body, 0)) return;
    const hl = heroHelmOf(g.helm?.baseId);
    const helm = make(hl ? `hero_${cls}_p_helm${hl}` : null, 0.003);
    const off = make(heroOffKey(cls, g.offhand ? weaponTierOf(g.offhand.baseId) : 0, true), 0.005);
    const wpn = make(g.weapon ? `hero_${cls}_p_w${weaponTierOf(g.weapon.baseId)}` : null, 0.01);
    const enh = (k: 'helm' | 'armor' | 'pants' | 'gloves' | 'boots' | 'weapon' | 'offhand') => g[k]?.enhance ?? 0;
    this.glow = new HeroGlow(
      scene,
      { cls, looks, use: 'podium', only, helm: helm ? hl : 0, weaponEnh: enh('weapon'), offEnh: enh('offhand'), parts: { helm: enh('helm'), armor: enh('armor'), pants: enh('pants'), gloves: enh('gloves'), boots: enh('boots') } },
      x, y, height,
      (k) => scene.add.sprite(x, y, k, 'idle_p_0').setOrigin(0.5, 1 - P.foot / P.frameH).setScale(this.scale),
      wpn, off,
    );
  }

  update(t: number): void {
    if (!this.sprites.length) return;
    const br = heroBreath(t + this.phase);
    for (const s of this.sprites) s.setScale(this.scale, this.scale * br.sy).setRotation(br.rot);
    this.glow?.update(t + this.phase, 'idle_p_0', this.depth, br);
  }

  destroy(): void {
    for (const s of this.sprites) s.destroy();
    this.sprites = [];
    this.glow?.destroy();
    this.glow = null;
  }
}
