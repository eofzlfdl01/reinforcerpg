// 타격 이펙트: 데미지 숫자, 베기 궤적, 충격파, 피·불꽃·먼지 파티클.
// 모두 미리 만들어 둔 객체를 재사용(풀링)한다.

import Phaser from 'phaser';
import { FEEL } from '../data/feel';
import { ISO_UNIT } from './iso';
import { LAYER } from './layers';
import { TEX } from './textures';

export type DamageTextKind = 'normal' | 'heavy' | 'crushing' | 'playerHurt';

interface FloatingText {
  text: Phaser.GameObjects.Text;
  life: number;
  vy: number;
}

interface TimedSprite {
  holder: Phaser.GameObjects.Container;
  img: Phaser.GameObjects.Image;
  life: number;
  maxLife: number;
  kind: 'slash' | 'ring';
  baseScale: number;
}

export class Effects {
  private texts: FloatingText[] = [];
  private textPool: Phaser.GameObjects.Text[] = [];
  private sprites: TimedSprite[] = [];
  private spritePool: TimedSprite[] = [];
  private blood: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private dust: Phaser.GameObjects.Particles.ParticleEmitter;
  private gore: Phaser.GameObjects.Particles.ParticleEmitter;
  private decals: { img: Phaser.GameObjects.Image; life: number; maxLife: number }[] = [];
  private decalPool: Phaser.GameObjects.Image[] = [];

  constructor(private scene: Phaser.Scene) {
    this.blood = scene.add.particles(0, 0, TEX.bloodDrop, {
      emitting: false,
      lifespan: { min: 250, max: 500 },
      speed: { min: 60, max: 220 },
      angle: { min: 200, max: 340 },
      gravityY: 700,
      scale: { start: 0.9, end: 0.3 },
      alpha: { start: 1, end: 0.4 },
    });
    this.blood.setDepth(LAYER.fog - 10);
    this.sparks = scene.add.particles(0, 0, TEX.spark, {
      emitting: false,
      lifespan: { min: 120, max: 260 },
      speed: { min: 150, max: 380 },
      scale: { start: 0.7, end: 0 },
      tint: [0xfff2c0, 0xffd080, 0xffffff],
      blendMode: Phaser.BlendModes.ADD,
    });
    this.sparks.setDepth(LAYER.glowOverDark);
    this.dust = scene.add.particles(0, 0, TEX.dust, {
      emitting: false,
      lifespan: { min: 400, max: 700 },
      speed: { min: 40, max: 140 },
      scaleX: { start: 1.2, end: 2.6 },
      scaleY: { start: 0.6, end: 1.3 },
      alpha: { start: 0.6, end: 0 },
    });
    this.dust.setDepth(LAYER.fog - 20);
    this.gore = scene.add.particles(0, 0, TEX.bloodDrop, {
      emitting: false,
      lifespan: { min: 500, max: 900 },
      speed: { min: 90, max: 260 },
      angle: { min: 200, max: 340 },
      gravityY: 900,
      scale: { min: 1.2, max: 2.6 },
      tint: [0x5a0808, 0x7a1010, 0x3a0404],
      rotate: { min: 0, max: 360 },
    });
    this.gore.setDepth(LAYER.fog - 9);
  }

  damageNumber(sx: number, sy: number, amount: number, kind: DamageTextKind): void {
    const cfg = FEEL.damageText;
    const t = this.textPool.pop() ?? this.scene.add.text(0, 0, '', { fontFamily: 'serif', fontStyle: 'bold' }).setOrigin(0.5);
    let color = cfg.normalColor;
    let size = cfg.normalSize;
    if (kind === 'heavy') size = cfg.heavySize;
    if (kind === 'crushing') {
      color = cfg.crushingColor;
      size = cfg.crushingSize;
    }
    if (kind === 'playerHurt') color = cfg.playerHurtColor;
    t.setText(kind === 'crushing' ? `${amount}!` : `${amount}`)
      .setFontSize(size)
      .setColor(color)
      .setStroke('#000000', kind === 'crushing' ? 6 : 4)
      .setPosition(sx + Phaser.Math.Between(-10, 10), sy)
      .setDepth(LAYER.damageText)
      .setAlpha(1)
      .setScale(kind === 'normal' || kind === 'playerHurt' ? 1 : 1.4)
      .setVisible(true);
    this.texts.push({ text: t, life: cfg.life, vy: -cfg.riseSpeed });
  }

  /** 베기 궤적. worldAngle = 월드 기준 방향 (라디안) */
  slash(sx: number, sy: number, worldAngle: number, radiusWorld: number, tint: number, life = 0.16): void {
    const s = this.getSprite(TEX.slash);
    s.kind = 'slash';
    s.life = s.maxLife = life;
    s.holder.setPosition(sx, sy).setDepth(sy + 5).setVisible(true);
    s.holder.setScale(1, 0.5);
    s.baseScale = (radiusWorld * ISO_UNIT) / 50;
    s.img.setRotation(worldAngle + Math.PI / 4).setScale(s.baseScale).setTint(tint).setAlpha(1);
    this.sprites.push(s);
  }

  /** 바닥 충격파 고리 */
  shockwave(sx: number, sy: number, radiusWorld: number, tint: number, life = 0.35): void {
    const s = this.getSprite(TEX.ring);
    s.kind = 'ring';
    s.life = s.maxLife = life;
    s.holder.setPosition(sx, sy).setDepth(LAYER.decal + 10).setVisible(true);
    s.holder.setScale(1, 0.5);
    s.baseScale = (radiusWorld * ISO_UNIT) / 58;
    s.img.setRotation(0).setScale(s.baseScale * 0.3).setTint(tint).setAlpha(1);
    this.sprites.push(s);
  }

  private getSprite(key: string): TimedSprite {
    let s = this.spritePool.pop();
    if (!s) {
      const img = this.scene.add.image(0, 0, key).setBlendMode(Phaser.BlendModes.ADD);
      const holder = this.scene.add.container(0, 0, [img]);
      s = { holder, img, life: 0, maxLife: 1, kind: 'slash', baseScale: 1 };
    }
    s.img.setTexture(key);
    return s;
  }

  /** 레벨업 빛기둥 */
  beam(sx: number, sy: number, tint: number): void {
    const img = this.scene.add
      .image(sx, sy + 10, TEX.beam)
      .setOrigin(0.5, 1)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(tint)
      .setDepth(LAYER.glowOverDark)
      .setScale(0.4, 0.2)
      .setAlpha(0.9);
    this.scene.tweens.add({ targets: img, scaleX: 1.2, scaleY: 1.4, duration: 250, ease: 'Quad.out' });
    this.scene.tweens.add({ targets: img, alpha: 0, delay: 600, duration: 700, onComplete: () => img.destroy() });
    this.sparks.explode(30, sx, sy - 40);
  }

  /** 처치 시 살점이 튐 */
  goreBurst(sx: number, sy: number, count: number): void {
    this.gore.explode(count, sx, sy);
  }

  bloodBurst(sx: number, sy: number, count: number): void {
    this.blood.explode(count, sx, sy);
  }

  sparkBurst(sx: number, sy: number, count: number): void {
    this.sparks.explode(count, sx, sy);
  }

  dustBurst(sx: number, sy: number, count: number): void {
    this.dust.explode(count, sx, sy);
  }

  /** 바닥에 남는 자국 (핏자국, 균열). 시간이 지나면 사라짐 */
  decal(key: string, sx: number, sy: number, life: number, scale = 1, alpha = 0.85): void {
    let img = this.decalPool.pop();
    if (!img) img = this.scene.add.image(0, 0, key);
    img.setTexture(key).setPosition(sx, sy).setScale(scale).setAlpha(alpha).setDepth(LAYER.decal).setVisible(true).setFlipX(Math.random() < 0.5);
    this.decals.push({ img, life, maxLife: life });
    // 너무 많으면 오래된 것부터 정리
    if (this.decals.length > 140) {
      const old = this.decals.shift()!;
      old.img.setVisible(false);
      this.decalPool.push(old.img);
    }
  }

  update(dt: number): void {
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const f = this.texts[i];
      f.life -= dt;
      f.text.y += f.vy * dt;
      f.vy *= 1 - 2.5 * dt;
      const t = f.life / FEEL.damageText.life;
      if (f.text.scale > 1) f.text.setScale(Math.max(1, f.text.scale - dt * 4));
      f.text.setAlpha(Math.min(1, t * 2.5));
      if (f.life <= 0) {
        f.text.setVisible(false);
        this.textPool.push(f.text);
        this.texts.splice(i, 1);
      }
    }
    for (let i = this.sprites.length - 1; i >= 0; i--) {
      const s = this.sprites[i];
      s.life -= dt;
      const t = 1 - s.life / s.maxLife; // 0 → 1
      if (s.kind === 'slash') {
        s.img.setAlpha(1 - t * t);
        s.img.setScale(s.baseScale * (0.9 + t * 0.2));
      } else {
        s.img.setScale(s.baseScale * (0.3 + 0.7 * Math.sqrt(t)));
        s.img.setAlpha(1 - t);
      }
      if (s.life <= 0) {
        s.holder.setVisible(false);
        this.spritePool.push(s);
        this.sprites.splice(i, 1);
      }
    }
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.life -= dt;
      if (d.life < 2) d.img.setAlpha(Math.max(0, (d.life / 2) * 0.85));
      if (d.life <= 0) {
        d.img.setVisible(false);
        this.decalPool.push(d.img);
        this.decals.splice(i, 1);
      }
    }
  }
}
