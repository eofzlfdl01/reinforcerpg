// 광전사 몸을 부위별(맨몸·신발·갑옷·장갑·투구)로 나눠 그린다.
// 부위마다 따로 "빛이 스쳐 지나가는" 강화 효과를 줄 수 있다 (설계서 10장: 방어구 빛 스침).
// 빛 스침은 부위 모양 안에서만 보이는 띠를 여러 장(프레임) 미리 그려두고 차례로 보여준다.

import Phaser from 'phaser';
import { ENHANCE_GLOW, ENHANCE_GLOW_MAX_COLOR } from '../data/enhance';
import type { ClassId } from '../data/classes';

export type BodyPart = 'base' | 'boots' | 'armor' | 'gloves' | 'helm';
export const BODY_PARTS: BodyPart[] = ['base', 'boots', 'armor', 'gloves', 'helm'];
export type ArmorPart = Exclude<BodyPart, 'base'>;

const W = 48;
const H = 76;
const SHINE_FRAMES = 10;
/** 빛 띠가 지나가는 시간 (초) */
const SWEEP = 0.45;

type Ctx = CanvasRenderingContext2D;

function rr(g: Ctx, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
  g.fill();
}

function ell(g: Ctx, cx: number, cy: number, w: number, h: number) {
  g.beginPath();
  g.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2);
  g.fill();
}

function tri(g: Ctx, a: number, b: number, c: number, d: number, e: number, f: number) {
  g.beginPath();
  g.moveTo(a, b);
  g.lineTo(c, d);
  g.lineTo(e, f);
  g.closePath();
  g.fill();
}

function drawPart(g: Ctx, part: BodyPart, cls: ClassId): void {
  const skin = '#a58a72';
  switch (part) {
    case 'base':
      g.fillStyle = '#1c1714'; // 다리
      g.fillRect(15, 52, 7, 18);
      g.fillRect(26, 52, 7, 18);
      g.fillStyle = skin; // 얼굴·팔
      g.beginPath();
      g.arc(24, 17, 8, 0, Math.PI * 2);
      g.fill();
      g.fillRect(4, 30, 6, 16);
      g.fillRect(38, 30, 6, 16);
      break;
    case 'boots':
      g.fillStyle = cls === 'paladin' ? '#7a7e88' : cls === 'mage' ? '#1e1424' : cls === 'archer' ? '#3a2c1c' : '#2a1f18';
      g.fillRect(13, 64, 10, 11);
      g.fillRect(25, 64, 10, 11);
      g.fillStyle = cls === 'paladin' ? '#a8acb8' : '#3e3028';
      g.fillRect(13, 64, 10, 3);
      g.fillRect(25, 64, 10, 3);
      break;
    case 'armor':
      if (cls === 'paladin') {
        g.fillStyle = '#9aa0ae';
        rr(g, 10, 25, 28, 31, 5);
        g.fillStyle = '#2a4a90'; // 푸른 휘장
        g.fillRect(19, 26, 10, 30);
        g.fillStyle = '#e0c060';
        g.fillRect(22, 32, 4, 12);
        g.fillRect(19, 36, 10, 4);
        g.fillStyle = '#c0c4d0'; // 어깨 갑주
        ell(g, 11, 28, 16, 12);
        ell(g, 37, 28, 16, 12);
        g.fillStyle = '#e0c060';
        g.fillRect(10, 46, 28, 4);
      } else if (cls === 'mage') {
        g.fillStyle = '#3a2050'; // 긴 로브
        g.beginPath();
        g.moveTo(13, 26);
        g.lineTo(35, 26);
        g.lineTo(40, 72);
        g.lineTo(8, 72);
        g.closePath();
        g.fill();
        g.fillStyle = '#d0a040';
        g.fillRect(22, 26, 4, 46);
        g.fillRect(8, 69, 32, 3);
        g.fillStyle = '#4a2a66';
        ell(g, 13, 29, 12, 9);
        ell(g, 35, 29, 12, 9);
      } else if (cls === 'archer') {
        g.fillStyle = '#5a3a1e'; // 등의 화살통
        g.fillRect(32, 14, 7, 26);
        g.fillStyle = '#e0d8c8';
        g.fillRect(33, 10, 2, 6);
        g.fillRect(36, 9, 2, 7);
        g.fillStyle = '#4a5a30';
        rr(g, 11, 26, 26, 30, 5);
        g.fillStyle = '#3a2a18';
        g.fillRect(11, 44, 26, 4);
        g.fillRect(12, 28, 3, 22);
        g.fillStyle = '#5a6a3a';
        ell(g, 12, 28, 12, 9);
        ell(g, 36, 28, 12, 9);
      } else {
        g.fillStyle = '#5a2f22';
        rr(g, 11, 26, 26, 30, 5);
        g.fillStyle = '#3d1f17';
        g.fillRect(11, 44, 26, 5);
        g.fillStyle = '#8c6a3a';
        g.fillRect(21, 44, 6, 5);
        g.fillStyle = '#4b3f33';
        ell(g, 12, 28, 16, 12);
        ell(g, 36, 28, 16, 12);
        g.fillStyle = '#5e5143';
        ell(g, 12, 26, 10, 6);
        ell(g, 36, 26, 10, 6);
      }
      break;
    case 'gloves':
      g.fillStyle = cls === 'paladin' ? '#9aa0ae' : cls === 'mage' ? '#2a1a36' : cls === 'archer' ? '#5a4024' : '#3a2c22';
      rr(g, 2, 42, 10, 10, 3);
      rr(g, 36, 42, 10, 10, 3);
      g.fillStyle = cls === 'paladin' ? '#c0c4d0' : '#5a4434';
      g.fillRect(2, 42, 10, 3);
      g.fillRect(36, 42, 10, 3);
      break;
    case 'helm':
      if (cls === 'paladin') {
        g.fillStyle = '#b0b4c0'; // 투구 (얼굴을 덮는 대투구)
        rr(g, 14, 6, 20, 19, 4);
        g.fillStyle = '#1a1a1a';
        g.fillRect(17, 14, 14, 2);
        g.fillStyle = '#e0c060';
        g.fillRect(23, 17, 2, 7);
        g.fillStyle = '#b02020'; // 붉은 깃털
        tri(g, 22, 6, 28, 6, 18, -2);
      } else if (cls === 'mage') {
        g.fillStyle = '#2a1640'; // 뾰족 두건
        g.beginPath();
        g.moveTo(24, -2);
        g.lineTo(34, 18);
        g.lineTo(34, 26);
        g.lineTo(14, 26);
        g.lineTo(14, 18);
        g.closePath();
        g.fill();
        g.fillStyle = '#100818';
        ell(g, 24, 19, 12, 10);
        g.fillStyle = '#a0c0ff';
        g.fillRect(20, 18, 2, 2);
        g.fillRect(26, 18, 2, 2);
      } else if (cls === 'archer') {
        g.fillStyle = '#3a4a26'; // 두건
        g.beginPath();
        g.arc(24, 15, 11, Math.PI, 0);
        g.lineTo(35, 24);
        g.lineTo(13, 24);
        g.closePath();
        g.fill();
        g.fillStyle = '#1a1a14';
        ell(g, 24, 18, 12, 7);
        g.fillStyle = skin;
        ell(g, 24, 19, 9, 5);
      } else {
        g.fillStyle = '#3b3b42';
        g.fillRect(15, 8, 18, 9);
        g.fillStyle = '#55555e';
        g.fillRect(15, 8, 18, 3);
        g.fillStyle = '#1a1a1a';
        g.fillRect(19, 17, 10, 2);
        g.fillStyle = '#d8cfbf';
        tri(g, 15, 10, 8, 2, 15, 14);
        tri(g, 33, 10, 40, 2, 33, 14);
      }
      break;
  }
}

/** 부위 텍스처 + 빛 스침 프레임 텍스처 만들기 (한 번만) */
export function registerPlayerParts(scene: Phaser.Scene, cls: ClassId): void {
  for (const part of BODY_PARTS) {
    const key = `pl_${cls}_${part}`;
    if (scene.textures.exists(key)) continue;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    drawPart(c.getContext('2d')!, part, cls);
    scene.textures.addCanvas(key, c);
    if (part === 'base') continue;
    // 빛 띠 프레임: 부위 모양 안에서만 보이는 비스듬한 흰 띠
    const s = document.createElement('canvas');
    s.width = W * SHINE_FRAMES;
    s.height = H;
    const sg = s.getContext('2d')!;
    for (let f = 0; f < SHINE_FRAMES; f++) {
      const tmp = document.createElement('canvas');
      tmp.width = W;
      tmp.height = H;
      const tg = tmp.getContext('2d')!;
      drawPart(tg, part, cls);
      tg.globalCompositeOperation = 'source-in';
      const t = f / (SHINE_FRAMES - 1);
      const cx = -20 + t * (W + 40);
      const grad = tg.createLinearGradient(cx - 14, 0, cx + 14, 12);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, 'rgba(255,255,255,1)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      tg.fillStyle = grad;
      tg.fillRect(0, 0, W, H);
      sg.drawImage(tmp, f * W, 0);
    }
    const tex = scene.textures.addCanvas(`${key}_shine`, s)!;
    for (let f = 0; f < SHINE_FRAMES; f++) tex.add(String(f), 0, f * W, 0, W, H);
  }
}

/** 강화 단계 → 빛 색과 간격 */
function shineStyle(enh: number): { color: number; every: number } | null {
  const tier = ENHANCE_GLOW.find((t) => enh >= t.from && enh <= t.to);
  if (!tier) return null;
  const color = enh >= 9 ? ENHANCE_GLOW_MAX_COLOR : tier.weapon.color === 0xdde8ff ? 0xffffff : tier.weapon.color;
  return { color, every: tier.armorShineEvery };
}

/** 부위별로 그려진 몸. Image처럼 다룰 수 있게 필요한 메서드만 제공 */
export class PlayerBody {
  readonly container: Phaser.GameObjects.Container;
  private parts = {} as Record<BodyPart, Phaser.GameObjects.Image>;
  private shines = {} as Record<ArmorPart, Phaser.GameObjects.Image>;
  private style = {} as Record<ArmorPart, { color: number; every: number; phase: number } | null>;

  constructor(scene: Phaser.Scene, cls: ClassId = 'berserker') {
    registerPlayerParts(scene, cls);
    const list: Phaser.GameObjects.Image[] = [];
    for (const part of BODY_PARTS) {
      const img = scene.make.image({ key: `pl_${cls}_${part}`, add: false }).setOrigin(0.5, 0.95);
      this.parts[part] = img;
      list.push(img);
      if (part !== 'base') {
        const sh = scene.make.image({ key: `pl_${cls}_${part}_shine`, frame: '0', add: false })
          .setOrigin(0.5, 0.95)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setVisible(false);
        this.shines[part] = sh;
        this.style[part] = null;
        list.push(sh);
      }
    }
    this.container = scene.add.container(0, 0, list);
  }

  /** 부위별 강화 단계 → 빛 스침 설정 (부위마다 시작 시점을 엇갈리게) */
  setEnhance(enh: Record<ArmorPart, number>): void {
    const phases: Record<ArmorPart, number> = { helm: 0, armor: 0.37, gloves: 0.71, boots: 0.19 };
    for (const p of Object.keys(this.shines) as ArmorPart[]) {
      const st = shineStyle(enh[p] ?? 0);
      this.style[p] = st ? { ...st, phase: phases[p] * st.every } : null;
      if (!st) this.shines[p].setVisible(false);
    }
  }

  /** 매 프레임: 빛 띠를 움직인다 */
  animate(time: number): void {
    for (const p of Object.keys(this.shines) as ArmorPart[]) {
      const st = this.style[p];
      const sh = this.shines[p];
      if (!st) continue;
      const t = (time + st.phase) % st.every;
      if (t < SWEEP) {
        sh.setVisible(true).setTint(st.color).setFrame(String(Math.min(SHINE_FRAMES - 1, Math.floor((t / SWEEP) * SHINE_FRAMES))));
      } else if (sh.visible) sh.setVisible(false);
    }
  }

  setPosition(x: number, y: number): this {
    this.container.setPosition(x, y);
    return this;
  }

  setDepth(d: number): this {
    this.container.setDepth(d);
    return this;
  }

  setScale(x: number, y?: number): this {
    this.container.setScale(x, y ?? x);
    return this;
  }

  setRotation(r: number): this {
    this.container.setRotation(r);
    return this;
  }

  setFlipX(f: boolean): this {
    for (const img of this.container.list as Phaser.GameObjects.Image[]) img.setFlipX(f);
    return this;
  }

  setTint(c: number): this {
    for (const p of BODY_PARTS) this.parts[p].setTint(c);
    return this;
  }

  clearTint(): this {
    for (const p of BODY_PARTS) this.parts[p].clearTint();
    return this;
  }

  /** 예전 Image 코드와 호환 (부위 몸은 발밑 기준이라 무시) */
  setOrigin(_x?: number, _y?: number): this {
    return this;
  }
}
