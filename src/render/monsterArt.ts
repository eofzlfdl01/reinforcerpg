// 일반 몬스터 그림 (유저 피드백: 색만 바꾼 몹이 많고 특색이 없다).
// 기본 몹 22종을 명암 있게 그리고, 지역 "피부"(숲·늪·사막·설원·지옥·균열)를 입혀 같은 몹도 지역마다 다르게 보이게 한다.
// 2배 크기로 그려 휴대폰에서도 또렷하게 (몹 크기 배수는 data/monsters.ts에서 절반으로).
// 게임 시작 때 한 번만 그리므로 실행 중 부담은 없다.

import Phaser from 'phaser';
import { MONSTER_ART_RES } from '../data/monsters';
import { canvasTex, ellipseP, fillShaded, glow, lavaCracks, limb, path, poly, shade, tatteredRobe, type Ctx } from './bossArt';

import type { SkinId } from '../data/monsters';
export type { SkinId };

interface Skin {
  flesh: number;
  cloth: number;
  bone: number;
  fur: number;
  metal: number;
  eye: string;
  magic: string;
}

/** 지역별 색 */
const SKINS: Record<SkinId, Skin> = {
  forest: { flesh: 0x6a7a62, cloth: 0x2e2a26, bone: 0xcfc4a8, fur: 0x3a3632, metal: 0x6a6a70, eye: '#ff3a20', magic: '#9aff50' },
  swamp: { flesh: 0x5a6a3a, cloth: 0x2a3420, bone: 0xb8b080, fur: 0x4a4630, metal: 0x5a5a40, eye: '#d8ff40', magic: '#a0ff40' },
  desert: { flesh: 0x8a6a48, cloth: 0x6a4a28, bone: 0xd8c8a0, fur: 0x8a6a40, metal: 0xc0902a, eye: '#ffb030', magic: '#ff9020' },
  snow: { flesh: 0x6a7a90, cloth: 0x2a3a5a, bone: 0xb8c8d8, fur: 0xb0bccc, metal: 0x9ab0c8, eye: '#70e0ff', magic: '#90e8ff' },
  hell: { flesh: 0x6a2018, cloth: 0x2a0a0a, bone: 0x6a5048, fur: 0x3a1610, metal: 0x3a2a2a, eye: '#ffb020', magic: '#ff6010' },
  rift: { flesh: 0x6a3a6a, cloth: 0x2a1430, bone: 0xb8a0c0, fur: 0x4a2a50, metal: 0x5a4a6a, eye: '#e060ff', magic: '#d050ff' },
  // 강령술사 소환수: 창백한 뼈, 초록빛 영혼의 눈
  necro: { flesh: 0x8a9a80, cloth: 0x1e2a22, bone: 0xd8dcc8, fur: 0x6a7060, metal: 0x4a5a50, eye: '#70ffb0', magic: '#60ffa0' },
};

/** 그림마다 머리 위치 (지역 장식을 붙일 자리) */
interface Head {
  x: number;
  y: number;
  r: number;
  /** 사람 모양이면 지옥에서 뿔이 난다 */
  horns?: boolean;
}

type Draw = (c: Ctx, s: Skin, w: number, h: number) => Head;

// ─────────────────────────────── 기본 몹 그림 (좌표 = 예전 그림 크기) ───────────────────────────────

const ghoul: Draw = (c, s) => {
  limb(c, [20, 40, 16, 58], 5, shade2(s.flesh, -0.15));
  limb(c, [32, 40, 36, 58], 5, shade2(s.flesh, -0.15));
  const body = path((p) => {
    p.moveTo(14, 42);
    p.quadraticCurveTo(10, 22, 26, 16);
    p.quadraticCurveTo(42, 18, 40, 42);
    p.closePath();
  });
  fillShaded(c, body, s.flesh, [10, 16, 32, 26], 1.5);
  c.strokeStyle = 'rgba(20,12,8,0.6)';
  c.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo(18, 26 + i * 4);
    c.quadraticCurveTo(26, 29 + i * 4, 36, 26 + i * 4);
    c.stroke();
  }
  limb(c, [14, 24, 6, 38, 8, 50], 4, s.flesh);
  limb(c, [38, 24, 48, 36, 46, 48], 4, s.flesh);
  c.fillStyle = shade(s.bone, 0);
  for (const [x, y] of [[8, 50], [46, 48]]) {
    c.beginPath();
    c.moveTo(x - 3, y);
    c.lineTo(x, y + 6);
    c.lineTo(x + 3, y);
    c.fill();
  }
  fillShaded(c, ellipseP(30, 14, 8, 8), s.flesh, [22, 6, 16, 16], 1.5);
  c.fillStyle = '#120806';
  c.fillRect(26, 18, 8, 2);
  glow(c, 27, 13, 1.6, s.eye, 6);
  glow(c, 33, 13, 1.6, s.eye, 6);
  return { x: 30, y: 8, r: 8, horns: true };
};

const wolf: Draw = (c, s) => {
  const f = s.fur;
  limb(c, [14, 26, 10, 38], 4, shade2(f, -0.2));
  limb(c, [22, 28, 20, 38], 4, shade2(f, -0.2));
  limb(c, [44, 28, 46, 38], 4, shade2(f, -0.2));
  limb(c, [50, 26, 54, 38], 4, shade2(f, -0.2));
  const body = path((p) => {
    p.moveTo(8, 22);
    p.quadraticCurveTo(16, 10, 34, 12);
    p.quadraticCurveTo(50, 10, 56, 20);
    p.quadraticCurveTo(56, 30, 46, 30);
    p.lineTo(16, 30);
    p.quadraticCurveTo(6, 30, 8, 22);
  });
  fillShaded(c, body, f, [6, 10, 50, 20], 1.5);
  c.fillStyle = shade(f, -0.45);
  for (let i = 0; i < 6; i++) {
    c.beginPath();
    c.moveTo(16 + i * 5, 14);
    c.lineTo(18 + i * 5, 8 - (i % 2) * 2);
    c.lineTo(20 + i * 5, 14);
    c.fill();
  }
  limb(c, [8, 22, 2, 14], 3, f);
  const head = poly([50, 14, 54, 4, 57, 12, 64, 20, 60, 25, 52, 24]);
  fillShaded(c, head, f, [50, 4, 14, 21], 1.5);
  c.fillStyle = '#e8dcc0';
  c.fillRect(57, 23, 1.5, 3);
  c.fillRect(60, 22, 1.5, 3);
  glow(c, 57, 15, 1.5, s.eye, 6);
  return { x: 56, y: 10, r: 5 };
};

const skeleton: Draw = (c, s) => {
  const b = s.bone;
  limb(c, [18, 40, 16, 62], 3, b);
  limb(c, [26, 40, 28, 62], 3, b);
  fillShaded(c, poly([16, 20, 28, 20, 26, 40, 18, 40]), b, [16, 20, 12, 20], 1.2);
  c.strokeStyle = 'rgba(20,14,8,0.7)';
  c.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.moveTo(16, 24 + i * 4);
    c.lineTo(28, 24 + i * 4);
    c.stroke();
  }
  // 칼과 방패
  limb(c, [28, 24, 36, 34], 3, b);
  fillShaded(c, poly([35, 8, 38, 8, 39, 36, 34, 36]), s.metal, [34, 8, 5, 28], 1);
  limb(c, [16, 24, 8, 32], 3, b);
  fillShaded(c, ellipseP(8, 34, 7, 9), shade2(s.cloth, 0.1), [1, 25, 14, 18], 1.5);
  glow(c, 8, 34, 1.3, s.eye, 4);
  fillShaded(c, ellipseP(22, 12, 7, 8), b, [15, 4, 14, 16], 1.3);
  c.fillStyle = '#0a0604';
  c.beginPath();
  c.arc(19.5, 12, 2, 0, Math.PI * 2);
  c.arc(24.5, 12, 2, 0, Math.PI * 2);
  c.fill();
  glow(c, 19.5, 12, 1, s.eye, 5);
  glow(c, 24.5, 12, 1, s.eye, 5);
  return { x: 22, y: 5, r: 7, horns: true };
};

const archer: Draw = (c, s) => {
  const b = s.bone;
  limb(c, [20, 42, 18, 62], 3, b);
  limb(c, [28, 42, 30, 62], 3, b);
  fillShaded(c, tatteredRobe(24, 18, 46, 8, 12, 4), s.cloth, [12, 18, 24, 28], 1.2);
  // 활
  c.strokeStyle = shade(s.metal === 0xc0902a ? 0x6a4a28 : 0x4a3020, 0);
  c.lineWidth = 2.5;
  c.beginPath();
  c.arc(34, 30, 16, -1.2, 1.2);
  c.stroke();
  c.strokeStyle = 'rgba(220,210,190,0.7)';
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(34 + Math.cos(-1.2) * 16, 30 + Math.sin(-1.2) * 16);
  c.lineTo(34 + Math.cos(1.2) * 16, 30 + Math.sin(1.2) * 16);
  c.stroke();
  limb(c, [18, 24, 40, 28], 2.5, b);
  // 두건
  const hood = path((p) => {
    p.moveTo(14, 22);
    p.quadraticCurveTo(14, 2, 24, 2);
    p.quadraticCurveTo(34, 2, 34, 22);
    p.closePath();
  });
  fillShaded(c, hood, s.cloth, [14, 2, 20, 20], 1.2);
  fillShaded(c, ellipseP(24, 13, 6, 7), b, [18, 6, 12, 14], 1);
  glow(c, 22, 12, 1.2, s.eye, 5);
  glow(c, 26, 12, 1.2, s.eye, 5);
  return { x: 24, y: 4, r: 8, horns: true };
};

const cultist: Draw = (c, s) => {
  fillShaded(c, tatteredRobe(24, 22, 66, 10, 18, 6), s.cloth, [6, 22, 36, 44], 1.5);
  c.fillStyle = shade(s.metal, 0);
  c.fillRect(18, 40, 12, 2);
  limb(c, [16, 30, 8, 42], 3, s.cloth);
  limb(c, [32, 30, 40, 36], 3, s.cloth);
  limb(c, [42, 10, 40, 64], 2, 0x3a2a1a);
  c.save();
  c.globalAlpha = 0.5;
  glow(c, 42, 9, 6, s.magic, 14);
  c.restore();
  glow(c, 42, 9, 3, s.magic, 10);
  const hood = path((p) => {
    p.moveTo(14, 28);
    p.quadraticCurveTo(12, 4, 24, 2);
    p.quadraticCurveTo(36, 4, 34, 28);
    p.closePath();
  });
  fillShaded(c, hood, shade2(s.cloth, 0.1), [12, 2, 24, 26], 1.5);
  c.fillStyle = '#080404';
  c.beginPath();
  c.ellipse(24, 17, 6, 8, 0, 0, Math.PI * 2);
  c.fill();
  glow(c, 22, 16, 1.4, s.magic, 6);
  glow(c, 26, 16, 1.4, s.magic, 6);
  return { x: 24, y: 4, r: 9, horns: true };
};

const bloater: Draw = (c, s) => {
  limb(c, [22, 46, 20, 58], 5, s.flesh);
  limb(c, [38, 46, 40, 58], 5, s.flesh);
  fillShaded(c, ellipseP(30, 34, 22, 20), shade2(s.flesh, 0.05), [8, 14, 44, 40], 1.8);
  // 부푼 혹과 실밥
  for (const [x, y, r] of [[20, 30, 5], [38, 40, 6], [30, 24, 4]]) fillShaded(c, ellipseP(x, y, r, r * 0.8), shade2(s.flesh, 0.2), [x - r, y - r, r * 2, r * 2], 0.8);
  c.strokeStyle = 'rgba(30,20,10,0.8)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(26, 36);
  c.lineTo(34, 46);
  for (let i = 0; i < 4; i++) {
    c.moveTo(27 + i * 2, 38 + i * 2.5);
    c.lineTo(31 + i * 2, 36 + i * 2.5);
  }
  c.stroke();
  limb(c, [10, 30, 4, 42], 4, s.flesh);
  limb(c, [50, 30, 56, 42], 4, s.flesh);
  fillShaded(c, ellipseP(30, 12, 6, 6), s.flesh, [24, 6, 12, 12], 1.2);
  glow(c, 28, 11, 1.2, s.eye, 5);
  glow(c, 32, 11, 1.2, s.eye, 5);
  return { x: 30, y: 7, r: 6, horns: true };
};

const troll: Draw = (c, s) => {
  limb(c, [26, 62, 24, 82], 8, shade2(s.flesh, -0.15));
  limb(c, [46, 62, 48, 82], 8, shade2(s.flesh, -0.15));
  const body = path((p) => {
    p.moveTo(14, 64);
    p.bezierCurveTo(8, 30, 22, 18, 38, 18);
    p.bezierCurveTo(56, 18, 66, 32, 58, 64);
    p.closePath();
  });
  fillShaded(c, body, s.flesh, [8, 18, 58, 46], 2);
  fillShaded(c, tatteredRobe(36, 54, 70, 18, 20, 5), s.cloth, [16, 54, 40, 16], 1.2);
  limb(c, [16, 32, 6, 56, 10, 70], 8, s.flesh);
  limb(c, [56, 32, 64, 52], 8, s.flesh);
  // 몽둥이
  limb(c, [62, 54, 66, 18], 6, 0x4a3420);
  fillShaded(c, ellipseP(66, 18, 7, 10), 0x5a4028, [59, 8, 14, 20], 1.5);
  c.fillStyle = '#c8c0a8';
  for (const [x, y] of [[61, 14], [71, 20], [64, 10]]) c.fillRect(x, y, 2, 2);
  // 머리 (몸에 파묻힘)
  fillShaded(c, ellipseP(36, 22, 10, 9), s.flesh, [26, 13, 20, 18], 1.5);
  c.fillStyle = '#e8e0d0';
  c.beginPath();
  c.moveTo(31, 27);
  c.lineTo(32, 22);
  c.lineTo(33, 27);
  c.moveTo(39, 27);
  c.lineTo(40, 22);
  c.lineTo(41, 27);
  c.fill();
  glow(c, 33, 20, 1.6, s.eye, 6);
  glow(c, 39, 20, 1.6, s.eye, 6);
  return { x: 36, y: 14, r: 10, horns: true };
};

const shaman: Draw = (c, s) => {
  fillShaded(c, tatteredRobe(22, 24, 64, 9, 16, 6), s.cloth, [6, 24, 32, 40], 1.4);
  // 뼈 목걸이
  c.fillStyle = shade(s.bone, 0);
  for (let i = 0; i < 5; i++) c.fillRect(14 + i * 4, 30 + Math.abs(2 - i), 2, 4);
  limb(c, [14, 32, 6, 44], 3, s.flesh);
  limb(c, [30, 32, 38, 38], 3, s.flesh);
  // 깃털 지팡이
  limb(c, [40, 12, 38, 64], 2, 0x3a2a1a);
  fillShaded(c, ellipseP(40, 12, 4, 4), s.bone, [36, 8, 8, 8], 1);
  for (const [dx, dy] of [[-5, -4], [5, -4], [0, -7]]) limb(c, [40, 10, 40 + dx, 10 + dy], 1.5, 0x8a3020);
  glow(c, 40, 12, 1.6, s.magic, 8);
  // 해골 머리장식
  fillShaded(c, ellipseP(22, 16, 8, 8), s.flesh, [14, 8, 16, 16], 1.3);
  fillShaded(c, ellipseP(22, 8, 8, 6), s.bone, [14, 2, 16, 12], 1.2);
  limb(c, [15, 7, 9, 0], 2, s.bone);
  limb(c, [29, 7, 35, 0], 2, s.bone);
  glow(c, 19, 16, 1.3, s.magic, 6);
  glow(c, 25, 16, 1.3, s.magic, 6);
  return { x: 22, y: 3, r: 7 };
};

const insect: Draw = (c, s) => {
  for (let i = 0; i < 3; i++) {
    limb(c, [16 + i * 7, 18, 10 + i * 8, 26, 8 + i * 9, 30], 1.5, shade2(s.fur, -0.3));
    limb(c, [16 + i * 7, 18, 22 + i * 7, 28, 24 + i * 7, 31], 1.5, shade2(s.fur, -0.3));
  }
  fillShaded(c, ellipseP(22, 18, 14, 9), s.fur, [8, 9, 28, 18], 1.3);
  c.strokeStyle = 'rgba(10,6,4,0.7)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(22, 10);
  c.lineTo(22, 26);
  c.stroke();
  fillShaded(c, ellipseP(38, 18, 7, 6), shade2(s.fur, -0.1), [31, 12, 14, 12], 1.2);
  limb(c, [42, 14, 47, 8], 1, shade2(s.fur, -0.3));
  glow(c, 41, 16, 1.3, s.eye, 5);
  return { x: 38, y: 13, r: 6 };
};

const toad: Draw = (c, s) => {
  limb(c, [12, 36, 6, 46], 4, shade2(s.flesh, -0.2));
  limb(c, [52, 36, 58, 46], 4, shade2(s.flesh, -0.2));
  fillShaded(c, ellipseP(32, 30, 26, 15), s.flesh, [6, 15, 52, 30], 1.6);
  fillShaded(c, ellipseP(32, 38, 17, 7), shade2(s.bone, -0.1), [15, 31, 34, 14], 0);
  for (let i = 0; i < 7; i++) {
    const x = 14 + ((i * 17) % 38);
    const y = 22 + ((i * 11) % 12);
    fillShaded(c, ellipseP(x, y, 2.4, 2), shade2(s.flesh, 0.15), [x - 2, y - 2, 5, 4], 0.6);
  }
  fillShaded(c, ellipseP(22, 18, 5, 5), s.flesh, [17, 13, 10, 10], 1);
  fillShaded(c, ellipseP(42, 18, 5, 5), s.flesh, [37, 13, 10, 10], 1);
  glow(c, 22, 18, 2.2, s.eye, 6);
  glow(c, 42, 18, 2.2, s.eye, 6);
  c.strokeStyle = '#140c06';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(16, 28);
  c.quadraticCurveTo(32, 34, 48, 28);
  c.stroke();
  return { x: 32, y: 14, r: 10 };
};

const hag: Draw = (c, s) => {
  fillShaded(c, tatteredRobe(24, 26, 68, 9, 20, 6), s.cloth, [4, 26, 40, 42], 1.4);
  fillShaded(c, ellipseP(20, 30, 10, 8), s.cloth, [10, 22, 20, 16], 1.2);
  limb(c, [30, 34, 40, 40], 2.5, s.flesh);
  limb(c, [44, 14, 42, 68], 2, 0x3a2a1a);
  glow(c, 44, 13, 2.5, s.magic, 10);
  // 헝클어진 머리카락과 긴 코
  c.strokeStyle = shade(s.fur, -0.2);
  c.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    c.beginPath();
    c.moveTo(18 + i * 2.5, 12);
    c.quadraticCurveTo(12 + i * 3, 26, 16 + i * 3, 36);
    c.stroke();
  }
  fillShaded(c, ellipseP(26, 18, 7, 8), s.flesh, [19, 10, 14, 16], 1.2);
  fillShaded(c, poly([30, 18, 37, 24, 30, 23]), s.flesh, [30, 18, 7, 6], 0.8);
  glow(c, 24, 16, 1.3, s.eye, 6);
  glow(c, 29, 16, 1.3, s.eye, 6);
  return { x: 26, y: 10, r: 7, horns: true };
};

const bogbeast: Draw = (c, s) => {
  limb(c, [30, 64, 28, 78], 9, shade2(s.flesh, -0.2));
  limb(c, [54, 64, 56, 78], 9, shade2(s.flesh, -0.2));
  const body = path((p) => {
    p.moveTo(14, 66);
    p.bezierCurveTo(6, 30, 26, 12, 44, 12);
    p.bezierCurveTo(62, 12, 80, 30, 70, 66);
    p.closePath();
  });
  fillShaded(c, body, s.flesh, [6, 12, 74, 54], 2);
  // 몸에 붙은 진흙·뿌리
  c.strokeStyle = shade(s.fur, -0.3);
  c.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    c.moveTo(18 + i * 11, 20 + (i % 2) * 6);
    c.bezierCurveTo(14 + i * 12, 40, 22 + i * 11, 50, 18 + i * 12, 64);
    c.stroke();
  }
  limb(c, [16, 30, 6, 56, 10, 70], 9, s.flesh);
  limb(c, [72, 30, 80, 56, 76, 70], 9, s.flesh);
  glow(c, 38, 28, 2.4, s.eye, 8);
  glow(c, 50, 28, 2.4, s.eye, 8);
  c.fillStyle = '#100a06';
  c.beginPath();
  c.ellipse(44, 40, 8, 4, 0, 0, Math.PI * 2);
  c.fill();
  return { x: 44, y: 14, r: 14 };
};

const mummy: Draw = (c, s) => {
  const w = s.bone;
  limb(c, [18, 46, 17, 64], 4, w);
  limb(c, [26, 46, 28, 64], 4, w);
  fillShaded(c, poly([12, 20, 32, 20, 32, 48, 12, 48]), w, [12, 20, 20, 28], 1.4);
  c.strokeStyle = 'rgba(60,45,25,0.65)';
  c.lineWidth = 1;
  for (let y = 22; y < 64; y += 4) {
    c.beginPath();
    c.moveTo(12, y);
    c.lineTo(32, y + 2);
    c.stroke();
  }
  limb(c, [12, 24, 2, 34], 4, w);
  limb(c, [32, 24, 42, 34], 4, w);
  // 늘어진 붕대
  limb(c, [30, 40, 34, 56], 1.5, shade2(w, -0.1));
  fillShaded(c, ellipseP(22, 12, 7, 8), w, [15, 4, 14, 16], 1.2);
  c.fillStyle = '#0a0604';
  c.fillRect(17, 11, 10, 3);
  glow(c, 19.5, 12.5, 1.3, s.eye, 7);
  glow(c, 24.5, 12.5, 1.3, s.eye, 7);
  return { x: 22, y: 5, r: 7, horns: true };
};

const scarab: Draw = (c, s) => {
  for (const [x0, x1] of [[16, 6], [24, 20], [34, 38], [42, 50]]) limb(c, [x0, 24, (x0 + x1) / 2, 28, x1, 33], 1.8, 0x1a1410);
  fillShaded(c, ellipseP(26, 19, 20, 12), s.metal, [6, 7, 40, 24], 1.5);
  c.strokeStyle = 'rgba(10,6,2,0.85)';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(26, 8);
  c.lineTo(26, 30);
  c.stroke();
  fillShaded(c, ellipseP(48, 20, 6, 5), shade2(s.metal, -0.5), [42, 15, 12, 10], 1);
  fillShaded(c, poly([48, 16, 54, 6, 51, 17]), shade2(s.metal, -0.3), [48, 6, 6, 11], 0.8);
  glow(c, 50, 20, 1.2, s.eye, 5);
  return { x: 46, y: 14, r: 5 };
};

const jackal: Draw = (c, s) => {
  fillShaded(c, tatteredRobe(25, 28, 70, 9, 18, 6), s.cloth, [7, 28, 36, 42], 1.4);
  c.fillStyle = shade(s.metal, 0);
  c.fillRect(17, 44, 16, 2);
  limb(c, [16, 34, 8, 46], 3, s.fur);
  limb(c, [34, 34, 42, 40], 3, s.fur);
  limb(c, [44, 14, 42, 68], 2, 0x5a3a20);
  glow(c, 44, 12, 3, s.magic, 10);
  const head = poly([18, 28, 16, 4, 22, 14, 28, 14, 34, 4, 32, 28, 38, 32, 26, 34]);
  fillShaded(c, head, shade2(s.fur, -0.4), [16, 4, 22, 30], 1.4);
  glow(c, 22, 22, 1.3, s.eye, 6);
  glow(c, 29, 22, 1.3, s.eye, 6);
  return { x: 25, y: 10, r: 8 };
};

const golem: Draw = (c, s) => {
  const rock = s.flesh;
  fillShaded(c, poly([24, 66, 36, 66, 38, 90, 22, 90]), rock, [22, 66, 16, 24], 1.6);
  fillShaded(c, poly([44, 66, 56, 66, 58, 90, 42, 90]), rock, [42, 66, 16, 24], 1.6);
  fillShaded(c, poly([16, 28, 64, 28, 70, 56, 58, 70, 22, 70, 10, 56]), rock, [10, 28, 60, 42], 2);
  fillShaded(c, poly([2, 32, 18, 28, 20, 66, 6, 70]), shade2(rock, -0.05), [2, 28, 18, 42], 1.6);
  fillShaded(c, poly([62, 28, 78, 32, 74, 70, 60, 66]), shade2(rock, -0.05), [60, 28, 18, 42], 1.6);
  c.strokeStyle = 'rgba(20,12,6,0.6)';
  c.lineWidth = 1.2;
  for (const [x0, y0, x1, y1] of [[26, 36, 34, 50], [54, 34, 46, 52], [30, 58, 50, 62]]) {
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
  }
  // 가슴의 문양
  glow(c, 40, 46, 3, s.magic, 12);
  fillShaded(c, poly([30, 10, 50, 10, 54, 30, 26, 30]), rock, [26, 10, 28, 20], 1.6);
  glow(c, 35, 20, 2, s.eye, 8);
  glow(c, 45, 20, 2, s.eye, 8);
  return { x: 40, y: 12, r: 12 };
};

const wraith: Draw = (c, s) => {
  // 아래가 흩어지는 유령 몸
  const body = path((p) => {
    p.moveTo(18, 24);
    p.lineTo(36, 24);
    p.quadraticCurveTo(50, 50, 46, 74);
    p.lineTo(40, 66);
    p.lineTo(34, 74);
    p.lineTo(27, 64);
    p.lineTo(20, 74);
    p.lineTo(14, 66);
    p.lineTo(8, 74);
    p.quadraticCurveTo(4, 50, 18, 24);
  });
  c.save();
  c.globalAlpha = 0.92;
  fillShaded(c, body, s.cloth, [4, 24, 46, 50], 1.4);
  c.restore();
  limb(c, [16, 32, 4, 42, 2, 36], 2.5, shade2(s.cloth, 0.2));
  limb(c, [38, 32, 50, 42, 52, 36], 2.5, shade2(s.cloth, 0.2));
  glow(c, 52, 34, 3, s.magic, 12);
  // 긴 머리카락 + 얼굴
  c.fillStyle = shade(s.bone, -0.05);
  c.beginPath();
  c.moveTo(18, 12);
  c.bezierCurveTo(12, 30, 16, 40, 14, 46);
  c.lineTo(40, 46);
  c.bezierCurveTo(38, 40, 42, 30, 36, 12);
  c.fill();
  fillShaded(c, ellipseP(27, 16, 8, 10), shade2(s.bone, 0.1), [19, 6, 16, 20], 1.2);
  glow(c, 24, 16, 1.4, s.eye, 7);
  glow(c, 30, 16, 1.4, s.eye, 7);
  return { x: 27, y: 6, r: 8, horns: true };
};

const yeti: Draw = (c, s) => {
  const f = s.fur;
  fillShaded(c, ellipseP(28, 78, 8, 9), f, [20, 69, 16, 18], 1.3);
  fillShaded(c, ellipseP(48, 78, 8, 9), f, [40, 69, 16, 18], 1.3);
  const body = path((p) => {
    p.moveTo(12, 76);
    p.bezierCurveTo(4, 40, 18, 20, 38, 20);
    p.bezierCurveTo(58, 20, 72, 40, 64, 76);
    p.closePath();
  });
  fillShaded(c, body, f, [4, 20, 68, 56], 2);
  c.strokeStyle = 'rgba(80,90,110,0.45)';
  c.lineWidth = 1;
  for (let i = 0; i < 10; i++) {
    const x = 14 + ((i * 23) % 48);
    const y = 34 + ((i * 13) % 36);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x - 2, y + 5);
    c.stroke();
  }
  limb(c, [14, 36, 4, 60, 6, 74], 8, f);
  limb(c, [62, 36, 72, 60, 70, 74], 8, f);
  fillShaded(c, ellipseP(38, 30, 10, 9), 0x4a5060, [28, 21, 20, 18], 1.4);
  glow(c, 34, 28, 1.7, s.eye, 7);
  glow(c, 42, 28, 1.7, s.eye, 7);
  c.fillStyle = '#100c10';
  c.beginPath();
  c.ellipse(38, 35, 4, 2.4, 0, 0, Math.PI * 2);
  c.fill();
  return { x: 38, y: 22, r: 12 };
};

const imp: Draw = (c, s) => {
  // 작은 날개
  for (const sgn of [-1, 1]) fillShaded(c, poly([22 + sgn * 4, 20, 22 + sgn * 20, 6, 22 + sgn * 16, 20, 22 + sgn * 18, 28]), shade2(s.flesh, -0.25), [sgn < 0 ? 2 : 22, 6, 20, 22], 1);
  limb(c, [18, 36, 14, 48], 3, s.flesh);
  limb(c, [26, 36, 30, 48], 3, s.flesh);
  fillShaded(c, ellipseP(22, 28, 9, 10), s.flesh, [13, 18, 18, 20], 1.4);
  limb(c, [14, 26, 6, 32], 2.5, s.flesh);
  limb(c, [30, 26, 38, 30], 2.5, s.flesh);
  glow(c, 38, 28, 2.5, s.magic, 10);
  // 꼬리
  limb(c, [26, 36, 36, 42, 40, 38], 1.5, s.flesh);
  fillShaded(c, ellipseP(22, 14, 7, 7), s.flesh, [15, 7, 14, 14], 1.2);
  glow(c, 19.5, 14, 1.4, s.eye, 6);
  glow(c, 24.5, 14, 1.4, s.eye, 6);
  return { x: 22, y: 8, r: 7, horns: true };
};

const hound: Draw = (c, s) => {
  const f = s.fur;
  limb(c, [14, 28, 10, 42], 4, shade2(f, -0.2));
  limb(c, [22, 30, 20, 42], 4, shade2(f, -0.2));
  limb(c, [44, 30, 46, 42], 4, shade2(f, -0.2));
  limb(c, [50, 28, 54, 42], 4, shade2(f, -0.2));
  const body = path((p) => {
    p.moveTo(8, 24);
    p.quadraticCurveTo(16, 10, 34, 14);
    p.quadraticCurveTo(50, 10, 56, 22);
    p.quadraticCurveTo(56, 32, 46, 32);
    p.lineTo(16, 32);
    p.quadraticCurveTo(6, 32, 8, 24);
  });
  fillShaded(c, body, f, [6, 10, 50, 22], 1.5);
  // 등뼈 가시
  for (let i = 0; i < 5; i++) fillShaded(c, poly([16 + i * 7, 15, 19 + i * 7, 4, 22 + i * 7, 15]), s.bone, [16 + i * 7, 4, 6, 11], 0.8);
  limb(c, [8, 24, 2, 16], 3, f);
  fillShaded(c, poly([50, 16, 54, 6, 57, 14, 64, 22, 60, 28, 52, 26]), f, [50, 6, 14, 22], 1.5);
  glow(c, 57, 17, 1.8, s.eye, 8);
  return { x: 56, y: 12, r: 5 };
};

const demon: Draw = (c, s) => {
  for (const sgn of [-1, 1]) fillShaded(c, poly([42 + sgn * 12, 32, 42 + sgn * 40, 10, 42 + sgn * 34, 36, 42 + sgn * 40, 52, 42 + sgn * 24, 48]), shade2(s.flesh, -0.3), [sgn < 0 ? 2 : 42, 10, 40, 42], 1.4);
  limb(c, [32, 72, 28, 98], 8, shade2(s.flesh, -0.15));
  limb(c, [52, 72, 56, 98], 8, shade2(s.flesh, -0.15));
  fillShaded(c, ellipseP(42, 56, 22, 24), s.flesh, [20, 32, 44, 48], 2);
  limb(c, [22, 46, 10, 68, 14, 80], 7, s.flesh);
  limb(c, [62, 46, 74, 68, 70, 80], 7, s.flesh);
  fillShaded(c, ellipseP(42, 26, 12, 12), s.flesh, [30, 14, 24, 24], 1.6);
  glow(c, 37, 26, 2, s.eye, 8);
  glow(c, 47, 26, 2, s.eye, 8);
  limb(c, [34, 18, 26, 8, 26, 0], 3.5, 0x2a1a14);
  limb(c, [50, 18, 58, 8, 58, 0], 3.5, 0x2a1a14);
  return { x: 42, y: 16, r: 12 };
};

const eye: Draw = (c, s) => {
  limb(c, [25, 78, 24, 56, 27, 38], 7, s.flesh);
  for (const [x0, x1] of [[20, 8], [30, 42]]) limb(c, [25, 74, (x0 + x1) / 2, 70, x1, 78], 3, s.flesh);
  fillShaded(c, ellipseP(25, 24, 18, 18), s.flesh, [7, 6, 36, 36], 1.6);
  c.fillStyle = '#f0e8e0';
  c.beginPath();
  c.ellipse(25, 24, 13, 12, 0, 0, Math.PI * 2);
  c.fill();
  c.save();
  c.shadowColor = s.magic;
  c.shadowBlur = 12;
  c.fillStyle = s.magic;
  c.beginPath();
  c.arc(25, 24, 6, 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.fillStyle = '#080308';
  c.beginPath();
  c.ellipse(25, 24, 2, 5, 0, 0, Math.PI * 2);
  c.fill();
  return { x: 25, y: 8, r: 10 };
};

/** 색 계산용 (shade는 문자열을 돌려주므로 숫자 버전) */
function shade2(hex: number, amt: number): number {
  const m = shade(hex, amt).match(/\d+/g)!.map(Number);
  return (m[0] << 16) | (m[1] << 8) | m[2];
}

// ─────────────────────────────── 지역 피부 덧칠 ───────────────────────────────

/** 그려진 모양 위에만 덧칠 (source-atop) */
function overlay(c: Ctx, w: number, h: number, skin: SkinId, head: Head, seed: number): void {
  const rnd = (i: number) => {
    const x = Math.sin(seed * 91.7 + i * 12.13) * 43758.5;
    return x - Math.floor(x);
  };
  c.save();
  c.globalCompositeOperation = 'source-atop';
  if (skin === 'snow') {
    // 위쪽에 서리·눈이 덮임
    const g = c.createLinearGradient(0, 0, 0, h * 0.55);
    g.addColorStop(0, 'rgba(235,248,255,0.5)');
    g.addColorStop(1, 'rgba(200,230,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(245,252,255,0.9)';
    c.beginPath();
    c.ellipse(head.x, head.y - head.r * 0.2, head.r * 0.9, head.r * 0.45, 0, Math.PI, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(40,70,110,0.18)';
    c.fillRect(0, 0, w, h);
  } else if (skin === 'hell') {
    // 아래에서 올라오는 불빛 + 그을음 + 용암 균열
    const g = c.createLinearGradient(0, h, 0, h * 0.3);
    g.addColorStop(0, 'rgba(255,90,20,0.45)');
    g.addColorStop(1, 'rgba(255,60,10,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const lines: number[][] = [];
    for (let i = 0; i < 3; i++) {
      const x = w * (0.25 + rnd(i) * 0.5);
      const y = h * (0.35 + rnd(i + 5) * 0.4);
      lines.push([x, y, x + (rnd(i + 9) - 0.5) * 8, y + 6, x + (rnd(i + 13) - 0.5) * 8, y + 12]);
    }
    lavaCracks(c, lines);
  } else if (skin === 'swamp') {
    // 이끼 얼룩 + 흘러내리는 점액
    c.fillStyle = 'rgba(40,70,20,0.45)';
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.ellipse(w * (0.2 + rnd(i) * 0.6), h * (0.3 + rnd(i + 3) * 0.5), 3 + rnd(i + 6) * 4, 2 + rnd(i + 7) * 3, rnd(i) * 3, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = 'rgba(150,220,70,0.55)';
    for (let i = 0; i < 3; i++) {
      const x = w * (0.25 + rnd(i + 20) * 0.5);
      const y = h * (0.3 + rnd(i + 23) * 0.3);
      c.beginPath();
      c.ellipse(x, y, 1.5, 4 + rnd(i) * 4, 0, 0, Math.PI * 2);
      c.fill();
    }
    const g = c.createLinearGradient(0, h, 0, h * 0.6);
    g.addColorStop(0, 'rgba(30,40,10,0.55)');
    g.addColorStop(1, 'rgba(30,40,10,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  } else if (skin === 'desert') {
    // 모래 먼지 + 따뜻한 햇빛
    const g = c.createLinearGradient(0, h, 0, h * 0.55);
    g.addColorStop(0, 'rgba(200,160,90,0.5)');
    g.addColorStop(1, 'rgba(200,160,90,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,200,120,0.12)';
    c.fillRect(0, 0, w, h);
  } else if (skin === 'rift') {
    c.fillStyle = 'rgba(150,60,200,0.22)';
    c.fillRect(0, 0, w, h);
    c.restore();
    c.save();
    c.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 2; i++) {
      const x = w * (0.3 + rnd(i + 30) * 0.4);
      const y = h * (0.45 + rnd(i + 33) * 0.3);
      c.fillStyle = '#efe6ea';
      c.beginPath();
      c.arc(x, y, 2.2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#b030e0';
      c.beginPath();
      c.arc(x, y, 1, 0, Math.PI * 2);
      c.fill();
    }
  } else if (skin === 'necro') {
    // 소환수: 아래쪽에 초록빛 영혼 기운
    const g = c.createLinearGradient(0, h, 0, h * 0.5);
    g.addColorStop(0, 'rgba(80,255,150,0.35)');
    g.addColorStop(1, 'rgba(80,255,150,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  } else {
    // 숲: 아래쪽 흙·때
    const g = c.createLinearGradient(0, h, 0, h * 0.6);
    g.addColorStop(0, 'rgba(20,16,10,0.5)');
    g.addColorStop(1, 'rgba(20,16,10,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
  c.restore();
  // 지옥: 사람 모양 몹에는 작은 뿔
  if (skin === 'hell' && head.horns) {
    limb(c, [head.x - head.r * 0.5, head.y + 1, head.x - head.r * 0.9, head.y - head.r * 0.5, head.x - head.r * 0.7, head.y - head.r], 1.6, 0x1a0c08);
    limb(c, [head.x + head.r * 0.5, head.y + 1, head.x + head.r * 0.9, head.y - head.r * 0.5, head.x + head.r * 0.7, head.y - head.r], 1.6, 0x1a0c08);
  }
  // 설원: 고드름
  if (skin === 'snow') {
    c.fillStyle = 'rgba(210,240,255,0.9)';
    for (let i = 0; i < 3; i++) {
      const x = head.x + (i - 1) * head.r * 0.6;
      const y = head.y + head.r * 0.9;
      c.beginPath();
      c.moveTo(x - 1, y);
      c.lineTo(x, y + 3 + rnd(i + 40) * 3);
      c.lineTo(x + 1, y);
      c.fill();
    }
  }
}

const BASES: Record<string, { w: number; h: number; draw: Draw }> = {
  ghoul: { w: 52, h: 60, draw: ghoul },
  wolf: { w: 64, h: 40, draw: wolf },
  skeleton: { w: 44, h: 64, draw: skeleton },
  archer: { w: 48, h: 64, draw: archer },
  cultist: { w: 48, h: 68, draw: cultist },
  bloater: { w: 60, h: 60, draw: bloater },
  troll: { w: 72, h: 84, draw: troll },
  shaman: { w: 48, h: 66, draw: shaman },
  insect: { w: 48, h: 32, draw: insect },
  toad: { w: 64, h: 48, draw: toad },
  hag: { w: 52, h: 70, draw: hag },
  bogbeast: { w: 84, h: 80, draw: bogbeast },
  mummy: { w: 44, h: 66, draw: mummy },
  scarab: { w: 56, h: 36, draw: scarab },
  jackal: { w: 50, h: 72, draw: jackal },
  golem: { w: 80, h: 92, draw: golem },
  bonegolem: { w: 108, h: 104, draw: golem },
  wraith: { w: 54, h: 76, draw: wraith },
  yeti: { w: 76, h: 88, draw: yeti },
  imp: { w: 44, h: 50, draw: imp },
  hound: { w: 64, h: 44, draw: hound },
  demon: { w: 84, h: 100, draw: demon },
  eye: { w: 50, h: 80, draw: eye },
};


/** 텍스처 키: art_<기본몹>_<지역> */
export function monsterArtKey(base: string, skin: SkinId): string {
  return `art_${base}_${skin}`;
}

/** 필요한 (기본몹, 지역) 조합만 그린다 */
export function makeMonsterArt(scene: Phaser.Scene, combos: [string, SkinId][]): void {
  const R = MONSTER_ART_RES;
  let seed = 1;
  for (const [base, skin] of combos) {
    const b = BASES[base];
    if (!b) continue;
    const s = seed++;
    canvasTex(scene, monsterArtKey(base, skin), b.w * R, b.h * R, (c) => {
      c.scale(R, R);
      const head = b.draw(c, SKINS[skin], b.w, b.h);
      overlay(c, b.w, b.h, skin, head, s);
    });
  }
}
