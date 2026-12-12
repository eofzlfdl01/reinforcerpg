// 아이템·스킬 아이콘: 코드로 그린 그림 (64×64). 메뉴(HTML)와 게임 화면 버튼에서 같이 쓴다.
// 나중에 아이콘 이미지 에셋으로 바꿀 때는 이 파일의 함수가 이미지 주소를 돌려주게 하면 된다.

import { SKILLS, type LearnableSkillId } from '../data/skills';
import { CLASSES, type ClassId } from '../data/classes';
import { ENHANCE_GLOW, ENHANCE_GLOW_MAX_COLOR } from '../data/enhance';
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

function gradeTrim(g: Ctx, grade: string) {
  if (grade === 'unique') {
    g.strokeStyle = 'rgba(220,170,70,0.9)';
    g.lineWidth = 2;
    g.strokeRect(3, 3, 58, 58);
  }
  if (grade === 'set') circle(g, 54, 10, 4, '#3fd16a');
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
        highlight(g, 31, top + 6, 31, 40);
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

export function itemIcon(item: Pick<Item, 'baseId'> & { grade?: string; look?: number }): HTMLCanvasElement {
  const grade = item.grade ?? 'normal';
  const look = item.look ?? 0;
  return make(`item_${item.baseId}_${grade}_${look}`, (g) => drawItem(g, item.baseId, grade, look));
}

export function itemIconUrl(item: Pick<Item, 'baseId'> & { grade?: string; look?: number }): string {
  const grade = item.grade ?? 'normal';
  return url(`item_${item.baseId}_${grade}_${item.look ?? 0}`, itemIcon(item));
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
  const col = enh >= 9 ? ENHANCE_GLOW_MAX_COLOR : t.weapon.color === 0xdde8ff ? 0xffffff : t.weapon.color;
  return '#' + col.toString(16).padStart(6, '0');
}

/** 초상화 속 무기 위치·크기 (본 그림과 빛 층이 같이 쓴다) */
const WPN = { x: 136, y: 150, rot1: -0.38, rot2: -0.55 };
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
function armorGlow(eq: Record<string, Item | null>): GlowLayer | null {
  const enh = (k: string) => eq[k]?.enhance ?? 0;
  const parts = {
    helm: enh('helm'),
    armor: Math.max(enh('armor'), enh('belt')),
    gloves: enh('gloves'),
    boots: enh('boots'),
    offhand: enh('offhand'),
  };
  const top = Math.max(...Object.values(parts));
  if (top < 4) return null;
  const key = 'a' + Object.values(parts).join(',') + '|' + (eq.offhand?.baseId ?? '') + ':' + (eq.offhand?.look ?? 0);
  if (glowCache.has(key)) return glowCache.get(key)!;
  const [c, g] = newCanvas();
  const shape = (k: keyof typeof parts, draw: () => void) => {
    const col = glowCss(parts[k]);
    if (!col) return;
    g.save();
    g.fillStyle = col;
    g.shadowColor = col;
    g.shadowBlur = 4 + parts[k] * 0.5;
    draw();
    g.restore();
  };
  const rect = (x: number, y: number, w: number, h: number) => g.fillRect(x, y, w, h);
  const circ = (x: number, y: number, r: number) => {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  const pts = (p: number[]) => {
    g.beginPath();
    g.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.closePath();
    g.fill();
  };
  shape('boots', () => {
    rect(62, 194, 26, 30);
    rect(92, 194, 26, 30);
  });
  shape('armor', () => {
    pts([56, 72, 124, 72, 120, 156, 60, 156]);
    circ(54, 78, 16);
    circ(126, 78, 16);
  });
  shape('gloves', () => {
    rect(34, 124, 18, 18);
    rect(128, 124, 18, 18);
  });
  shape('helm', () => pts([68, 58, 70, 34, 80, 26, 100, 26, 110, 34, 112, 58]));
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
  const twoH = w ? !!w.twoHanded : cls === 'mage' || cls === 'archer';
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
  return `<div class="pwrap ${extraClass}"><img class="pbase" src="${portraitUrl(eq, cls)}" alt="">${glowLayers(armorGlow(eq), 'arm')}${glowLayers(weaponGlow(eq, cls), 'wpn')}</div>`;
}

export function portraitUrl(eq: Record<string, Item | null>, cls: ClassId = 'berserker'): string {
  const key = cls + '#' + ['weapon', 'offhand', 'helm', 'armor', 'gloves', 'belt', 'boots']
    .map((k) => `${eq[k]?.baseId ?? '-'}:${eq[k]?.look ?? 0}:${eq[k]?.enhance ?? 0}`)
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

  const tier = (k: string) => (eq[k] ? tierOf(eq[k]!.baseId) : 0);
  const skin = '#b89a80';
  const leg = eq.boots ? (tier('boots') === 1 ? LEATHER[1] : METAL[tier('boots')]) : '#2a2018';
  // 다리
  g.fillStyle = '#1c1714';
  g.fillRect(66, 150, 18, 60);
  g.fillRect(96, 150, 18, 60);
  g.fillStyle = leg;
  g.fillRect(62, 194, 26, 30);
  g.fillRect(92, 194, 26, 30);
  // 몸통
  const at = tier('armor');
  const baseTorso = cls === 'paladin' ? '#8a909e' : cls === 'mage' ? '#3a2050' : cls === 'archer' ? '#4a5a30' : '#5a2f22';
  const torso = at === 0 ? baseTorso : at === 1 ? LEATHER[1] : at === 5 ? '#3a1414' : METAL[at];
  poly(g, [56, 72, 124, 72, 120, 156, 60, 156], torso);
  if (at >= 2) {
    g.strokeStyle = 'rgba(0,0,0,0.45)';
    g.lineWidth = 2;
    for (let y = 92; y < 154; y += 12) {
      g.beginPath();
      g.moveTo(62, y);
      g.lineTo(118, y);
      g.stroke();
    }
  }
  // 허리띠
  g.fillStyle = eq.belt ? LEATHER[tier('belt')] : '#3d1f17';
  g.fillRect(58, 140, 64, 12);
  g.fillStyle = eq.belt && tier('belt') >= 3 ? '#c0a060' : '#8c6a3a';
  g.fillRect(84, 138, 12, 16);
  // 어깨
  const sh = at >= 3 ? METAL[at] : '#4b3f33';
  circle(g, 54, 78, 16, sh);
  circle(g, 126, 78, 16, sh);
  if (at >= 4) {
    poly(g, [46, 66, 40, 48, 56, 62], '#d8cfbf');
    poly(g, [134, 66, 140, 48, 124, 62], '#d8cfbf');
  }
  // 팔 + 장갑
  const gl = eq.gloves ? (tier('gloves') === 1 ? LEATHER[1] : METAL[tier('gloves')]) : skin;
  g.fillStyle = skin;
  g.fillRect(36, 84, 14, 44);
  g.fillRect(130, 84, 14, 44);
  g.fillStyle = gl;
  g.fillRect(34, 124, 18, 18);
  g.fillRect(128, 124, 18, 18);
  // 머리 + 투구
  circle(g, 90, 50, 20, skin);
  const ht = tier('helm');
  if (ht === 0) {
    if (cls === 'mage') poly(g, [66, 62, 90, 0, 114, 62], '#2a1640');
    else if (cls === 'archer') poly(g, [66, 60, 70, 34, 90, 24, 110, 34, 114, 60], '#3a4a26');
    else if (cls === 'paladin') {
      poly(g, [68, 58, 70, 34, 80, 26, 100, 26, 110, 34, 112, 58], '#b0b4c0');
      g.fillStyle = '#120a08';
      g.fillRect(76, 44, 28, 4);
    } else {
      g.fillStyle = '#2a1a10';
      g.fillRect(70, 30, 40, 12);
    }
    if (cls === 'mage' || cls === 'archer') {
      circle(g, 90, 50, 14, cls === 'mage' ? '#100818' : '#1a1a14');
      if (cls === 'archer') circle(g, 90, 54, 10, skin);
    }
  } else {
    const hc = ht === 1 ? LEATHER[1] : ht === 5 ? '#3a1414' : METAL[ht];
    poly(g, [68, 58, 70, 34, 80, 26, 100, 26, 110, 34, 112, 58], hc);
    g.fillStyle = '#120a08';
    g.fillRect(78, 46, 24, 5);
    if (ht >= 3) {
      poly(g, [70, 36, 54, 10, 78, 30], '#d8cfbf');
      poly(g, [110, 36, 126, 10, 102, 30], '#d8cfbf');
    }
  }
  // 강화 빛 (무기)
  const we = eq.weapon?.enhance ?? 0;
  const glow = we >= 9 ? '#ff3050' : we >= 8 ? '#b050ff' : we >= 6 ? '#5aa0ff' : we >= 4 ? '#dde8ff' : '';
  // 무기 (오른손)
  {
    const wBase = eq.weapon?.baseId ?? CLASSES[cls].defaultWeapon;
    const twoH = eq.weapon ? !!eq.weapon.twoHanded : cls === 'mage' || cls === 'archer';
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
};

function skillBg(g: Ctx, tree: string) {
  const [a, b] = TREE_COLOR[tree] ?? TREE_COLOR.combat;
  const grad = g.createRadialGradient(32, 26, 4, 32, 32, 32);
  grad.addColorStop(0, a);
  grad.addColorStop(1, b);
  g.fillStyle = grad;
  g.fillRect(0, 0, SIZE, SIZE);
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
  return make(`skill_${id}`, (g) => drawSkill(g, id));
}

export function skillIconUrl(id: LearnableSkillId): string {
  return url(`skill_${id}`, skillIcon(id));
}

// ───────── 기타 ─────────

export type MiscIcon = 'stone' | 'protect' | 'essence' | 'hp' | 'mp' | 'town' | 'respec' | 'gold';

function drawMisc(g: Ctx, id: MiscIcon) {
  switch (id) {
    case 'stone':
      poly(g, [32, 6, 48, 28, 32, 58, 16, 28], '#6fdcff');
      poly(g, [32, 6, 48, 28, 32, 58], '#2f8fb0');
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
  return url(`misc_${id}`, miscIcon(id));
}
