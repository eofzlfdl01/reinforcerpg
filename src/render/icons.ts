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

function drawItem(g: Ctx, baseId: string) {
  const t = tierOf(baseId);
  const metal = METAL[t];
  const leather = LEATHER[t];
  const kind = baseId.replace(/\d$/, '');
  switch (kind) {
    case 'axe':
      g.fillStyle = '#4a3020';
      g.fillRect(29, 12, 6, 46);
      poly(g, [34, 10, 54, 4, 58, 26, 54, 34, 34, 24], metal);
      highlight(g, 52, 8, 55, 30);
      if (t >= 3) poly(g, [30, 12, 16, 8, 14, 24, 30, 22], metal);
      break;
    case 'sword':
      poly(g, [30, 6, 34, 6, 35, 42, 29, 42], metal);
      highlight(g, 32, 8, 32, 40);
      g.fillStyle = t >= 4 ? '#a08040' : '#6a5030';
      g.fillRect(20, 42, 24, 5);
      g.fillStyle = leather;
      g.fillRect(29, 47, 6, 11);
      g.fillStyle = '#c0a060';
      g.fillRect(28, 57, 8, 4);
      break;
    case 'mace':
      g.fillStyle = '#4a3020';
      g.fillRect(29, 26, 6, 34);
      g.fillStyle = metal;
      g.beginPath();
      g.arc(32, 20, 13, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#120a08';
      g.lineWidth = 2;
      g.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        poly(g, [32 + Math.cos(a) * 11, 20 + Math.sin(a) * 11, 32 + Math.cos(a + 0.2) * 18, 20 + Math.sin(a + 0.2) * 18, 32 + Math.cos(a + 0.4) * 11, 20 + Math.sin(a + 0.4) * 11], metal);
      }
      break;
    case 'shield':
      poly(g, [12, 10, 52, 10, 50, 36, 32, 58, 14, 36], t >= 3 ? metal : leather);
      poly(g, [20, 16, 44, 16, 42, 34, 32, 48, 22, 34], t >= 3 ? '#3a2a2a' : metal);
      if (t >= 4) {
        g.fillStyle = '#c03030';
        g.beginPath();
        g.arc(32, 28, 5, 0, Math.PI * 2);
        g.fill();
      }
      break;
    case 'helm':
      poly(g, [14, 40, 14, 24, 22, 12, 42, 12, 50, 24, 50, 40], metal);
      g.fillStyle = '#120a08';
      g.fillRect(20, 30, 24, 5);
      if (t >= 3) {
        poly(g, [14, 24, 4, 6, 18, 16], '#d8cfbf');
        poly(g, [50, 24, 60, 6, 46, 16], '#d8cfbf');
      }
      highlight(g, 24, 15, 40, 15);
      break;
    case 'armor':
      poly(g, [16, 10, 26, 14, 38, 14, 48, 10, 56, 22, 48, 26, 48, 56, 16, 56, 16, 26, 8, 22], t >= 2 ? metal : leather);
      g.strokeStyle = 'rgba(0,0,0,0.5)';
      g.lineWidth = 2;
      for (let y = 26; y < 54; y += 7) {
        g.beginPath();
        g.moveTo(18, y);
        g.lineTo(46, y);
        g.stroke();
      }
      break;
    case 'gloves':
      poly(g, [18, 56, 18, 30, 22, 14, 28, 14, 28, 26, 32, 10, 38, 10, 38, 26, 42, 14, 46, 16, 46, 56], t >= 2 ? metal : leather);
      g.fillStyle = leather;
      g.fillRect(18, 46, 28, 10);
      break;
    case 'belt':
      g.fillStyle = leather;
      g.fillRect(4, 26, 56, 14);
      g.strokeStyle = '#120a08';
      g.lineWidth = 2;
      g.strokeRect(4, 26, 56, 14);
      g.fillStyle = t >= 3 ? '#c0a060' : metal;
      g.fillRect(24, 22, 16, 22);
      g.fillStyle = '#120a08';
      g.fillRect(29, 27, 6, 12);
      break;
    case 'boots':
      poly(g, [16, 8, 34, 8, 34, 40, 54, 46, 54, 56, 16, 56], t >= 2 ? metal : leather);
      g.fillStyle = '#1a1210';
      g.fillRect(16, 52, 38, 4);
      break;
    case 'amulet':
      g.strokeStyle = '#a08040';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(32, 22, 16, Math.PI * 0.1, Math.PI * 0.9, true);
      g.stroke();
      poly(g, [32, 30, 42, 42, 32, 58, 22, 42], '#a02030');
      highlight(g, 30, 36, 26, 44);
      break;
    case 'ring':
      g.strokeStyle = '#c8a050';
      g.lineWidth = 6;
      g.beginPath();
      g.arc(32, 38, 14, 0, Math.PI * 2);
      g.stroke();
      poly(g, [32, 12, 40, 20, 32, 28, 24, 20], '#40a0e0');
      break;
  }
}

export function itemIcon(item: Pick<Item, 'baseId'>): HTMLCanvasElement {
  return make(`item_${item.baseId}`, (g) => drawItem(g, item.baseId));
}

export function itemIconUrl(item: Pick<Item, 'baseId'>): string {
  return url(`item_${item.baseId}`, itemIcon(item));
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
