// 타격 이펙트: 데미지 숫자, 베기 궤적, 충격파, 피·불꽃·먼지 파티클.
// 모두 미리 만들어 둔 객체를 재사용(풀링)한다.

import Phaser from 'phaser';
import { FEEL } from '../data/feel';
import { ISO_UNIT } from './iso';
import { LAYER } from './layers';
import { TEX } from './textures';
import { Settings } from '../game/settings';
import { FX_TEX } from './fxArt';

const DMG_FONT = 'dmgfont';
const DMG_CHARS = '0123456789!';
/** 두 배 크기로 그려서 커져도 또렷하게 */
const DMG_PX = 52;
const DMG_W = 44;
const DMG_H = 60;
/** 칸이 글자보다 넓어서 숫자가 벌어져 보이던 것 → 당김 */
const DMG_TIGHTEN = -13;

/** 데미지 숫자용 비트맵 글꼴: 글자를 한 번만 그려두고 재사용 (Text보다 훨씬 가볍다) */
function ensureDamageFont(scene: Phaser.Scene): void {
  if (scene.cache.bitmapFont.exists(DMG_FONT)) return;
  const tex = scene.textures.createCanvas(DMG_FONT, DMG_W * DMG_CHARS.length, DMG_H)!;
  const ctx = tex.getContext();
  ctx.font = `bold ${DMG_PX}px serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#000';
  ctx.fillStyle = '#fff';
  for (let i = 0; i < DMG_CHARS.length; i++) {
    const x = i * DMG_W + DMG_W / 2;
    ctx.strokeText(DMG_CHARS[i], x, DMG_H / 2 + 1);
    ctx.fillText(DMG_CHARS[i], x, DMG_H / 2 + 1);
  }
  tex.refresh();
  const data = Phaser.GameObjects.RetroFont.Parse(scene, {
    image: DMG_FONT, width: DMG_W, height: DMG_H, chars: DMG_CHARS, charsPerRow: DMG_CHARS.length,
    'spacing.x': 0, 'spacing.y': 0, 'offset.x': 0, 'offset.y': 0, lineSpacing: 0,
  } as unknown as Phaser.Types.GameObjects.BitmapText.RetroFontConfig);
  scene.cache.bitmapFont.add(DMG_FONT, data);
}

export type DamageTextKind = 'normal' | 'heavy' | 'crushing' | 'playerHurt' | 'gold' | 'burn' | 'shock';

interface FloatingText {
  text: Phaser.GameObjects.BitmapText;
  life: number;
  vy: number;
  /** 옆으로 흐르는 속도 (골드는 오른쪽으로 비스듬히) */
  vx?: number;
  base: number;
  pop: number;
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
  private textPool: Phaser.GameObjects.BitmapText[] = [];
  private sprites: TimedSprite[] = [];
  private spritePool: TimedSprite[] = [];
  private blood: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private dust: Phaser.GameObjects.Particles.ParticleEmitter;
  private gore: Phaser.GameObjects.Particles.ParticleEmitter;
  /** 원소별 타격 파티클 (불씨·얼음 조각·독 거품·번개 별) */
  private elem: Record<'fire' | 'cold' | 'poison' | 'light', Phaser.GameObjects.Particles.ParticleEmitter>;
  private decals: { img: Phaser.GameObjects.Image; life: number; maxLife: number }[] = [];
  private decalPool: Phaser.GameObjects.Image[] = [];
  private bolts: { pts: number[]; life: number; color: number }[] = [];
  /** 오라: 발밑에서 천천히 피어오르는 빛 알갱이 */
  private motes!: Phaser.GameObjects.Particles.ParticleEmitter;
  private boltGfx!: Phaser.GameObjects.Graphics;

  constructor(private scene: Phaser.Scene) {
    ensureDamageFont(scene);
    this.boltGfx = scene.add.graphics().setDepth(LAYER.glowOverDark).setBlendMode(Phaser.BlendModes.ADD);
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
      scale: { start: 0.45, end: 0 },
      tint: [0xfff2c0, 0xffd080, 0xffffff],
      blendMode: Phaser.BlendModes.ADD,
    });
    this.sparks.setDepth(LAYER.glowOverDark);
    this.motes = scene.add.particles(0, 0, FX_TEX.ember, {
      emitting: false, lifespan: { min: 900, max: 1500 }, speedX: { min: -10, max: 10 }, speedY: { min: -46, max: -18 },
      scale: { start: 0.75, end: 0 }, alpha: { start: 1, end: 0 }, blendMode: Phaser.BlendModes.ADD,
    });
    this.motes.setDepth(LAYER.glowOverDark);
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
    const add = Phaser.BlendModes.ADD;
    this.elem = {
      // 불씨: 위로 피어오르며 사그라듦
      fire: scene.add.particles(0, 0, FX_TEX.ember, {
        emitting: false, lifespan: { min: 350, max: 700 }, speed: { min: 30, max: 120 }, angle: { min: 230, max: 310 },
        gravityY: -160, scale: { start: 0.5, end: 0.08 }, alpha: { start: 1, end: 0 }, tint: [0xffa040, 0xff6a18, 0xd83c0c], blendMode: add,
      }),
      // 얼음 조각: 튀어 흩어지며 떨어짐, 돌면서
      cold: scene.add.particles(0, 0, FX_TEX.shard, {
        emitting: false, lifespan: { min: 300, max: 600 }, speed: { min: 80, max: 220 }, gravityY: 500,
        scale: { start: 0.8, end: 0.2 }, rotate: { min: 0, max: 360 }, alpha: { start: 1, end: 0 }, tint: [0xd8f4ff, 0x90d8ff, 0xffffff], blendMode: add,
      }),
      // 독 거품: 천천히 떠오름
      poison: scene.add.particles(0, 0, FX_TEX.bubble, {
        emitting: false, lifespan: { min: 500, max: 900 }, speed: { min: 20, max: 70 }, angle: { min: 220, max: 320 },
        gravityY: -60, scale: { start: 0.5, end: 1 }, alpha: { start: 0.9, end: 0 }, tint: [0xa0ff50, 0x70d030, 0xc8ff80], blendMode: add,
      }),
      // 번개: 빠르게 튀는 별빛
      light: scene.add.particles(0, 0, FX_TEX.star, {
        emitting: false, lifespan: { min: 120, max: 260 }, speed: { min: 160, max: 420 },
        scale: { start: 0.9, end: 0 }, alpha: { start: 1, end: 0.2 }, tint: [0xffffff, 0xc8e0ff, 0x90b8ff], blendMode: add,
      }),
    };
    for (const e of Object.values(this.elem)) e.setDepth(LAYER.glowOverDark);
  }

  /** 원소 공격이 맞았을 때 원소에 맞는 파티클 */
  elementBurst(sx: number, sy: number, element: string, count: number): void {
    const e = this.elem[element as keyof typeof this.elem];
    const n = Settings.quality === 'low' ? Math.ceil(count / 2) : count;
    if (e) e.explode(n, sx, sy);
    else this.sparks.explode(n, sx, sy);
  }

  /** 오라 빛 알갱이 하나: 발밑 타원(가로 rx 픽셀) 안 아무 곳에서 color 로 피어오름 */
  auraMote(sx: number, sy: number, rx: number, color: number): void {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random());
    this.motes.particleTint = color;
    this.motes.explode(1, sx + Math.cos(a) * rx * r, sy + Math.sin(a) * rx * 0.5 * r);
  }

  damageNumber(sx: number, sy: number, amount: number, kind: DamageTextKind): void {
    const cfg = FEEL.damageText;
    // 이미 떠 있는 숫자와 겹치면 위로 비킴
    if (kind !== 'gold') {
      const K = cfg.stack;
      for (let n = 0; n < K.max && this.texts.some((o) => Math.abs(o.text.x - sx) < K.x && Math.abs(o.text.y - sy) < K.y); n++) sy -= K.step;
    }
    // 너무 많으면 가장 오래된 숫자를 재사용
    if (this.texts.length > 40) {
      const old = this.texts.shift()!;
      old.text.setVisible(false);
      this.textPool.push(old.text);
    }
    const t = this.textPool.pop() ?? this.scene.add.bitmapText(0, 0, DMG_FONT, '').setOrigin(0.5).setLetterSpacing(DMG_TIGHTEN);
    let color = cfg.normalColor;
    let size = cfg.normalSize;
    if (kind === 'heavy') size = cfg.heavySize;
    if (kind === 'crushing') {
      color = cfg.crushingColor;
      size = cfg.crushingSize;
    }
    if (kind === 'playerHurt') color = cfg.playerHurtColor;
    if (kind === 'burn') {
      color = cfg.burnColor;
      size = cfg.burnSize;
    }
    if (kind === 'shock') {
      color = cfg.shockColor;
      size = cfg.heavySize;
    }
    if (kind === 'gold') {
      color = cfg.goldColor;
      size = cfg.normalSize * 0.8;
    }
    const base = size / DMG_PX;
    const pop = kind === 'normal' || kind === 'playerHurt' || kind === 'gold' || kind === 'burn' ? 1 : kind === 'crushing' ? cfg.crushingPop : 1.4;
    t.setText(kind === 'crushing' ? `${amount}!` : `${amount}`)
      .setTint(Phaser.Display.Color.HexStringToColor(color).color)
      .setPosition(sx + Phaser.Math.Between(-10, 10), sy)
      .setDepth(LAYER.damageText)
      .setAlpha(1)
      .setScale(base * pop)
      .setVisible(true);
    // 골드: 피해 숫자(머리 위 → 위로)와 겹치지 않게 발밑에서 오른쪽 위로 천천히, 앞에 + 를 붙여 구분
    if (kind === 'gold') t.setText(`+${amount}`).setPosition(sx, sy);
    this.texts.push({ text: t, life: cfg.life, vy: kind === 'gold' ? -cfg.riseSpeed * 0.45 : -cfg.riseSpeed, vx: kind === 'gold' ? 34 : 0, base, pop });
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

/** 번개 줄기 (지그재그) */
  lightning(x1: number, y1: number, x2: number, y2: number, color: number): void {
    const pts: number[] = [x1, y1];
    const n = 7;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      pts.push(x1 + (x2 - x1) * t + (Math.random() - 0.5) * 26, y1 + (y2 - y1) * t + (Math.random() - 0.5) * 18);
    }
    pts.push(x2, y2);
    this.bolts.push({ pts, life: 0.18, color });
    // 곁가지 1~2개
    for (let k = 0; k < 1 + Math.floor(Math.random() * 2); k++) {
      const i = 2 + 2 * Math.floor(Math.random() * (n - 2));
      const bx = pts[i];
      const by = pts[i + 1];
      const ang = Math.atan2(y2 - y1, x2 - x1) + (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.6);
      const len = 20 + Math.random() * 30;
      this.bolts.push({ pts: [bx, by, bx + Math.cos(ang) * len * 0.5 + (Math.random() - 0.5) * 8, by + Math.sin(ang) * len * 0.5, bx + Math.cos(ang) * len, by + Math.sin(ang) * len], life: 0.12, color });
    }
    this.sparks.explode(5, x2, y2);
  }

  /** 하늘에서 떨어지는 벼락 */
  strike(sx: number, sy: number, color: number): void {
    this.lightning(sx + (Math.random() - 0.5) * 30, sy - 260, sx, sy, color);
    this.shockwave(sx, sy, 0.8, color, 0.25);
  }

  /** 땅에서 바위가 솟았다가 가라앉음 (지진). power = 높이 비율 */
  rockSpikes(sx: number, sy: number, radiusWorld: number, power = 1): void {
    const n = Settings.quality === 'low' ? 2 : 3;
    const half = radiusWorld * ISO_UNIT * 0.55;
    for (let i = 0; i < n; i++) {
      const k = (i / (n - 1)) * 2 - 1;
      const y = sy + (i % 2 ? 0.35 : -0.1) * half * 0.5;
      const size = (0.55 + radiusWorld * 0.35) * (i % 2 ? 1.15 : 0.85) * power;
      const img = this.scene.add.image(sx + k * half, y + 6, 'spike').setOrigin(0.5, 1).setDepth(y).setScale(size, 0).setFlipX(i === 2);
      this.scene.tweens.add({ targets: img, scaleY: size, duration: 90, ease: 'Back.out' });
      this.scene.tweens.add({ targets: img, scaleY: 0, alpha: 0.3, delay: 330, duration: 200, ease: 'Quad.in', onComplete: () => img.destroy() });
    }
  }

  /** 처치 시 살점이 튐 */
  goreBurst(sx: number, sy: number, count: number): void {
    this.gore.explode(Settings.quality === 'low' ? Math.ceil(count / 2) : count, sx, sy);
  }

  bloodBurst(sx: number, sy: number, count: number): void {
    this.blood.explode(Settings.quality === 'low' ? Math.ceil(count / 2) : count, sx, sy);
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
    const bg = this.boltGfx;
    bg.clear();
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.bolts.splice(i, 1);
        continue;
      }
      const a = b.life / 0.18;
      bg.lineStyle(14, b.color, 0.12 * a);
      bg.beginPath();
      bg.moveTo(b.pts[0], b.pts[1]);
      for (let k = 2; k < b.pts.length; k += 2) bg.lineTo(b.pts[k], b.pts[k + 1]);
      bg.strokePath();
      bg.lineStyle(6, b.color, 0.35 * a);
      bg.beginPath();
      bg.moveTo(b.pts[0], b.pts[1]);
      for (let k = 2; k < b.pts.length; k += 2) bg.lineTo(b.pts[k], b.pts[k + 1]);
      bg.strokePath();
      bg.lineStyle(2, 0xffffff, a);
      bg.beginPath();
      bg.moveTo(b.pts[0], b.pts[1]);
      for (let k = 2; k < b.pts.length; k += 2) bg.lineTo(b.pts[k], b.pts[k + 1]);
      bg.strokePath();
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const f = this.texts[i];
      f.life -= dt;
      f.text.y += f.vy * dt;
      if (f.vx) f.text.x += f.vx * dt;
      f.vy *= 1 - 2.5 * dt;
      const t = f.life / FEEL.damageText.life;
      if (f.pop > 1) {
        f.pop = Math.max(1, f.pop - dt * 4);
        f.text.setScale(f.base * f.pop);
      }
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
