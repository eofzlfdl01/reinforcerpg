// 아이템·스킬 아이콘: 코드로 그린 그림 (64×64). 메뉴(HTML)와 게임 화면 버튼에서 같이 쓴다.
// 나중에 아이콘 이미지 에셋으로 바꿀 때는 이 파일의 함수가 이미지 주소를 돌려주게 하면 된다.

import type { LearnableSkillId } from '../data/skills';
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

function tierOf(baseId: string): number {
  const m = /(\d)$/.exec(baseId);
  return m ? Number(m[1]) : 1;
}

function poly(g: Ctx, pts: number[], fill: string, stroke = '#120a08') {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  g.fillStyle = fill;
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
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = stroke;
  g.lineWidth = 2;
  g.stroke();
}

function shaft(g: Ctx, x: number, y1: number, y2: number, w: number, color = '#4a3020') {
  g.fillStyle = color;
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
function gradeTrim(g: Ctx, grade: string) {
  if (grade === 'unique') {
    g.strokeStyle = 'rgba(220,170,70,0.9)';
    g.lineWidth = 2;
    g.strokeRect(3, 3, 58, 58);
  }
  if (grade === 'set') circle(g, 54, 10, 4, '#3fd16a');
}

function drawItem(g: Ctx, baseId: string, grade: string) {
  const t = tierOf(baseId);
  const metal = METAL[t];
  const dark = ['#555', '#5a5a62', '#6a6e78', '#4a5670', '#6a2a2a', '#3a1424'][t];
  const leather = LEATHER[t];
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
    case 'amulet': {
      const gem = grade === 'unique' ? '#e0a030' : grade === 'set' ? '#3fd16a' : grade === 'rare' ? '#4060e0' : '#a02030';
      g.strokeStyle = '#a08040';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(32, 22, 16, Math.PI * 0.1, Math.PI * 0.9, true);
      g.stroke();
      poly(g, [32, 28, 44, 40, 32, 60, 20, 40], '#8a6a30');
      poly(g, [32, 33, 40, 41, 32, 54, 24, 41], gem);
      highlight(g, 30, 38, 27, 44);
      break;
    }
    case 'ring': {
      const gem = grade === 'unique' ? '#e0a030' : grade === 'set' ? '#3fd16a' : grade === 'rare' ? '#40a0e0' : '#a02030';
      g.strokeStyle = grade === 'unique' ? '#e0b050' : '#b8a070';
      g.lineWidth = 6;
      g.beginPath();
      g.arc(32, 38, 14, 0, Math.PI * 2);
      g.stroke();
      poly(g, [32, 12, 40, 20, 32, 28, 24, 20], gem);
      highlight(g, 30, 16, 28, 20);
      break;
    }
  }
  gradeTrim(g, grade);
}

export function itemIcon(item: Pick<Item, 'baseId'> & { grade?: string }): HTMLCanvasElement {
  const grade = item.grade ?? 'normal';
  return make(`item_${item.baseId}_${grade}`, (g) => drawItem(g, item.baseId, grade));
}

export function itemIconUrl(item: Pick<Item, 'baseId'> & { grade?: string }): string {
  const grade = item.grade ?? 'normal';
  return url(`item_${item.baseId}_${grade}`, itemIcon(item));
}

/** 게임 화면에서 손에 드는 무기 그림 (아이콘과 같은 모양) */
export function weaponCanvas(baseId: string): HTMLCanvasElement {
  return make(`weapon_${baseId}`, (g) => drawItem(g, baseId, 'normal-noTrim'));
}

// ───────── 캐릭터 초상 (장비 화면) ─────────

const portraitCache = new Map<string, string>();

/** 입은 장비가 보이는 캐릭터 그림 */
export function portraitUrl(eq: Record<string, Item | null>): string {
  const key = ['weapon', 'offhand', 'helm', 'armor', 'gloves', 'belt', 'boots']
    .map((k) => `${eq[k]?.baseId ?? '-'}:${eq[k]?.enhance ?? 0}`)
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
  const torso = at === 0 ? '#5a2f22' : at === 1 ? LEATHER[1] : at === 5 ? '#3a1414' : METAL[at];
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
    g.fillStyle = '#2a1a10';
    g.fillRect(70, 30, 40, 12);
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
  if (eq.weapon) {
    const wc = weaponCanvas(eq.weapon.baseId);
    g.save();
    g.translate(140, 132);
    g.rotate(eq.weapon.twoHanded ? -0.5 : -0.25);
    if (glow) {
      g.shadowColor = glow;
      g.shadowBlur = 8 + (we - 4) * 2;
    }
    const s = eq.weapon.twoHanded ? 2.2 : 1.7;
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
  const tree = ({ smash: 'combat', doubleStrike: 'combat', whirlwind: 'combat', frenzy: 'combat', battleCry: 'shout', terror: 'shout', warRoar: 'shout', leap: 'earth', leapSlam: 'earth', earthquake: 'earth' } as const)[id];
  skillBg(g, tree);
  switch (id) {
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
