// 캐릭터 선택창(정면 초상화)의 강화 빛 (유저: 선택창·가방 캐릭터도 강화한 만큼 빛나게).
// 필드 캐릭터(Player)와 같은 표·같은 모양: 무기·보조 = 외곽선 빛이 은은히 맥동, 방어구 = 부위마다 빛 띠가 가끔 스쳐 지나감.

import Phaser from 'phaser';
import { ARMOR_SHINE } from '../data/enhance';
import { armorShineOf, weaponGlowOf } from '../core/enhance';
import { ensureMaskChannels } from './heroLoad';
import { PMASK_SCALE } from '../data/art';

/** 부위 → 부위 지도 색 (heroLoad: 다리 = b, 발 = f) */
const PART_CH = { armor: 'r', gloves: 'g', pants: 'b', boots: 'f' } as const;
/** 부위마다 빛 띠 시작을 엇갈리게 (필드와 같음) */
const PHASE: Record<string, number> = { helm: 0, armor: 0.37, gloves: 0.71, boots: 0.19, pants: 0.55 };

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
  private parts: { spr: Phaser.GameObjects.Sprite; band: Phaser.GameObjects.Graphics; color: number; alpha: number; every: number; phase: number; helm: boolean; scale: number }[] = [];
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
      const g = weaponGlowOf(enh);
      if (!s?.preFX || !g) return;
      this.fx.push({ fx: s.preFX.addGlow(g.color, g.strength, 0, false, 0.1, 5), base: g.strength, amp: enh >= 8 ? 0.6 : 0.3 });
    };
    addFx(wpn, inp.weaponEnh);
    addFx(off, inp.offEnh);
    const hasMask = ensureMaskChannels(scene, inp.cls, inp.look, true);
    for (const p of ['helm', 'armor', 'pants', 'gloves', 'boots'] as const) {
      const st = armorShineOf(inp.parts[p]);
      if (!st) continue;
      let key: string;
      if (p === 'helm') {
        if (!inp.helm) continue;
        key = `hero_${inp.cls}_p_helm${inp.helm}`;
      } else {
        if (!hasMask) continue;
        key = `hero_${inp.cls}_p_mask${inp.look}_${PART_CH[p]}`;
      }
      if (!scene.textures.exists(key)) continue;
      const spr = make(key).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
      if (p !== 'helm') spr.setScale(spr.scaleX / PMASK_SCALE); // 부위 지도는 절반 크기 그림
      if (p === 'helm') spr.setTintFill(st.color);
      else spr.setTint(st.color);
      const band = scene.make.graphics({}, false);
      spr.setMask(band.createGeometryMask());
      this.parts.push({ spr, band, color: st.color, alpha: st.alpha, every: st.every, phase: PHASE[p] * st.every, helm: p === 'helm', scale: spr.scaleX });
    }
  }

  /** t = 초, frame = 지금 장면 이름, breath = 몸과 같은 숨쉬기 (render/heroBreath.ts) */
  update(t: number, frame: string, depth: number, breath = { sy: 1, rot: 0 }): void {
    for (const f of this.fx) f.fx.outerStrength = f.base * (1 + Math.sin(t * 5 + 1.3) * f.amp);
    const H = this.height;
    for (const p of this.parts) {
      const k = ((t + p.phase) % p.every) / ARMOR_SHINE.sweep;
      p.spr.setVisible(k < 1);
      if (k >= 1) continue;
      p.spr.setFrame(frame).setScale(p.scale, p.scale * breath.sy).setRotation(breath.rot).setDepth(depth + (p.helm ? 0.004 : 0.002)).setAlpha(p.alpha * Math.sin(k * Math.PI));
      // 필드 띠(키 약 100px 기준)를 이 키에 맞게 키움: 왼쪽 위 → 오른쪽 아래로 비스듬히
      const u = H / 100;
      const top = this.y - H * 1.15;
      const bot = this.y + H * 0.1;
      const bx = this.x - H * 0.55 + k * H * 1.1;
      const hw = ARMOR_SHINE.halfWidth * u * 0.6; // 크게 보이는 초상화에선 띠를 조금 얇게
      const sl = 40 * u;
      p.band.clear().fillStyle(0xffffff).fillPoints([{ x: bx - hw + sl, y: top }, { x: bx + hw + sl, y: top }, { x: bx + hw - sl, y: bot }, { x: bx - hw - sl, y: bot }], true);
    }
  }

  destroy(): void {
    for (const p of this.parts) {
      p.spr.destroy();
      p.band.destroy();
    }
    this.parts = [];
    this.fx = [];
  }
}
