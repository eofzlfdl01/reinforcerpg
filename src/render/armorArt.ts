// 방어구 디자인 그림 (data/armorLooks.ts). 몸에 입은 모습과 아이템 아이콘이 같은 그림을 쓴다.
// 좌표 = 캐릭터 부위 그림 기준 (48×76): 머리 (24,17) 반지름 8, 몸통 x 10~38 · y 25~56, 손 y 42~52, 발 y 63~75.

import { ARMOR_COLORS, ARMOR_DESIGNS, type ArmorLook, type LookPart } from '../data/armorLooks';
import { ellipseP, fillShaded, path, poly } from './bossArt';

type Ctx = CanvasRenderingContext2D;
type Box = [number, number, number, number];

function rr(x: number, y: number, w: number, h: number, r: number): Path2D {
  return path((p) => {
    p.moveTo(x + r, y);
    p.arcTo(x + w, y, x + w, y + h, r);
    p.arcTo(x + w, y + h, x, y + h, r);
    p.arcTo(x, y + h, x, y, r);
    p.arcTo(x, y, x + w, y, r);
    p.closePath();
  });
}

function sh(g: Ctx, p: Path2D, c: number, box: Box, o = 1): void {
  fillShaded(g, p, c, box, o);
}

function dk(c: number, k: number): number {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
}

const LEATHER = 0x3e2a1c;
const BONE = 0xc8bca0;
const GOLD = 0xc8a040;

// ─────────────────────────────── 몸통 ───────────────────────────────

function chest(g: Ctx, d: number, c: number): void {
  switch (d) {
    case 0: // 가죽 조끼: 가운데 끈, 바느질
      sh(g, rr(11, 26, 26, 30, 5), c, [11, 26, 26, 30], 1.2);
      g.strokeStyle = 'rgba(20,10,4,0.7)';
      g.lineWidth = 1;
      for (let y = 30; y < 50; y += 4) {
        g.beginPath();
        g.moveTo(22, y);
        g.lineTo(26, y + 2);
        g.moveTo(26, y);
        g.lineTo(22, y + 2);
        g.stroke();
      }
      g.setLineDash([1.5, 1.5]);
      g.strokeStyle = 'rgba(220,190,140,0.35)';
      g.strokeRect(13, 28, 22, 26);
      g.setLineDash([]);
      sh(g, ellipseP(12, 28, 5, 3.5), dk(c, 0.85), [7, 24, 10, 8], 1);
      sh(g, ellipseP(36, 28, 5, 3.5), dk(c, 0.85), [31, 24, 10, 8], 1);
      sh(g, rr(11, 46, 26, 4, 1), LEATHER, [11, 46, 26, 4], 0.8);
      break;
    case 1: // 사슬 갑옷: 엉덩이까지 내려오는 사슬, 가죽 띠
      sh(g, poly([11, 26, 37, 26, 39, 60, 9, 60]), c, [9, 26, 30, 34], 1.2);
      g.fillStyle = 'rgba(10,10,14,0.5)';
      for (let y = 27; y < 60; y += 2.2) for (let x = 10 + ((y * 0.45) % 2); x < 38; x += 2.2) g.fillRect(x, y, 1, 1);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      for (let y = 28; y < 60; y += 4.4) g.fillRect(10, y, 28, 0.6);
      sh(g, rr(10, 46, 28, 4, 1), LEATHER, [10, 46, 28, 4], 0.8);
      sh(g, rr(22, 45.5, 4, 5, 1), GOLD, [22, 45.5, 4, 5], 0.6);
      sh(g, ellipseP(12, 28, 6, 4), c, [6, 24, 12, 8], 1);
      sh(g, ellipseP(36, 28, 6, 4), c, [30, 24, 12, 8], 1);
      break;
    case 2: // 판금 흉갑: 가슴 능선, 둥근 어깨 갑주, 허리 판
      sh(g, path((p) => { p.moveTo(11, 28); p.quadraticCurveTo(24, 22, 37, 28); p.lineTo(35, 48); p.quadraticCurveTo(24, 52, 13, 48); p.closePath(); }), c, [11, 22, 26, 30], 1.3);
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(24, 26);
      g.lineTo(24, 48);
      g.stroke();
      for (const y of [48, 52]) sh(g, path((p) => { p.moveTo(12, y); p.quadraticCurveTo(24, y + 3, 36, y); p.lineTo(35, y + 4); p.quadraticCurveTo(24, y + 7, 13, y + 4); p.closePath(); }), dk(c, 0.9), [12, y, 24, 7], 0.8);
      for (const x of [10, 38]) {
        sh(g, ellipseP(x, 28, 8, 6), c, [x - 8, 22, 16, 12], 1.1);
        sh(g, ellipseP(x, 31, 6, 3.5), dk(c, 0.85), [x - 6, 27, 12, 8], 0.8);
      }
      break;
    case 3: // 비늘 갑옷: 겹겹이 비늘, 각진 어깨
      sh(g, rr(11, 26, 26, 31, 4), dk(c, 0.8), [11, 26, 26, 31], 1.2);
      for (let row = 0; row < 7; row++) {
        for (let k = 0; k < 6; k++) {
          const x = 13 + k * 4 + (row % 2) * 2;
          const y = 28 + row * 4;
          if (x > 35) continue;
          sh(g, path((p) => { p.moveTo(x - 2.2, y); p.lineTo(x + 2.2, y); p.quadraticCurveTo(x + 2.2, y + 4, x, y + 4.8); p.quadraticCurveTo(x - 2.2, y + 4, x - 2.2, y); }), c, [x - 2.2, y, 4.4, 4.8], 0.5);
        }
      }
      sh(g, poly([4, 30, 12, 22, 18, 28, 12, 34]), c, [4, 22, 14, 12], 1);
      sh(g, poly([44, 30, 36, 22, 30, 28, 36, 34]), c, [30, 22, 14, 12], 1);
      sh(g, rr(11, 50, 26, 4, 1), LEATHER, [11, 50, 26, 4], 0.8);
      break;
    case 4: // 뼈 갑옷: 어두운 천 위에 갈비뼈, 해골 어깨
      sh(g, rr(11, 26, 26, 30, 5), dk(c, 0.7), [11, 26, 26, 30], 1.2);
      g.strokeStyle = 'rgba(10,6,4,0.9)';
      g.lineWidth = 2.4;
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.moveTo(14, 30 + i * 5);
        g.quadraticCurveTo(24, 34 + i * 5, 34, 30 + i * 5);
        g.stroke();
      }
      g.strokeStyle = '#' + BONE.toString(16);
      g.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.moveTo(14, 30 + i * 5);
        g.quadraticCurveTo(24, 34 + i * 5, 34, 30 + i * 5);
        g.stroke();
      }
      sh(g, rr(23, 27, 2, 24, 1), BONE, [23, 27, 2, 24], 0.6);
      for (const x of [11, 37]) {
        sh(g, ellipseP(x, 27, 6, 5.5), BONE, [x - 6, 22, 12, 11], 1);
        g.fillStyle = '#100806';
        g.fillRect(x - 3, 26, 2, 2);
        g.fillRect(x + 1, 26, 2, 2);
      }
      break;
    case 5: // 로브: 발목까지, 허리띠, 높은 깃
      sh(g, poly([13, 26, 35, 26, 41, 73, 7, 73]), c, [7, 26, 34, 47], 1.3);
      g.strokeStyle = 'rgba(0,0,0,0.35)';
      g.lineWidth = 1;
      for (const x of [16, 24, 32]) {
        g.beginPath();
        g.moveTo(x, 50);
        g.lineTo(x + (x - 24) * 0.4, 72);
        g.stroke();
      }
      sh(g, rr(12, 44, 24, 3.5, 1), dk(c, 0.6), [12, 44, 24, 3.5], 0.8);
      sh(g, rr(21, 44, 4, 12, 1), GOLD, [21, 44, 4, 12], 0.6);
      sh(g, path((p) => { p.moveTo(14, 26); p.quadraticCurveTo(24, 32, 34, 26); p.lineTo(32, 23); p.quadraticCurveTo(24, 27, 16, 23); p.closePath(); }), dk(c, 0.8), [14, 23, 20, 9], 0.8);
      sh(g, ellipseP(13, 29, 5.5, 4), dk(c, 0.9), [7, 25, 12, 8], 1);
      sh(g, ellipseP(35, 29, 5.5, 4), dk(c, 0.9), [29, 25, 12, 8], 1);
      break;
    case 6: // 고딕 판금: 세로 홈, 목 보호대, 가시 어깨
      sh(g, path((p) => { p.moveTo(11, 28); p.quadraticCurveTo(24, 21, 37, 28); p.lineTo(35, 50); p.lineTo(24, 56); p.lineTo(13, 50); p.closePath(); }), c, [11, 21, 26, 35], 1.3);
      g.strokeStyle = 'rgba(0,0,0,0.45)';
      g.lineWidth = 0.8;
      for (const x of [16, 20, 24, 28, 32]) {
        g.beginPath();
        g.moveTo(x, 28);
        g.lineTo(24 + (x - 24) * 0.6, 52);
        g.stroke();
      }
      sh(g, rr(17, 22, 14, 5, 2), dk(c, 0.85), [17, 22, 14, 5], 0.8);
      for (const s of [-1, 1]) {
        const x = 24 + s * 14;
        sh(g, ellipseP(x, 28, 8, 6), dk(c, 0.9), [x - 8, 22, 16, 12], 1.1);
        sh(g, poly([x - 3, 24, x + s * 4, 12, x + 3, 24]), dk(c, 0.7), [x - 4, 12, 8, 12], 0.8);
        sh(g, poly([x + s * 3, 26, x + s * 10, 20, x + s * 6, 29]), dk(c, 0.7), [x - 10, 20, 20, 9], 0.8);
      }
      break;
    case 7: // 털가죽: 가죽 띠 + 어깨를 덮는 두툼한 털
      sh(g, rr(12, 28, 24, 28, 5), LEATHER, [12, 28, 24, 28], 1.2);
      g.strokeStyle = 'rgba(30,14,8,0.85)';
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(14, 30);
      g.lineTo(34, 48);
      g.stroke();
      sh(g, path((p) => {
        p.moveTo(4, 32);
        for (let i = 0; i <= 10; i++) p.lineTo(4 + i * 4, i % 2 ? 22 : 26);
        p.lineTo(44, 32);
        p.quadraticCurveTo(24, 40, 4, 32);
      }), c, [4, 22, 40, 18], 1);
      g.strokeStyle = 'rgba(255,240,220,0.18)';
      g.lineWidth = 0.6;
      for (let i = 0; i < 12; i++) {
        g.beginPath();
        g.moveTo(6 + i * 3.2, 26);
        g.lineTo(5 + i * 3.2, 31);
        g.stroke();
      }
      sh(g, rr(12, 46, 24, 4, 1), dk(LEATHER, 0.8), [12, 46, 24, 4], 0.8);
      break;
  }
}

// ─────────────────────────────── 투구 ───────────────────────────────

function helm(g: Ctx, d: number, c: number): void {
  const face = () => {
    g.fillStyle = '#0a0605';
    g.beginPath();
    g.ellipse(24, 18, 6, 5, 0, 0, Math.PI * 2);
    g.fill();
  };
  switch (d) {
    case 0: // 두건: 얼굴이 그늘에
      sh(g, path((p) => { p.moveTo(13, 27); p.quadraticCurveTo(11, 4, 24, 4); p.quadraticCurveTo(37, 4, 35, 27); p.closePath(); }), c, [11, 4, 26, 23], 1.2);
      face();
      sh(g, path((p) => { p.moveTo(12, 27); p.quadraticCurveTo(24, 31, 36, 27); p.lineTo(35, 25); p.quadraticCurveTo(24, 28, 13, 25); p.closePath(); }), dk(c, 0.8), [12, 25, 24, 6], 0.6);
      break;
    case 1: // 가죽 모자: 귀덮개
      sh(g, path((p) => { p.moveTo(14, 15); p.quadraticCurveTo(14, 4, 24, 4); p.quadraticCurveTo(34, 4, 34, 15); p.closePath(); }), c, [14, 4, 20, 11], 1.2);
      sh(g, rr(13, 13, 22, 3.5, 1.5), dk(c, 0.75), [13, 13, 22, 3.5], 0.8);
      sh(g, rr(13, 15, 4, 9, 2), c, [13, 15, 4, 9], 0.8);
      sh(g, rr(31, 15, 4, 9, 2), c, [31, 15, 4, 9], 0.8);
      break;
    case 2: // 코가리개 투구: 둥근 원뿔 + 코 보호대
      sh(g, path((p) => { p.moveTo(14, 16); p.quadraticCurveTo(14, 3, 24, 1); p.quadraticCurveTo(34, 3, 34, 16); p.closePath(); }), c, [14, 1, 20, 15], 1.2);
      sh(g, rr(13, 14, 22, 3, 1), dk(c, 0.8), [13, 14, 22, 3], 0.8);
      sh(g, rr(22.6, 15, 2.8, 8, 1), c, [22.6, 15, 2.8, 8], 0.7);
      break;
    case 3: // 대투구: 얼굴 전체, 눈 틈 + 숨구멍 십자
      sh(g, rr(14, 5, 20, 21, 3), c, [14, 5, 20, 21], 1.3);
      g.fillStyle = '#080608';
      g.fillRect(16.5, 13, 15, 2.4);
      g.fillRect(23, 15, 2, 6);
      g.fillStyle = 'rgba(0,0,0,0.5)';
      for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) g.fillRect(17 + k * 11, 18 + i * 2, 1, 1);
      g.strokeStyle = 'rgba(255,255,255,0.25)';
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(24, 6);
      g.lineTo(24, 12);
      g.stroke();
      break;
    case 4: // 뿔 투구
      for (const s of [-1, 1]) sh(g, path((p) => { p.moveTo(24 + s * 8, 12); p.quadraticCurveTo(24 + s * 17, 8, 24 + s * 15, -2); p.quadraticCurveTo(24 + s * 13, 6, 24 + s * 6, 8); p.closePath(); }), BONE, [s < 0 ? 7 : 30, -2, 11, 14], 0.8);
      sh(g, path((p) => { p.moveTo(14, 17); p.quadraticCurveTo(14, 4, 24, 4); p.quadraticCurveTo(34, 4, 34, 17); p.closePath(); }), c, [14, 4, 20, 13], 1.2);
      sh(g, rr(13, 15, 22, 3, 1), dk(c, 0.8), [13, 15, 22, 3], 0.8);
      break;
    case 5: // 해골 가면
      sh(g, path((p) => { p.moveTo(14, 20); p.quadraticCurveTo(13, 6, 24, 6); p.quadraticCurveTo(35, 6, 34, 20); p.quadraticCurveTo(30, 27, 24, 27); p.quadraticCurveTo(18, 27, 14, 20); }), BONE, [13, 6, 22, 21], 1.2);
      g.fillStyle = '#0a0405';
      g.beginPath();
      g.ellipse(20, 16, 2.8, 3.2, 0, 0, Math.PI * 2);
      g.ellipse(28, 16, 2.8, 3.2, 0, 0, Math.PI * 2);
      g.fill();
      g.fillRect(23.2, 19.5, 1.6, 2.5);
      for (let i = 0; i < 4; i++) g.fillRect(19.5 + i * 2.4, 23.5, 1, 2);
      sh(g, path((p) => { p.moveTo(13, 12); p.quadraticCurveTo(24, -1, 35, 12); p.lineTo(34, 8); p.quadraticCurveTo(24, -4, 14, 8); p.closePath(); }), c, [13, -4, 22, 16], 0.8);
      break;
    case 6: // 서클릿: 얼굴 보이고 이마에 보석
      sh(g, rr(14, 10, 20, 3, 1.4), c, [14, 10, 20, 3], 0.9);
      sh(g, poly([21, 10, 24, 5, 27, 10]), c, [21, 5, 6, 5], 0.7);
      g.save();
      g.shadowColor = '#a0d0ff';
      g.shadowBlur = 4;
      sh(g, ellipseP(24, 9, 1.6, 1.6), 0x6aa0e0, [22, 7, 4, 4], 0.5);
      g.restore();
      break;
    case 7: // 고딕 투구: 뾰족한 볏, 좁은 눈 틈
      sh(g, path((p) => { p.moveTo(14, 24); p.lineTo(14, 10); p.quadraticCurveTo(24, 0, 34, 10); p.lineTo(34, 24); p.quadraticCurveTo(24, 27, 14, 24); }), c, [14, 0, 20, 27], 1.3);
      sh(g, poly([22, 6, 24, -6, 26, 6]), dk(c, 0.7), [22, -6, 4, 12], 0.7);
      g.fillStyle = '#060406';
      g.beginPath();
      g.moveTo(16, 15);
      g.lineTo(24, 17);
      g.lineTo(32, 15);
      g.lineTo(32, 16.6);
      g.lineTo(24, 18.8);
      g.lineTo(16, 16.6);
      g.fill();
      break;
    case 8: // 부리 가면 (역병 의사 세트)
      sh(g, path((p) => { p.moveTo(13, 27); p.quadraticCurveTo(11, 4, 24, 4); p.quadraticCurveTo(37, 4, 35, 27); p.closePath(); }), c, [11, 4, 26, 23], 1.2);
      sh(g, path((p) => { p.moveTo(18, 15); p.quadraticCurveTo(24, 12, 30, 15); p.lineTo(26, 30); p.quadraticCurveTo(24, 34, 22, 30); p.closePath(); }), 0x8a7a5a, [18, 12, 12, 22], 1);
      g.save();
      g.shadowColor = '#b0ff60';
      g.shadowBlur = 4;
      for (const x of [20.5, 27.5]) sh(g, ellipseP(x, 15.5, 2, 2), 0x6a8a40, [x - 2, 13.5, 4, 4], 0.6);
      g.restore();
      break;
  }
}

// ─────────────────────────────── 장갑 · 신발 ───────────────────────────────

function gloves(g: Ctx, d: number, c: number): void {
  for (const x of [2, 36]) {
    switch (d) {
      case 0: // 가죽 감개
        sh(g, rr(x, 42, 10, 10, 3), c, [x, 42, 10, 10], 1);
        g.strokeStyle = 'rgba(20,10,4,0.6)';
        g.lineWidth = 0.8;
        for (let y = 43; y < 51; y += 2.5) {
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + 10, y + 1.5);
          g.stroke();
        }
        break;
      case 1: // 판금 건틀릿: 넓은 소매
        sh(g, poly([x - 1, 38, x + 11, 38, x + 10, 44, x, 44]), dk(c, 0.9), [x - 1, 38, 12, 6], 1);
        sh(g, rr(x, 43, 10, 9, 2), c, [x, 43, 10, 9], 1);
        g.fillStyle = 'rgba(0,0,0,0.4)';
        for (let i = 0; i < 3; i++) g.fillRect(x + 1.5 + i * 3, 48, 2, 0.8);
        break;
      case 2: // 사슬 장갑
        sh(g, rr(x, 41, 10, 11, 3), c, [x, 41, 10, 11], 1);
        g.fillStyle = 'rgba(10,10,14,0.55)';
        for (let y = 42; y < 51; y += 2) for (let k = x + 1; k < x + 10; k += 2) g.fillRect(k, y, 0.9, 0.9);
        break;
      case 3: // 뼈 발톱
        sh(g, rr(x, 42, 10, 9, 3), dk(c, 0.7), [x, 42, 10, 9], 1);
        for (let i = 0; i < 3; i++) sh(g, poly([x + 1.5 + i * 3.2, 50, x + 2.5 + i * 3.2, 56, x + 3.5 + i * 3.2, 50]), BONE, [x + 1.5 + i * 3.2, 50, 2, 6], 0.5);
        break;
      case 4: // 붕대
        sh(g, rr(x, 41, 10, 11, 3), c, [x, 41, 10, 11], 1);
        g.strokeStyle = 'rgba(255,240,220,0.3)';
        g.lineWidth = 1.2;
        for (let y = 42; y < 51; y += 2.4) {
          g.beginPath();
          g.moveTo(x, y + 1);
          g.lineTo(x + 10, y);
          g.stroke();
        }
        break;
    }
  }
}

function boots(g: Ctx, d: number, c: number): void {
  for (const x of [13, 25]) {
    switch (d) {
      case 0: // 가죽 장화
        sh(g, rr(x, 62, 10, 13, 2), c, [x, 62, 10, 13], 1);
        sh(g, rr(x - 0.5, 61, 11, 3, 1), dk(c, 0.8), [x - 0.5, 61, 11, 3], 0.7);
        break;
      case 1: // 판금 각반: 무릎 보호대
        sh(g, rr(x, 60, 10, 15, 2), c, [x, 60, 10, 15], 1);
        sh(g, ellipseP(x + 5, 60, 5.5, 3), dk(c, 0.9), [x - 0.5, 57, 11, 6], 0.8);
        g.strokeStyle = 'rgba(255,255,255,0.25)';
        g.lineWidth = 0.7;
        g.beginPath();
        g.moveTo(x + 5, 63);
        g.lineTo(x + 5, 72);
        g.stroke();
        break;
      case 2: // 감은 샌들
        sh(g, rr(x, 70, 10, 5, 1.5), LEATHER, [x, 70, 10, 5], 0.8);
        g.strokeStyle = '#' + c.toString(16).padStart(6, '0');
        g.lineWidth = 1.6;
        for (let y = 62; y < 72; y += 2.6) {
          g.beginPath();
          g.moveTo(x + 1, y);
          g.lineTo(x + 9, y + 1.5);
          g.stroke();
        }
        break;
      case 3: // 털 장화
        sh(g, rr(x, 64, 10, 11, 2), LEATHER, [x, 64, 10, 11], 1);
        sh(g, path((p) => { p.moveTo(x - 1.5, 66); for (let i = 0; i <= 5; i++) p.lineTo(x - 1.5 + i * 2.6, i % 2 ? 60 : 62); p.lineTo(x + 11.5, 66); p.closePath(); }), c, [x - 1.5, 60, 13, 6], 0.8);
        break;
      case 4: // 가시 각반
        sh(g, rr(x, 61, 10, 14, 2), c, [x, 61, 10, 14], 1);
        for (const y of [63, 68]) sh(g, poly([x + (x < 20 ? 0 : 10), y, x + (x < 20 ? -4 : 14), y + 1.5, x + (x < 20 ? 0 : 10), y + 3]), dk(c, 0.6), [x - 4, y, 18, 3], 0.5);
        break;
    }
  }
}

/** 디자인 하나 그리기 (부위 좌표계) */
export function drawArmorDesign(g: Ctx, part: LookPart, look: ArmorLook): void {
  const def = ARMOR_DESIGNS[part][look.design] ?? ARMOR_DESIGNS[part][0];
  const color = ARMOR_COLORS[def.mat][look.color % ARMOR_COLORS[def.mat].length];
  const d = Math.min(look.design, ARMOR_DESIGNS[part].length - 1);
  if (part === 'armor') chest(g, d, color);
  else if (part === 'helm') helm(g, d, color);
  else if (part === 'gloves') gloves(g, d, color);
  else boots(g, d, color);
}

/** 유니크 장식: 주황빛 테두리 번짐 + 빛나는 룬 (어떤 디자인에든 덧입힌다) */
export function uniqueAccent(g: Ctx, part: LookPart): void {
  const runes: Record<LookPart, [number, number][]> = {
    armor: [[18, 34], [30, 34], [24, 42]],
    helm: [[19, 9], [29, 9]],
    gloves: [[7, 47], [41, 47]],
    boots: [[18, 68], [30, 68]],
  };
  const rune = (w: number, color: string) => {
    g.strokeStyle = color;
    g.lineWidth = w;
    for (const [x, y] of runes[part]) {
      g.beginPath();
      g.moveTo(x - 1.4, y - 1.8);
      g.lineTo(x + 1.4, y);
      g.lineTo(x - 1.4, y + 1.8);
      g.moveTo(x, y - 2.2);
      g.lineTo(x, y + 2.2);
      g.stroke();
    }
  };
  g.save();
  g.globalCompositeOperation = 'source-atop';
  // 빛나는 룬: 넓고 흐린 빛 + 가늘고 밝은 선 (그림자 효과는 쓰지 않음: 전체가 물드는 문제)
  rune(2.6, 'rgba(255,120,20,0.35)');
  rune(0.9, 'rgba(255,190,90,1)');
  // 가장자리 금테 느낌: 아주 옅게
  const gr = g.createLinearGradient(0, 0, 0, 76);
  gr.addColorStop(0, 'rgba(255,140,30,0.08)');
  gr.addColorStop(0.5, 'rgba(255,140,30,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 48, 76);
  g.restore();
}

/** 아이콘용: 부위 그림을 잘라 64×64에 맞춰 그린다 (몸에 입은 모습과 같은 그림) */
export function armorIconCanvas(part: LookPart, look: ArmorLook): HTMLCanvasElement {
  const R = 4;
  const src = document.createElement('canvas');
  src.width = 48 * R;
  src.height = 84 * R;
  const sg = src.getContext('2d')!;
  sg.scale(R, R);
  sg.translate(0, 8);
  drawArmorDesign(sg, part, look);
  if (look.unique) uniqueAccent(sg, part);
  // 그려진 영역 찾기
  const data = sg.getImageData(0, 0, src.width, src.height).data;
  let x0 = src.width;
  let y0 = src.height;
  let x1 = 0;
  let y1 = 0;
  // 장갑은 한 손만 (두 손을 다 넣으면 너무 작아진다)
  const xMax = part === 'gloves' ? 16 * R : src.width;
  for (let y = 0; y < src.height; y += 2) {
    for (let x = 0; x < xMax; x += 2) {
      if (data[(y * src.width + x) * 4 + 3] > 20) {
        if (x < x0) x0 = x;
        if (y < y0) y0 = y;
        if (x > x1) x1 = x;
        if (y > y1) y1 = y;
      }
    }
  }
  const out = document.createElement('canvas');
  out.width = out.height = 64;
  if (x1 <= x0 || y1 <= y0) return out;
  const w = x1 - x0 + 2;
  const h = y1 - y0 + 2;
  const s = Math.min(54 / w, 54 / h);
  const og = out.getContext('2d')!;
  og.imageSmoothingQuality = 'high';
  og.drawImage(src, x0, y0, w, h, 32 - (w * s) / 2, 32 - (h * s) / 2, w * s, h * s);
  return out;
}
