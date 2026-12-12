// 광전사 몸을 부위별(맨몸·신발·갑옷·장갑·투구)로 나눠 그린다.
// 부위마다 따로 "빛이 스쳐 지나가는" 강화 효과를 줄 수 있다 (설계서 10장: 방어구 빛 스침).
// 빛 스침은 부위 모양 안에서만 보이는 띠를 여러 장(프레임) 미리 그려두고 차례로 보여준다.

import Phaser from 'phaser';
import { ENHANCE_GLOW, ENHANCE_GLOW_MAX_COLOR } from '../data/enhance';
import type { ClassId } from '../data/classes';
import { ellipseP, fillShaded, path, poly } from './bossArt';

export type BodyPart = 'base' | 'boots' | 'armor' | 'gloves' | 'helm';
export const BODY_PARTS: BodyPart[] = ['base', 'boots', 'armor', 'gloves', 'helm'];
export type ArmorPart = Exclude<BodyPart, 'base'>;

const W = 48;
const H = 76;
const SHINE_FRAMES = 10;
/** 빛 띠가 지나가는 시간 (초) */
const SWEEP = 0.45;

type Ctx = CanvasRenderingContext2D;
/** 2배 해상도로 그려서 또렷하게 (이미지는 절반 크기로 표시) */
const RES = 2;

function tri(g: Ctx, a: number, b: number, c: number, d: number, e: number, f: number) {
  g.beginPath();
  g.moveTo(a, b);
  g.lineTo(c, d);
  g.lineTo(e, f);
  g.closePath();
  g.fill();
}

/** 명암 있는 둥근 사각형 (부위 그림용) */
function rrP(x: number, y: number, w: number, h: number, r: number): Path2D {
  return path((p) => {
    p.moveTo(x + r, y);
    p.arcTo(x + w, y, x + w, y + h, r);
    p.arcTo(x + w, y + h, x, y + h, r);
    p.arcTo(x, y + h, x, y, r);
    p.arcTo(x, y, x + w, y, r);
    p.closePath();
  });
}

function sh(g: Ctx, p: Path2D, color: number, box: [number, number, number, number], outline = 1): void {
  fillShaded(g, p, color, box, outline);
}

function glowDot(g: Ctx, x: number, y: number, color: string): void {
  g.save();
  g.shadowColor = color;
  g.shadowBlur = 4;
  g.fillStyle = color;
  g.fillRect(x - 0.8, y - 0.6, 1.6, 1.2);
  g.restore();
}

function drawPart(g: Ctx, part: BodyPart, cls: ClassId): void {
  const skin = 0xa58a72;
  switch (part) {
    case 'base': {
      // 다리 (바지)
      sh(g, rrP(15, 52, 7, 18, 2), 0x241c18, [15, 52, 7, 18]);
      sh(g, rrP(26, 52, 7, 18, 2), 0x241c18, [26, 52, 7, 18]);
      // 팔
      sh(g, rrP(4, 30, 6, 16, 3), skin, [4, 30, 6, 16]);
      sh(g, rrP(38, 30, 6, 16, 3), skin, [38, 30, 6, 16]);
      // 얼굴 (그늘진 눈두덩, 굳은 표정)
      sh(g, ellipseP(24, 17, 8, 8.5), skin, [16, 8, 16, 17], 1.2);
      g.fillStyle = 'rgba(40,24,16,0.55)';
      g.fillRect(19, 15, 10, 3);
      g.fillStyle = '#1a0e08';
      g.fillRect(20, 16, 2, 1.5);
      g.fillRect(26, 16, 2, 1.5);
      g.fillStyle = 'rgba(60,30,20,0.6)';
      g.fillRect(22, 21, 4, 1);
      break;
    }
    case 'boots': {
      const c = cls === 'paladin' ? 0x7a7e88 : cls === 'mage' ? 0x1e1424 : cls === 'archer' ? 0x3a2c1c : 0x2a1f18;
      const top = cls === 'paladin' ? 0xa8acb8 : 0x3e3028;
      sh(g, rrP(13, 64, 10, 11, 2), c, [13, 64, 10, 11]);
      sh(g, rrP(25, 64, 10, 11, 2), c, [25, 64, 10, 11]);
      sh(g, rrP(13, 63, 10, 4, 1), top, [13, 63, 10, 4], 0.8);
      sh(g, rrP(25, 63, 10, 4, 1), top, [25, 63, 10, 4], 0.8);
      break;
    }
    case 'armor':
      if (cls === 'paladin') {
        sh(g, rrP(10, 25, 28, 31, 5), 0x8a90a0, [10, 25, 28, 31], 1.3);
        sh(g, poly([19, 26, 29, 26, 29, 56, 24, 52, 19, 56]), 0x22407e, [19, 26, 10, 30], 0.8); // 푸른 휘장
        g.fillStyle = '#e0c060';
        g.fillRect(22.5, 31, 3, 13);
        g.fillRect(19, 35, 10, 3);
        sh(g, ellipseP(11, 28, 8, 6), 0xb0b4c0, [3, 22, 16, 12], 1); // 어깨 갑주
        sh(g, ellipseP(37, 28, 8, 6), 0xb0b4c0, [29, 22, 16, 12], 1);
        sh(g, rrP(10, 46, 28, 4, 1), 0xc8a040, [10, 46, 28, 4], 0.8);
      } else if (cls === 'mage') {
        sh(g, poly([13, 26, 35, 26, 40, 72, 8, 72]), 0x33204a, [8, 26, 32, 46], 1.3); // 긴 로브
        g.strokeStyle = 'rgba(10,4,16,0.5)';
        g.lineWidth = 1;
        for (const x of [15, 31]) {
          g.beginPath();
          g.moveTo(x, 34);
          g.lineTo(x - (x < 24 ? 3 : -3), 70);
          g.stroke();
        }
        g.fillStyle = '#c09038';
        g.fillRect(22.5, 26, 3, 46);
        g.fillRect(8, 69, 32, 2.5);
        sh(g, ellipseP(13, 29, 6, 4.5), 0x44285e, [7, 24, 12, 10], 1);
        sh(g, ellipseP(35, 29, 6, 4.5), 0x44285e, [29, 24, 12, 10], 1);
      } else if (cls === 'archer') {
        sh(g, rrP(32, 12, 7, 28, 2), 0x5a3a1e, [32, 12, 7, 28], 1); // 등의 화살통
        g.fillStyle = '#d8d0c0';
        g.fillRect(33, 8, 1.5, 6);
        g.fillRect(36, 7, 1.5, 7);
        g.fillStyle = '#8a3020';
        g.fillRect(32.5, 7, 2.5, 2);
        g.fillRect(35.5, 6, 2.5, 2);
        sh(g, rrP(11, 26, 26, 30, 5), 0x434f2a, [11, 26, 26, 30], 1.3);
        sh(g, rrP(11, 44, 26, 4, 1), 0x3a2a18, [11, 44, 26, 4], 0.8);
        g.fillStyle = '#2e2014';
        g.fillRect(12, 28, 2.5, 22);
        sh(g, ellipseP(12, 28, 6, 4.5), 0x55653a, [6, 23, 12, 10], 1);
        sh(g, ellipseP(36, 28, 6, 4.5), 0x55653a, [30, 23, 12, 10], 1);
      } else {
        sh(g, rrP(11, 26, 26, 30, 5), 0x52291e, [11, 26, 26, 30], 1.3);
        // 가죽 끈 X자
        g.strokeStyle = 'rgba(30,14,8,0.8)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(13, 28);
        g.lineTo(35, 44);
        g.moveTo(35, 28);
        g.lineTo(13, 44);
        g.stroke();
        sh(g, rrP(11, 44, 26, 5, 1), 0x3d1f17, [11, 44, 26, 5], 0.8);
        sh(g, rrP(21, 44, 6, 5, 1), 0x8c6a3a, [21, 44, 6, 5], 0.6);
        sh(g, ellipseP(12, 28, 8, 6), 0x4b3f33, [4, 22, 16, 12], 1); // 털 어깨
        sh(g, ellipseP(36, 28, 8, 6), 0x4b3f33, [28, 22, 16, 12], 1);
        g.fillStyle = 'rgba(110,96,80,0.7)';
        for (const x of [7, 10, 13, 16, 31, 34, 37, 40]) g.fillRect(x, 23, 1, 3);
      }
      break;
    case 'gloves': {
      const c = cls === 'paladin' ? 0x8a90a0 : cls === 'mage' ? 0x2a1a36 : cls === 'archer' ? 0x5a4024 : 0x3a2c22;
      const cuff = cls === 'paladin' ? 0xb0b4c0 : 0x5a4434;
      sh(g, rrP(2, 42, 10, 10, 3), c, [2, 42, 10, 10]);
      sh(g, rrP(36, 42, 10, 10, 3), c, [36, 42, 10, 10]);
      sh(g, rrP(2, 41, 10, 4, 1), cuff, [2, 41, 10, 4], 0.8);
      sh(g, rrP(36, 41, 10, 4, 1), cuff, [36, 41, 10, 4], 0.8);
      break;
    }
    case 'helm':
      if (cls === 'paladin') {
        sh(g, rrP(14, 6, 20, 19, 4), 0xa0a4b0, [14, 6, 20, 19], 1.2); // 대투구
        g.fillStyle = '#0c0c10';
        g.fillRect(17, 14, 14, 2.5);
        glowDot(g, 20.5, 15.2, '#9ac8ff');
        glowDot(g, 27.5, 15.2, '#9ac8ff');
        g.fillStyle = '#d0b050';
        g.fillRect(23, 17, 2, 7);
        sh(g, poly([22, 7, 28, 7, 18, -2]), 0x9a1818, [18, -2, 10, 9], 0.8); // 붉은 깃털
      } else if (cls === 'mage') {
        sh(g, poly([24, -2, 34, 18, 34, 26, 14, 26, 14, 18]), 0x261238, [14, -2, 20, 28], 1.2); // 뾰족 두건
        g.fillStyle = '#0a0410';
        g.beginPath();
        g.ellipse(24, 19, 6, 5, 0, 0, Math.PI * 2);
        g.fill();
        glowDot(g, 21, 19, '#a0c0ff');
        glowDot(g, 27, 19, '#a0c0ff');
      } else if (cls === 'archer') {
        const hood = path((p) => {
          p.arc(24, 15, 11, Math.PI, 0);
          p.lineTo(35, 24);
          p.lineTo(13, 24);
          p.closePath();
        });
        sh(g, hood, 0x34421f, [13, 4, 22, 20], 1.2); // 두건
        g.fillStyle = '#14140e';
        g.beginPath();
        g.ellipse(24, 18, 6, 3.5, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(165,138,114,0.9)';
        g.beginPath();
        g.ellipse(24, 19.5, 4.5, 2.5, 0, 0, Math.PI * 2);
        g.fill();
      } else {
        sh(g, rrP(15, 7, 18, 10, 2), 0x34343c, [15, 7, 18, 10], 1.2);
        g.fillStyle = '#0c0c0c';
        g.fillRect(19, 16.5, 10, 2);
        sh(g, poly([15, 10, 8, 1, 15, 14]), 0xd0c4b0, [8, 1, 7, 13], 0.8); // 뿔
        sh(g, poly([33, 10, 40, 1, 33, 14]), 0xd0c4b0, [33, 1, 7, 13], 0.8);
      }
      break;
  }
}

/**
 * 입은 방어구 단계에 따른 겉모습 (유저 결정): 직업 모양은 그대로 두고 재질을 덧칠한다.
 * 1 가죽 → 2 사슬 → 3 판금 → 4 금테 두른 푸른 강철 → 5 악마 금속(가시).
 */
const MATERIAL = ['', '#7a5432', '#7a7e88', '#9aa4b8', '#34508e', '#6a1420'];

function drawPartTier(g: Ctx, part: BodyPart, cls: ClassId, tier: number): void {
  if (tier <= 0 || part === 'base') {
    drawPart(g, part, cls);
    return;
  }
  // 재질 색을 입히되 명암(밝기)은 그대로 살린다: 따로 그려서 'color' 혼합 → 원래 모양으로 잘라 붙임
  const m = g.getTransform();
  const tmp = document.createElement('canvas');
  tmp.width = g.canvas.width;
  tmp.height = g.canvas.height;
  const t = tmp.getContext('2d')!;
  t.setTransform(m);
  drawPart(t, part, cls);
  t.globalCompositeOperation = 'color';
  t.fillStyle = MATERIAL[tier];
  t.fillRect(0, 0, W, H);
  t.globalCompositeOperation = 'multiply';
  t.globalAlpha = tier === 5 ? 0.6 : tier === 4 ? 0.4 : 0.25;
  t.fillRect(0, 0, W, H);
  t.globalAlpha = 1;
  // 모양 틀 (한 장으로 그려서 한 번에 잘라냄)
  const mask = document.createElement('canvas');
  mask.width = tmp.width;
  mask.height = tmp.height;
  const mg = mask.getContext('2d')!;
  mg.setTransform(m);
  drawPart(mg, part, cls);
  t.setTransform(1, 0, 0, 1, 0, 0);
  t.globalCompositeOperation = 'destination-in';
  t.drawImage(mask, 0, 0);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(tmp, 0, 0);
  g.restore();
  g.save();
  g.globalCompositeOperation = 'source-atop';
  if (tier === 2) {
    // 사슬 무늬
    g.fillStyle = 'rgba(30,30,36,0.45)';
    for (let y = 0; y < H; y += 3) for (let x = (y / 3) % 2 ? 1 : 0; x < W; x += 3) g.fillRect(x, y, 1, 1);
  }
  if (tier >= 3) {
    // 판금 이음새
    g.strokeStyle = 'rgba(20,20,26,0.5)';
    g.lineWidth = 1;
    for (let y = 8; y < H; y += 7) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.fillRect(0, 0, W, 3);
  }
  if (tier === 4) {
    // 금테
    g.strokeStyle = '#e0c060';
    g.lineWidth = 2;
    g.strokeRect(1, 1, W - 2, H - 2);
  }
  g.restore();
  tierDetails(g, part, cls, tier);
}

/** 단계마다 모양도 달라지게 (유저 피드백: 색만 바뀌어 아쉽다) */
function tierDetails(g: Ctx, part: BodyPart, cls: ClassId, tier: number): void {
  const mat = parseInt(MATERIAL[tier].slice(1), 16);
  const robe = cls === 'mage';
  if (part === 'armor') {
    // 3단계부터: 가슴 가운데 능선 + 아래 이음 판
    if (tier >= 3 && !robe) {
      g.strokeStyle = 'rgba(255,255,255,0.28)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(24, 28);
      g.lineTo(24, 44);
      g.stroke();
      fillShaded(g, poly([14, 50, 34, 50, 32, 56, 16, 56]), mat, [14, 50, 20, 6], 0.8);
    }
    // 어깨 갑주: 단계가 오를수록 크고 겹겹이
    if (tier >= 2) {
      const r = 5 + tier * 1.4;
      for (const x of [10, 38]) {
        fillShaded(g, ellipseP(x, 27, r, r * 0.7), mat, [x - r, 27 - r, r * 2, r * 1.4], 1);
        if (tier >= 3) fillShaded(g, ellipseP(x, 30, r * 0.75, r * 0.45), mat, [x - r, 26, r * 1.5, r], 0.8);
        if (tier >= 4) {
          g.fillStyle = '#e8c860';
          for (const dx of [-r * 0.5, 0, r * 0.5]) g.fillRect(x + dx - 0.6, 25, 1.2, 1.2);
        }
      }
    }
    // 4단계: 금테 장식 + 가슴 문장
    if (tier === 4) {
      g.strokeStyle = '#d8b450';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(13, 29);
      g.quadraticCurveTo(24, 36, 35, 29);
      g.stroke();
      fillShaded(g, poly([24, 34, 28, 38, 24, 43, 20, 38]), 0xd8b450, [20, 34, 8, 9], 0.8);
    }
    // 5단계: 해골 문장 + 빛나는 붉은 균열
    if (tier === 5) {
      fillShaded(g, ellipseP(24, 36, 4, 4), 0xc8b8a0, [20, 32, 8, 8], 0.8);
      g.fillStyle = '#100404';
      g.fillRect(22.2, 35, 1.4, 1.4);
      g.fillRect(24.6, 35, 1.4, 1.4);
      g.save();
      g.shadowColor = '#ff3010';
      g.shadowBlur = 4;
      g.strokeStyle = 'rgba(255,70,30,0.9)';
      g.lineWidth = 0.8;
      for (const [x0, y0, x1, y1] of [[15, 40, 18, 48], [33, 40, 30, 47], [19, 30, 16, 36]]) {
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo((x0 + x1) / 2 + 1, (y0 + y1) / 2);
        g.lineTo(x1, y1);
        g.stroke();
      }
      g.restore();
      g.fillStyle = '#1a0808';
      tri(g, 6, 26, -1, 14, 12, 22);
      tri(g, 42, 26, 49, 14, 36, 22);
      tri(g, 10, 24, 6, 12, 14, 21);
      tri(g, 38, 24, 42, 12, 34, 21);
    }
  } else if (part === 'helm') {
    // 3단계: 코가리개 / 4단계: 볏 장식 / 5단계: 큰 뿔 + 빛나는 눈
    if (tier >= 3 && cls !== 'mage' && cls !== 'archer') {
      g.fillStyle = shadeHex(mat, -0.2);
      g.fillRect(23, 11, 2, 9);
    }
    if (tier === 4) {
      fillShaded(g, poly([20, 6, 28, 6, 26, -4, 22, -4]), 0x5a1818, [20, -4, 8, 10], 0.8);
      g.fillStyle = '#d8b450';
      g.fillRect(17, 8, 14, 1.2);
    }
    if (tier === 5) {
      g.fillStyle = '#1a0808';
      tri(g, 16, 10, 6, -6, 20, 7);
      tri(g, 32, 10, 42, -6, 28, 7);
      g.save();
      g.shadowColor = '#ff2010';
      g.shadowBlur = 5;
      g.fillStyle = '#ff4020';
      g.fillRect(19.5, 15.2, 2, 1.3);
      g.fillRect(26.5, 15.2, 2, 1.3);
      g.restore();
    }
  } else if (part === 'gloves') {
    if (tier >= 3) {
      g.fillStyle = 'rgba(255,255,255,0.3)';
      for (const x of [4, 38]) for (let i = 0; i < 3; i++) g.fillRect(x + i * 2.6, 46, 1.4, 1.2);
    }
    if (tier === 5) {
      g.fillStyle = '#1a0808';
      tri(g, 4, 42, 0, 34, 8, 42);
      tri(g, 44, 42, 48, 34, 40, 42);
    }
  } else if (part === 'boots') {
    if (tier >= 3) {
      fillShaded(g, ellipseP(18, 64, 5, 2.5), mat, [13, 61, 10, 5], 0.8);
      fillShaded(g, ellipseP(30, 64, 5, 2.5), mat, [25, 61, 10, 5], 0.8);
    }
    if (tier === 5) {
      g.fillStyle = '#1a0808';
      tri(g, 12, 70, 8, 66, 14, 67);
      tri(g, 36, 70, 40, 66, 34, 67);
    }
  }
}

function shadeHex(hex: number, amt: number): string {
  const t = amt < 0 ? 0 : 255;
  const k = Math.abs(amt);
  const ch = (v: number) => Math.round(v + (t - v) * k);
  return `rgb(${ch((hex >> 16) & 255)},${ch((hex >> 8) & 255)},${ch(hex & 255)})`;
}

/** 부위·단계별 텍스처 + 빛 스침 프레임 (필요할 때 한 번만 만든다) */
export function partKey(cls: ClassId, part: BodyPart, tier = 0): string {
  return tier > 0 && part !== 'base' ? `pl_${cls}_${part}_t${tier}` : `pl_${cls}_${part}`;
}

function registerPart(scene: Phaser.Scene, cls: ClassId, part: BodyPart, tier: number): void {
  const key = partKey(cls, part, tier);
  if (scene.textures.exists(key)) return;
  {
    const c = document.createElement('canvas');
    c.width = W * RES;
    c.height = H * RES;
    const cg = c.getContext('2d')!;
    cg.scale(RES, RES);
    drawPartTier(cg, part, cls, tier);
    scene.textures.addCanvas(key, c);
    if (part === 'base') return;
    // 빛 띠 프레임: 부위 모양 안에서만 보이는 비스듬한 흰 띠
    const s = document.createElement('canvas');
    s.width = W * SHINE_FRAMES * RES;
    s.height = H * RES;
    const sg = s.getContext('2d')!;
    for (let f = 0; f < SHINE_FRAMES; f++) {
      const tmp = document.createElement('canvas');
      tmp.width = W * RES;
      tmp.height = H * RES;
      const tg = tmp.getContext('2d')!;
      tg.scale(RES, RES);
      drawPartTier(tg, part, cls, tier);
      tg.globalCompositeOperation = 'source-in';
      const t = f / (SHINE_FRAMES - 1);
      const cx = -20 + t * (W + 40);
      const grad = tg.createLinearGradient(cx - 14, 0, cx + 14, 12);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, 'rgba(255,255,255,1)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      tg.fillStyle = grad;
      tg.fillRect(0, 0, W, H);
      sg.drawImage(tmp, f * W * RES, 0);
    }
    const tex = scene.textures.addCanvas(`${key}_shine`, s)!;
    for (let f = 0; f < SHINE_FRAMES; f++) tex.add(String(f), 0, f * W * RES, 0, W * RES, H * RES);
  }
}

export function registerPlayerParts(scene: Phaser.Scene, cls: ClassId): void {
  for (const part of BODY_PARTS) registerPart(scene, cls, part, 0);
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

  private scene: Phaser.Scene;
  private cls: ClassId;

  constructor(scene: Phaser.Scene, cls: ClassId = 'berserker') {
    this.scene = scene;
    this.cls = cls;
    registerPlayerParts(scene, cls);
    const list: Phaser.GameObjects.Image[] = [];
    for (const part of BODY_PARTS) {
      const img = scene.make.image({ key: `pl_${cls}_${part}`, add: false }).setOrigin(0.5, 0.95).setScale(1 / RES);
      this.parts[part] = img;
      list.push(img);
      if (part !== 'base') {
        const sh = scene.make.image({ key: `pl_${cls}_${part}_shine`, frame: '0', add: false })
          .setOrigin(0.5, 0.95)
          .setScale(1 / RES)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setVisible(false);
        this.shines[part] = sh;
        this.style[part] = null;
        list.push(sh);
      }
    }
    this.container = scene.add.container(0, 0, list);
  }

  /** 입은 방어구 단계(0 = 없음, 1~5)에 맞게 부위 그림을 바꾼다 */
  setLook(tiers: Record<ArmorPart, number>): void {
    for (const p of Object.keys(this.shines) as ArmorPart[]) {
      const t = Math.max(0, Math.min(5, tiers[p] ?? 0));
      registerPart(this.scene, this.cls, p, t);
      const key = partKey(this.cls, p, t);
      this.parts[p].setTexture(key);
      this.shines[p].setTexture(`${key}_shine`, '0');
    }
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
