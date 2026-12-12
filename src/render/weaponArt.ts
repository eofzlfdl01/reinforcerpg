// 무기 그림 (유저 요청: 무기 모양 다듬기). 아이콘과 손에 든 무기가 같은 그림.
// 64×64, 세로 방향(날·머리가 위, 손잡이가 아래). 단계(1~5)마다 모양이 달라지고, look(0~2)은 금속 색.

import { ellipseP, fillShaded, limb, path, poly } from './bossArt';

type Ctx = CanvasRenderingContext2D;

const BLADE = [
  [0x8a8a90, 0x9a9aa4, 0xb0b4c0, 0x7a8aa8, 0x8a4040, 0x4a2a34],
  [0x8a6a40, 0x9a7a48, 0xb08c58, 0xc09858, 0xc09040, 0x8a6020],
  [0x4a5060, 0x505868, 0x5a6478, 0x3a4a70, 0x5a2a38, 0x2a1a28],
];
const WOOD = 0x4a3020;
const GOLD = 0xc8a040;

function bladeColor(t: number, look: number): number {
  return BLADE[look % 3][t] ?? BLADE[0][t];
}

/** 벼린 날 가장자리 빛 */
function edgeLine(g: Ctx, pts: number[]): void {
  g.save();
  g.strokeStyle = 'rgba(255,250,240,0.8)';
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.stroke();
  g.restore();
}

/** 손잡이: 나무 자루 + 가죽 감개 + 끝 장식 */
function haft(g: Ctx, x: number, y1: number, y2: number, w: number, grip = 14, cap = 0x6a5030): void {
  fillShaded(g, path((p) => p.rect(x - w / 2, y1, w, y2 - y1)), WOOD, [x - w / 2, y1, w, y2 - y1], 1);
  fillShaded(g, path((p) => p.rect(x - w / 2 - 0.5, y2 - grip, w + 1, grip - 2)), 0x2e1e14, [x - w / 2, y2 - grip, w, grip], 0.8);
  g.strokeStyle = 'rgba(255,230,200,0.18)';
  g.lineWidth = 0.8;
  for (let y = y2 - grip + 1; y < y2 - 2; y += 2.5) {
    g.beginPath();
    g.moveTo(x - w / 2, y);
    g.lineTo(x + w / 2, y + 1.5);
    g.stroke();
  }
  fillShaded(g, ellipseP(x, y2 - 1, w * 0.7, 2), cap, [x - w, y2 - 3, w * 2, 4], 0.8);
}

function rune(g: Ctx, x: number, y: number, color: string): void {
  g.save();
  g.shadowColor = color;
  g.shadowBlur = 5;
  g.strokeStyle = color;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x - 2, y - 2);
  g.lineTo(x + 2, y);
  g.lineTo(x - 2, y + 2);
  g.moveTo(x, y - 3);
  g.lineTo(x, y + 3);
  g.stroke();
  g.restore();
}

function axe(g: Ctx, t: number, look: number): void {
  const m = bladeColor(t, look);
  haft(g, 30, 8, 62, 4.5);
  // 단계별 도끼날: 손도끼 → 수염도끼 → 양날 → 초승달 + 뒤 가시 → 악마 양날
  if (t <= 1) {
    const b = path((p) => { p.moveTo(32, 10); p.quadraticCurveTo(44, 6, 48, 12); p.quadraticCurveTo(50, 18, 46, 24); p.quadraticCurveTo(40, 22, 32, 22); p.closePath(); });
    fillShaded(g, b, m, [32, 6, 18, 18], 1.2);
    edgeLine(g, [47.5, 12, 49, 18, 46, 23.5]);
  } else if (t === 2) {
    const b = path((p) => { p.moveTo(32, 8); p.quadraticCurveTo(48, 2, 54, 10); p.quadraticCurveTo(56, 22, 50, 32); p.quadraticCurveTo(44, 26, 40, 22); p.lineTo(32, 22); p.closePath(); });
    fillShaded(g, b, m, [32, 2, 24, 30], 1.2);
    edgeLine(g, [53.5, 10, 55.5, 20, 50, 31]);
  } else if (t === 3) {
    for (const s of [1, -1]) {
      const b = path((p) => { p.moveTo(30 + s * 2, 8); p.quadraticCurveTo(30 + s * 20, 0, 30 + s * 24, 12); p.quadraticCurveTo(30 + s * 26, 22, 30 + s * 22, 30); p.quadraticCurveTo(30 + s * 12, 24, 30 + s * 2, 24); p.closePath(); });
      fillShaded(g, b, m, [s > 0 ? 32 : 4, 0, 26, 30], 1.2);
      edgeLine(g, [30 + s * 24, 12, 30 + s * 25.5, 21, 30 + s * 22, 29.5]);
    }
  } else if (t === 4) {
    const b = path((p) => { p.moveTo(32, 6); p.quadraticCurveTo(52, -2, 60, 14); p.quadraticCurveTo(62, 30, 52, 38); p.quadraticCurveTo(50, 28, 42, 24); p.lineTo(32, 24); p.closePath(); });
    fillShaded(g, b, m, [32, -2, 30, 40], 1.2);
    edgeLine(g, [59.5, 14, 61.5, 26, 52, 37.5]);
    fillShaded(g, poly([28, 12, 12, 16, 28, 20]), m, [12, 12, 16, 8], 1);
    rune(g, 44, 16, '#80b0ff');
  } else {
    for (const s of [1, -1]) {
      const b = path((p) => {
        p.moveTo(30 + s * 2, 4);
        p.quadraticCurveTo(30 + s * 24, -4, 30 + s * 30, 12);
        p.lineTo(30 + s * 27, 16);
        p.lineTo(30 + s * 31, 22);
        p.quadraticCurveTo(30 + s * 30, 34, 30 + s * 22, 40);
        p.quadraticCurveTo(30 + s * 16, 28, 30 + s * 2, 26);
        p.closePath();
      });
      fillShaded(g, b, m, [s > 0 ? 32 : 0, -4, 32, 44], 1.2);
    }
    fillShaded(g, poly([28, 6, 30, -4, 32, 6]), m, [28, -4, 4, 10], 0.8);
    rune(g, 42, 18, '#ff4030');
    rune(g, 18, 18, '#ff4030');
  }
}

function greataxe(g: Ctx, t: number, look: number): void {
  const m = bladeColor(t, look);
  haft(g, 32, 2, 63, 5, 18);
  const w = 20 + t * 2.5;
  for (const s of [1, -1]) {
    const b = path((p) => {
      p.moveTo(32 + s * 2, 6);
      p.quadraticCurveTo(32 + s * w, -2, 32 + s * (w + 4), 14);
      if (t === 5) {
        p.lineTo(32 + s * (w + 1), 18);
        p.lineTo(32 + s * (w + 5), 24);
      }
      p.quadraticCurveTo(32 + s * (w + 4), 32, 32 + s * (w - 2), 38);
      p.quadraticCurveTo(32 + s * w * 0.5, 28, 32 + s * 2, 28);
      p.closePath();
    });
    fillShaded(g, b, s < 0 && t < 3 ? (m & 0xfefefe) >> 1 : m, [s > 0 ? 32 : 32 - w - 4, -2, w + 4, 40], 1.2);
    edgeLine(g, [32 + s * (w + 4), 14, 32 + s * (w + 4.5), 26, 32 + s * (w - 2), 37.5]);
  }
  if (t >= 4) fillShaded(g, poly([30, 4, 32, -6, 34, 4]), m, [30, -6, 4, 10], 0.8);
  if (t === 5) rune(g, 32, 17, '#ff3020');
  else if (t === 4) rune(g, 32, 17, '#80b0ff');
}

function sword(g: Ctx, t: number, look: number): void {
  const m = bladeColor(t, look);
  const bw = [0, 5, 6, 7, 8, 9][t];
  const top = [0, 14, 8, 4, 2, 2][t];
  // 칼날
  if (t === 5) {
    const b = path((p) => {
      p.moveTo(32, top);
      for (let y = top + 4, k = 0; y <= 42; y += 5, k++) p.lineTo(32 + (k % 2 ? bw / 2 + 1.5 : bw / 2 - 1), y);
      p.lineTo(32 - bw / 2, 42);
      for (let y = 40, k = 0; y >= top + 4; y -= 5, k++) p.lineTo(32 - (k % 2 ? bw / 2 + 1.5 : bw / 2 - 1), y);
      p.closePath();
    });
    fillShaded(g, b, m, [32 - bw, top, bw * 2, 42 - top], 1.2);
    g.save();
    g.shadowColor = '#ff3040';
    g.shadowBlur = 5;
    g.strokeStyle = 'rgba(255,60,70,0.9)';
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(32, top + 6);
    g.lineTo(32, 40);
    g.stroke();
    g.restore();
  } else {
    fillShaded(g, poly([32, top, 32 + bw / 2, top + 6, 32 + bw / 2 - 0.5, 42, 32 - bw / 2 + 0.5, 42, 32 - bw / 2, top + 6]), m, [32 - bw / 2, top, bw, 42 - top], 1.2);
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(32, top + 8);
    g.lineTo(32, 40);
    g.stroke();
    edgeLine(g, [32, top + 0.5, 32 - bw / 2 + 0.6, top + 6, 32 - bw / 2 + 0.9, 41]);
    if (t === 4) for (const y of [16, 24, 32]) rune(g, 32, y, '#70b0ff');
  }
  // 날밑: 단계가 오르면 휘어진 가로대 + 보석
  const gw = 8 + t * 3;
  const guard = path((p) => {
    p.moveTo(32 - gw / 2, 42);
    if (t >= 3) p.quadraticCurveTo(32 - gw / 2 - 2, 38, 32 - gw / 2 - 1, 40);
    p.lineTo(32 + gw / 2, 42);
    if (t >= 3) p.quadraticCurveTo(32 + gw / 2 + 2, 38, 32 + gw / 2 + 1, 40);
    p.lineTo(32 + gw / 2, 46);
    p.lineTo(32 - gw / 2, 46);
    p.closePath();
  });
  fillShaded(g, guard, t >= 3 ? GOLD : 0x6a5030, [32 - gw / 2, 40, gw, 6], 1);
  if (t >= 4) fillShaded(g, ellipseP(32, 44, 2.2, 2.2), t === 5 ? 0xc02030 : 0x3060c0, [30, 42, 4, 4], 0.6);
  haft(g, 32, 46, 61, 4.5, 13, t >= 3 ? GOLD : 0x6a5030);
}

function mace(g: Ctx, t: number, look: number): void {
  const m = bladeColor(t, look);
  haft(g, 32, 20, 62, 5);
  if (t === 1) {
    // 못 박힌 곤봉
    fillShaded(g, path((p) => { p.moveTo(27, 26); p.quadraticCurveTo(22, 12, 26, 6); p.quadraticCurveTo(32, 0, 38, 6); p.quadraticCurveTo(42, 12, 37, 26); p.closePath(); }), 0x5a3a20, [22, 0, 20, 26], 1.2);
    for (const [x, y] of [[26, 10], [36, 12], [31, 18], [28, 22], [35, 22]]) fillShaded(g, ellipseP(x, y, 1.4, 1.4), 0x9a9aa0, [x - 1.5, y - 1.5, 3, 3], 0.5);
  } else if (t === 2) {
    // 날개 달린(플랜지) 철퇴
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      fillShaded(g, poly([32, 14, 32 + Math.cos(a) * 13, 14 + Math.sin(a) * 11, 32 + Math.cos(a + 0.35) * 8, 14 + Math.sin(a + 0.35) * 7]), m, [19, 3, 26, 22], 0.8);
    }
    fillShaded(g, ellipseP(32, 14, 6, 6), m, [26, 8, 12, 12], 1);
  } else if (t === 3) {
    // 모닝스타
    fillShaded(g, ellipseP(32, 14, 10, 10), m, [22, 4, 20, 20], 1.2);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      fillShaded(g, poly([32 + Math.cos(a - 0.15) * 9, 14 + Math.sin(a - 0.15) * 9, 32 + Math.cos(a) * 17, 14 + Math.sin(a) * 17, 32 + Math.cos(a + 0.15) * 9, 14 + Math.sin(a + 0.15) * 9]), m, [14, -4, 36, 36], 0.6);
    }
  } else if (t === 4) {
    // 전투 망치 (한쪽은 뾰족)
    fillShaded(g, poly([18, 6, 40, 6, 42, 24, 18, 24]), m, [18, 6, 24, 18], 1.2);
    fillShaded(g, poly([42, 10, 56, 15, 42, 20]), m, [42, 10, 14, 10], 1);
    g.fillStyle = '#c8a040';
    g.fillRect(18, 13, 24, 2.5);
    rune(g, 29, 19, '#80b0ff');
  } else {
    // 해골 철퇴
    fillShaded(g, ellipseP(32, 14, 11, 12), 0xc8bca0, [21, 2, 22, 24], 1.2);
    g.fillStyle = '#120604';
    g.beginPath();
    g.ellipse(27.5, 13, 3, 3.5, 0, 0, Math.PI * 2);
    g.ellipse(36.5, 13, 3, 3.5, 0, 0, Math.PI * 2);
    g.fill();
    g.save();
    g.shadowColor = '#ff3020';
    g.shadowBlur = 6;
    g.fillStyle = '#ff3020';
    g.fillRect(26.5, 12.5, 2, 1.5);
    g.fillRect(35.5, 12.5, 2, 1.5);
    g.restore();
    for (const s of [-1, 1]) fillShaded(g, poly([32 + s * 8, 6, 32 + s * 16, -2, 32 + s * 11, 9]), 0x2a1a14, [s < 0 ? 16 : 40, -2, 8, 11], 0.8);
  }
}

function maul(g: Ctx, t: number, look: number): void {
  const m = bladeColor(t, look);
  haft(g, 32, 18, 63, 6, 18);
  const w = 28 + t * 4;
  fillShaded(g, path((p) => { p.moveTo(32 - w / 2, 6); p.lineTo(32 + w / 2, 6); p.lineTo(32 + w / 2 + 2, 10); p.lineTo(32 + w / 2 + 2, 20); p.lineTo(32 + w / 2, 24); p.lineTo(32 - w / 2, 24); p.lineTo(32 - w / 2 - 2, 20); p.lineTo(32 - w / 2 - 2, 10); p.closePath(); }), m, [32 - w / 2 - 2, 6, w + 4, 18], 1.3);
  fillShaded(g, path((p) => p.rect(32 - w / 2, 12, w, 5)), 0x3a2e26, [32 - w / 2, 12, w, 5], 0.8);
  if (t >= 3) for (const x of [32 - w / 2 + 4, 32 + w / 2 - 4]) fillShaded(g, ellipseP(x, 14.5, 2.5, 2.5), GOLD, [x - 2.5, 12, 5, 5], 0.6);
  edgeLine(g, [32 - w / 2 + 1, 7, 32 + w / 2 - 1, 7]);
  if (t === 5) rune(g, 32, 15, '#ff4020');
  else if (t === 4) rune(g, 32, 15, '#80b0ff');
}

function bow(g: Ctx, t: number): void {
  const limbColor = [0, 0x6a4a2a, 0x5a3a22, 0x8a7a60, 0x3a3046, 0x3a1414][t];
  // 활 몸체: 반곡궁 (끝이 바깥으로 휨)
  const body = (w: number, color: number) => limb(g, [26, 2, 20, 8, 16, 20, 18, 32, 16, 44, 20, 56, 26, 62], w, color);
  body(4.5, limbColor);
  if (t >= 3) {
    g.strokeStyle = t === 5 ? 'rgba(200,40,40,0.8)' : 'rgba(220,190,120,0.7)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(17, 22);
    g.lineTo(17, 42);
    g.stroke();
  }
  // 손잡이
  fillShaded(g, path((p) => p.rect(15, 28, 6, 9)), 0x2e1e14, [15, 28, 6, 9], 0.8);
  // 시위
  g.strokeStyle = 'rgba(230,222,200,0.9)';
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(26, 2);
  g.lineTo(26, 62);
  g.stroke();
  if (t >= 4) for (const y of [4, 60]) fillShaded(g, ellipseP(25, y, 2, 2), t === 5 ? 0xc02020 : GOLD, [23, y - 2, 4, 4], 0.5);
  if (t === 5) for (const y of [14, 50]) fillShaded(g, poly([17, y, 10, y - 3, 16, y + 3]), 0x2a1010, [10, y - 3, 7, 6], 0.5);
}

function staff(g: Ctx, t: number): void {
  const gem = ['#8a8a90', '#60a0ff', '#d0d0e0', '#a060ff', '#ff60ff', '#40ffb0'][t];
  // 뒤틀린 나무 지팡이
  limb(g, [32, 62, 33, 48, 31, 34, 33, 20, 32, 16], 4, t >= 4 ? 0x3a2a3a : 0x5a3a20);
  g.strokeStyle = 'rgba(0,0,0,0.3)';
  g.lineWidth = 0.8;
  for (let y = 22; y < 60; y += 6) {
    g.beginPath();
    g.moveTo(30.5, y);
    g.lineTo(34, y + 3);
    g.stroke();
  }
  // 머리: 단계별 받침
  if (t <= 2) {
    // 뿌리처럼 감싼 나무
    for (const s of [-1, 1]) limb(g, [32, 18, 32 + s * 7, 12, 32 + s * 5, 4], 2.2, 0x5a3a20);
  } else {
    for (const s of [-1, 1]) limb(g, [32, 18, 32 + s * 9, 12, 32 + s * 6, 2], 2, t === 5 ? 0x2a1a14 : GOLD);
  }
  // 빛나는 결정
  g.save();
  g.shadowColor = gem;
  g.shadowBlur = 12;
  g.fillStyle = gem;
  g.beginPath();
  g.moveTo(32, 2);
  g.lineTo(36 + t * 0.4, 10);
  g.lineTo(32, 18);
  g.lineTo(28 - t * 0.4, 10);
  g.closePath();
  g.fill();
  g.restore();
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.beginPath();
  g.moveTo(31, 5);
  g.lineTo(33, 9);
  g.lineTo(31, 11);
  g.fill();
}

/** 무기 그리기. 처리했으면 true */
export function drawWeaponArt(g: Ctx, kind: string, t: number, look: number): boolean {
  switch (kind) {
    case 'axe': axe(g, t, look); return true;
    case 'greataxe': greataxe(g, t, look); return true;
    case 'sword': sword(g, t, look); return true;
    case 'mace': mace(g, t, look); return true;
    case 'maul': maul(g, t, look); return true;
    case 'bow': bow(g, t); return true;
    case 'staff': staff(g, t); return true;
    default: return false;
  }
}
