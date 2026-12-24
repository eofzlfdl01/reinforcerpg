// 아이템·스킬 아이콘: 코드로 그린 그림 (64×64). 메뉴(HTML)와 게임 화면 버튼에서 같이 쓴다.
// 나중에 아이콘 이미지 에셋으로 바꿀 때는 이 파일의 함수가 이미지 주소를 돌려주게 하면 된다.

import { heroHelmOf, heroLookOf, weaponTierOf } from '../data/art';
import { drawWeaponArt } from './weaponArt';
import { SKILLS, type LearnableSkillId } from '../data/skills';
import { armorLookOf, isLookPart, type LookPart } from '../data/armorLooks';
import { armorIconCanvas } from './armorArt';
import { bodyCanvas, partCanvas } from './playerParts';
import { CASTER_CLASSES, CLASSES, type ClassId } from '../data/classes';
import { ARMOR_SHINE, ENHANCE_GLOW } from '../data/enhance';
import { armorShineOf, weaponGlowOf } from '../core/enhance';
import type { Item } from '../core/items';

const SIZE = 64;
const cache = new Map<string, HTMLCanvasElement>();
const urlCache = new Map<string, string>();

type Ctx = CanvasRenderingContext2D;

function make(key: string, draw: (g: Ctx) => void): HTMLCanvasElement {
  let c = cache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d')!;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  draw(g);
  cache.set(key, c);
  return c;
}

function url(key: string, canvas: HTMLCanvasElement): string {
  let u = urlCache.get(key);
  if (!u) {
    u = canvas.toDataURL();
    urlCache.set(key, u);
  }
  return u;
}

/** 아이템 단계별 금속 색 (1=녹슨 쇠 … 5=검붉은 악마 금속) */
const METAL = ['#8a8a90', '#9a9aa4', '#b8bcc8', '#7a8aa8', '#a04848', '#5a2a3a'];
const LEATHER = ['#6a4a2a', '#7a5432', '#5a3a22', '#4a3020', '#3a2018', '#2a1414'];
/** 디자인 1: 청동·금장 / 디자인 2: 검은 강철 */
const METAL_B = ['#8a6a40', '#9a7a48', '#b8945a', '#c8a060', '#d0a040', '#a07020'];
const METAL_D = ['#5a6070', '#606878', '#707a90', '#4a5a80', '#6a3040', '#3a2030'];
const LEATHER_B = ['#7a3a2a', '#8a4432', '#7a3428', '#6a2a20', '#5a2018', '#3a1010'];
const LEATHER_D = ['#3a3430', '#403a34', '#34302c', '#2a2622', '#2a1a1a', '#1a1010'];

function tierOf(baseId: string): number {
  const m = /(\d)$/.exec(baseId);
  return m ? Number(m[1]) : 1;
}

/** '#rrggbb' → 밝기 조절한 색 (amt -1~1). 못 읽는 색이면 그대로 */
function tone(fill: string, amt: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(fill);
  if (!m) return fill;
  const n = parseInt(m[1], 16);
  const t = amt < 0 ? 0 : 255;
  const k = Math.abs(amt);
  const ch = (v: number) => Math.round(v + (t - v) * k);
  return `rgb(${ch((n >> 16) & 255)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}

/** 왼쪽 위에서 빛이 드는 명암 채우기 (평평한 색 대신) */
function shadedFill(g: Ctx, fill: string, x0: number, y0: number, x1: number, y1: number): void {
  if (!/^#([0-9a-f]{6})$/i.test(fill)) {
    g.fillStyle = fill;
    return;
  }
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, tone(fill, 0.3));
  gr.addColorStop(0.45, fill);
  gr.addColorStop(1, tone(fill, -0.5));
  g.fillStyle = gr;
}

function poly(g: Ctx, pts: number[], fill: string, stroke = '#120a08') {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  let minX = pts[0], minY = pts[1], maxX = pts[0], maxY = pts[1];
  for (let i = 2; i < pts.length; i += 2) {
    g.lineTo(pts[i], pts[i + 1]);
    minX = Math.min(minX, pts[i]);
    maxX = Math.max(maxX, pts[i]);
    minY = Math.min(minY, pts[i + 1]);
    maxY = Math.max(maxY, pts[i + 1]);
  }
  g.closePath();
  shadedFill(g, fill, minX, minY, maxX, maxY);
  g.fill();
  g.strokeStyle = stroke;
  g.lineWidth = 2;
  g.stroke();
}

/** 날 가장자리: 밝게 벼린 선 + 안쪽 어두운 경사면 */
function edge(g: Ctx, pts: number[], inward: [number, number]) {
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(pts[0] + inward[0], pts[1] + inward[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i] + inward[0], pts[i + 1] + inward[1]);
  g.stroke();
  g.strokeStyle = 'rgba(255,250,240,0.75)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.stroke();
  g.restore();
}

/** 금속 머리의 반짝임 점 */
function glint(g: Ctx, x: number, y: number, r: number) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, 'rgba(255,255,255,0.8)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function highlight(g: Ctx, x1: number, y1: number, x2: number, y2: number) {
  g.strokeStyle = 'rgba(255,255,255,0.45)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

function circle(g: Ctx, x: number, y: number, r: number, fill: string, stroke = '#120a08') {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  shadedFill(g, fill, x - r, y - r, x + r, y + r);
  g.fill();
  g.strokeStyle = stroke;
  g.lineWidth = 2;
  g.stroke();
}

function shaft(g: Ctx, x: number, y1: number, y2: number, w: number, color = '#4a3020') {
  shadedFill(g, color, x - w / 2, y1, x + w / 2, y1 + w * 2);
  g.fillRect(x - w / 2, y1, w, y2 - y1);
  g.strokeStyle = '#120a08';
  g.lineWidth = 1.5;
  g.strokeRect(x - w / 2, y1, w, y2 - y1);
  // 손잡이 가죽 감개
  g.strokeStyle = 'rgba(0,0,0,0.45)';
  for (let y = y2 - 14; y < y2 - 2; y += 3) {
    g.beginPath();
    g.moveTo(x - w / 2, y);
    g.lineTo(x + w / 2, y + 2);
    g.stroke();
  }
}

/** 등급 장식: 유니크 = 금 테두리, 세트 = 초록 보석 */
/** 보석 모양: 0 마름모, 1 원, 2 사각, 3 물방울, 4 쌍보석 */
function jewel(g: Ctx, x: number, y: number, r: number, color: string, look: number) {
  switch (look % 5) {
    case 1: circle(g, x, y, r * 0.9, color); break;
    case 2: poly(g, [x - r * 0.8, y - r * 0.8, x + r * 0.8, y - r * 0.8, x + r * 0.8, y + r * 0.8, x - r * 0.8, y + r * 0.8], color); break;
    case 3: poly(g, [x, y - r * 1.2, x + r * 0.8, y + r * 0.2, x, y + r, x - r * 0.8, y + r * 0.2], color); break;
    case 4: circle(g, x - r * 0.55, y, r * 0.55, color); circle(g, x + r * 0.55, y, r * 0.55, color); break;
    default: poly(g, [x, y - r, x + r, y, x, y + r, x - r, y], color);
  }
  highlight(g, x - 2, y - r * 0.5, x - r * 0.5, y);
}

/** 등급 표시: 유니크 = 아이콘 뒤 주황빛, 세트 = 초록빛 (예전 금 사각형 대신, 유저 피드백) */
function gradeTrim(g: Ctx, grade: string) {
  const col = grade === 'unique' ? '255,140,30' : grade === 'set' ? '80,230,110' : '';
  if (!col) return;
  g.save();
  g.globalCompositeOperation = 'destination-over';
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 34);
  gr.addColorStop(0, `rgba(${col},0.45)`);
  gr.addColorStop(0.6, `rgba(${col},0.18)`);
  gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr;
  g.fillRect(0, 0, SIZE, SIZE);
  g.restore();
}

function drawItem(g: Ctx, baseId: string, grade: string, look = 0) {
  drawItemBody(g, baseId, grade, look);
  g.save();
  g.globalCompositeOperation = 'source-atop';
  const gr = g.createLinearGradient(8, 6, 58, 60);
  gr.addColorStop(0, 'rgba(255,240,220,0.14)');
  gr.addColorStop(0.5, 'rgba(0,0,0,0)');
  gr.addColorStop(1, 'rgba(0,0,0,0.38)');
  g.fillStyle = gr;
  g.fillRect(0, 0, SIZE, SIZE);
  g.restore();
}

function drawItemBody(g: Ctx, baseId: string, grade: string, look = 0) {
  const t = tierOf(baseId);
  const metal = (look === 1 ? METAL_B : look === 2 ? METAL_D : METAL)[t];
  const dark = ['#555', '#5a5a62', '#6a6e78', '#4a5670', '#6a2a2a', '#3a1424'][t];
  const leather = (look === 1 ? LEATHER_B : look === 2 ? LEATHER_D : LEATHER)[t];
  const kind = baseId.replace(/\d$/, '');
  // 무기는 새 그림 (단계마다 모양, look = 금속 색)
  if (drawWeaponArt(g, kind, t, look)) {
    gradeTrim(g, grade);
    return;
  }
  switch (kind) {
    case 'axe': {
      shaft(g, 30, 10, 60, 5);
      if (t === 1) poly(g, [32, 10, 48, 8, 50, 24, 32, 22], metal);
      else if (t === 2) poly(g, [32, 8, 52, 4, 56, 30, 46, 26, 32, 22], metal);
      else if (t === 3) {
        poly(g, [32, 8, 52, 2, 56, 30, 32, 22], metal);
        poly(g, [28, 8, 10, 2, 6, 30, 28, 22], metal);
      } else if (t === 4) {
        poly(g, [32, 6, 58, 0, 62, 36, 50, 30, 32, 24], metal);
        poly(g, [28, 10, 14, 4, 20, 20, 28, 18], dark);
        poly(g, [30, 2, 33, 6, 27, 6], metal);
      } else {
        poly(g, [32, 4, 60, 0, 62, 40, 52, 34, 32, 26], metal);
        poly(g, [28, 4, 4, 0, 2, 40, 12, 34, 28, 26], metal);
        g.strokeStyle = '#ff4030';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(40, 10);
        g.lineTo(48, 18);
        g.lineTo(40, 24);
        g.stroke();
      }
      highlight(g, 50, 6, 54, 28);
      if (t === 1) edge(g, [48, 9, 50, 23], [-2, 0]);
      else if (t === 2) edge(g, [52, 5, 56, 29], [-2, 0]);
      else if (t === 3) { edge(g, [52, 3, 56, 29], [-2, 0]); edge(g, [10, 3, 6, 29], [2, 0]); }
      else if (t === 4) edge(g, [58, 1, 62, 35], [-2, 0]);
      else { edge(g, [60, 1, 62, 39], [-2, 0]); edge(g, [4, 1, 2, 39], [2, 0]); }
      glint(g, 40, 12, 5);
      break;
    }
    case 'greataxe': {
      shaft(g, 32, 4, 62, 6);
      const w = 22 + t * 2;
      poly(g, [34, 6, 34 + w, 0, 36 + w, 34, 34, 28], metal);
      poly(g, [30, 6, 30 - w, 0, 28 - w, 34, 30, 28], t >= 3 ? metal : dark);
      if (t >= 4) poly(g, [30, 2, 32, -4, 34, 2], '#d8cfbf');
      if (t === 5) circle(g, 32, 16, 4, '#ff3020');
      highlight(g, 34 + w - 2, 4, 36 + w - 2, 30);
      edge(g, [34 + w, 1, 36 + w, 33], [-2.5, 0]);
      if (t >= 3) edge(g, [30 - w, 1, 28 - w, 33], [2.5, 0]);
      glint(g, 34 + w * 0.5, 12, 6);
      break;
    }
    case 'sword': {
      const bw = t >= 3 ? 8 : 6;
      const top = t === 1 ? 14 : 4;
      if (t === 5) {
        // 물결 검날
        g.beginPath();
        g.moveTo(32, top);
        for (let y = top; y <= 42; y += 6) g.lineTo(32 + (((y - top) / 6) % 2 ? bw / 2 + 2 : bw / 2 - 1), y);
        g.lineTo(32 - bw / 2, 42);
        g.closePath();
        g.fillStyle = '#3a2a3a';
        g.fill();
        g.strokeStyle = '#ff3040';
        g.lineWidth = 1.5;
        g.stroke();
      } else {
        poly(g, [32, top, 32 + bw / 2, top + 6, 32 + bw / 2, 42, 32 - bw / 2, 42, 32 - bw / 2, top + 6], metal);
        g.strokeStyle = 'rgba(0,0,0,0.4)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(32, top + 7);
        g.lineTo(32, 39);
        g.stroke();
        edge(g, [32, top + 1, 32 - bw / 2 + 0.8, top + 6.5, 32 - bw / 2 + 0.8, 41], [0, 0]);
        highlight(g, 33.2, top + 8, 33.2, 38);
      }
      if (t === 4) {
        g.strokeStyle = '#60a0ff';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(32, 12);
        g.lineTo(32, 38);
        g.stroke();
      }
      const gw = 10 + t * 3;
      g.fillStyle = t >= 3 ? '#a08040' : '#6a5030';
      g.fillRect(32 - gw / 2, 42, gw, 5);
      if (t >= 3) {
        circle(g, 32 - gw / 2, 44.5, 3, '#a08040');
        circle(g, 32 + gw / 2, 44.5, 3, '#a08040');
      }
      shaft(g, 32, 47, 59, 6, leather);
      circle(g, 32, 60, 3.5, t >= 4 ? '#c03030' : '#a08060');
      break;
    }
    case 'mace': {
      shaft(g, 32, 22, 62, 6, t === 1 ? '#5a3a20' : '#4a3020');
      if (t === 1) {
        poly(g, [26, 26, 24, 8, 32, 2, 40, 8, 38, 26], '#6a4a2a');
        for (const [x, y] of [[27, 12], [37, 16], [30, 20]]) circle(g, x, y, 1.5, '#888');
      } else if (t === 2) {
        circle(g, 32, 16, 10, metal);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          poly(g, [32 + Math.cos(a) * 6, 16 + Math.sin(a) * 6, 32 + Math.cos(a) * 15, 16 + Math.sin(a) * 15, 32 + Math.cos(a + 0.4) * 8, 16 + Math.sin(a + 0.4) * 8], metal);
        }
      } else if (t === 3) {
        circle(g, 32, 16, 12, metal);
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          poly(g, [32 + Math.cos(a) * 11, 16 + Math.sin(a) * 11, 32 + Math.cos(a + 0.15) * 19, 16 + Math.sin(a + 0.15) * 19, 32 + Math.cos(a + 0.3) * 11, 16 + Math.sin(a + 0.3) * 11], metal);
        }
      } else {
        poly(g, [16, 8, 48, 8, 48, 28, 16, 28], metal);
        poly(g, [48, 12, 58, 18, 48, 24], dark);
        if (t === 5) {
          circle(g, 30, 18, 6, '#d8cfbf');
          g.fillStyle = '#100';
          g.fillRect(26, 16, 3, 3);
          g.fillRect(31, 16, 3, 3);
        }
      }
      if (t >= 2) glint(g, 28, 11, 5);
      break;
    }
    case 'maul': {
      shaft(g, 32, 20, 62, 7);
      const w = 30 + t * 4;
      poly(g, [32 - w / 2, 4, 32 + w / 2, 4, 32 + w / 2, 24, 32 - w / 2, 24], metal);
      g.fillStyle = dark;
      g.fillRect(32 - w / 2, 10, w, 4);
      if (t >= 3) for (const x of [32 - w / 2 + 4, 32 + w / 2 - 4]) circle(g, x, 14, 3, '#a08040');
      if (t === 5) circle(g, 32, 14, 5, '#ff4020');
      highlight(g, 32 - w / 2 + 2, 6, 32 + w / 2 - 2, 6);
      glint(g, 32 - w / 4, 9, 6);
      break;
    }
    case 'shield': {
      if (t === 1) {
        circle(g, 32, 32, 22, leather);
        circle(g, 32, 32, 8, metal);
      } else if (t === 2) {
        circle(g, 32, 32, 26, '#6a4a2a');
        g.strokeStyle = metal;
        g.lineWidth = 4;
        g.beginPath();
        g.arc(32, 32, 24, 0, Math.PI * 2);
        g.stroke();
        circle(g, 32, 32, 8, metal);
      } else if (t === 3) {
        poly(g, [10, 6, 54, 6, 52, 34, 32, 60, 12, 34], metal);
        poly(g, [18, 12, 46, 12, 44, 32, 32, 48, 20, 32], '#7a1a1a');
        poly(g, [30, 14, 34, 14, 34, 44, 30, 44], '#d0b060');
      } else if (t === 4) {
        poly(g, [10, 4, 54, 4, 54, 56, 10, 56], metal);
        poly(g, [16, 10, 48, 10, 48, 50, 16, 50], dark);
        for (const [x, y] of [[16, 10], [48, 10], [16, 50], [48, 50]]) circle(g, x, y, 3, '#a08040');
      } else {
        poly(g, [8, 8, 56, 8, 52, 40, 32, 60, 12, 40], '#3a1414');
        circle(g, 32, 28, 12, '#5a2020');
        g.fillStyle = '#ffa020';
        g.fillRect(25, 24, 4, 4);
        g.fillRect(35, 24, 4, 4);
        poly(g, [12, 10, 2, -2, 18, 10], '#d8cfbf');
        poly(g, [52, 10, 62, -2, 46, 10], '#d8cfbf');
      }
      break;
    }
    case 'helm': {
      if (t === 1) {
        poly(g, [14, 42, 16, 22, 26, 12, 38, 12, 48, 22, 50, 42], leather);
        g.strokeStyle = 'rgba(0,0,0,0.4)';
        g.beginPath();
        g.moveTo(32, 12);
        g.lineTo(32, 42);
        g.stroke();
      } else if (t === 2) {
        poly(g, [10, 38, 54, 38, 50, 32, 46, 16, 32, 10, 18, 16, 14, 32], metal);
        g.fillStyle = dark;
        g.fillRect(10, 36, 44, 6);
      } else if (t === 3) {
        poly(g, [14, 46, 14, 24, 22, 12, 42, 12, 50, 24, 50, 46], metal);
        g.fillStyle = '#120a08';
        g.fillRect(20, 28, 24, 5);
        poly(g, [14, 24, 2, 4, 20, 16], '#d8cfbf');
        poly(g, [50, 24, 62, 4, 44, 16], '#d8cfbf');
      } else if (t === 4) {
        circle(g, 32, 28, 18, '#d8cfbf');
        g.fillStyle = '#120a08';
        g.beginPath();
        g.arc(25, 28, 5, 0, Math.PI * 2);
        g.arc(39, 28, 5, 0, Math.PI * 2);
        g.fill();
        g.fillRect(26, 40, 12, 6);
        poly(g, [14, 18, 32, 4, 50, 18, 32, 12], metal);
      } else {
        poly(g, [12, 48, 14, 22, 32, 10, 50, 22, 52, 48], '#3a1414');
        for (const x of [16, 26, 38, 48]) poly(g, [x - 3, 18, x, 2, x + 3, 18], '#a02020');
        g.fillStyle = '#ffa020';
        g.fillRect(22, 30, 6, 3);
        g.fillRect(36, 30, 6, 3);
      }
      highlight(g, 24, 16, 36, 14);
      break;
    }
    case 'armor': {
      const body = t === 1 ? leather : t === 5 ? '#3a1414' : metal;
      poly(g, [16, 10, 26, 14, 38, 14, 48, 10, 56, 22, 48, 26, 48, 58, 16, 58, 16, 26, 8, 22], body);
      if (t === 1) {
        g.strokeStyle = 'rgba(0,0,0,0.4)';
        for (let y = 20; y < 58; y += 6) {
          g.beginPath();
          g.moveTo(18, y);
          g.lineTo(46, y);
          g.stroke();
        }
      } else if (t === 2) {
        g.fillStyle = 'rgba(0,0,0,0.35)';
        for (let y = 18; y < 56; y += 4) for (let x = 19 + ((y / 4) % 2) * 2; x < 46; x += 4) g.fillRect(x, y, 2, 2);
      } else {
        g.strokeStyle = 'rgba(0,0,0,0.5)';
        g.lineWidth = 2;
        for (let y = 30; y < 58; y += 7) {
          g.beginPath();
          g.moveTo(18, y);
          g.lineTo(46, y);
          g.stroke();
        }
        poly(g, [6, 22, 16, 10, 26, 16, 16, 28], dark);
        poly(g, [58, 22, 48, 10, 38, 16, 48, 28], dark);
        if (t >= 4) {
          poly(g, [6, 22, 2, 12, 12, 16], '#d8cfbf');
          poly(g, [58, 22, 62, 12, 52, 16], '#d8cfbf');
        }
        if (t === 5) circle(g, 32, 34, 5, '#ff4020');
      }
      break;
    }
    case 'gloves': {
      const c = t === 1 ? leather : metal;
      poly(g, [18, 56, 18, 30, 22, 14, 28, 14, 28, 26, 32, 10, 38, 10, 38, 26, 42, 14, 46, 16, 46, 56], c);
      g.fillStyle = leather;
      g.fillRect(18, 46, 28, 10);
      if (t >= 3) for (const x of [22, 30, 38]) poly(g, [x, 30, x + 3, 22, x + 6, 30], dark);
      if (t === 5) for (const x of [22, 33, 42]) poly(g, [x, 14, x + 2, 2, x + 4, 14], '#d8cfbf');
      break;
    }
    case 'pants': {
      const c = t === 1 ? leather : metal;
      poly(g, [14, 8, 50, 8, 52, 58, 36, 58, 32, 26, 28, 58, 12, 58], c);
      g.fillStyle = leather;
      g.fillRect(14, 8, 36, 7);
      if (t >= 2) {
        g.fillStyle = dark;
        g.fillRect(14, 36, 15, 3);
        g.fillRect(36, 36, 15, 3);
      }
      if (t >= 4) {
        circle(g, 21, 30, 4, '#d8cfbf');
        circle(g, 43, 30, 4, '#d8cfbf');
      }
      if (t === 5) circle(g, 32, 12, 3, '#ff4020');
      break;
    }
    case 'belt': {
      g.fillStyle = leather;
      g.fillRect(4, 26, 56, 14);
      g.strokeStyle = '#120a08';
      g.lineWidth = 2;
      g.strokeRect(4, 26, 56, 14);
      if (t >= 2) for (const x of [10, 46]) poly(g, [x, 38, x + 10, 38, x + 10, 52, x, 52], LEATHER[t - 1]);
      if (t >= 4) {
        circle(g, 32, 33, 10, '#d8cfbf');
        g.fillStyle = '#120a08';
        g.fillRect(27, 30, 3, 3);
        g.fillRect(34, 30, 3, 3);
      } else {
        g.fillStyle = t >= 3 ? '#c0a060' : metal;
        g.fillRect(24, 22, 16, 22);
        g.fillStyle = '#120a08';
        g.fillRect(29, 27, 6, 12);
      }
      break;
    }
    case 'boots': {
      const c = t === 1 ? leather : metal;
      poly(g, [16, 6, 34, 6, 34, 40, 54, 46, 54, 58, 16, 58], c);
      g.fillStyle = '#1a1210';
      g.fillRect(16, 54, 38, 4);
      if (t >= 2) {
        g.fillStyle = dark;
        g.fillRect(16, 18, 18, 4);
        g.fillRect(16, 30, 18, 4);
      }
      if (t >= 4) poly(g, [34, 6, 40, 0, 38, 12], '#d8cfbf');
      if (t === 5) poly(g, [54, 50, 62, 52, 54, 56], '#a02020');
      break;
    }
    case 'bow': {
      g.strokeStyle = t >= 4 ? '#d8cfbf' : leather;
      g.lineWidth = 5;
      g.beginPath();
      g.arc(14, 32, 30, -1.1, 1.1);
      g.stroke();
      g.strokeStyle = '#e0d8c8';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(14 + Math.cos(-1.1) * 30, 32 + Math.sin(-1.1) * 30);
      g.lineTo(14 + Math.cos(1.1) * 30, 32 + Math.sin(1.1) * 30);
      g.stroke();
      if (t >= 3) circle(g, 44, 32, 3, t === 5 ? '#ff3020' : '#c0a060');
      if (t === 5) for (const y of [8, 56]) poly(g, [26, y, 32, y - 4, 30, y + 4], '#a02020');
      break;
    }
    case 'staff': {
      shaft(g, 32, 14, 62, 4, t >= 4 ? '#3a2a3a' : '#5a3a20');
      const gem = ['#8a8a90', '#60a0ff', '#d0d0e0', '#a060ff', '#ff60ff', '#40ffb0'][t];
      if (t === 2) circle(g, 32, 12, 8, '#d8cfbf');
      g.fillStyle = gem;
      g.shadowColor = gem;
      g.shadowBlur = 10;
      g.beginPath();
      g.arc(32, 10, 6 + t, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
      if (t >= 3) {
        g.strokeStyle = '#c0a060';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(32, 10, 9 + t, Math.PI * 0.2, Math.PI * 0.8, true);
        g.stroke();
      }
      break;
    }
    case 'orb': {
      const c = ['#888', '#8090b0', '#80c0ff', '#a080ff', '#601080', '#20ff90'][t];
      const grd = g.createRadialGradient(26, 24, 2, 32, 32, 22);
      grd.addColorStop(0, '#ffffff');
      grd.addColorStop(0.4, c);
      grd.addColorStop(1, '#100818');
      g.fillStyle = grd;
      g.beginPath();
      g.arc(32, 32, 20, 0, Math.PI * 2);
      g.fill();
      if (t === 5) {
        g.fillStyle = '#000';
        g.beginPath();
        g.ellipse(32, 32, 3, 9, 0, 0, Math.PI * 2);
        g.fill();
      }
      break;
    }
    case 'quiver': {
      poly(g, [20, 14, 42, 10, 46, 56, 24, 60], leather);
      for (let i = 0; i < 4; i++) {
        stroke(g, '#c8b890', 2, [24 + i * 5, 14 - i, 22 + i * 5, 2]);
        poly(g, [20 + i * 5, 4, 24 + i * 5, 4, 22 + i * 5, -2], t >= 4 ? '#ff4030' : '#e8e0d0');
      }
      if (t >= 3) g.fillStyle = '#c0a060', g.fillRect(22, 30, 22, 4);
      break;
    }
    case 'amulet': {
      const gem = grade === 'unique' ? '#e0a030' : grade === 'set' ? '#3fd16a' : grade === 'rare' ? '#4060e0' : '#a02030';
      g.strokeStyle = '#a08040';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(32, 22, 16, Math.PI * 0.1, Math.PI * 0.9, true);
      g.stroke();
      poly(g, [32, 28, 44, 40, 32, 60, 20, 40], look === 2 ? '#8a8a90' : look === 4 ? '#3a2a2a' : '#8a6a30');
      jewel(g, 32, 43, 8, gem, look);
      break;
    }
    case 'ring': {
      const gem = grade === 'unique' ? '#e0a030' : grade === 'set' ? '#3fd16a' : grade === 'rare' ? '#40a0e0' : '#a02030';
      g.strokeStyle = grade === 'unique' ? '#e0b050' : '#b8a070';
      g.lineWidth = 6;
      g.beginPath();
      g.arc(32, 38, 14, 0, Math.PI * 2);
      g.stroke();
      jewel(g, 32, 20, 8, gem, look);
      break;
    }
  }
  decorate(g, kind, look, grade);
  gradeTrim(g, grade);
}

/** 디자인별 장식: 1 = 보석·금테, 2 = 가시·징. 장신구는 보석 모양 */
function decorate(g: Ctx, kind: string, look: number, grade: string) {
  if (kind === 'amulet' || kind === 'ring') return;
  if (look === 0) return;
  const gem = look === 1 ? '#40c0ff' : '#ff3040';
  const spike = (x: number, y: number, dx: number, dy: number) => poly(g, [x - dy * 2, y + dx * 2, x + dx * 6, y + dy * 6, x + dy * 2, y - dx * 2], '#2a2024');
  switch (kind) {
    case 'axe':
    case 'greataxe':
      if (look === 1) circle(g, kind === 'axe' ? 41 : 32, 15, 3.5, gem);
      else { spike(32, 4, 0, -1); spike(46, 6, 1, -0.6); }
      break;
    case 'sword':
      if (look === 1) { circle(g, 32, 44.5, 3.5, gem); stroke(g, '#ffe8a0', 1.2, [32, 14, 32, 38]); }
      else { spike(27, 44, -1, 0); spike(37, 44, 1, 0); stroke(g, '#1a1418', 1.5, [30, 12, 30, 40]); }
      break;
    case 'mace':
    case 'maul':
      if (look === 1) { g.fillStyle = '#d0a040'; g.fillRect(28, 30, 8, 3); g.fillRect(28, 46, 8, 3); circle(g, 32, 14, 3, gem); }
      else { spike(32, 4, 0, -1); spike(22, 14, -1, 0); spike(42, 14, 1, 0); }
      break;
    case 'bow':
      if (look === 1) { circle(g, 22, 6, 3, '#d0a040'); circle(g, 22, 58, 3, '#d0a040'); }
      else { spike(24, 8, -1, -0.4); spike(24, 56, -1, 0.4); }
      break;
    case 'staff':
      circle(g, 32, 10, 6, look === 1 ? 'rgba(80,255,140,0.85)' : 'rgba(160,20,40,0.9)');
      break;
    case 'orb':
      g.strokeStyle = look === 1 ? '#ffe080' : '#200810';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(32, 32, 12, 0.3, 4.2);
      g.stroke();
      break;
    case 'quiver':
      g.fillStyle = look === 1 ? '#d0a040' : '#1a1414';
      g.fillRect(20, 44, 26, 4);
      break;
    case 'shield':
      if (look === 1) circle(g, 32, 32, 6, gem);
      else { g.fillStyle = '#1a1418'; g.fillRect(29, 14, 6, 36); g.fillRect(18, 26, 28, 6); }
      break;
    default:
      // 투구·갑옷·장갑·허리띠·신발
      if (look === 1) { g.fillStyle = '#d8b050'; g.fillRect(14, 30, 36, 3); }
      else for (const [x, y] of [[20, 24], [32, 22], [44, 24]]) circle(g, x, y, 2.6, '#1a1418');
  }
  void grade;
}

type IconItem = Pick<Item, 'baseId'> & { grade?: string; look?: number; setId?: string };

/** 방어구 부위면 그 부위 이름 */
function lookPartOf(baseId: string): LookPart | null {
  const kind = baseId.replace(/\d+$/, '');
  return isLookPart(kind) ? kind : null;
}

export function itemIcon(item: IconItem): HTMLCanvasElement {
  const grade = item.grade ?? 'normal';
  const look = item.look ?? 0;
  const part = lookPartOf(item.baseId);
  if (part) {
    return make(`item_${item.baseId}_${grade}_${look}_${item.setId ?? ''}`, (g) => {
      g.drawImage(armorIconCanvas(part, armorLookOf(item, part)!), 0, 0);
      gradeTrim(g, grade);
    });
  }
  return make(`item_${item.baseId}_${grade}_${look}`, (g) => drawItem(g, item.baseId, grade, look));
}

/** AI 그림 아이템 아이콘이 있는 종류 (유저 21~29번, public/art/items/<종류><단계>.png). 없으면 코드 그림 */
const ITEM_ART_KINDS = new Set(['helm', 'armor', 'pants', 'gloves', 'boots', 'belt', 'amulet', 'ring', 'greataxe', 'mace', 'staff', 'bow', 'bonedagger', 'shield', 'orb', 'skull', 'quiver']);

/** 아이템 그림 파일 (없으면 null = 코드 그림) */
export function itemArtFile(item: { baseId: string }): string | null {
  return ITEM_ART_KINDS.has(item.baseId.replace(/\d$/, '')) && /\d$/.test(item.baseId) ? `${import.meta.env.BASE_URL}art/items/${item.baseId}.png?v=${__ASSET_V__}` : null;
}

export function itemIconUrl(item: IconItem): string {
  const file = itemArtFile(item);
  if (file) return file;
  const grade = item.grade ?? 'normal';
  return url(`item_${item.baseId}_${grade}_${item.look ?? 0}_${item.setId ?? ''}`, itemIcon(item));
}

/** 게임 화면에서 손에 드는 무기 그림 (아이콘과 같은 모양) */
export function weaponCanvas(baseId: string, look = 0): HTMLCanvasElement {
  return make(`weapon_${baseId}_${look}`, (g) => drawItem(g, baseId, 'normal-noTrim', look));
}

// ───────── 캐릭터 초상 (장비 화면) ─────────

const portraitCache = new Map<string, string>();

/** 입은 장비가 보이는 캐릭터 그림 */
/** 강화 단계 → 빛 색 (게임 화면의 부위별 반짝임과 같은 색) */
function glowCss(enh: number): string {
  const t = ENHANCE_GLOW.find((x) => enh >= x.from && enh <= x.to);
  if (!t) return '';
  const col = t.weapon.color === 0xdde8ff ? 0xffffff : t.weapon.color;
  return '#' + col.toString(16).padStart(6, '0');
}

/** 초상화 속 무기 위치·크기 (본 그림과 빛 층이 같이 쓴다) */
const WPN = { x: 136, y: 150, rot1: -0.38, rot2: -0.55 };
/** 초상화 속 몸 위치 (부위 좌표 48×76 을 s배) */
const BODY = (() => {
  const s = 2.9;
  return { s, x: 90 - 24 * s, y: 232 - 75 * s, w: 48 * s, h: 76 * s };
})();

function portraitLooks(eq: Record<string, Item | null>) {
  return { helm: armorLookOf(eq.helm, 'helm'), armor: armorLookOf(eq.armor, 'armor'), gloves: armorLookOf(eq.gloves, 'gloves'), boots: armorLookOf(eq.boots, 'boots') };
}
const wpnScale = (twoH: boolean) => (twoH ? 2.75 : 2.5);

interface GlowLayer {
  url: string;
  every: number;
  /** 빛 층(색 번짐)을 깔지: 강화 +4 이상일 때만 */
  glow: boolean;
  /** 빛줄기가 지나갈 모양 (없으면 url) */
  mask?: string;
}
const glowCache = new Map<string, GlowLayer | null>();

function newCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = 180;
  c.height = 240;
  return [c, c.getContext('2d')!];
}

/** 그림 모양 그대로 한 가지 색으로 칠한 캔버스 */
function silhouette(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const tmp = document.createElement('canvas');
  tmp.width = src.width;
  tmp.height = src.height;
  const t = tmp.getContext('2d')!;
  t.drawImage(src, 0, 0);
  t.globalCompositeOperation = 'source-in';
  t.fillStyle = color;
  t.fillRect(0, 0, tmp.width, tmp.height);
  return tmp;
}

/** 방어구 강화 빛 층: +4 이상 부위만 그 색으로 (없으면 null) */
function armorGlow(eq: Record<string, Item | null>, cls: ClassId): GlowLayer | null {
  const enh = (k: string) => eq[k]?.enhance ?? 0;
  const parts = {
    helm: enh('helm'),
    armor: enh('armor'),
    gloves: enh('gloves'),
    boots: enh('boots'),
    offhand: enh('offhand'),
  };
  const top = Math.max(...Object.values(parts));
  if (top < 4) return null;
  const key = 'a' + cls + Object.values(parts).join(',') + '|' + (['helm', 'armor', 'gloves', 'boots'] as const).map((k) => `${eq[k]?.look ?? '-'}${eq[k]?.setId ?? ''}${eq[k]?.grade ?? ''}`).join(',') + '|' + (eq.offhand?.baseId ?? '') + ':' + (eq.offhand?.look ?? 0);
  if (glowCache.has(key)) return glowCache.get(key)!;
  const [c, g] = newCanvas();
  const looks = portraitLooks(eq);
  for (const k of ['boots', 'armor', 'gloves', 'helm'] as const) {
    const col = glowCss(parts[k]);
    if (!col) continue;
    g.save();
    g.shadowColor = col;
    g.shadowBlur = 4 + parts[k] * 0.5;
    g.drawImage(silhouette(partCanvas(cls, k, looks[k]), col), BODY.x, BODY.y, BODY.w, BODY.h);
    g.restore();
  }
  if (eq.offhand && parts.offhand >= 4) {
    const col = glowCss(parts.offhand);
    const icon = document.createElement('canvas');
    icon.width = 62;
    icon.height = 62;
    icon.getContext('2d')!.drawImage(itemIcon(eq.offhand), 0, 0, 62, 62);
    g.save();
    g.shadowColor = col;
    g.shadowBlur = 4 + parts.offhand * 0.5;
    g.drawImage(silhouette(icon, col), 6, 96);
    g.restore();
  }
  const tier = ENHANCE_GLOW.find((x) => top >= x.from && top <= x.to);
  const out = { url: c.toDataURL(), every: tier?.armorShineEvery ?? 2, glow: true };
  glowCache.set(key, out);
  return out;
}

/** 무기 빛 층: 어떤 무기든 금속 반짝임, +4 이상이면 강화 색으로 진하게 번진다 */
function weaponGlow(eq: Record<string, Item | null>, cls: ClassId): GlowLayer {
  const w = eq.weapon;
  const baseId = w?.baseId ?? CLASSES[cls].defaultWeapon;
  const twoH = w ? !!w.twoHanded : CASTER_CLASSES.includes(cls);
  const wEnh = w?.enhance ?? 0;
  const wLook = w?.look ?? 0;
  const key = `w${baseId}:${wLook}:${wEnh}:${twoH}`;
  if (glowCache.has(key)) return glowCache.get(key)!;
  const col = glowCss(wEnh) || '#ffffff';
  const sil = silhouette(weaponCanvas(baseId, wLook), col);
  const s = wpnScale(twoH);
  const put = (g: CanvasRenderingContext2D) => {
    g.translate(WPN.x, WPN.y);
    g.rotate(twoH ? WPN.rot2 : WPN.rot1);
    g.drawImage(sil, -32 * s * 0.5, -60 * s, 64 * s, 64 * s);
  };
  // 빛줄기 모양: 무기 모양 그대로
  const [mc, mg] = newCanvas();
  mg.save();
  put(mg);
  mg.restore();
  const mask = mc.toDataURL();
  if (wEnh < 4) {
    const plain = { url: mask, every: 3, glow: false };
    glowCache.set(key, plain);
    return plain;
  }
  // 외곽 번짐: 그림자를 여러 번 겹친 뒤 무기 자리는 비워서, 무기 그림이 가려지지 않게
  const [c, g] = newCanvas();
  for (let k = 0; k < 3; k++) {
    g.save();
    g.shadowColor = col;
    g.shadowBlur = 8 + wEnh * 2.5;
    put(g);
    g.restore();
  }
  g.globalCompositeOperation = 'destination-out';
  g.save();
  put(g);
  g.restore();
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 0.18;
  g.save();
  put(g);
  g.restore();
  const tier = ENHANCE_GLOW.find((x) => wEnh >= x.from && wEnh <= x.to);
  const out = { url: c.toDataURL(), mask, every: tier ? Math.max(0.8, tier.armorShineEvery * 0.8) : 3, glow: true };
  glowCache.set(key, out);
  return out;
}

function glowLayers(layer: GlowLayer | null, kind: 'arm' | 'wpn'): string {
  if (!layer) return '';
  const m = layer.mask ?? layer.url;
  const mask = `-webkit-mask-image:url(${m});mask-image:url(${m})`;
  return (
    (layer.glow ? `<img class="pglow ${kind}" src="${layer.url}" alt="" style="animation-duration:${layer.every}s">` : '') +
    `<div class="psheen ${kind}${layer.glow ? '' : ' plain'}" style="${mask};animation-duration:${layer.every * 1.4}s"></div>`
  );
}

/** 초상화 + 강화 반짝임 (HTML). 방어구 빛은 은은하게, 무기 빛은 진하게 */
export function portraitHtml(eq: Record<string, Item | null>, cls: ClassId, extraClass = ''): string {
  // 사람 모델 초상화: 숨쉬는 장면들을 CSS 로 넘김 (예전 코드 그림 모양의 강화 빛 층은 안 씀)
  const hero = heroPortrait?.(cls, heroTier(eq), eq.offhand ? weaponTierOf(eq.offhand.baseId) : 0, heroLookOf(eq.armor?.baseId), heroHelmOf(eq.helm?.baseId));
  if (hero) return `<div class="pwrap hero ${extraClass}"><div class="hstrip" style="background-image:url(${hero.strip});--n:${hero.frames};aspect-ratio:${hero.aspect.toFixed(3)};animation-duration:${hero.sec}s;animation-timing-function:steps(${hero.frames}, jump-none)"></div>${heroGlowHtml(eq, cls, hero)}</div>`;
  return `<div class="pwrap ${extraClass}"><img class="pbase" src="${portraitUrl(eq, cls)}" alt="">${glowLayers(armorGlow(eq, cls), 'arm') + glowLayers(weaponGlow(eq, cls), 'wpn')}</div>`;
}

/**
 * 사람 모델 초상화 (data/art.ts HERO_SHEETS 가 있는 직업): 게임이 그림을 다 읽은 뒤 연결한다 (BootScene).
 * (직업, 무기 단계) → 그림 주소, 없으면 null 이면 예전 코드 그림
 */
type HeroPortrait = { still: string; strip: string; frames: number; sec: number; aspect: number };
/** 초상화와 같은 자리로 자른 부위 하나의 띠 (강화 빛 층용, BootScene) */
let heroPortraitPart: ((cls: ClassId, tier: number, off: number, look: number, helm: number, part: string) => string | null) | null = null;
export function setHeroPortraitPart(fn: (cls: ClassId, tier: number, off: number, look: number, helm: number, part: string) => string | null): void {
  heroPortraitPart = fn;
}
const cssColor = (n: number, a = 1) => `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
/** 부위 → 부위 지도 색 (heroLoad: 다리 = b, 발 = f) */
const PART_CH: Record<string, string> = { helm: 'helm', armor: 'r', pants: 'b', gloves: 'g', boots: 'f' };
const PART_PHASE: Record<string, number> = { helm: 0, armor: 0.37, gloves: 0.71, boots: 0.19, pants: 0.55 };
/**
 * 가방·캐릭터 만들기 초상화 강화 빛 (유저: 필드처럼 강화한 만큼 빛나게): 무기·보조 = 외곽선 빛이 은은히 맥동, 방어구 = 부위마다 빛 띠가 가끔 스쳐 지나감.
 * 층마다 숨쉬기 장면을 같은 시간으로 넘겨서 몸 그림과 겹쳐짐
 */
function heroGlowHtml(eq: Record<string, Item | null>, cls: ClassId, hero: HeroPortrait): string {
  if (!heroPortraitPart) return '';
  const a = [heroTier(eq), eq.offhand ? weaponTierOf(eq.offhand.baseId) : 0, heroLookOf(eq.armor?.baseId), heroHelmOf(eq.helm?.baseId)] as const;
  const base = `--n:${hero.frames};aspect-ratio:${hero.aspect.toFixed(3)};`;
  const steps = `${hero.sec}s steps(${hero.frames}, jump-none) infinite`;
  let out = '';
  for (const [part, it] of [['off', eq.offhand], ['w', eq.weapon]] as const) {
    const g = weaponGlowOf(it?.enhance ?? 0);
    const url = g && heroPortraitPart(cls, ...a, part);
    if (!g || !url) continue;
    const c = cssColor(g.color);
    const r = 1.5 + g.strength;
    out += `<div class="hstrip hwglow" style="background-image:url(${url});${base}animation:hbreath ${steps}, hpulse 1.25s ease-in-out infinite;filter:drop-shadow(0 0 ${(r * 0.5).toFixed(1)}px ${c}) drop-shadow(0 0 ${r.toFixed(1)}px ${c})"></div>`;
  }
  const cycle = ARMOR_SHINE.sweep / 0.4; // 빛 띠: 한 바퀴의 40% 동안 지나감 (CSS hsweep)
  for (const p of ['helm', 'armor', 'pants', 'gloves', 'boots']) {
    const st = armorShineOf(eq[p]?.enhance ?? 0);
    const url = st && heroPortraitPart(cls, ...a, PART_CH[p]);
    if (!st || !url) continue;
    const every = Math.max(cycle, st.every);
    out += `<div class="hstrip hsweep" style="${base}--c:${cssColor(st.color, st.alpha)};-webkit-mask-image:url(${url});mask-image:url(${url});animation:hmask ${steps}, hsweep ${every.toFixed(2)}s linear ${(-PART_PHASE[p] * every).toFixed(2)}s infinite"></div>`;
  }
  return out;
}
let heroPortrait: ((cls: ClassId, tier: number, off: number, look: number, helm: number) => HeroPortrait | null) | null = null;
export function setHeroPortrait(fn: (cls: ClassId, tier: number, off: number, look: number, helm: number) => HeroPortrait | null): void {
  heroPortrait = fn;
  portraitCache.clear();
}

/** 손에 든 무기 단계 (없으면 0 = 맨손) */
function heroTier(eq: Record<string, Item | null>): number {
  return eq.weapon ? Math.max(1, Math.min(5, Number(/(\d)$/.exec(eq.weapon.baseId)?.[1] ?? 1))) : 0;
}

export function portraitUrl(eq: Record<string, Item | null>, cls: ClassId = 'berserker'): string {
  const hero = heroPortrait?.(cls, heroTier(eq), eq.offhand ? weaponTierOf(eq.offhand.baseId) : 0, heroLookOf(eq.armor?.baseId), heroHelmOf(eq.helm?.baseId));
  if (hero) return hero.still;
  const key = cls + '#' + ['weapon', 'offhand', 'helm', 'armor', 'pants', 'gloves', 'belt', 'boots']
    .map((k) => `${eq[k]?.baseId ?? '-'}:${eq[k]?.look ?? 0}:${eq[k]?.enhance ?? 0}:${eq[k]?.grade ?? ''}:${eq[k]?.setId ?? ''}`)
    .join('|');
  const hit = portraitCache.get(key);
  if (hit) return hit;
  const W = 180;
  const H = 240;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // 바닥 그림자 + 뒤 빛
  const bg = g.createRadialGradient(90, 120, 10, 90, 120, 110);
  bg.addColorStop(0, 'rgba(120,40,20,0.35)');
  bg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(0,0,0,0.5)';
  g.beginPath();
  g.ellipse(90, 226, 50, 10, 0, 0, Math.PI * 2);
  g.fill();

  // 몸: 게임 화면과 같은 부위 그림 (입은 방어구 디자인 그대로)
  g.drawImage(bodyCanvas(cls, portraitLooks(eq)), BODY.x, BODY.y, BODY.w, BODY.h);
  // 허리띠
  if (eq.belt) {
    g.fillStyle = LEATHER[tierOf(eq.belt.baseId)];
    g.fillRect(BODY.x + 11 * BODY.s, BODY.y + 46 * BODY.s, 26 * BODY.s, 4 * BODY.s);
    g.fillStyle = tierOf(eq.belt.baseId) >= 3 ? '#c0a060' : '#8c6a3a';
    g.fillRect(BODY.x + 21.5 * BODY.s, BODY.y + 45.5 * BODY.s, 5 * BODY.s, 5 * BODY.s);
  }
  // 강화 빛 (무기)
  const we = eq.weapon?.enhance ?? 0;
  const glow = we >= 9 ? glowCss(we) : we >= 8 ? '#b050ff' : we >= 6 ? '#5aa0ff' : we >= 4 ? '#dde8ff' : '';
  // 무기 (오른손)
  {
    const wBase = eq.weapon?.baseId ?? CLASSES[cls].defaultWeapon;
    const twoH = eq.weapon ? !!eq.weapon.twoHanded : CASTER_CLASSES.includes(cls);
    const wc = weaponCanvas(wBase, eq.weapon?.look ?? 0);
    g.save();
    g.translate(WPN.x, WPN.y);
    g.rotate(twoH ? WPN.rot2 : WPN.rot1);
    if (glow) {
      g.shadowColor = glow;
      g.shadowBlur = 8 + (we - 4) * 2;
    }
    const s = wpnScale(twoH);
    g.drawImage(wc, -32 * s * 0.5, -60 * s, 64 * s, 64 * s);
    g.restore();
  }
  // 방패 (왼손)
  if (eq.offhand) {
    const sc = itemIcon(eq.offhand);
    g.drawImage(sc, 6, 96, 62, 62);
  }
  const out = c.toDataURL();
  portraitCache.set(key, out);
  return out;
}

// ───────── 스킬 ─────────

const TREE_COLOR: Record<string, [string, string]> = {
  combat: ['#5a1414', '#1a0606'],
  shout: ['#6a3a10', '#1a0c04'],
  earth: ['#3a3a1a', '#0c0c04'],
  pShield: ['#3a4050', '#0a0c12'],
  pAura: ['#4a4020', '#100c04'],
  pJudge: ['#5a5030', '#14100a'],
  mFire: ['#6a2008', '#1a0602'],
  mCold: ['#183a6a', '#040a1a'],
  mLight: ['#3a2a6a', '#0a061a'],
  aShoot: ['#3a3020', '#0e0a06'],
  aElem: ['#5a2818', '#140806'],
  aSkill: ['#2a4020', '#081006'],
  nSummon: ['#1e3a2a', '#040c08'],
  nBone: ['#3a3630', '#0c0a08'],
  nCurse: ['#3a1a40', '#0c040e'],
};

function skillBg(g: Ctx, tree: string) {
  const [a, b] = TREE_COLOR[tree] ?? TREE_COLOR.combat;
  const grad = g.createRadialGradient(32, 26, 4, 32, 32, 32);
  grad.addColorStop(0, a);
  grad.addColorStop(1, b);
  g.fillStyle = grad;
  g.fillRect(0, 0, SIZE, SIZE);
}

/** 스킬 아이콘 테두리: 가장자리 어둡게 + 검은 쇠 테 + 위쪽 옅은 빛 */
function skillFrame(g: Ctx): void {
  const v = g.createRadialGradient(32, 30, 18, 32, 32, 46);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.6)');
  g.fillStyle = v;
  g.fillRect(0, 0, SIZE, SIZE);
  g.strokeStyle = '#0a0706';
  g.lineWidth = 4;
  g.strokeRect(2, 2, SIZE - 4, SIZE - 4);
  const fr = g.createLinearGradient(0, 0, SIZE, SIZE);
  fr.addColorStop(0, '#6a5a48');
  fr.addColorStop(0.5, '#2e2620');
  fr.addColorStop(1, '#4a3e32');
  g.strokeStyle = fr;
  g.lineWidth = 2;
  g.strokeRect(3, 3, SIZE - 6, SIZE - 6);
  g.fillStyle = 'rgba(255,240,220,0.08)';
  g.fillRect(5, 5, SIZE - 10, 10);
}

function stroke(g: Ctx, color: string, width: number, pts: number[]) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.stroke();
}

function drawSkill(g: Ctx, id: LearnableSkillId) {
  const tree = SKILLS[id].tree;
  skillBg(g, tree);
  switch (id) {
    // ───── 수호기사 ─────
    case 'shieldBash':
      poly(g, [14, 10, 44, 10, 42, 34, 29, 50, 16, 34], '#b8bcc8');
      poly(g, [20, 16, 38, 16, 36, 32, 29, 42, 22, 32], '#3050a0');
      stroke(g, '#ffe090', 3, [46, 20, 58, 14]);
      stroke(g, '#ffe090', 3, [46, 30, 60, 30]);
      stroke(g, '#ffe090', 3, [46, 40, 58, 46]);
      break;
    case 'shieldCharge':
      for (let i = 0; i < 3; i++) stroke(g, `rgba(255,220,140,${0.3 + i * 0.25})`, 3, [6 + i * 6, 20 + i * 4, 6 + i * 6, 44 - i * 4]);
      poly(g, [26, 10, 54, 10, 52, 34, 40, 50, 28, 34], '#b8bcc8');
      poly(g, [32, 16, 48, 16, 46, 32, 40, 42, 34, 32], '#3050a0');
      break;
    case 'holyShield':
      g.fillStyle = 'rgba(255,230,140,0.3)';
      g.beginPath();
      g.arc(32, 32, 26, 0, Math.PI * 2);
      g.fill();
      poly(g, [16, 12, 48, 12, 46, 36, 32, 54, 18, 36], '#e8d8a0');
      stroke(g, '#fff6d0', 4, [32, 18, 32, 44]);
      stroke(g, '#fff6d0', 4, [22, 28, 42, 28]);
      break;
    case 'thornsAura':
    case 'holyFireAura':
    case 'blessingAura': {
      const col = id === 'thornsAura' ? '#c0c0c0' : id === 'holyFireAura' ? '#ff9030' : '#60e080';
      g.strokeStyle = col;
      for (let i = 0; i < 3; i++) {
        g.lineWidth = 3 - i * 0.6;
        g.globalAlpha = 1 - i * 0.25;
        g.beginPath();
        g.ellipse(32, 40, 12 + i * 8, 6 + i * 4, 0, 0, Math.PI * 2);
        g.stroke();
      }
      g.globalAlpha = 1;
      if (id === 'thornsAura') for (let i = 0; i < 6; i++) poly(g, [16 + i * 6, 40, 19 + i * 6, 20, 22 + i * 6, 40], '#d8d8d8');
      else if (id === 'holyFireAura') {
        poly(g, [22, 42, 32, 8, 42, 42], '#ff7020');
        poly(g, [27, 42, 32, 20, 37, 42], '#ffe060');
      } else {
        g.fillStyle = '#60e080';
        g.fillRect(28, 14, 8, 26);
        g.fillRect(20, 22, 24, 8);
      }
      break;
    }
    case 'justiceStrike':
      g.fillStyle = 'rgba(255,240,160,0.4)';
      g.fillRect(28, 0, 8, 64);
      poly(g, [29, 6, 35, 6, 36, 42, 28, 42], '#f0f0f8');
      g.fillStyle = '#d0a040';
      g.fillRect(20, 42, 24, 5);
      g.fillRect(29, 47, 6, 12);
      break;
    case 'judgmentHammer':
      g.strokeStyle = '#ffd070';
      g.lineWidth = 2;
      g.beginPath();
      for (let t = 0; t < 12; t += 0.2) g.lineTo(32 + Math.cos(t) * t * 2.2, 32 + Math.sin(t) * t * 2.2);
      g.stroke();
      poly(g, [36, 6, 54, 6, 54, 18, 36, 18], '#e0d8c0');
      g.fillStyle = '#8a6a40';
      g.fillRect(43, 18, 4, 16);
      break;
    case 'divineWrath':
    case 'thunderStorm': {
      g.fillStyle = id === 'divineWrath' ? '#3a3420' : '#202838';
      g.beginPath();
      g.ellipse(32, 14, 26, 10, 0, 0, Math.PI * 2);
      g.fill();
      const c2 = id === 'divineWrath' ? '#fff0a0' : '#a0c8ff';
      stroke(g, c2, 3, [20, 20, 14, 34, 22, 34, 16, 54]);
      stroke(g, c2, 3, [42, 20, 36, 36, 46, 36, 40, 58]);
      break;
    }
    // ───── 마법사 ─────
    case 'fireBolt':
    case 'frostBolt':
    case 'chargedBolt': {
      const c3 = id === 'fireBolt' ? ['#ff8020', '#ffe080'] : id === 'frostBolt' ? ['#60a0ff', '#e0f0ff'] : ['#a080ff', '#f0e8ff'];
      for (let i = 0; i < 4; i++) {
        g.fillStyle = c3[0];
        g.globalAlpha = 0.25 + i * 0.15;
        g.beginPath();
        g.arc(14 + i * 8, 46 - i * 8, 5 + i, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      g.fillStyle = c3[1];
      g.beginPath();
      g.arc(46, 18, 9, 0, Math.PI * 2);
      g.fill();
      if (id === 'chargedBolt') for (const a of [0.5, 2, 3.6]) stroke(g, '#e0d8ff', 2, [32, 32, 32 + Math.cos(a) * 24, 32 + Math.sin(a) * 24]);
      break;
    }
    case 'fireball':
      g.fillStyle = '#ff5010';
      g.beginPath();
      g.arc(32, 32, 20, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffb030';
      g.beginPath();
      g.arc(30, 30, 13, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff0a0';
      g.beginPath();
      g.arc(28, 28, 6, 0, Math.PI * 2);
      g.fill();
      break;
    case 'fireWall':
      for (let i = 0; i < 5; i++) {
        poly(g, [6 + i * 11, 54, 12 + i * 11, 18 + (i % 2) * 8, 18 + i * 11, 54], '#ff6010');
        poly(g, [9 + i * 11, 54, 12 + i * 11, 32, 15 + i * 11, 54], '#ffd040');
      }
      break;
    case 'meteor':
      stroke(g, 'rgba(255,140,40,0.6)', 10, [8, 6, 34, 34]);
      g.fillStyle = '#5a3020';
      g.beginPath();
      g.arc(38, 38, 13, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ff6020';
      g.beginPath();
      g.arc(42, 34, 6, 0, Math.PI * 2);
      g.fill();
      break;
    case 'iceShard':
      for (let i = 0; i < 3; i++) poly(g, [10 + i * 6, 50 - i * 14, 46 + i * 4, 30 - i * 10, 14 + i * 6, 44 - i * 14], '#a0d0ff');
      break;
    case 'frostArmor':
      poly(g, [16, 10, 26, 14, 38, 14, 48, 10, 56, 22, 48, 26, 48, 56, 16, 56, 16, 26, 8, 22], '#90c0ff');
      stroke(g, '#e0f4ff', 2, [32, 22, 32, 50]);
      stroke(g, '#e0f4ff', 2, [20, 36, 44, 36]);
      stroke(g, '#e0f4ff', 2, [24, 26, 40, 46]);
      stroke(g, '#e0f4ff', 2, [40, 26, 24, 46]);
      break;
    case 'blizzard':
      g.fillStyle = '#2a3a5a';
      g.beginPath();
      g.ellipse(32, 14, 26, 10, 0, 0, Math.PI * 2);
      g.fill();
      for (let i = 0; i < 9; i++) poly(g, [10 + (i % 3) * 18, 26 + Math.floor(i / 3) * 12, 14 + (i % 3) * 18, 34 + Math.floor(i / 3) * 12, 8 + (i % 3) * 18, 32 + Math.floor(i / 3) * 12], '#d0e8ff');
      break;
    case 'chainLightning':
      stroke(g, '#c0a8ff', 4, [6, 50, 20, 30, 30, 44, 42, 18, 58, 28]);
      stroke(g, '#ffffff', 1.5, [6, 50, 20, 30, 30, 44, 42, 18, 58, 28]);
      for (const [x, y] of [[20, 30], [42, 18]]) {
        g.fillStyle = '#e0d8ff';
        g.beginPath();
        g.arc(x, y, 4, 0, Math.PI * 2);
        g.fill();
      }
      break;
    case 'arcanePower': {
      const gg = g.createRadialGradient(32, 32, 2, 32, 32, 26);
      gg.addColorStop(0, '#fff0ff');
      gg.addColorStop(0.4, '#c070ff');
      gg.addColorStop(1, 'rgba(80,20,140,0)');
      g.fillStyle = gg;
      g.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        stroke(g, '#e0b0ff', 2, [32 + Math.cos(a) * 10, 32 + Math.sin(a) * 10, 32 + Math.cos(a) * 26, 32 + Math.sin(a) * 26]);
      }
      break;
    }
    case 'teleport':
      g.strokeStyle = '#a080ff';
      for (let i = 0; i < 4; i++) {
        g.lineWidth = 3;
        g.beginPath();
        g.arc(32, 32, 6 + i * 6, i, i + Math.PI * 1.4);
        g.stroke();
      }
      break;
    // ───── 궁수 ─────
    case 'aimedShot':
      g.strokeStyle = '#d0c0a0';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(32, 32, 20, 0, Math.PI * 2);
      g.stroke();
      stroke(g, '#ff5040', 2, [32, 6, 32, 58]);
      stroke(g, '#ff5040', 2, [6, 32, 58, 32]);
      stroke(g, '#e8e0d0', 3, [10, 54, 40, 24]);
      poly(g, [40, 24, 34, 26, 38, 30], '#e8e0d0');
      break;
    case 'multishot':
    case 'pierceShot':
    case 'fireArrow':
    case 'coldArrow':
    case 'explosiveArrow': {
      const col = id === 'fireArrow' || id === 'explosiveArrow' ? '#ff8030' : id === 'coldArrow' ? '#80c0ff' : '#e8e0d0';
      const angles = id === 'multishot' ? [-0.5, -0.25, 0, 0.25, 0.5] : [0];
      for (const a of angles) {
        const ex = 32 + Math.cos(-Math.PI / 4 + a) * 26;
        const ey = 32 + Math.sin(-Math.PI / 4 + a) * 26;
        stroke(g, col, 3, [12, 52, ex, ey]);
        g.fillStyle = col;
        g.beginPath();
        g.arc(ex, ey, 3, 0, Math.PI * 2);
        g.fill();
      }
      if (id === 'pierceShot') for (const [x, y] of [[24, 40], [36, 28]]) {
        g.fillStyle = '#7a2020';
        g.beginPath();
        g.arc(x, y, 6, 0, Math.PI * 2);
        g.fill();
      }
      if (id === 'explosiveArrow') {
        g.fillStyle = 'rgba(255,120,30,0.8)';
        g.beginPath();
        g.arc(48, 16, 12, 0, Math.PI * 2);
        g.fill();
      }
      break;
    }
    case 'arrowRain':
      for (let i = 0; i < 7; i++) {
        const x = 8 + i * 8;
        stroke(g, '#e8e0d0', 2, [x, 6 + (i % 2) * 8, x, 30 + (i % 3) * 8]);
        poly(g, [x - 3, 30 + (i % 3) * 8, x + 3, 30 + (i % 3) * 8, x, 36 + (i % 3) * 8], '#e8e0d0');
      }
      g.fillStyle = 'rgba(200,180,140,0.4)';
      g.beginPath();
      g.ellipse(32, 54, 26, 7, 0, 0, Math.PI * 2);
      g.fill();
      break;
    case 'roll':
      g.strokeStyle = '#c0d0a0';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(32, 32, 16, 0.5, Math.PI * 1.7);
      g.stroke();
      poly(g, [46, 16, 52, 30, 38, 26], '#c0d0a0');
      break;
    case 'focus':
      g.fillStyle = '#e0e8c0';
      g.beginPath();
      g.ellipse(32, 32, 22, 11, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#3a6a2a';
      g.beginPath();
      g.arc(32, 32, 8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#0a1a0a';
      g.beginPath();
      g.arc(32, 32, 3, 0, Math.PI * 2);
      g.fill();
      break;
    case 'raiseSkeleton':
    case 'skeletonMage': {
      // 해골 머리 + 초록 영혼 (마법사는 두건과 푸른 구슬)
      const mage = id === 'skeletonMage';
      if (mage) poly(g, [14, 40, 32, 4, 50, 40], '#1e2a22');
      circle(g, 32, 30, 13, '#d8dcc8');
      g.fillStyle = '#0a0806';
      g.beginPath();
      g.ellipse(27, 29, 3.5, 4, 0, 0, Math.PI * 2);
      g.ellipse(37, 29, 3.5, 4, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#70ffb0';
      g.fillRect(26, 28, 2, 2);
      g.fillRect(36, 28, 2, 2);
      poly(g, [24, 40, 40, 40, 38, 48, 26, 48], '#c8ccb8');
      for (let i = 0; i < 4; i++) {
        g.fillStyle = '#0a0806';
        g.fillRect(27 + i * 3, 42, 1, 5);
      }
      if (mage) circle(g, 50, 46, 6, '#80d8ff');
      else stroke(g, '#c0c4b0', 3, [46, 14, 52, 56]);
      break;
    }
    case 'boneGolem':
      poly(g, [16, 58, 20, 24, 44, 24, 48, 58], '#b8b4a0');
      for (let i = 0; i < 4; i++) stroke(g, '#3a3428', 2, [20, 30 + i * 7, 44, 30 + i * 7]);
      circle(g, 32, 18, 9, '#d8d4c0');
      g.fillStyle = '#60ffa0';
      g.fillRect(27, 16, 3, 3);
      g.fillRect(34, 16, 3, 3);
      poly(g, [10, 30, 18, 26, 18, 46, 8, 48], '#a8a490');
      poly(g, [54, 30, 46, 26, 46, 46, 56, 48], '#a8a490');
      break;
    case 'boneSpear':
      poly(g, [8, 56, 50, 14, 56, 8, 50, 20], '#e8e0c8');
      poly(g, [50, 14, 60, 4, 54, 18], '#f8f0e0');
      for (let i = 0; i < 4; i++) stroke(g, 'rgba(120,110,90,0.8)', 1.5, [16 + i * 9, 48 - i * 9, 20 + i * 9, 50 - i * 9]);
      break;
    case 'boneArmor':
      circle(g, 32, 32, 22, 'rgba(200,196,170,0.25)');
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        stroke(g, '#e0dcc8', 4, [32 + Math.cos(a) * 10, 32 + Math.sin(a) * 10, 32 + Math.cos(a + 0.6) * 22, 32 + Math.sin(a + 0.6) * 22]);
      }
      circle(g, 32, 32, 7, '#d8d4c0');
      break;
    case 'boneStorm':
      for (const [x, h] of [[14, 30], [26, 44], [38, 36], [50, 26]] as const) poly(g, [x - 5, 58, x, 58 - h, x + 5, 58], '#e0dac4');
      break;
    case 'weaken':
    case 'lifeSiphon': {
      const col = id === 'weaken' ? '#b070ff' : '#60ff90';
      g.strokeStyle = col;
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(32, 46, 22, 8, 0, 0, Math.PI * 2);
      g.stroke();
      circle(g, 32, 26, 11, '#c8c4b0');
      g.fillStyle = col;
      g.fillRect(26, 24, 3, 3);
      g.fillRect(35, 24, 3, 3);
      if (id === 'lifeSiphon') stroke(g, '#ff4040', 3, [32, 40, 32, 58]);
      else stroke(g, col, 2, [20, 12, 44, 40]);
      break;
    }
    case 'corpseExplosion':
      circle(g, 32, 36, 18, '#ff7020');
      circle(g, 32, 36, 10, '#ffd060');
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        poly(g, [32 + Math.cos(a) * 14, 36 + Math.sin(a) * 14, 32 + Math.cos(a + 0.2) * 28, 36 + Math.sin(a + 0.2) * 28, 32 + Math.cos(a + 0.4) * 14, 36 + Math.sin(a + 0.4) * 14], '#8a1a10');
      }
      break;
    case 'trap':
      g.fillStyle = '#5a5a60';
      g.beginPath();
      g.ellipse(32, 40, 22, 10, 0, 0, Math.PI * 2);
      g.fill();
      for (let i = 0; i < 7; i++) poly(g, [12 + i * 6, 40, 15 + i * 6, 22, 18 + i * 6, 40], '#a0a0a8');
      g.fillStyle = '#ff4020';
      g.beginPath();
      g.arc(32, 40, 4, 0, Math.PI * 2);
      g.fill();
      break;

    case 'smash':
      g.fillStyle = '#3a2418';
      g.fillRect(28, 6, 7, 34);
      poly(g, [34, 30, 52, 24, 56, 44, 34, 42], '#c8c8d0');
      stroke(g, '#ffb060', 3, [10, 54, 22, 48, 32, 56, 42, 48, 54, 54]);
      break;
    case 'doubleStrike':
      stroke(g, '#f0e0c0', 5, [12, 14, 52, 46]);
      stroke(g, '#f0e0c0', 5, [52, 14, 12, 46]);
      stroke(g, '#ff8050', 2, [12, 14, 52, 46]);
      break;
    case 'whirlwind':
      g.strokeStyle = '#d8e0ff';
      for (let i = 0; i < 3; i++) {
        g.lineWidth = 5 - i;
        g.beginPath();
        g.arc(32, 32, 10 + i * 8, i, i + Math.PI * 1.3);
        g.stroke();
      }
      break;
    case 'frenzy':
      g.fillStyle = '#ff3020';
      g.beginPath();
      g.ellipse(32, 32, 20, 10, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#1a0000';
      g.beginPath();
      g.arc(32, 32, 6, 0, Math.PI * 2);
      g.fill();
      stroke(g, '#ff8040', 3, [10, 18, 20, 24]);
      stroke(g, '#ff8040', 3, [54, 18, 44, 24]);
      break;
    case 'battleCry':
      g.fillStyle = '#d8b090';
      g.beginPath();
      g.arc(24, 32, 12, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#300808';
      g.beginPath();
      g.ellipse(28, 36, 5, 7, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#ffa050';
      g.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.arc(30, 32, 16 + i * 7, -0.6, 0.6);
        g.stroke();
      }
      break;
    case 'terror':
      g.fillStyle = '#d0c8b8';
      g.beginPath();
      g.arc(32, 28, 15, 0, Math.PI * 2);
      g.fill();
      g.fillRect(24, 38, 16, 10);
      g.fillStyle = '#4010a0';
      g.beginPath();
      g.arc(26, 28, 4, 0, Math.PI * 2);
      g.arc(38, 28, 4, 0, Math.PI * 2);
      g.fill();
      break;
    case 'warRoar':
      g.strokeStyle = '#ffb050';
      for (let i = 0; i < 3; i++) {
        g.lineWidth = 4 - i;
        g.beginPath();
        g.ellipse(32, 40, 8 + i * 9, 4 + i * 4.5, 0, 0, Math.PI * 2);
        g.stroke();
      }
      stroke(g, '#ffe0a0', 3, [32, 8, 32, 30]);
      break;
    case 'leap':
      g.strokeStyle = '#e0d0a0';
      g.lineWidth = 4;
      g.setLineDash([5, 4]);
      g.beginPath();
      g.moveTo(10, 50);
      g.quadraticCurveTo(32, 2, 54, 46);
      g.stroke();
      g.setLineDash([]);
      poly(g, [54, 46, 46, 40, 56, 36], '#e0d0a0');
      break;
    case 'leapSlam':
      g.strokeStyle = '#e0d0a0';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(8, 40);
      g.quadraticCurveTo(28, 4, 40, 40);
      g.stroke();
      g.strokeStyle = '#ffa050';
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(42, 48, 16, 7, 0, 0, Math.PI * 2);
      g.stroke();
      stroke(g, '#ffa050', 2, [42, 48, 30, 56]);
      stroke(g, '#ffa050', 2, [42, 48, 56, 56]);
      break;
    case 'earthquake':
      for (let i = 0; i < 4; i++) {
        g.fillStyle = `rgba(255,${140 - i * 25},40,${1 - i * 0.18})`;
        g.beginPath();
        g.ellipse(12 + i * 13, 50 - i * 9, 7, 4, 0, 0, Math.PI * 2);
        g.fill();
      }
      stroke(g, '#1a0a00', 3, [8, 56, 20, 48, 30, 50, 44, 36, 58, 30]);
      break;
  }
}

export function skillIcon(id: LearnableSkillId): HTMLCanvasElement {
  return make(`skill_${id}`, (g) => {
    drawSkill(g, id);
    skillFrame(g);
  });
}

export function skillIconUrl(id: LearnableSkillId): string {
  // AI 그림 스킬 아이콘 (유저 14~19번, public/art/skills). 코드 그림(skillIcon)은 예비
  return `${import.meta.env.BASE_URL}art/skills/${id}.png?v=${__ASSET_V__}`;
}

// ───────── 기타 ─────────

export type MiscIcon = 'stone' | 'goldstone' | 'protect' | 'essence' | 'hp' | 'mp' | 'town' | 'respec' | 'gold';

function drawMisc(g: Ctx, id: MiscIcon) {
  switch (id) {
    case 'stone':
      poly(g, [32, 6, 48, 28, 32, 58, 16, 28], '#6fdcff');
      poly(g, [32, 6, 48, 28, 32, 58], '#2f8fb0');
      break;
    case 'goldstone':
      g.shadowColor = '#ffb020';
      g.shadowBlur = 8;
      poly(g, [32, 6, 48, 28, 32, 58, 16, 28], '#ffd860');
      g.shadowBlur = 0;
      poly(g, [32, 6, 48, 28, 32, 58], '#b87810');
      poly(g, [32, 10, 23, 27, 32, 28], '#fff4c0');
      break;
    case 'protect':
      g.fillStyle = '#d8c8a0';
      g.fillRect(14, 12, 36, 42);
      g.fillStyle = '#a08860';
      g.fillRect(10, 10, 44, 6);
      g.fillRect(10, 50, 44, 6);
      poly(g, [32, 20, 44, 26, 42, 40, 32, 48, 22, 40, 20, 26], '#4080c0');
      break;
    case 'essence':
      g.fillStyle = '#40ff80';
      g.shadowColor = '#40ff80';
      g.shadowBlur = 12;
      g.beginPath();
      g.arc(32, 32, 14, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
      g.fillStyle = '#0a2a10';
      g.beginPath();
      g.ellipse(32, 32, 4, 10, 0, 0, Math.PI * 2);
      g.fill();
      break;
    case 'hp':
    case 'mp': {
      const col = id === 'hp' ? '#d03030' : '#3050d0';
      g.fillStyle = col;
      g.beginPath();
      g.arc(32, 40, 16, 0, Math.PI * 2);
      g.fill();
      g.fillRect(26, 14, 12, 14);
      g.fillStyle = '#8a6a40';
      g.fillRect(24, 8, 16, 7);
      highlight(g, 24, 34, 28, 46);
      break;
    }
    case 'town':
      g.fillStyle = '#c8b890';
      g.fillRect(16, 10, 32, 44);
      g.fillStyle = '#8a7050';
      g.fillRect(12, 8, 40, 6);
      g.fillRect(12, 50, 40, 6);
      g.strokeStyle = '#3060c0';
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(32, 32, 8, 12, 0, 0, Math.PI * 2);
      g.stroke();
      break;
    case 'respec':
      g.fillStyle = '#5a2a6a';
      g.beginPath();
      g.arc(32, 32, 20, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#e0c0ff';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(32, 32, 11, 0.5, Math.PI * 1.8);
      g.stroke();
      poly(g, [44, 18, 46, 30, 36, 26], '#e0c0ff');
      break;
    case 'gold':
      g.fillStyle = '#d4a640';
      for (const [x, y] of [[24, 40], [40, 40], [32, 30]]) {
        g.beginPath();
        g.ellipse(x, y, 11, 7, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#7a5a1c';
        g.lineWidth = 2;
        g.stroke();
      }
      break;
  }
}

export function miscIcon(id: MiscIcon): HTMLCanvasElement {
  return make(`misc_${id}`, (g) => drawMisc(g, id));
}

export function miscIconUrl(id: MiscIcon): string {
  // 물약은 AI 그림 (유저 13번)
  if (id === 'hp' || id === 'mp') return `${import.meta.env.BASE_URL}art/ui/ui_potion_${id}.png?v=${__ASSET_V__}`;
  // 골드·강화석·황금 강화석·보호 주문서도 AI 그림 (유저 2026-12-24)
  if (id === 'gold' || id === 'stone' || id === 'goldstone' || id === 'protect') return `${import.meta.env.BASE_URL}art/ui/ui_${id}.png?v=${__ASSET_V__}`;
  if (id === 'essence') return `${import.meta.env.BASE_URL}art/ui/ui_rift_key.png?v=${__ASSET_V__}`; // 균열 열쇠 (유저 그림)
  if (id === 'town') return `${import.meta.env.BASE_URL}art/ui/ui_town_scroll.png?v=${__ASSET_V__}`;
  return url(`misc_${id}`, miscIcon(id));
}
