// 캐릭터 선택창(정면 초상화)의 강화 빛 (유저: 선택창·가방 캐릭터도 강화한 만큼 빛나게).
// 필드 캐릭터(Player)와 같은 표·같은 모양: 무기·보조 = 외곽선 빛이 은은히 맥동, 방어구 = 빛 한 줄기가 가끔 머리에서 발끝까지 훑음 (부위마다 제 색).

import Phaser from 'phaser';
import { BodySweep } from './bodySweep';
import { armorShineOf, armorSweepAt, weaponGlowOf } from '../core/enhance';
import { ensureMaskChannels } from './heroLoad';
import { heroBodyKey, PMASK_SCALE } from '../data/art';

/** 부위 → 부위 지도 색 (heroLoad: 다리 = b, 발 = f) */
const PART_CH = { armor: 'r', gloves: 'g', pants: 'b', boots: 'f' } as const;

export interface HeroGlowInput {
  cls: string;
  look: number;
  /** 투구 모습 (0 = 없음) */
  helm: number;
  weaponEnh: number;
  offEnh: number;
  parts: { helm: number; armor: number; pants: number; gloves: number; boots: number };
}

export class HeroGlow {
  private sweep: BodySweep;
  /** 몸 그림과 똑같은 크기·기준점 (부위 지도는 절반 크기 그림이라 두 배로) */
  private fit: { scale: number; ox: number; oy: number };
  private fx: { fx: Phaser.FX.Glow; base: number; amp: number }[] = [];

  /**
   * x, y = 발 위치 (화면), height = 사람 키 (화면 픽셀). 무기·보조 스프라이트에 외곽선 빛을 붙이고, 부위 빛 스프라이트를 만든다
   */
  constructor(
    scene: Phaser.Scene,
    inp: HeroGlowInput,
    private x: number,
    private y: number,
    private height: number,
    make: (key: string) => Phaser.GameObjects.Sprite,
    wpn?: Phaser.GameObjects.Sprite,
    off?: Phaser.GameObjects.Sprite,
  ) {
    const addFx = (s: Phaser.GameObjects.Sprite | undefined, enh: number) => {
      const g = weaponGlowOf(enh, inp.cls);
      if (!s?.preFX || !g) return;
      this.fx.push({ fx: s.preFX.addGlow(g.color, g.strength, 0, false, 0.1, 5), base: g.strength, amp: enh >= 8 ? 0.6 : 0.3 });
    };
    addFx(wpn, inp.weaponEnh);
    addFx(off, inp.offEnh);
    const hasMask = ensureMaskChannels(scene, inp.cls, inp.look, true);
    this.sweep = new BodySweep(scene);
    const probe = make(heroBodyKey(inp.cls, inp.look, true));
    this.fit = { scale: probe.scaleX, ox: probe.originX, oy: probe.originY };
    probe.destroy();
    for (const p of ['helm', 'armor', 'pants', 'gloves', 'boots'] as const) {
      const key = p === 'helm' ? (inp.helm ? `hero_${inp.cls}_p_helm${inp.helm}` : null) : hasMask ? `hero_${inp.cls}_p_mask${inp.look}_${PART_CH[p]}` : null;
      this.sweep.set(p, key, armorShineOf(inp.parts[p]));
    }
  }

  /** t = 초, frame = 지금 장면 이름, breath = 몸과 같은 숨쉬기 (render/heroBreath.ts) */
  update(t: number, frame: string, depth: number, breath = { sy: 1, rot: 0 }): void {
    for (const f of this.fx) f.fx.outerStrength = f.base * (1 + Math.sin(t * 5 + 1.3) * f.amp);
    const F = this.fit;
    this.sweep.update(armorSweepAt(t), this.x, this.y, this.height, depth, (s, part) => {
      const sc = part === 'helm' ? F.scale : F.scale / PMASK_SCALE;
      s.setFrame(frame).setPosition(this.x, this.y).setOrigin(F.ox, F.oy).setScale(sc, sc * breath.sy).setRotation(breath.rot);
    });
  }

  destroy(): void {
    this.sweep.destroy();
    this.fx = [];
  }
}
