// 준보스·보스 전용 그림 (유저 피드백: 보스가 일반 몹을 키운 것뿐이라 특색이 없다).
// Canvas 2D로 그라데이션 명암·윤곽선·빛나는 눈을 넣어 그린다. 게임 시작 때 한 번만 그리므로 실행 중 부담은 없다.
// 발 위치 = 그림 아래쪽 가운데 (몹 origin 0.5, 0.95)

import Phaser from 'phaser';
import { BLENDER_PREFIX } from '../data/art';

export type Ctx = CanvasRenderingContext2D;

export function canvasTex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: Ctx, w: number, h: number) => void): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const c = tex.getContext();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  // Blender로 찍은 같은 키의 그림이 있으면 그걸 쓴다 (data/art.ts BLENDER_PROPS)
  const bl = scene.textures.exists(BLENDER_PREFIX + key) ? (scene.textures.get(BLENDER_PREFIX + key).getSourceImage() as CanvasImageSource) : null;
  if (bl) c.drawImage(bl, 0, 0, w, h);
  else draw(c, w, h);
  tex.refresh();
}

/** 색 밝기 조절 (amt: -1 ~ 1) */
export function shade(hex: number, amt: number): string {
  let r = (hex >> 16) & 255;
  let g = (hex >> 8) & 255;
  let b = hex & 255;
  const t = amt < 0 ? 0 : 255;
  const k = Math.abs(amt);
  r = Math.round(r + (t - r) * k);
  g = Math.round(g + (t - g) * k);
  b = Math.round(b + (t - b) * k);
  return `rgb(${r},${g},${b})`;
}

export const OUTLINE = 'rgba(8,4,4,0.9)';

/** 왼쪽 위에서 빛이 드는 명암으로 채우고 어두운 윤곽선 */
export function fillShaded(c: Ctx, p: Path2D, color: number, box: [number, number, number, number], outline = 2): void {
  const [x, y, w, h] = box;
  const gr = c.createRadialGradient(x + w * 0.3, y + h * 0.25, Math.max(w, h) * 0.05, x + w * 0.45, y + h * 0.5, Math.max(w, h) * 0.75);
  gr.addColorStop(0, shade(color, 0.28));
  gr.addColorStop(0.45, shade(color, 0));
  gr.addColorStop(1, shade(color, -0.65));
  c.fillStyle = gr;
  c.fill(p);
  if (outline > 0) {
    c.strokeStyle = OUTLINE;
    c.lineWidth = outline;
    c.stroke(p);
  }
}

/** 빛나는 점 (눈, 보석, 불씨) */
export function glow(c: Ctx, x: number, y: number, r: number, color: string, blur = 10): void {
  c.save();
  c.shadowColor = color;
  c.shadowBlur = blur;
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.75)';
  c.beginPath();
  c.arc(x - r * 0.25, y - r * 0.25, r * 0.4, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

export function path(build: (p: Path2D) => void): Path2D {
  const p = new Path2D();
  build(p);
  return p;
}

export function ellipseP(cx: number, cy: number, rx: number, ry: number, rot = 0): Path2D {
  return path((p) => p.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2));
}

export function poly(pts: number[]): Path2D {
  return path((p) => {
    p.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]);
    p.closePath();
  });
}

/** 굵은 선 (팔다리·무기 자루) */
export function limb(c: Ctx, pts: number[], width: number, color: number): void {
  c.save();
  c.strokeStyle = OUTLINE;
  c.lineWidth = width + 3;
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.stroke();
  c.strokeStyle = shade(color, 0);
  c.lineWidth = width;
  c.stroke();
  c.strokeStyle = shade(color, 0.25);
  c.lineWidth = Math.max(1, width * 0.3);
  c.stroke();
  c.restore();
}

/** 너덜너덜한 천 아래단 */
export function tatteredRobe(cx: number, top: number, bottom: number, halfTop: number, halfBottom: number, teeth = 7): Path2D {
  return path((p) => {
    p.moveTo(cx - halfTop, top);
    p.lineTo(cx + halfTop, top);
    p.lineTo(cx + halfBottom, bottom - 6);
    const step = (halfBottom * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const x0 = cx + halfBottom - step * i;
      p.lineTo(x0 - step * 0.5, bottom - (i % 2 ? 2 : 12));
      p.lineTo(x0 - step, bottom - 6);
    }
    p.closePath();
  });
}

// ─────────────────────────────── 1장 타락한 숲 ───────────────────────────────

function butcher(scene: Phaser.Scene) {
  canvasTex(scene, 'boss_butcher', 130, 150, (c) => {
    // 다리
    fillShaded(c, poly([42, 110, 58, 110, 56, 142, 40, 142]), 0x4a3028, [40, 110, 18, 32]);
    fillShaded(c, poly([72, 110, 88, 110, 90, 142, 74, 142]), 0x4a3028, [72, 110, 18, 32]);
    // 거대한 몸통 (배)
    fillShaded(c, ellipseP(65, 82, 40, 38), 0x9a6a58, [25, 44, 80, 76]);
    // 피 묻은 앞치마
    const apron = path((p) => {
      p.moveTo(40, 66);
      p.lineTo(90, 66);
      p.quadraticCurveTo(96, 100, 86, 124);
      p.lineTo(44, 124);
      p.quadraticCurveTo(34, 100, 40, 66);
    });
    fillShaded(c, apron, 0x6a5a48, [36, 66, 60, 58]);
    c.fillStyle = 'rgba(120,10,10,0.85)';
    for (const [x, y, r] of [[52, 88, 9], [74, 100, 11], [60, 112, 7], [80, 80, 6]]) {
      c.beginPath();
      c.ellipse(x, y, r, r * 0.8, 0.4, 0, Math.PI * 2);
      c.fill();
    }
    // 팔
    limb(c, [28, 64, 18, 96, 22, 112], 14, 0x9a6a58);
    limb(c, [102, 64, 114, 86, 110, 98], 14, 0x9a6a58);
    // 식칼
    fillShaded(c, poly([104, 44, 126, 40, 128, 84, 110, 92]), 0x8a8a92, [104, 40, 24, 52]);
    c.fillStyle = 'rgba(130,10,10,0.8)';
    c.fillRect(110, 70, 16, 14);
    limb(c, [110, 92, 108, 104], 6, 0x3a2418);
    // 자루 가면 머리
    fillShaded(c, ellipseP(65, 38, 20, 22), 0x7a6a50, [45, 16, 40, 44]);
    c.strokeStyle = 'rgba(30,20,10,0.8)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(52, 48);
    c.lineTo(78, 48);
    for (let x = 54; x < 78; x += 4) {
      c.moveTo(x, 45);
      c.lineTo(x + 1, 51);
    }
    c.stroke();
    glow(c, 57, 36, 3, '#ff3020', 8);
    glow(c, 73, 36, 3, '#ff3020', 8);
  });
}

function wolfLord(scene: Phaser.Scene) {
  canvasTex(scene, 'boss_wolfLord', 170, 120, (c) => {
    const fur = 0x34343e;
    // 뒷다리·앞다리
    limb(c, [40, 76, 30, 96, 34, 112], 12, 0x2a2a32);
    limb(c, [56, 80, 52, 112], 11, 0x2a2a32);
    limb(c, [116, 78, 122, 112], 11, 0x2a2a32);
    limb(c, [132, 74, 140, 94, 136, 112], 12, 0x2a2a32);
    // 몸통 (구부정)
    const body = path((p) => {
      p.moveTo(20, 66);
      p.quadraticCurveTo(40, 30, 90, 36);
      p.quadraticCurveTo(130, 30, 146, 54);
      p.quadraticCurveTo(150, 82, 120, 86);
      p.lineTo(46, 86);
      p.quadraticCurveTo(18, 84, 20, 66);
    });
    fillShaded(c, body, fur, [18, 30, 132, 58]);
    // 곤두선 등털
    c.fillStyle = shade(fur, -0.45);
    for (let i = 0; i < 9; i++) {
      const x = 40 + i * 10;
      const y = 40 - Math.sin(i / 2) * 3;
      c.beginPath();
      c.moveTo(x - 5, y + 6);
      c.lineTo(x, y - 12 - (i % 3) * 3);
      c.lineTo(x + 5, y + 6);
      c.fill();
    }
    // 꼬리
    limb(c, [22, 66, 6, 50, 4, 30], 9, fur);
    // 머리
    const head = path((p) => {
      p.moveTo(132, 40);
      p.lineTo(144, 18);
      p.lineTo(150, 36);
      p.lineTo(168, 54);
      p.lineTo(160, 64);
      p.lineTo(140, 66);
      p.closePath();
    });
    fillShaded(c, head, fur, [132, 18, 36, 48]);
    // 이빨·흉터
    c.fillStyle = '#e8dcc0';
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(146 + i * 4, 60);
      c.lineTo(148 + i * 4, 67);
      c.lineTo(150 + i * 4, 60);
      c.fill();
    }
    c.strokeStyle = 'rgba(160,60,60,0.8)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(70, 46);
    c.lineTo(88, 62);
    c.moveTo(78, 44);
    c.lineTo(94, 58);
    c.stroke();
    glow(c, 152, 44, 3.5, '#b8d0ff', 12);
  });
}

function witch(scene: Phaser.Scene) {
  canvasTex(scene, 'boss_witch', 110, 150, (c) => {
    // 구부정한 몸, 너덜한 망토
    fillShaded(c, tatteredRobe(52, 50, 146, 16, 34, 8), 0x2e3a26, [18, 50, 70, 96]);
    // 등 혹
    fillShaded(c, ellipseP(44, 56, 20, 16), 0x2e3a26, [24, 40, 40, 32]);
    // 두건과 긴 코
    const hood = path((p) => {
      p.moveTo(40, 58);
      p.quadraticCurveTo(36, 22, 60, 18);
      p.quadraticCurveTo(80, 22, 76, 56);
      p.closePath();
    });
    fillShaded(c, hood, 0x26301e, [36, 18, 44, 40]);
    c.fillStyle = '#0c0a08';
    c.beginPath();
    c.ellipse(62, 40, 10, 12, 0, 0, Math.PI * 2);
    c.fill();
    fillShaded(c, poly([66, 42, 80, 52, 66, 50]), 0x8a9a70, [66, 42, 14, 10], 1);
    glow(c, 59, 37, 2.2, '#9aff50', 9);
    glow(c, 67, 37, 2.2, '#9aff50', 9);
    // 앙상한 손과 지팡이
    limb(c, [70, 70, 88, 80], 5, 0x8a9a70);
    limb(c, [92, 30, 86, 146], 4, 0x3a2a1a);
    // 해골 등불
    fillShaded(c, ellipseP(93, 24, 8, 9), 0xd8cfb0, [85, 15, 16, 18], 1.5);
    glow(c, 90, 23, 2, '#90ff40', 10);
    glow(c, 96, 23, 2, '#90ff40', 10);
    c.save();
    c.globalAlpha = 0.35;
    glow(c, 93, 24, 14, 'rgba(120,255,80,0.4)', 24);
    c.restore();
  });
}

function forestHorror(scene: Phaser.Scene) {
  canvasTex(scene, 'boss_forestHorror', 200, 250, (c) => {
    const bark = 0x3a2a1e;
    // 뿌리 다리
    for (const [x0, x1] of [[70, 40], [86, 70], [114, 130], [130, 162]]) limb(c, [x0, 180, (x0 + x1) / 2, 214, x1, 240], 12, 0x2a1e14);
    // 뒤틀린 몸통
    const trunk = path((p) => {
      p.moveTo(64, 190);
      p.bezierCurveTo(50, 140, 70, 110, 62, 70);
      p.bezierCurveTo(80, 50, 120, 50, 138, 70);
      p.bezierCurveTo(130, 110, 150, 140, 136, 190);
      p.closePath();
    });
    fillShaded(c, trunk, bark, [50, 50, 100, 140], 3);
    // 나무껍질 결
    c.strokeStyle = 'rgba(15,8,4,0.7)';
    c.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      c.beginPath();
      c.moveTo(72 + i * 9, 80 + (i % 2) * 10);
      c.bezierCurveTo(68 + i * 9, 120, 78 + i * 9, 150, 70 + i * 10, 186);
      c.stroke();
    }
    // 가지 팔과 갈고리 손
    limb(c, [66, 96, 30, 80, 10, 44, 18, 20], 13, bark);
    limb(c, [10, 44, 2, 30], 5, bark);
    limb(c, [134, 96, 172, 84, 190, 50, 180, 24], 13, bark);
    limb(c, [190, 50, 198, 36], 5, bark);
    // 머리 가지와 썩은 잎
    limb(c, [84, 60, 70, 24, 58, 6], 7, bark);
    limb(c, [116, 60, 132, 22, 146, 4], 7, bark);
    c.fillStyle = 'rgba(40,58,30,0.95)';
    for (const [x, y, r] of [[56, 14, 16], [148, 12, 18], [100, 40, 22], [76, 40, 14], [126, 42, 14], [22, 26, 12], [182, 30, 12]]) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
    // 벌어진 아가리
    const maw = path((p) => {
      p.moveTo(76, 118);
      p.quadraticCurveTo(100, 100, 124, 118);
      p.quadraticCurveTo(100, 160, 76, 118);
    });
    c.fillStyle = '#100604';
    c.fill(maw);
    c.fillStyle = '#d8cfb4';
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.moveTo(80 + i * 7, 116);
      c.lineTo(83 + i * 7, 128);
      c.lineTo(86 + i * 7, 116);
      c.fill();
    }
    c.save();
    c.globalAlpha = 0.5;
    glow(c, 100, 132, 6, 'rgba(140,255,60,0.6)', 20);
    c.restore();
    glow(c, 84, 96, 5, '#a0ff40', 14);
    glow(c, 116, 96, 5, '#a0ff40', 14);
  });
}

// ─────────────────────────────── 2장 썩은 늪 ───────────────────────────────

function giantToad(scene: Phaser.Scene) {
  canvasTex(scene, 'boss_giantToad', 170, 130, (c) => {
    const skin = 0x4a5a30;
    limb(c, [36, 96, 18, 118, 30, 122], 12, 0x3a4a26);
    limb(c, [134, 96, 152, 118, 140, 122], 12, 0x3a4a26);
    fillShaded(c, ellipseP(85, 82, 68, 40), skin, [17, 42, 136, 80], 3);
    // 배
    fillShaded(c, ellipseP(85, 98, 46, 20), 0x8a8a5a, [39, 78, 92, 40], 0);
    // 사마귀
    for (let i = 0; i < 16; i++) {
      const x = 30 + ((i * 37) % 110);
      const y = 52 + ((i * 23) % 34);
      fillShaded(c, ellipseP(x, y, 5, 4), 0x6a6a38, [x - 5, y - 4, 10, 8], 1);
    }
    // 눈 (튀어나옴)
    fillShaded(c, ellipseP(58, 46, 14, 12), skin, [44, 34, 28, 24]);
    fillShaded(c, ellipseP(112, 46, 14, 12), skin, [98, 34, 28, 24]);
    glow(c, 58, 45, 6, '#e8d040', 10);
    glow(c, 112, 45, 6, '#e8d040', 10);
    c.fillStyle = '#100a04';
    c.fillRect(56, 40, 4, 10);
    c.fillRect(110, 40, 4, 10);
    // 입과 침
    c.strokeStyle = '#140c06';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(40, 74);
    c.quadraticCurveTo(85, 92, 130, 74);
    c.stroke();
    c.fillStyle = 'rgba(160,220,90,0.7)';
    c.beginPath();
    c.ellipse(70, 88, 3, 8, 0, 0, Math.PI * 2);
    c.ellipse(100, 90, 3, 10, 0, 0, Math.PI * 2);
    c.fill();
  });
}

function plagueLord(scene: Phaser.Scene) {
  canvasTex(scene, 'boss_plagueLord', 130, 160, (c) => {
    const armor = 0x4a5040;
    fillShaded(c, poly([46, 112, 60, 112, 58, 152, 44, 152]), 0x2e3228, [44, 112, 16, 40]);
    fillShaded(c, poly([70, 112, 84, 112, 86, 152, 72, 152]), 0x2e3228, [70, 112, 16, 40]);
    // 부식된 갑옷 몸통 (부풀어 오름)
    fillShaded(c, ellipseP(65, 86, 36, 34), armor, [29, 52, 72, 68], 3);
    c.fillStyle = 'rgba(120,150,60,0.55)';
    for (const [x, y, r] of [[50, 80, 6], [80, 96, 8], [66, 70, 4], [56, 104, 5]]) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
    // 망토
    fillShaded(c, tatteredRobe(65, 56, 140, 30, 42, 9), 0x1e2018, [23, 56, 84, 84], 2);
    fillShaded(c, ellipseP(65, 86, 30, 28), armor, [35, 58, 60, 56], 2);
    // 팔과 향로
    limb(c, [36, 70, 22, 100], 11, armor);
    limb(c, [94, 70, 108, 92], 11, armor);
    c.strokeStyle = '#3a3a30';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(108, 92);
    c.lineTo(112, 120);
    c.stroke();
    fillShaded(c, ellipseP(112, 126, 9, 8), 0x7a6a40, [103, 118, 18, 16], 1.5);
    c.save();
    c.globalAlpha = 0.45;
    c.fillStyle = 'rgba(140,220,70,1)';
    for (const [x, y, r] of [[116, 108, 8], [122, 94, 10], [114, 80, 7]]) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
    // 부리 가면 투구
    fillShaded(c, ellipseP(65, 40, 18, 20), 0x3a3a32, [47, 20, 36, 40], 2);
    fillShaded(c, poly([66, 42, 96, 58, 66, 54]), 0x8a7a5a, [66, 42, 30, 16], 1.5);
    glow(c, 60, 36, 4, '#b0ff50', 10);
    glow(c, 72, 36, 4, '#b0ff50', 10);
    // 투구 장식 (가시)
    c.fillStyle = '#26281e';
    c.beginPath();
    c.moveTo(56, 24);
    c.lineTo(65, 4);
    c.lineTo(74, 24);
    c.fill();
  });
}

function swampQueen(scene: Phaser.Scene) {
  canvasTex(scene, 'boss_swampQueen', 130, 170, (c) => {
    // 진흙 웅덩이에서 솟은 하반신 + 촉수
    fillShaded(c, ellipseP(65, 154, 50, 12), 0x2a2a1a, [15, 142, 100, 24], 2);
    for (const [x0, x1, y1] of [[40, 8, 120], [52, 20, 104], [80, 116, 110], [90, 124, 128]]) limb(c, [x0, 150, (x0 + x1) / 2, 140, x1, y1], 7, 0x3a4a30);
    fillShaded(c, tatteredRobe(65, 70, 156, 18, 32, 8), 0x2a3e30, [33, 70, 64, 86], 2);
    // 몸
    fillShaded(c, ellipseP(65, 76, 18, 22), 0x6a8a6a, [47, 54, 36, 44], 2);
    // 긴 해초 머리카락
    c.strokeStyle = 'rgba(30,50,26,0.95)';
    c.lineWidth = 4;
    for (let i = 0; i < 7; i++) {
      c.beginPath();
      c.moveTo(52 + i * 4, 34);
      c.bezierCurveTo(44 + i * 5, 60, 58 + i * 3, 80, 48 + i * 5, 104);
      c.stroke();
    }
    // 얼굴
    fillShaded(c, ellipseP(65, 40, 13, 16), 0x7a9a7a, [52, 24, 26, 32], 2);
    glow(c, 60, 39, 2.5, '#60ffd0', 10);
    glow(c, 70, 39, 2.5, '#60ffd0', 10);
    // 갈대 왕관
    c.fillStyle = '#4a5a2a';
    for (let i = 0; i < 7; i++) {
      c.beginPath();
      c.moveTo(51 + i * 4.5, 28);
      c.lineTo(53 + i * 4.5, 8 + (i % 2) * 8);
      c.lineTo(55 + i * 4.5, 28);
      c.fill();
    }
    // 팔
    limb(c, [50, 66, 30, 84, 22, 76], 5, 0x6a8a6a);
    limb(c, [80, 66, 100, 82, 108, 74], 5, 0x6a8a6a);
    glow(c, 106, 70, 5, 'rgba(120,255,200,0.9)', 16);
  });
}

function rotMother(scene: Phaser.Scene) {
  canvasTex(scene, 'boss_rotMother', 210, 230, (c) => {
    // 곤충 다리 6개
    for (const [x0, y0, x1, y1, x2] of [[70, 150, 30, 120, 14], [74, 166, 26, 170, 16], [80, 180, 44, 214, 36], [140, 150, 180, 120, 196], [136, 166, 184, 170, 194], [130, 180, 166, 214, 174]]) limb(c, [x0, y0, x1, y1, x2, 222], 6, 0x2a2a1a);
    // 거대한 알 주머니 배
    fillShaded(c, ellipseP(105, 160, 70, 52), 0x8a8a50, [35, 108, 140, 104], 3);
    // 알들이 비치는 반투명 혹
    for (let i = 0; i < 9; i++) {
      const x = 62 + ((i * 41) % 90);
      const y = 140 + ((i * 29) % 46);
      c.fillStyle = 'rgba(220,230,150,0.55)';
      c.beginPath();
      c.ellipse(x, y, 10, 8, 0.3, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(80,90,30,0.6)';
      c.beginPath();
      c.arc(x + 2, y + 1, 3, 0, Math.PI * 2);
      c.fill();
    }
    // 상체 (곤충 여왕)
    fillShaded(c, ellipseP(105, 96, 30, 34), 0x4a5a30, [75, 62, 60, 68], 3);
    // 앞발 낫
    limb(c, [82, 84, 50, 60, 40, 30], 7, 0x3a4a26);
    limb(c, [128, 84, 160, 60, 170, 30], 7, 0x3a4a26);
    fillShaded(c, poly([40, 30, 26, 46, 44, 40]), 0xb0a880, [26, 30, 18, 16], 1);
    fillShaded(c, poly([170, 30, 184, 46, 166, 40]), 0xb0a880, [166, 30, 18, 16], 1);
    // 머리와 여러 개의 눈
    fillShaded(c, ellipseP(105, 54, 22, 20), 0x3a4a26, [83, 34, 44, 40], 2);
    for (const [x, y, r] of [[96, 50, 4], [114, 50, 4], [105, 44, 3], [90, 58, 2.5], [120, 58, 2.5]]) glow(c, x, y, r, '#d0ff40', 10);
    // 턱
    fillShaded(c, poly([96, 68, 92, 80, 102, 72]), 0xb0a880, [92, 68, 10, 12], 1);
    fillShaded(c, poly([114, 68, 118, 80, 108, 72]), 0xb0a880, [108, 68, 10, 12], 1);
  });
}

// ─────────────────────────────── 3장 저주받은 사막 ───────────────────────────────

function mummyKing(scene: Phaser.Scene) {
  canvasTex(scene, 'boss_mummyKing', 120, 160, (c) => {
    const wrap = 0xb0a078;
    fillShaded(c, poly([44, 110, 56, 110, 54, 152, 42, 152]), wrap, [42, 110, 14, 42]);
    fillShaded(c, poly([64, 110, 76, 110, 78, 152, 66, 152]), wrap, [64, 110, 14, 42]);
    fillShaded(c, poly([38, 56, 82, 56, 86, 116, 34, 116]), wrap, [34, 56, 52, 60], 2.5);
    // 붕대 줄
    c.strokeStyle = 'rgba(60,45,25,0.6)';
    c.lineWidth = 1.5;
    for (let y = 62; y < 150; y += 7) {
      c.beginPath();
      c.moveTo(36, y);
      c.lineTo(84, y + 4);
      c.stroke();
    }
    // 황금 목걸이
    fillShaded(c, path((p) => { p.moveTo(40, 58); p.quadraticCurveTo(60, 82, 80, 58); p.lineTo(74, 56); p.quadraticCurveTo(60, 70, 46, 56); p.closePath(); }), 0xd0a030, [40, 56, 40, 20], 1.5);
    // 팔과 홀
    limb(c, [38, 64, 24, 96], 9, wrap);
    limb(c, [82, 64, 96, 84], 9, wrap);
    limb(c, [98, 20, 96, 120], 4, 0xd0a030);
    fillShaded(c, ellipseP(98, 18, 7, 7), 0x3060c0, [91, 11, 14, 14], 1.5);
    glow(c, 98, 18, 3, '#60a0ff', 10);
    // 네메스 두건
    fillShaded(c, poly([42, 36, 78, 36, 86, 70, 72, 60, 48, 60, 34, 70]), 0x2a4a8a, [34, 36, 52, 34], 2);
    c.strokeStyle = 'rgba(220,180,60,0.9)';
    c.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(38 + i * 2, 44 + i * 6);
      c.lineTo(44 + i * 2, 44 + i * 6);
      c.moveTo(82 - i * 2, 44 + i * 6);
      c.lineTo(76 - i * 2, 44 + i * 6);
      c.stroke();
    }
    // 황금 가면
    fillShaded(c, ellipseP(60, 36, 15, 18), 0xd8a830, [45, 18, 30, 36], 2);
    c.fillStyle = '#100804';
    c.fillRect(51, 32, 7, 4);
    c.fillRect(62, 32, 7, 4);
    glow(c, 55, 34, 2, '#ff9030', 8);
    glow(c, 65, 34, 2, '#ff9030', 8);
    // 코브라 장식
    fillShaded(c, ellipseP(60, 18, 4, 6), 0xd8a830, [56, 12, 8, 12], 1);
  });
}

function giantScarab(scene: Phaser.Scene) {
  canvasTex(scene, 'boss_giantScarab', 170, 110, (c) => {
    for (const [x0, x1] of [[50, 22], [72, 60], [100, 112], [120, 150]]) limb(c, [x0, 78, (x0 + x1) / 2, 86, x1, 102], 5, 0x1a1a14);
    // 금빛 등껍질
    fillShaded(c, ellipseP(85, 62, 62, 34), 0x6a5020, [23, 28, 124, 68], 3);
    c.strokeStyle = 'rgba(10,6,2,0.85)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(85, 30);
    c.lineTo(85, 96);
    c.stroke();
    // 상형문자 무늬 (빛나는 홈)
    c.save();
    c.shadowColor = '#ffb030';
    c.shadowBlur = 8;
    c.strokeStyle = 'rgba(255,190,70,0.85)';
    c.lineWidth = 2;
    for (const [x, y] of [[56, 52], [56, 70], [114, 52], [114, 70]]) {
      c.beginPath();
      c.arc(x, y, 6, 0, Math.PI * 2);
      c.moveTo(x - 9, y);
      c.lineTo(x + 9, y);
      c.stroke();
    }
    c.restore();
    // 머리와 뿔
    fillShaded(c, ellipseP(150, 64, 16, 14), 0x2a2010, [134, 50, 32, 28], 2);
    fillShaded(c, poly([152, 54, 168, 20, 160, 56]), 0x3a2a14, [152, 20, 16, 36], 1.5);
    glow(c, 156, 64, 3, '#ffa020', 10);
  });
}

function sandWitch(scene: Phaser.Scene) {
  canvasTex(scene, 'boss_sandWitch', 120, 170, (c) => {
    fillShaded(c, tatteredRobe(60, 64, 164, 16, 38, 9), 0x3a2410, [22, 64, 76, 100], 2);
    // 금 장식 띠
    c.fillStyle = '#c89a30';
    c.fillRect(42, 96, 36, 5);
    // 상체
    fillShaded(c, ellipseP(60, 74, 16, 18), 0x2a1a0e, [44, 56, 32, 36], 2);
    // 자칼 머리
    const head = path((p) => {
      p.moveTo(48, 50);
      p.lineTo(46, 16);
      p.lineTo(56, 32);
      p.lineTo(64, 32);
      p.lineTo(74, 16);
      p.lineTo(72, 50);
      p.lineTo(80, 58);
      p.lineTo(62, 60);
      p.closePath();
    });
    fillShaded(c, head, 0x1a1410, [46, 16, 34, 44], 2);
    glow(c, 55, 42, 2.5, '#ffb040', 9);
    glow(c, 66, 42, 2.5, '#ffb040', 9);
    c.strokeStyle = '#c89a30';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(46, 52);
    c.lineTo(74, 52);
    c.stroke();
    // 팔과 태양 원반 지팡이
    limb(c, [46, 66, 30, 86], 5, 0x2a1a0e);
    limb(c, [74, 66, 94, 76], 5, 0x2a1a0e);
    limb(c, [96, 30, 94, 160], 4, 0x8a6a30);
    c.save();
    c.shadowColor = '#ff8020';
    c.shadowBlur = 18;
    fillShaded(c, ellipseP(96, 22, 11, 11), 0xd06010, [85, 11, 22, 22], 1.5);
    c.restore();
    glow(c, 96, 22, 4, '#ffd060', 12);
  });
}

function tombLord(scene: Phaser.Scene) {
  canvasTex(scene, 'boss_tombLord', 180, 240, (c) => {
    // 떠다니는 망토 (발 없음)
    fillShaded(c, tatteredRobe(90, 90, 230, 30, 62, 11), 0x2a1810, [28, 90, 124, 140], 3);
    c.fillStyle = 'rgba(200,150,50,0.85)';
    for (let i = 0; i < 5; i++) c.fillRect(50 + i * 18, 130 + (i % 2) * 6, 10, 3);
    // 해골 갈비뼈 몸통
    fillShaded(c, ellipseP(90, 100, 30, 34), 0xc8b890, [60, 66, 60, 68], 2.5);
    c.strokeStyle = 'rgba(30,20,10,0.8)';
    c.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(66, 88 + i * 10);
      c.quadraticCurveTo(90, 96 + i * 10, 114, 88 + i * 10);
      c.stroke();
    }
    // 네 개의 팔 (위 두 개는 불꽃을 듦)
    limb(c, [66, 82, 30, 70, 18, 40], 8, 0xc8b890);
    limb(c, [114, 82, 150, 70, 162, 40], 8, 0xc8b890);
    limb(c, [68, 104, 40, 130, 34, 150], 7, 0xb8a880);
    limb(c, [112, 104, 140, 130, 146, 150], 7, 0xb8a880);
    for (const [x, y] of [[18, 32], [162, 32]]) {
      c.save();
      c.shadowColor = '#ff7010';
      c.shadowBlur = 20;
      c.fillStyle = 'rgba(255,120,20,0.9)';
      c.beginPath();
      c.moveTo(x - 9, y + 8);
      c.quadraticCurveTo(x - 6, y - 14, x, y - 22);
      c.quadraticCurveTo(x + 6, y - 14, x + 9, y + 8);
      c.fill();
      c.restore();
      glow(c, x, y, 4, '#ffe080', 10);
    }
    // 앙크 (공중에 뜬)
    c.save();
    c.shadowColor = '#ffc040';
    c.shadowBlur = 14;
    c.strokeStyle = '#e0b040';
    c.lineWidth = 4;
    c.beginPath();
    c.ellipse(90, 156, 7, 9, 0, 0, Math.PI * 2);
    c.moveTo(90, 165);
    c.lineTo(90, 190);
    c.moveTo(78, 172);
    c.lineTo(102, 172);
    c.stroke();
    c.restore();
    // 네메스 + 해골 얼굴
    fillShaded(c, poly([64, 40, 116, 40, 128, 86, 108, 72, 72, 72, 52, 86]), 0x1a3060, [52, 40, 76, 46], 2.5);
    c.strokeStyle = 'rgba(220,180,60,0.95)';
    c.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(58 + i * 3, 52 + i * 8);
      c.lineTo(68 + i * 3, 52 + i * 8);
      c.moveTo(122 - i * 3, 52 + i * 8);
      c.lineTo(112 - i * 3, 52 + i * 8);
      c.stroke();
    }
    fillShaded(c, ellipseP(90, 50, 18, 22), 0xd8c8a0, [72, 28, 36, 44], 2);
    c.fillStyle = '#0c0604';
    c.beginPath();
    c.ellipse(83, 48, 5, 6, 0, 0, Math.PI * 2);
    c.ellipse(97, 48, 5, 6, 0, 0, Math.PI * 2);
    c.fill();
    glow(c, 83, 48, 2.5, '#ff8020', 12);
    glow(c, 97, 48, 2.5, '#ff8020', 12);
    // 황금 관
    fillShaded(c, poly([72, 30, 90, 4, 108, 30]), 0xd8a830, [72, 4, 36, 26], 2);
    glow(c, 90, 20, 3, '#ff4030', 10);
  });
}

// ─────────────────────────────── 4장 얼어붙은 봉우리 ───────────────────────────────

function yetiKing(scene: Phaser.Scene) {
  canvasTex(scene, 'boss_yetiKing', 160, 180, (c) => {
    const fur = 0xb8c0cc;
    fillShaded(c, ellipseP(58, 156, 16, 18), fur, [42, 138, 32, 36], 2);
    fillShaded(c, ellipseP(102, 156, 16, 18), fur, [86, 138, 32, 36], 2);
    // 거대한 털 몸통
    const body = path((p) => {
      p.moveTo(30, 150);
      p.bezierCurveTo(16, 90, 40, 46, 80, 44);
      p.bezierCurveTo(120, 46, 144, 90, 130, 150);
      p.closePath();
    });
    fillShaded(c, body, fur, [16, 44, 128, 106], 3);
    // 털 결
    c.strokeStyle = 'rgba(80,90,110,0.5)';
    c.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) {
      const x = 34 + ((i * 29) % 92);
      const y = 70 + ((i * 17) % 70);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - 3, y + 9);
      c.stroke();
    }
    // 긴 팔과 얼음 발톱
    limb(c, [36, 76, 14, 120, 18, 150], 16, fur);
    limb(c, [124, 76, 146, 120, 142, 150], 16, fur);
    c.fillStyle = '#c8f0ff';
    for (const x of [12, 18, 24, 136, 142, 148]) {
      c.beginPath();
      c.moveTo(x - 3, 152);
      c.lineTo(x, 166);
      c.lineTo(x + 3, 152);
      c.fill();
    }
    // 얼굴 (어두운 가죽)
    fillShaded(c, ellipseP(80, 62, 20, 18), 0x4a5060, [60, 44, 40, 36], 2);
    glow(c, 72, 58, 3, '#60d0ff', 10);
    glow(c, 88, 58, 3, '#60d0ff', 10);
    c.fillStyle = '#100c10';
    c.beginPath();
    c.ellipse(80, 72, 9, 5, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#e8e0d0';
    c.beginPath();
    c.moveTo(73, 70);
    c.lineTo(75, 78);
    c.lineTo(77, 70);
    c.moveTo(83, 70);
    c.lineTo(85, 78);
    c.lineTo(87, 70);
    c.fill();
    // 휘어진 뿔
    limb(c, [64, 48, 46, 34, 44, 14], 7, 0x6a6058);
    limb(c, [96, 48, 114, 34, 116, 14], 7, 0x6a6058);
    // 얼음 왕관
    c.save();
    c.shadowColor = '#80e0ff';
    c.shadowBlur = 10;
    for (let i = 0; i < 5; i++) fillShaded(c, poly([64 + i * 8, 46, 68 + i * 8, 26 - (i % 2) * 8, 72 + i * 8, 46]), 0x90d8ff, [64 + i * 8, 20, 8, 26], 1);
    c.restore();
  });
}

function frostWolf(scene: Phaser.Scene) {
  canvasTex(scene, 'boss_frostWolf', 170, 120, (c) => {
    const fur = 0x6a8aa8;
    limb(c, [42, 76, 32, 96, 36, 112], 11, 0x4a6a88);
    limb(c, [58, 80, 54, 112], 10, 0x4a6a88);
    limb(c, [116, 78, 122, 112], 10, 0x4a6a88);
    limb(c, [132, 74, 140, 94, 136, 112], 11, 0x4a6a88);
    const body = path((p) => {
      p.moveTo(22, 66);
      p.quadraticCurveTo(42, 34, 90, 40);
      p.quadraticCurveTo(130, 34, 146, 56);
      p.quadraticCurveTo(148, 82, 120, 86);
      p.lineTo(46, 86);
      p.quadraticCurveTo(20, 84, 22, 66);
    });
    fillShaded(c, body, fur, [20, 34, 128, 54], 2.5);
    // 등에 솟은 얼음 결정
    c.save();
    c.shadowColor = '#a0f0ff';
    c.shadowBlur = 12;
    for (let i = 0; i < 6; i++) fillShaded(c, poly([48 + i * 14, 44, 54 + i * 14, 14 + (i % 2) * 10, 60 + i * 14, 44]), 0xb0ecff, [48 + i * 14, 14, 12, 30], 1);
    c.restore();
    limb(c, [24, 66, 8, 54, 4, 36], 8, fur);
    const head = path((p) => {
      p.moveTo(132, 42);
      p.lineTo(144, 20);
      p.lineTo(150, 38);
      p.lineTo(168, 56);
      p.lineTo(160, 66);
      p.lineTo(140, 66);
      p.closePath();
    });
    fillShaded(c, head, fur, [132, 20, 36, 46], 2);
    glow(c, 152, 45, 3.5, '#a0f8ff', 14);
    // 차가운 입김
    c.save();
    c.globalAlpha = 0.4;
    c.fillStyle = '#d8f8ff';
    for (const [x, y, r] of [[168, 64, 6], [176, 60, 4]]) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  });
}

function frostQueen(scene: Phaser.Scene) {
  canvasTex(scene, 'boss_frostQueen', 130, 180, (c) => {
    // 얼음 드레스 (아래가 결정처럼 갈라짐)
    const dress = path((p) => {
      p.moveTo(52, 76);
      p.lineTo(78, 76);
      p.lineTo(110, 170);
      for (let i = 0; i < 8; i++) p.lineTo(110 - i * 10 - 5, i % 2 ? 160 : 174);
      p.lineTo(20, 170);
      p.closePath();
    });
    fillShaded(c, dress, 0x4a6a9a, [20, 76, 90, 98], 2.5);
    c.strokeStyle = 'rgba(200,240,255,0.5)';
    c.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.moveTo(60 + i * 3, 82);
      c.lineTo(36 + i * 16, 166);
      c.stroke();
    }
    // 상체
    fillShaded(c, ellipseP(65, 72, 14, 18), 0x8aaad0, [51, 54, 28, 36], 2);
    // 얼음 어깨 장식
    for (const s of [-1, 1]) fillShaded(c, poly([65 + s * 10, 62, 65 + s * 30, 48, 65 + s * 22, 70]), 0xb0e0ff, [s < 0 ? 35 : 75, 48, 20, 22], 1.5);
    // 팔 (냉기 구슬)
    limb(c, [54, 66, 34, 86, 26, 78], 4, 0x9ab8e0);
    limb(c, [76, 66, 96, 86, 104, 78], 4, 0x9ab8e0);
    glow(c, 104, 74, 6, 'rgba(160,230,255,0.95)', 18);
    // 창백한 얼굴, 흰 머리
    c.fillStyle = 'rgba(220,235,255,0.95)';
    c.beginPath();
    c.moveTo(50, 40);
    c.bezierCurveTo(40, 70, 48, 90, 44, 100);
    c.lineTo(86, 100);
    c.bezierCurveTo(82, 90, 90, 70, 80, 40);
    c.fill();
    fillShaded(c, ellipseP(65, 42, 12, 15), 0xc8d8f0, [53, 27, 24, 30], 2);
    glow(c, 60, 41, 2.3, '#40d8ff', 10);
    glow(c, 70, 41, 2.3, '#40d8ff', 10);
    // 뾰족한 얼음 왕관
    c.save();
    c.shadowColor = '#a0e8ff';
    c.shadowBlur = 12;
    for (let i = 0; i < 7; i++) fillShaded(c, poly([50 + i * 4.5, 30, 52 + i * 4.5, 4 + Math.abs(3 - i) * 5, 55 + i * 4.5, 30]), 0xc0f0ff, [50 + i * 4.5, 4, 5, 26], 1);
    c.restore();
  });
}

function iceHeart(scene: Phaser.Scene) {
  canvasTex(scene, 'boss_iceHeart', 200, 250, (c) => {
    const ice = 0x5a7aa0;
    // 얼음 거상: 각진 바위 조각들
    fillShaded(c, poly([58, 180, 84, 176, 88, 240, 56, 240]), ice, [56, 176, 32, 64], 2.5);
    fillShaded(c, poly([116, 176, 142, 180, 144, 240, 112, 240]), ice, [112, 176, 32, 64], 2.5);
    fillShaded(c, poly([50, 80, 150, 80, 160, 140, 140, 190, 60, 190, 40, 140]), ice, [40, 80, 120, 110], 3);
    // 어깨 결정
    fillShaded(c, poly([30, 96, 52, 60, 66, 92]), 0x8ab8e0, [30, 60, 36, 36], 2);
    fillShaded(c, poly([170, 96, 148, 60, 134, 92]), 0x8ab8e0, [134, 60, 36, 36], 2);
    // 팔 (얼음 덩어리 주먹)
    limb(c, [46, 100, 24, 150], 18, ice);
    limb(c, [154, 100, 176, 150], 18, ice);
    fillShaded(c, poly([10, 148, 38, 144, 42, 176, 14, 180]), 0x7aa0c8, [10, 144, 32, 36], 2.5);
    fillShaded(c, poly([162, 144, 190, 148, 186, 180, 158, 176]), 0x7aa0c8, [158, 144, 32, 36], 2.5);
    // 금 간 얼음 무늬
    c.strokeStyle = 'rgba(200,240,255,0.55)';
    c.lineWidth = 1.5;
    for (const [x0, y0, x1, y1] of [[60, 100, 80, 130], [140, 100, 124, 136], [70, 170, 92, 150], [130, 168, 110, 152]]) {
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
    }
    // 가슴의 빛나는 심장 결정
    c.save();
    c.shadowColor = '#40c0ff';
    c.shadowBlur = 30;
    fillShaded(c, poly([100, 104, 118, 130, 100, 160, 82, 130]), 0x60d0ff, [82, 104, 36, 56], 2);
    c.restore();
    glow(c, 100, 130, 8, '#c8f8ff', 22);
    // 머리 (작고 각진) + 결정 왕관
    fillShaded(c, poly([84, 50, 116, 50, 120, 80, 80, 80]), ice, [80, 50, 40, 30], 2.5);
    glow(c, 92, 66, 3.5, '#80e8ff', 12);
    glow(c, 108, 66, 3.5, '#80e8ff', 12);
    c.save();
    c.shadowColor = '#a0e8ff';
    c.shadowBlur = 10;
    for (let i = 0; i < 5; i++) fillShaded(c, poly([84 + i * 8, 52, 88 + i * 8, 18 + Math.abs(2 - i) * 9, 92 + i * 8, 52]), 0xb0e8ff, [84 + i * 8, 18, 8, 34], 1);
    c.restore();
  });
}

// ─────────────────────────────── 5장 지옥 ───────────────────────────────

/** 용암처럼 갈라진 틈 (빛남) */
export function lavaCracks(c: Ctx, lines: number[][]): void {
  c.save();
  c.shadowColor = '#ff6010';
  c.shadowBlur = 8;
  c.strokeStyle = 'rgba(255,120,30,0.9)';
  c.lineWidth = 1.8;
  for (const l of lines) {
    c.beginPath();
    c.moveTo(l[0], l[1]);
    for (let i = 2; i < l.length; i += 2) c.lineTo(l[i], l[i + 1]);
    c.stroke();
  }
  c.restore();
}

function gatekeeper(scene: Phaser.Scene) {
  canvasTex(scene, 'boss_gatekeeper', 170, 200, (c) => {
    const plate = 0x3a2a2a;
    fillShaded(c, poly([60, 138, 78, 138, 76, 192, 56, 192]), plate, [56, 138, 22, 54], 2.5);
    fillShaded(c, poly([92, 138, 110, 138, 114, 192, 94, 192]), plate, [92, 138, 22, 54], 2.5);
    // 가시 박힌 판금 몸통
    fillShaded(c, poly([50, 70, 120, 70, 128, 140, 42, 140]), plate, [42, 70, 86, 70], 3);
    lavaCracks(c, [[60, 80, 70, 100, 64, 120], [110, 84, 100, 104, 106, 128], [84, 76, 86, 96]]);
    // 어깨 가시
    for (const s of [-1, 1]) {
      fillShaded(c, ellipseP(85 + s * 40, 76, 20, 14), 0x2a1e1e, [85 + s * 40 - 20, 62, 40, 28], 2.5);
      fillShaded(c, poly([85 + s * 36, 66, 85 + s * 50, 34, 85 + s * 48, 68]), 0xa09080, [s < 0 ? 35 : 121, 34, 14, 34], 1.5);
    }
    // 탑 방패 (왼손)
    fillShaded(c, poly([14, 80, 52, 74, 54, 160, 20, 168]), 0x4a3030, [14, 74, 40, 94], 3);
    c.strokeStyle = 'rgba(150,120,90,0.8)';
    c.lineWidth = 2;
    c.strokeRect(22, 86, 26, 70);
    glow(c, 34, 116, 5, '#ff4010', 12);
    // 불타는 미늘창 (오른손)
    limb(c, [138, 30, 132, 190], 5, 0x2a2020);
    fillShaded(c, poly([138, 30, 160, 44, 140, 62]), 0x9a9aa8, [138, 30, 22, 32], 1.5);
    c.save();
    c.shadowColor = '#ff5010';
    c.shadowBlur = 20;
    c.fillStyle = 'rgba(255,110,20,0.85)';
    c.beginPath();
    c.moveTo(136, 34);
    c.quadraticCurveTo(144, 10, 140, -4);
    c.quadraticCurveTo(156, 14, 158, 40);
    c.fill();
    c.restore();
    limb(c, [120, 84, 134, 110], 11, plate);
    // 뿔 달린 투구
    fillShaded(c, ellipseP(85, 50, 20, 22), 0x2a1e1e, [65, 28, 40, 44], 2.5);
    limb(c, [70, 40, 50, 22, 46, 2], 8, 0xb0a090);
    limb(c, [100, 40, 120, 22, 124, 2], 8, 0xb0a090);
    c.fillStyle = '#0a0404';
    c.fillRect(72, 48, 26, 6);
    glow(c, 78, 51, 3, '#ff3010', 12);
    glow(c, 92, 51, 3, '#ff3010', 12);
  });
}

function fireLord(scene: Phaser.Scene) {
  canvasTex(scene, 'boss_fireLord', 150, 180, (c) => {
    // 불꽃 몸 (아래로 갈수록 불길)
    const flame = (cx: number, base: number, top: number, half: number, color: string, blur: number) => {
      c.save();
      c.shadowColor = color;
      c.shadowBlur = blur;
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(cx - half, base);
      c.bezierCurveTo(cx - half * 1.2, top + (base - top) * 0.4, cx - half * 0.2, top + 20, cx, top);
      c.bezierCurveTo(cx + half * 0.2, top + 20, cx + half * 1.2, top + (base - top) * 0.4, cx + half, base);
      c.closePath();
      c.fill();
      c.restore();
    };
    flame(75, 176, 60, 40, 'rgba(200,40,10,0.85)', 24);
    flame(52, 176, 100, 16, 'rgba(255,90,20,0.8)', 14);
    flame(98, 176, 96, 16, 'rgba(255,90,20,0.8)', 14);
    // 용암 바위 몸통
    fillShaded(c, ellipseP(75, 96, 30, 36), 0x2a1410, [45, 60, 60, 72], 3);
    lavaCracks(c, [[58, 76, 66, 96, 60, 118], [92, 74, 84, 100, 90, 124], [70, 66, 76, 88, 72, 110]]);
    // 팔 (불타는 주먹)
    limb(c, [48, 80, 22, 100, 14, 84], 10, 0x2a1410);
    limb(c, [102, 80, 128, 100, 136, 84], 10, 0x2a1410);
    flame(14, 88, 56, 10, 'rgba(255,140,30,0.9)', 16);
    flame(136, 88, 56, 10, 'rgba(255,140,30,0.9)', 16);
    // 머리: 뿔 + 불타는 왕관
    fillShaded(c, ellipseP(75, 48, 18, 18), 0x2a1410, [57, 30, 36, 36], 2.5);
    limb(c, [62, 40, 48, 22, 50, 6], 6, 0x1a0c08);
    limb(c, [88, 40, 102, 22, 100, 6], 6, 0x1a0c08);
    flame(75, 34, 4, 14, 'rgba(255,170,40,0.9)', 18);
    glow(c, 68, 48, 3.5, '#ffe060', 12);
    glow(c, 82, 48, 3.5, '#ffe060', 12);
  });
}

function demonWitch(scene: Phaser.Scene) {
  canvasTex(scene, 'boss_demonWitch', 150, 170, (c) => {
    // 박쥐 날개
    for (const s of [-1, 1]) {
      const wing = path((p) => {
        p.moveTo(75 + s * 8, 66);
        p.lineTo(75 + s * 66, 26);
        p.lineTo(75 + s * 60, 60);
        p.lineTo(75 + s * 70, 84);
        p.lineTo(75 + s * 50, 84);
        p.lineTo(75 + s * 52, 104);
        p.lineTo(75 + s * 30, 92);
        p.closePath();
      });
      fillShaded(c, wing, 0x3a1218, [s < 0 ? 5 : 75, 26, 70, 78], 2);
    }
    fillShaded(c, tatteredRobe(75, 72, 164, 14, 34, 8), 0x2a0a10, [41, 72, 68, 92], 2);
    fillShaded(c, ellipseP(75, 74, 14, 16), 0x8a4a4a, [61, 58, 28, 32], 2);
    // 팔과 어둠의 불꽃
    limb(c, [64, 70, 44, 90, 36, 82], 4, 0x8a4a4a);
    limb(c, [86, 70, 106, 90, 114, 82], 4, 0x8a4a4a);
    glow(c, 36, 78, 6, 'rgba(200,40,255,0.9)', 18);
    glow(c, 114, 78, 6, 'rgba(255,40,60,0.9)', 18);
    // 검은 머리카락
    c.fillStyle = '#120608';
    c.beginPath();
    c.moveTo(62, 36);
    c.bezierCurveTo(52, 70, 58, 90, 56, 100);
    c.lineTo(94, 100);
    c.bezierCurveTo(92, 90, 98, 70, 88, 36);
    c.fill();
    fillShaded(c, ellipseP(75, 40, 11, 14), 0x9a5a5a, [64, 26, 22, 28], 2);
    glow(c, 71, 40, 2.2, '#ff2030', 10);
    glow(c, 79, 40, 2.2, '#ff2030', 10);
    // 휘어진 뿔
    limb(c, [68, 30, 58, 18, 62, 4], 4, 0x1a1010);
    limb(c, [82, 30, 92, 18, 88, 4], 4, 0x1a1010);
  });
}

function fallenKing(scene: Phaser.Scene) {
  canvasTex(scene, 'boss_fallenKing', 260, 320, (c) => {
    // 찢어진 검은 날개
    for (const s of [-1, 1]) {
      const wing = path((p) => {
        p.moveTo(130 + s * 20, 110);
        p.quadraticCurveTo(130 + s * 90, 20, 130 + s * 126, 30);
        p.lineTo(130 + s * 112, 70);
        p.lineTo(130 + s * 124, 96);
        p.lineTo(130 + s * 100, 110);
        p.lineTo(130 + s * 112, 140);
        p.lineTo(130 + s * 84, 140);
        p.lineTo(130 + s * 90, 176);
        p.lineTo(130 + s * 50, 150);
        p.closePath();
      });
      fillShaded(c, wing, 0x1e1418, [s < 0 ? 4 : 130, 20, 126, 156], 2.5);
      c.strokeStyle = 'rgba(80,50,50,0.7)';
      c.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.moveTo(130 + s * 26, 116);
        c.lineTo(130 + s * (60 + i * 18), 50 + i * 26);
        c.stroke();
      }
    }
    // 망토와 다리
    fillShaded(c, tatteredRobe(130, 150, 310, 40, 72, 12), 0x2a0e12, [58, 150, 144, 160], 3);
    // 흑철 갑옷 몸통
    fillShaded(c, poly([92, 110, 168, 110, 176, 200, 84, 200]), 0x2a2228, [84, 110, 92, 90], 3);
    lavaCracks(c, [[104, 124, 116, 150, 108, 176], [156, 126, 144, 152, 152, 180], [130, 116, 132, 146, 126, 170]]);
    // 가슴의 불타는 문장
    glow(c, 130, 140, 7, '#ff5020', 22);
    // 어깨 갑옷
    for (const s of [-1, 1]) {
      fillShaded(c, ellipseP(130 + s * 46, 118, 24, 18), 0x3a2a30, [130 + s * 46 - 24, 100, 48, 36], 2.5);
      fillShaded(c, poly([130 + s * 40, 104, 130 + s * 58, 76, 130 + s * 56, 108]), 0xa09088, [s < 0 ? 72 : 170, 76, 18, 32], 1.5);
    }
    // 불타는 대검 (오른손, 땅에 짚음)
    limb(c, [182, 130, 196, 176], 14, 0x2a2228);
    c.save();
    c.shadowColor = '#ff5010';
    c.shadowBlur = 24;
    fillShaded(c, poly([194, 160, 206, 160, 210, 300, 190, 300]), 0x6a2010, [190, 160, 20, 140], 2);
    c.restore();
    lavaCracks(c, [[200, 170, 198, 210, 202, 250, 199, 290]]);
    fillShaded(c, poly([180, 156, 220, 156, 216, 166, 184, 166]), 0x8a7a50, [180, 156, 40, 10], 1.5);
    limb(c, [78, 130, 60, 176, 70, 200], 13, 0x2a2228);
    // 투구 + 가시 왕관
    fillShaded(c, ellipseP(130, 84, 24, 28), 0x221a20, [106, 56, 48, 56], 3);
    c.fillStyle = '#080304';
    c.fillRect(112, 82, 36, 8);
    glow(c, 120, 86, 4, '#ff3010', 14);
    glow(c, 140, 86, 4, '#ff3010', 14);
    c.save();
    c.shadowColor = '#ff8020';
    c.shadowBlur = 10;
    for (let i = 0; i < 7; i++) fillShaded(c, poly([108 + i * 7, 62, 111 + i * 7, 30 + Math.abs(3 - i) * 6, 114 + i * 7, 62]), 0x8a6a30, [108 + i * 7, 30, 6, 32], 1);
    c.restore();
    // 큰 뿔
    limb(c, [110, 70, 84, 48, 80, 18], 9, 0x3a2a24);
    limb(c, [150, 70, 176, 48, 180, 18], 9, 0x3a2a24);
  });
}

// ─────────────────────────────── 균열 ───────────────────────────────

function riftLord(scene: Phaser.Scene) {
  canvasTex(scene, 'boss_riftLord', 180, 260, (c) => {
    // 촉수
    const tent = (pts: number[], w: number) => limb(c, pts, w, 0x4a2050);
    tent([70, 200, 40, 230, 20, 250], 10);
    tent([84, 206, 76, 236, 64, 254], 9);
    tent([100, 206, 112, 236, 126, 254], 9);
    tent([112, 200, 144, 230, 164, 248], 10);
    tent([60, 160, 20, 150, 8, 110, 20, 90], 8);
    tent([120, 160, 160, 150, 172, 110, 160, 90], 8);
    // 살덩이 몸통
    fillShaded(c, ellipseP(90, 160, 46, 52), 0x5a2a60, [44, 108, 92, 104], 3);
    // 여기저기 작은 눈
    for (const [x, y, r] of [[66, 150, 5], [112, 146, 6], [80, 186, 4], [104, 180, 5], [92, 130, 4]]) {
      c.fillStyle = '#e8e0d0';
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
      glow(c, x, y, r * 0.5, '#d040ff', 8);
    }
    // 거대한 중앙 눈
    fillShaded(c, ellipseP(90, 76, 46, 44), 0x6a3070, [44, 32, 92, 88], 3);
    c.fillStyle = '#f0e8e0';
    c.beginPath();
    c.ellipse(90, 76, 34, 30, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(180,40,60,0.7)';
    c.lineWidth = 1.5;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      c.beginPath();
      c.moveTo(90 + Math.cos(a) * 32, 76 + Math.sin(a) * 28);
      c.lineTo(90 + Math.cos(a + 0.2) * 20, 76 + Math.sin(a + 0.2) * 16);
      c.stroke();
    }
    c.save();
    c.shadowColor = '#d040ff';
    c.shadowBlur = 24;
    c.fillStyle = '#8020c0';
    c.beginPath();
    c.arc(90, 76, 16, 0, Math.PI * 2);
    c.fill();
    c.restore();
    c.fillStyle = '#080308';
    c.beginPath();
    c.ellipse(90, 76, 5, 14, 0, 0, Math.PI * 2);
    c.fill();
    glow(c, 85, 70, 3, 'rgba(255,255,255,0.9)', 4);
  });
}

/** 준보스·보스 그림 전부 만들기 */
export function makeBossArt(scene: Phaser.Scene): void {
  for (const f of [butcher, wolfLord, witch, forestHorror, giantToad, plagueLord, swampQueen, rotMother, mummyKing, giantScarab, sandWitch, tombLord, yetiKing, frostWolf, frostQueen, iceHeart, gatekeeper, fireLord, demonWitch, fallenKing, riftLord]) f(scene);
}
