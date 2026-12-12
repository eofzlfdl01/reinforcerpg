// 배경 소품 그림 (유저 요청: 배경 다듬기). 나무·마른 나무·바위·그루터기·선인장·눈 덮인 소나무·비석·지옥 가시를
// 명암 있게 다시 그리고, 마을 시설물은 명암·윤곽선을 덧입히고, 바닥 타일엔 거친 질감을 더한다.
// 키와 크기는 예전 그대로 (쓰는 코드는 안 바뀜). 게임 시작 때 한 번만 그린다.

import Phaser from 'phaser';
import { makeTownArt } from './townArt';
import { canvasTex, ellipseP, fillShaded, limb, path, poly, type Ctx } from './bossArt';

function rnd(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/** 잎 덩어리: 둥근 공 대신 들쭉날쭉한 작은 잎 뭉치를 듬성듬성 (유저 피드백: 너무 동글동글) */
function foliage(c: Ctx, cx: number, cy: number, r: number, color: number, r0: () => number): void {
  for (let i = 0; i < 6; i++) {
    const a = r0() * Math.PI * 2;
    const d = r0() * r * 0.75;
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d * 0.6;
    const rr = r * (0.22 + r0() * 0.16);
    const pts: number[] = [];
    const n = 9;
    for (let k = 0; k < n; k++) {
      const t = (k / n) * Math.PI * 2;
      const rad = rr * (k % 2 ? 0.55 + r0() * 0.2 : 1);
      pts.push(x + Math.cos(t) * rad, y + Math.sin(t) * rad * 0.7);
    }
    fillShaded(c, poly(pts), color, [x - rr, y - rr, rr * 2, rr * 1.4], 0.8);
  }
}

function tree(scene: Phaser.Scene, v: number) {
  canvasTex(scene, `tree_${v}`, 110, 170, (c) => {
    const r = rnd(11 + v * 7);
    const bark = 0x3a2e24;
    // 굵고 휜 줄기 + 뿌리
    limb(c, [55, 166, 52 + (r() - 0.5) * 8, 120, 56 + (r() - 0.5) * 10, 80], 13, bark);
    limb(c, [55, 164, 40, 168], 5, bark);
    limb(c, [55, 164, 72, 168], 5, bark);
    limb(c, [54, 110, 30, 84, 22, 70], 6, bark);
    limb(c, [56, 100, 82, 78, 90, 66], 6, bark);
    // 성긴 어두운 잎 (예전보다 어둡고 덩어리가 듬성듬성)
    const leaf = [0x1c2818, 0x1a2416, 0x222c1a, 0x1e2a1a][v % 4];
    foliage(c, 55, 52, 26, leaf, r);
    foliage(c, 26, 70, 13, leaf, r);
    foliage(c, 88, 64, 13, leaf, r);
    // 빈틈으로 보이는 가지
    limb(c, [56, 80, 50, 40], 3, bark);
  });
}

function deadTree(scene: Phaser.Scene, v: number) {
  canvasTex(scene, `deadtree_${v}`, 100, 150, (c) => {
    const r = rnd(31 + v * 13);
    const bark = 0x3a3028;
    limb(c, [50, 146, 48 + (r() - 0.5) * 6, 100, 52 + (r() - 0.5) * 12, 56], 10, bark);
    limb(c, [50, 144, 34, 148], 4, bark);
    limb(c, [50, 144, 66, 148], 4, bark);
    // 뒤틀린 가지들
    const branches: number[][] = [
      [50, 92, 26, 70, 14, 44, 8, 30],
      [52, 80, 74, 58, 86, 34, 94, 24],
      [51, 60, 40, 34, 44, 10],
      [52, 66, 64, 40, 60, 18],
    ];
    for (const b of branches) limb(c, b.map((x, i) => (i % 2 === 0 ? x + (r() - 0.5) * 6 : x)), 3.5, bark);
    for (const [x, y] of [[14, 44], [86, 34], [44, 12]]) limb(c, [x, y, x + (r() - 0.5) * 16, y - 10 - r() * 8], 1.8, bark);
    // 껍질 결
    c.strokeStyle = 'rgba(10,6,4,0.55)';
    c.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(47 + i * 2, 140);
      c.quadraticCurveTo(45 + i * 3, 110, 49 + i * 2, 70);
      c.stroke();
    }
  });
}

function rock(scene: Phaser.Scene, v: number) {
  canvasTex(scene, `rock_${v}`, 60, 40, (c) => {
    const r = rnd(51 + v * 5);
    const pts: number[] = [];
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = Math.PI + (i / (n - 1)) * Math.PI;
      const rad = 22 + r() * 6;
      pts.push(30 + Math.cos(a) * rad, 30 + Math.sin(a) * rad * 0.8);
    }
    pts.push(52, 34, 8, 34);
    fillShaded(c, poly(pts), 0x5a5650, [6, 6, 48, 30], 1.4);
    // 깨진 면
    c.strokeStyle = 'rgba(10,8,6,0.55)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(20 + r() * 6, 10 + r() * 4);
    c.lineTo(26 + r() * 6, 22);
    c.lineTo(36 + r() * 4, 30);
    c.stroke();
    // 이끼
    c.fillStyle = 'rgba(50,70,30,0.55)';
    c.beginPath();
    c.ellipse(22 + r() * 16, 12 + r() * 4, 7, 3, 0.2, 0, Math.PI * 2);
    c.fill();
  });
}

function stump(scene: Phaser.Scene) {
  canvasTex(scene, 'stump', 40, 34, (c) => {
    fillShaded(c, poly([8, 14, 32, 14, 34, 30, 6, 30]), 0x3a2e24, [6, 14, 28, 16], 1.3);
    fillShaded(c, ellipseP(20, 14, 12, 5), 0x6a5038, [8, 9, 24, 10], 1);
    c.strokeStyle = 'rgba(40,24,12,0.7)';
    c.lineWidth = 0.8;
    for (const r of [3, 6, 9]) {
      c.beginPath();
      c.ellipse(20, 14, r, r * 0.42, 0, 0, Math.PI * 2);
      c.stroke();
    }
    limb(c, [8, 28, 2, 32], 3, 0x3a2e24);
    limb(c, [32, 28, 38, 32], 3, 0x3a2e24);
  });
}

function cactus(scene: Phaser.Scene, v: number) {
  canvasTex(scene, `cactus_${v}`, 70, 110, (c) => {
    const green = 0x3a4630; // 칙칙한 사막 초록 (예전보다 어둡게)
    const arm = (x0: number, y0: number, x1: number, y1: number) => {
      limb(c, [x0, y0, x1, y0, x1, y1], 9, green);
    };
    if (v % 2 === 0) arm(35, 60, 14, 36);
    else arm(35, 70, 16, 50);
    if (v < 2) arm(35, 50, 56, 28);
    else arm(35, 64, 54, 46);
    fillShaded(c, path((p) => { p.moveTo(28, 108); p.lineTo(28, 20); p.quadraticCurveTo(35, 8, 42, 20); p.lineTo(42, 108); p.closePath(); }), green, [28, 8, 14, 100], 1.3);
    // 세로 골 + 가시
    c.strokeStyle = 'rgba(20,26,12,0.6)';
    c.lineWidth = 1;
    for (const x of [32, 35, 38]) {
      c.beginPath();
      c.moveTo(x, 18);
      c.lineTo(x, 106);
      c.stroke();
    }
    c.fillStyle = 'rgba(230,220,190,0.8)';
    for (let y = 24; y < 104; y += 7) {
      c.fillRect(27, y, 2, 0.8);
      c.fillRect(41, y + 3, 2, 0.8);
    }
  });
}

function pine(scene: Phaser.Scene, v: number) {
  canvasTex(scene, `pine_${v}`, 90, 160, (c) => {
    limb(c, [45, 158, 45, 120], 8, 0x2e241c);
    const dark = 0x1e2a24;
    for (let i = 0; i < 5; i++) {
      const y = 128 - i * 24 - (v % 2) * 3;
      const w = 40 - i * 7;
      fillShaded(c, poly([45 - w, y, 45, y - 34, 45 + w, y]), dark, [45 - w, y - 34, w * 2, 34], 1.2);
      // 가지 위 쌓인 눈
      c.fillStyle = 'rgba(200,214,226,0.85)';
      c.beginPath();
      c.moveTo(45 - w * 0.85, y - 3);
      c.quadraticCurveTo(45 - w * 0.4, y - 10, 45, y - 30);
      c.quadraticCurveTo(45 + w * 0.3, y - 12, 45 + w * 0.6, y - 6);
      c.quadraticCurveTo(45, y - 8, 45 - w * 0.85, y - 3);
      c.fill();
    }
  });
}

function tomb(scene: Phaser.Scene) {
  canvasTex(scene, 'tomb', 50, 60, (c) => {
    fillShaded(c, path((p) => { p.moveTo(10, 56); p.lineTo(10, 18); p.quadraticCurveTo(25, 2, 40, 18); p.lineTo(40, 56); p.closePath(); }), 0x6a6660, [10, 4, 30, 52], 1.4);
    c.strokeStyle = 'rgba(20,16,12,0.8)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(25, 16);
    c.lineTo(25, 36);
    c.moveTo(18, 22);
    c.lineTo(32, 22);
    c.stroke();
    c.strokeStyle = 'rgba(20,16,12,0.5)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(34, 30);
    c.lineTo(30, 40);
    c.lineTo(34, 48);
    c.stroke();
    c.fillStyle = 'rgba(50,70,30,0.6)';
    c.beginPath();
    c.ellipse(16, 50, 6, 3, 0, 0, Math.PI * 2);
    c.fill();
  });
}

function spike(scene: Phaser.Scene) {
  canvasTex(scene, 'spike', 60, 90, (c) => {
    for (const [x, h, w] of [[18, 50, 9], [40, 64, 10], [30, 86, 12]] as const) {
      fillShaded(c, poly([x - w, 88, x + (w * 0.2), 88 - h, x + w, 88]), 0x2a1410, [x - w, 88 - h, w * 2, h], 1.2);
      c.save();
      c.shadowColor = '#ff4010';
      c.shadowBlur = 6;
      c.strokeStyle = 'rgba(255,90,30,0.85)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(x - w * 0.3, 86);
      c.lineTo(x, 88 - h * 0.6);
      c.lineTo(x + w * 0.1, 88 - h * 0.85);
      c.stroke();
      c.restore();
    }
  });
}

/** 이미 있는 그림에 명암(왼쪽 위 빛)과 어두운 윤곽선을 덧입힌다 */
function postShade(scene: Phaser.Scene, key: string): void {
  if (!scene.textures.exists(key)) return;
  const src = scene.textures.get(key).getSourceImage() as HTMLCanvasElement;
  if (!(src instanceof HTMLCanvasElement) || !src.width) return;
  const w = src.width;
  const h = src.height;
  const copy = document.createElement('canvas');
  copy.width = w;
  copy.height = h;
  copy.getContext('2d')!.drawImage(src, 0, 0);
  // 윤곽선: 검게 칠한 모양을 사방으로 1px 밀어 뒤에 깐다
  const sil = document.createElement('canvas');
  sil.width = w;
  sil.height = h;
  const sg = sil.getContext('2d')!;
  sg.drawImage(copy, 0, 0);
  sg.globalCompositeOperation = 'source-in';
  sg.fillStyle = 'rgba(8,5,4,0.85)';
  sg.fillRect(0, 0, w, h);
  canvasTex(scene, key, w, h, (c) => {
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) c.drawImage(sil, dx, dy);
    c.drawImage(copy, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    const gr = c.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, 'rgba(255,240,220,0.12)');
    gr.addColorStop(0.5, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(0,0,0,0.4)');
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
  });
}

/** 바닥 타일: 거친 얼룩·잔돌·금 (타일 모양 안에만) */
function roughTiles(scene: Phaser.Scene, key: string): void {
  if (!scene.textures.exists(key)) return;
  const tex = scene.textures.get(key);
  const src = tex.getSourceImage() as HTMLCanvasElement;
  if (!(src instanceof HTMLCanvasElement)) return;
  const ctx = src.getContext('2d');
  if (!ctx) return;
  const r = rnd(key.length * 17);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < (src.width * src.height) / 18; i++) {
    const x = r() * src.width;
    const y = r() * src.height;
    const dark = r() < 0.6;
    ctx.fillStyle = dark ? `rgba(0,0,0,${0.08 + r() * 0.12})` : `rgba(255,240,220,${0.03 + r() * 0.05})`;
    ctx.fillRect(x, y, 1 + r() * 1.5, 1);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 0.8;
  for (let i = 0; i < src.width / 14; i++) {
    const x = r() * src.width;
    const y = r() * src.height;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (r() - 0.5) * 10, y + (r() - 0.5) * 5);
    ctx.lineTo(x + (r() - 0.5) * 14, y + (r() - 0.5) * 7);
    ctx.stroke();
  }
  ctx.restore();
  // 화면(GPU)에 다시 올리기
  for (const s of tex.source) s.update();
}

export function makePropArt(scene: Phaser.Scene): void {
  for (let v = 0; v < 4; v++) {
    tree(scene, v);
    deadTree(scene, v);
    rock(scene, v);
    cactus(scene, v);
    pine(scene, v);
  }
  stump(scene);
  tomb(scene);
  spike(scene);
  makeTownArt(scene);
  for (const k of ['altar', 'npc', 'waypoint']) postShade(scene, k);
  for (const k of scene.textures.getTextureKeys()) if (k.startsWith('tiles')) roughTiles(scene, k);
}
