// 마을 시설물 그림 (유저 요청: 마을 건물 다듬기). 키와 크기는 예전 그대로.
// 천막·울타리·상자·보물상자·모루·모닥불·문·횃불을 명암·윤곽선 있게 다시 그린다.

import Phaser from 'phaser';
import { canvasTex, ellipseP, fillShaded, limb, path, poly, type Ctx } from './bossArt';

const WOOD = 0x4a3424;
const DARK_WOOD = 0x30221a;
const IRON = 0x4a4a52;

function planks(c: Ctx, x: number, y: number, w: number, h: number, n: number, color: number): void {
  for (let i = 0; i < n; i++) {
    const pw = w / n;
    fillShaded(c, path((p) => p.rect(x + i * pw, y, pw - 0.6, h)), i % 2 ? color : DARK_WOOD, [x + i * pw, y, pw, h], 0.8);
  }
}

function tent(scene: Phaser.Scene, v: number) {
  canvasTex(scene, `tent_${v}`, 110, 90, (c) => {
    const cloth = v === 0 ? 0x5a4a38 : 0x4a3a30;
    // 뒤쪽 천
    fillShaded(c, poly([12, 86, 55, 10, 98, 86]), cloth, [12, 10, 86, 76], 1.4);
    // 기운 자국 (덧댄 천)
    fillShaded(c, poly([66, 50, 78, 52, 76, 64, 64, 62]), v === 0 ? 0x6a5040 : 0x5a4030, [64, 50, 14, 14], 0.8);
    c.setLineDash([1.5, 1.5]);
    c.strokeStyle = 'rgba(220,200,160,0.4)';
    c.lineWidth = 0.6;
    c.strokeRect(65, 51, 12, 12);
    c.setLineDash([]);
    // 주름
    c.strokeStyle = 'rgba(0,0,0,0.35)';
    c.lineWidth = 1;
    for (const x of [30, 44, 66, 80]) {
      c.beginPath();
      c.moveTo(55, 12);
      c.lineTo(x, 84);
      c.stroke();
    }
    // 입구 (어두운 안쪽)
    c.fillStyle = '#0c0806';
    c.beginPath();
    c.moveTo(44, 86);
    c.lineTo(55, 44);
    c.lineTo(66, 86);
    c.fill();
    // 젖혀 묶은 입구 천
    fillShaded(c, poly([55, 44, 42, 86, 36, 86]), cloth, [36, 44, 19, 42], 0.8);
    // 기둥과 밧줄
    limb(c, [55, 14, 55, 2], 2.5, DARK_WOOD);
    limb(c, [14, 86, 4, 88], 1, 0x8a7a60);
    limb(c, [96, 86, 106, 88], 1, 0x8a7a60);
    // 너덜한 깃발
    fillShaded(c, poly([55, 3, 66, 5, 62, 8, 66, 11, 55, 10]), 0x6a1a18, [55, 3, 11, 8], 0.6);
  });
}

function fence(scene: Phaser.Scene, v: number) {
  canvasTex(scene, `fence_${v}`, 50, 40, (c) => {
    // 뾰족한 말뚝 울타리 + 가로 묶음
    for (let i = 0; i < 5; i++) {
      const x = 4 + i * 9.5;
      const h = 28 + ((i * 7 + v * 3) % 6);
      fillShaded(c, poly([x, 38, x, 38 - h + 5, x + 3.5, 38 - h, x + 7, 38 - h + 5, x + 7, 38]), i % 2 ? WOOD : DARK_WOOD, [x, 38 - h, 7, h], 0.9);
    }
    fillShaded(c, path((p) => p.rect(2, 20, 46, 3)), DARK_WOOD, [2, 20, 46, 3], 0.7);
    c.strokeStyle = 'rgba(150,130,100,0.7)';
    c.lineWidth = 0.8;
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.moveTo(6 + i * 9.5, 19);
      c.lineTo(9 + i * 9.5, 24);
      c.stroke();
    }
  });
}

function crate(scene: Phaser.Scene) {
  canvasTex(scene, 'crate', 40, 40, (c) => {
    // 비스듬한 나무 상자 (윗면 + 앞면)
    fillShaded(c, poly([6, 14, 20, 8, 34, 14, 20, 20]), 0x6a4c34, [6, 8, 28, 12], 1);
    planks(c, 6, 14, 14, 22, 3, WOOD);
    fillShaded(c, poly([20, 20, 34, 14, 34, 32, 20, 38]), DARK_WOOD, [20, 14, 14, 24], 1);
    c.strokeStyle = 'rgba(0,0,0,0.6)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(6, 14);
    c.lineTo(20, 36);
    c.moveTo(20, 20);
    c.lineTo(34, 32);
    c.stroke();
    for (const [x, y] of [[8, 16], [18, 34], [32, 16], [32, 30]]) fillShaded(c, ellipseP(x, y, 1, 1), IRON, [x - 1, y - 1, 2, 2], 0.3);
  });
}

function chest(scene: Phaser.Scene) {
  canvasTex(scene, 'chest', 54, 44, (c) => {
    // 철띠 두른 보물상자
    fillShaded(c, path((p) => { p.moveTo(6, 20); p.quadraticCurveTo(27, 4, 48, 20); p.closePath(); }), 0x5a3a22, [6, 8, 42, 12], 1.2);
    planks(c, 6, 20, 42, 20, 5, WOOD);
    for (const x of [10, 25, 40]) fillShaded(c, path((p) => p.rect(x, 12, 4, 28)), IRON, [x, 12, 4, 28], 0.7);
    fillShaded(c, path((p) => p.rect(6, 19, 42, 3)), IRON, [6, 19, 42, 3], 0.7);
    fillShaded(c, path((p) => p.rect(23, 21, 8, 9)), 0xb08a3a, [23, 21, 8, 9], 0.8);
    c.fillStyle = '#100804';
    c.fillRect(26, 24, 2, 4);
  });
}

function anvil(scene: Phaser.Scene) {
  canvasTex(scene, 'anvil', 60, 44, (c) => {
    // 나무 그루터기 받침 위 모루
    fillShaded(c, path((p) => { p.moveTo(18, 42); p.lineTo(20, 26); p.lineTo(40, 26); p.lineTo(42, 42); p.closePath(); }), DARK_WOOD, [18, 26, 24, 16], 1);
    fillShaded(c, ellipseP(30, 26, 11, 3), 0x6a5038, [19, 23, 22, 6], 0.8);
    fillShaded(c, path((p) => { p.moveTo(22, 24); p.lineTo(24, 16); p.lineTo(36, 16); p.lineTo(38, 24); p.closePath(); }), 0x2e2e34, [22, 16, 16, 8], 1);
    fillShaded(c, path((p) => { p.moveTo(10, 10); p.quadraticCurveTo(4, 12, 2, 8); p.lineTo(14, 6); p.lineTo(46, 6); p.lineTo(52, 9); p.lineTo(46, 16); p.lineTo(14, 16); p.closePath(); }), 0x3a3a42, [2, 6, 50, 10], 1.2);
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(14, 6.6);
    c.lineTo(46, 6.6);
    c.stroke();
    // 달군 쇠 (은은한 빛)
    c.save();
    c.shadowColor = '#ff6010';
    c.shadowBlur = 6;
    fillShaded(c, path((p) => p.rect(26, 3.5, 10, 2.5)), 0xd05010, [26, 3.5, 10, 2.5], 0.4);
    c.restore();
  });
}

function campfire(scene: Phaser.Scene) {
  canvasTex(scene, 'campfire', 70, 60, (c) => {
    // 돌 원
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const x = 35 + Math.cos(a) * 24;
      const y = 48 + Math.sin(a) * 8;
      fillShaded(c, ellipseP(x, y, 5, 3.5), 0x5a5650, [x - 5, y - 3.5, 10, 7], 0.8);
    }
    // 장작
    limb(c, [20, 50, 50, 42], 4, DARK_WOOD);
    limb(c, [22, 42, 50, 50], 4, WOOD);
    // 불꽃 (겹겹이)
    const flame = (h: number, w: number, color: string) => {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(35 - w, 47);
      c.quadraticCurveTo(35 - w * 1.2, 47 - h * 0.5, 35 - w * 0.2, 47 - h * 0.8);
      c.quadraticCurveTo(35, 47 - h * 1.05, 35 + w * 0.3, 47 - h * 0.75);
      c.quadraticCurveTo(35 + w * 1.2, 47 - h * 0.5, 35 + w, 47);
      c.closePath();
      c.fill();
    };
    c.save();
    c.shadowColor = '#ff6010';
    c.shadowBlur = 14;
    flame(34, 12, 'rgba(200,50,10,0.9)');
    c.restore();
    flame(26, 9, 'rgba(255,120,20,0.95)');
    flame(16, 5, 'rgba(255,220,120,0.95)');
  });
}

function gateArch(scene: Phaser.Scene) {
  canvasTex(scene, 'gate_arch', 120, 120, (c) => {
    // 통나무 기둥 두 개 + 가로대 + 해골 장식 + 늘어진 깃발
    for (const x of [14, 98]) {
      fillShaded(c, path((p) => p.rect(x, 18, 9, 100)), WOOD, [x, 18, 9, 100], 1.2);
      c.strokeStyle = 'rgba(0,0,0,0.4)';
      c.lineWidth = 0.8;
      for (let y = 26; y < 116; y += 9) {
        c.beginPath();
        c.moveTo(x + 1, y);
        c.lineTo(x + 8, y + 2);
        c.stroke();
      }
    }
    fillShaded(c, path((p) => { p.moveTo(6, 22); p.lineTo(114, 22); p.lineTo(112, 30); p.lineTo(8, 30); p.closePath(); }), DARK_WOOD, [6, 22, 108, 8], 1.2);
    fillShaded(c, path((p) => p.rect(12, 14, 96, 6)), WOOD, [12, 14, 96, 6], 1);
    // 해골
    fillShaded(c, ellipseP(60, 18, 7, 7.5), 0xc8bca0, [53, 10, 14, 15], 1);
    c.fillStyle = '#120806';
    c.beginPath();
    c.ellipse(57, 17, 2, 2.4, 0, 0, Math.PI * 2);
    c.ellipse(63, 17, 2, 2.4, 0, 0, Math.PI * 2);
    c.fill();
    // 깃발
    for (const x of [30, 84]) fillShaded(c, poly([x - 6, 30, x + 6, 30, x + 6, 62, x, 56, x - 6, 62]), 0x5a1414, [x - 6, 30, 12, 32], 0.8);
    // 밧줄 묶음
    for (const x of [18, 102]) limb(c, [x - 4, 24, x + 4, 28], 1.2, 0x8a7a60);
  });
}

function torch(scene: Phaser.Scene) {
  canvasTex(scene, 'torch', 20, 70, (c) => {
    limb(c, [10, 68, 10, 16], 3, DARK_WOOD);
    fillShaded(c, path((p) => p.rect(6.5, 12, 7, 6)), IRON, [6.5, 12, 7, 6], 0.7);
    c.save();
    c.shadowColor = '#ff7010';
    c.shadowBlur = 10;
    c.fillStyle = 'rgba(255,110,20,0.95)';
    c.beginPath();
    c.moveTo(5, 13);
    c.quadraticCurveTo(4, 4, 10, 0);
    c.quadraticCurveTo(16, 4, 15, 13);
    c.fill();
    c.restore();
    c.fillStyle = 'rgba(255,220,130,0.95)';
    c.beginPath();
    c.moveTo(8, 12);
    c.quadraticCurveTo(8, 7, 10, 4);
    c.quadraticCurveTo(12, 7, 12, 12);
    c.fill();
  });
}

/** 다시 그린 시설물 키 (이것들은 덧칠 명암을 또 하지 않는다) */
export const TOWN_ART_KEYS = ['tent_0', 'tent_1', 'fence_0', 'fence_1', 'crate', 'chest', 'anvil', 'campfire', 'gate_arch', 'torch'];

export function makeTownArt(scene: Phaser.Scene): void {
  tent(scene, 0);
  tent(scene, 1);
  fence(scene, 0);
  fence(scene, 1);
  crate(scene);
  chest(scene);
  anvil(scene);
  campfire(scene);
  gateArch(scene);
  torch(scene);
}
