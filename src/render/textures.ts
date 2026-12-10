// 임시 그래픽: 코드로 그린 도형을 텍스처로 만든다.
// 나중에 스프라이트 에셋으로 바꿀 때는 같은 텍스처 키(TEX)로 이미지를 로드하면 된다.

import Phaser from 'phaser';
import { ISO } from '../data/display';

export const TEX = {
  tiles: 'tiles',
  shadow: 'shadow',
  player: 'player_berserker',
  axe: 'weapon_axe',
  ghoul: 'mon_ghoul',
  wolf: 'mon_wolf',
  tree: (v: number) => `tree_${v}`,
  deadTree: (v: number) => `deadtree_${v}`,
  rock: (v: number) => `rock_${v}`,
  stump: 'stump',
  grass: (v: number) => `grass_${v}`,
  pebbles: 'pebbles',
  bones: (v: number) => `bones_${v}`,
  bloodDecal: (v: number) => `blood_${v}`,
  coin: 'coin',
  itemWeapon: 'item_weapon',
  itemArmor: 'item_armor',
  itemJewel: 'item_jewel',
  stone: 'stone',
  potion: 'potion',
  beam: 'beam',
  light: 'light',
  slash: 'slash',
  ring: 'ring',
  spark: 'spark',
  bloodDrop: 'blood_drop',
  dust: 'dust',
  fog: 'fog',
  crack: 'crack',
} as const;

export const TILE_FRAME = {
  ground: (v: number) => `g${v}`,
  forest: (v: number) => `f${v}`,
};

type G = Phaser.GameObjects.Graphics;

function gen(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: G) => void): void {
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
}

/** 단순한 결정적 난수 (텍스처 모양 변형용) */
function prng(seed: number) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function diamond(g: G, ox: number, oy: number, w: number, h: number) {
  g.beginPath();
  g.moveTo(ox + w / 2, oy);
  g.lineTo(ox + w, oy + h / 2);
  g.lineTo(ox + w / 2, oy + h);
  g.lineTo(ox, oy + h / 2);
  g.closePath();
  g.fillPath();
}

function makeTiles(scene: Phaser.Scene) {
  const W = ISO.tileWidth;
  const H = ISO.tileHeight;
  const groundColors = [0x2b2920, 0x29271f, 0x2f2b22, 0x26251d];
  const forestColors = [0x141611, 0x121410, 0x161812, 0x111310];
  const cellW = W + 4;
  const cellH = H + 4;
  gen(scene, TEX.tiles, cellW * 4, cellH * 2, (g) => {
    for (let i = 0; i < 4; i++) {
      const r = prng(i + 3);
      // 살짝 크게 그려서 타일 사이 틈을 없앤다
      g.fillStyle(groundColors[i], 1);
      diamond(g, i * cellW, 0, W + 4, H + 4);
      for (let k = 0; k < 14; k++) {
        g.fillStyle(r() < 0.5 ? 0x3a3428 : 0x1d1c16, 0.5);
        const px = i * cellW + 2 + W / 2 + (r() - 0.5) * W * 0.6;
        const py = 2 + H / 2 + (r() - 0.5) * H * 0.5;
        g.fillRect(px, py, 2, 1);
      }
      g.fillStyle(forestColors[i], 1);
      diamond(g, i * cellW, cellH, W + 4, H + 4);
      for (let k = 0; k < 10; k++) {
        g.fillStyle(0x1e2418, 0.6);
        const px = i * cellW + 2 + W / 2 + (r() - 0.5) * W * 0.6;
        const py = cellH + 2 + H / 2 + (r() - 0.5) * H * 0.5;
        g.fillRect(px, py, 3, 1);
      }
    }
  });
  const tex = scene.textures.get(TEX.tiles);
  for (let i = 0; i < 4; i++) {
    tex.add(TILE_FRAME.ground(i), 0, i * cellW, 0, cellW, cellH);
    tex.add(TILE_FRAME.forest(i), 0, i * cellW, cellH, cellW, cellH);
  }
}

function makeCharacters(scene: Phaser.Scene) {
  gen(scene, TEX.shadow, 48, 20, (g) => {
    g.fillStyle(0x000000, 0.25);
    g.fillEllipse(24, 10, 48, 20);
    g.fillStyle(0x000000, 0.35);
    g.fillEllipse(24, 10, 34, 13);
  });

  // 광전사: 털 어깨, 뿔 투구, 가죽 갑옷
  gen(scene, TEX.player, 48, 76, (g) => {
    g.fillStyle(0x1c1714, 1); // 다리
    g.fillRect(15, 52, 7, 22);
    g.fillRect(26, 52, 7, 22);
    g.fillStyle(0x2a1f18, 1); // 장화
    g.fillRect(14, 68, 9, 7);
    g.fillRect(25, 68, 9, 7);
    g.fillStyle(0x5a2f22, 1); // 몸통
    g.fillRoundedRect(11, 26, 26, 30, 5);
    g.fillStyle(0x3d1f17, 1);
    g.fillRect(11, 44, 26, 5); // 허리띠
    g.fillStyle(0x8c6a3a, 1);
    g.fillRect(21, 44, 6, 5);
    g.fillStyle(0x4b3f33, 1); // 털 어깨
    g.fillEllipse(12, 28, 16, 12);
    g.fillEllipse(36, 28, 16, 12);
    g.fillStyle(0x5e5143, 1);
    g.fillEllipse(12, 26, 10, 6);
    g.fillEllipse(36, 26, 10, 6);
    g.fillStyle(0xa58a72, 1); // 얼굴
    g.fillCircle(24, 17, 8);
    g.fillStyle(0x3b3b42, 1); // 투구
    g.fillRect(15, 8, 18, 9);
    g.fillStyle(0x55555e, 1);
    g.fillRect(15, 8, 18, 3);
    g.fillStyle(0x1a1a1a, 1);
    g.fillRect(19, 17, 10, 2); // 눈구멍
    g.fillStyle(0xd8cfbf, 1); // 뿔
    g.fillTriangle(15, 10, 8, 2, 15, 14);
    g.fillTriangle(33, 10, 40, 2, 33, 14);
  });

  // 도끼 (손잡이 아래쪽이 회전 중심)
  gen(scene, TEX.axe, 30, 64, (g) => {
    g.fillStyle(0x4a3424, 1);
    g.fillRect(13, 8, 4, 56);
    g.fillStyle(0x2c1f16, 1);
    g.fillRect(13, 52, 4, 3);
    g.fillRect(13, 58, 4, 3);
    g.fillStyle(0x8e8e96, 1);
    g.fillTriangle(17, 6, 30, 0, 30, 26);
    g.fillTriangle(17, 6, 17, 20, 30, 26);
    g.fillStyle(0xc9c9d2, 1);
    g.fillTriangle(28, 1, 30, 0, 30, 26);
    g.fillStyle(0x6a6a72, 1);
    g.fillTriangle(13, 8, 4, 4, 13, 16);
  });

  // 구울: 구부정한 회녹색 몸, 긴 팔, 붉은 눈
  gen(scene, TEX.ghoul, 52, 60, (g) => {
    g.fillStyle(0x3d4638, 1);
    g.fillRect(16, 42, 6, 17);
    g.fillRect(30, 42, 6, 17);
    g.fillStyle(0x56604c, 1);
    g.fillEllipse(26, 32, 30, 26);
    g.fillStyle(0x485140, 1);
    g.fillRect(6, 26, 6, 26); // 긴 팔
    g.fillRect(40, 26, 6, 26);
    g.fillStyle(0x2e3329, 1);
    g.fillTriangle(6, 52, 3, 58, 10, 56);
    g.fillTriangle(46, 52, 49, 58, 42, 56);
    g.fillStyle(0x6a7260, 1);
    g.fillCircle(26, 15, 9);
    g.fillStyle(0x2a1010, 1);
    g.fillRect(20, 19, 12, 4); // 입
    g.fillStyle(0xff3020, 1);
    g.fillCircle(22, 13, 2);
    g.fillCircle(30, 13, 2);
    g.fillStyle(0x3a4234, 1);
    g.fillRect(18, 30, 16, 2); // 갈비뼈
    g.fillRect(18, 35, 16, 2);
  });

  // 늑대 (옆모습, 오른쪽을 봄)
  gen(scene, TEX.wolf, 64, 40, (g) => {
    g.fillStyle(0x2b2a2e, 1);
    g.fillRect(14, 24, 5, 15);
    g.fillRect(22, 24, 5, 15);
    g.fillRect(40, 24, 5, 15);
    g.fillRect(47, 24, 5, 15);
    g.fillStyle(0x3b3a3f, 1);
    g.fillEllipse(32, 21, 40, 17);
    g.fillTriangle(10, 18, 0, 12, 12, 24); // 꼬리
    g.fillStyle(0x45444a, 1);
    g.fillEllipse(52, 14, 16, 13); // 머리
    g.fillTriangle(56, 10, 64, 17, 56, 20); // 주둥이
    g.fillStyle(0x2b2a2e, 1);
    g.fillTriangle(46, 9, 48, 0, 52, 8); // 귀
    g.fillTriangle(51, 8, 54, 0, 57, 9);
    g.fillStyle(0xff4a2a, 1);
    g.fillCircle(55, 12, 1.6);
    g.fillStyle(0x55545a, 1);
    g.fillEllipse(32, 15, 30, 6); // 등 털 하이라이트
  });
}

function makeProps(scene: Phaser.Scene) {
  for (let v = 0; v < 4; v++) {
    const r = prng(100 + v);
    // 숲 나무: 비틀린 줄기 + 칙칙한 잎 덩어리
    gen(scene, TEX.tree(v), 110, 170, (g) => {
      g.fillStyle(0x211b16, 1);
      g.fillTriangle(48, 170, 62, 170, 55, 60);
      g.fillTriangle(50, 170, 60, 170, 52 + (r() - 0.5) * 10, 40);
      g.lineStyle(4, 0x211b16, 1);
      for (let b = 0; b < 4; b++) {
        const by = 70 + b * 18;
        g.lineBetween(55, by, 55 + (r() - 0.5) * 70, by - 20 - r() * 20);
      }
      const blobs = [0x1c241a, 0x232b1e, 0x1a2017, 0x29301f];
      for (let k = 0; k < 9; k++) {
        g.fillStyle(blobs[k % 4], 1);
        g.fillCircle(55 + (r() - 0.5) * 70, 30 + r() * 60, 14 + r() * 14);
      }
      g.fillStyle(0x323a25, 0.6);
      for (let k = 0; k < 4; k++) g.fillCircle(45 + (r() - 0.5) * 40, 25 + r() * 30, 6 + r() * 6);
    });
    // 죽은 나무: 앙상한 가지
    gen(scene, TEX.deadTree(v), 100, 150, (g) => {
      g.fillStyle(0x34302b, 1);
      g.fillTriangle(42, 150, 58, 150, 50, 30);
      g.lineStyle(3, 0x34302b, 1);
      const branch = (x: number, y: number, ang: number, len: number, depth: number) => {
        const ex = x + Math.cos(ang) * len;
        const ey = y + Math.sin(ang) * len;
        g.lineStyle(Math.max(1, depth * 1.4), 0x34302b, 1);
        g.lineBetween(x, y, ex, ey);
        if (depth > 0) {
          branch(ex, ey, ang - 0.5 - r() * 0.3, len * 0.65, depth - 1);
          branch(ex, ey, ang + 0.4 + r() * 0.3, len * 0.6, depth - 1);
        }
      };
      branch(50, 70, -Math.PI / 2 - 0.6, 26, 2);
      branch(50, 60, -Math.PI / 2 + 0.5, 24, 2);
      branch(50, 40, -Math.PI / 2, 18, 2);
    });
    gen(scene, TEX.rock(v), 60, 40, (g) => {
      g.fillStyle(0x3a3a3e, 1);
      g.beginPath();
      const pts = 7;
      for (let k = 0; k < pts; k++) {
        const a = (k / pts) * Math.PI * 2;
        const rr = 0.75 + r() * 0.25;
        const px = 30 + Math.cos(a) * 28 * rr;
        const py = 24 + Math.sin(a) * 15 * rr;
        if (k === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fillPath();
      g.fillStyle(0x56565c, 1);
      g.fillEllipse(26, 18, 24, 9);
      g.fillStyle(0x2c3a24, 0.8);
      g.fillEllipse(38, 30, 14, 5); // 이끼
    });
    gen(scene, TEX.grass(v), 30, 20, (g) => {
      g.lineStyle(2, v % 2 ? 0x3a4030 : 0x34392a, 1);
      for (let k = 0; k < 6; k++) {
        const bx = 6 + r() * 18;
        g.lineBetween(bx, 20, bx + (r() - 0.5) * 10, 4 + r() * 8);
      }
    });
    gen(scene, TEX.bones(v), 34, 18, (g) => {
      g.fillStyle(0x8f897d, 1);
      g.fillRect(4, 8, 22, 3);
      g.fillCircle(4, 9, 3);
      g.fillCircle(26, 9, 3);
      if (v % 2 === 0) {
        g.fillCircle(28, 5, 5); // 해골
        g.fillStyle(0x1a1a1a, 1);
        g.fillCircle(26, 5, 1.3);
        g.fillCircle(30, 5, 1.3);
      }
    });
    gen(scene, TEX.bloodDecal(v), 64, 32, (g) => {
      g.fillStyle(0x3d0a0a, 0.9);
      g.fillEllipse(32, 16, 30 + r() * 14, 14 + r() * 6);
      for (let k = 0; k < 7; k++) {
        g.fillEllipse(32 + (r() - 0.5) * 50, 16 + (r() - 0.5) * 24, 4 + r() * 6, 2 + r() * 3);
      }
    });
  }
  gen(scene, TEX.stump, 40, 34, (g) => {
    g.fillStyle(0x2e241c, 1);
    g.fillRect(8, 10, 24, 18);
    g.fillEllipse(20, 28, 24, 10);
    g.fillStyle(0x4a3c2c, 1);
    g.fillEllipse(20, 10, 24, 10);
    g.lineStyle(1, 0x2e241c, 1);
    g.strokeEllipse(20, 10, 12, 5);
  });
  gen(scene, TEX.pebbles, 30, 14, (g) => {
    g.fillStyle(0x45443f, 1);
    g.fillEllipse(6, 8, 8, 5);
    g.fillEllipse(16, 6, 6, 4);
    g.fillEllipse(24, 10, 7, 4);
  });
}

function makeItems(scene: Phaser.Scene) {
  gen(scene, TEX.coin, 24, 14, (g) => {
    g.fillStyle(0x7a5a1c, 1);
    g.fillEllipse(12, 9, 20, 9);
    g.fillStyle(0xd4a640, 1);
    g.fillEllipse(9, 7, 9, 5);
    g.fillEllipse(15, 8, 9, 5);
    g.fillEllipse(12, 5, 9, 5);
    g.fillStyle(0xffe28a, 1);
    g.fillRect(10, 4, 3, 1);
  });
  gen(scene, TEX.itemWeapon, 30, 16, (g) => {
    g.fillStyle(0xb8b8c0, 1);
    g.fillTriangle(2, 8, 22, 5, 22, 11);
    g.fillStyle(0x6b4a2a, 1);
    g.fillRect(22, 6, 8, 4);
    g.fillStyle(0x8c6a3a, 1);
    g.fillRect(21, 3, 2, 10);
  });
  gen(scene, TEX.itemArmor, 24, 20, (g) => {
    g.fillStyle(0x6a5a48, 1);
    g.fillRoundedRect(3, 3, 18, 16, 3);
    g.fillStyle(0x8a7a64, 1);
    g.fillRect(3, 3, 18, 4);
  });
  gen(scene, TEX.itemJewel, 16, 16, (g) => {
    g.lineStyle(3, 0xc8a050, 1);
    g.strokeCircle(8, 9, 5);
    g.fillStyle(0xe04040, 1);
    g.fillCircle(8, 4, 2.5);
  });
  // 물약 (흰색으로 그리고 종류별 색을 입힌다)
  gen(scene, TEX.potion, 16, 22, (g) => {
    g.fillStyle(0xffffff, 1);
    g.fillCircle(8, 14, 7);
    g.fillRect(6, 3, 4, 6);
    g.fillStyle(0x8a6a40, 1);
    g.fillRect(5, 0, 6, 3);
  });
  gen(scene, TEX.stone, 22, 30, (g) => {
    g.fillStyle(0x2f8fb0, 1);
    g.fillTriangle(11, 0, 22, 14, 11, 30);
    g.fillStyle(0x6fdcff, 1);
    g.fillTriangle(11, 0, 0, 14, 11, 30);
    g.fillStyle(0xe8fbff, 1);
    g.fillTriangle(11, 2, 5, 13, 11, 14);
  });
}

function makeEffects(scene: Phaser.Scene) {
  // 빛 (원형 그라데이션) — 어둠을 지우는 데 사용
  const size = 256;
  const canvasTex = scene.textures.createCanvas(TEX.light, size, size);
  if (canvasTex) {
    const ctx = canvasTex.getContext();
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.75, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    canvasTex.refresh();
  }

  const fogTex = scene.textures.createCanvas(TEX.fog, 256, 128);
  if (fogTex) {
    const ctx = fogTex.getContext();
    const grad = ctx.createRadialGradient(128, 64, 0, 128, 64, 128);
    grad.addColorStop(0, 'rgba(170,175,180,1)');
    grad.addColorStop(1, 'rgba(170,175,180,0)');
    ctx.fillStyle = grad;
    ctx.setTransform(1, 0, 0, 0.5, 0, 32);
    ctx.fillRect(0, 0, 256, 256);
    fogTex.refresh();
  }

  // 베기 궤적 (초승달). 중심 = 텍스처 중심, 0도 방향 = 오른쪽
  gen(scene, TEX.slash, 128, 128, (g) => {
    const cx = 64;
    const cy = 64;
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      g.lineStyle(14 - i * 1.5, 0xffffff, 0.18 + t * 0.6);
      g.beginPath();
      g.arc(cx, cy, 44 + i * 2, -0.9 + t * 0.2, 0.9 - t * 0.2, false);
      g.strokePath();
    }
  });
  // 레벨업 빛기둥
  gen(scene, TEX.beam, 64, 256, (g) => {
    for (let i = 0; i < 16; i++) {
      g.fillStyle(0xffffff, 0.05 + i * 0.012);
      g.fillRect(i * 2, 0, 64 - i * 4, 256);
    }
  });
  gen(scene, TEX.ring, 128, 128, (g) => {
    g.lineStyle(6, 0xffffff, 1);
    g.strokeCircle(64, 64, 58);
    g.lineStyle(3, 0xffffff, 0.5);
    g.strokeCircle(64, 64, 50);
  });
  gen(scene, TEX.spark, 8, 8, (g) => {
    g.fillStyle(0xffffff, 1);
    g.fillCircle(4, 4, 4);
  });
  gen(scene, TEX.bloodDrop, 8, 8, (g) => {
    g.fillStyle(0x8a1010, 1);
    g.fillCircle(4, 4, 4);
  });
  gen(scene, TEX.dust, 24, 24, (g) => {
    g.fillStyle(0x6a6458, 0.35);
    g.fillCircle(12, 12, 12);
    g.fillStyle(0x6a6458, 0.35);
    g.fillCircle(12, 12, 7);
  });
  gen(scene, TEX.crack, 128, 64, (g) => {
    const r = prng(77);
    g.lineStyle(3, 0x0a0806, 0.9);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + r() * 0.4;
      let x = 64;
      let y = 32;
      for (let s = 0; s < 3; s++) {
        const nx = x + Math.cos(a + (r() - 0.5) * 0.8) * 16;
        const ny = y + Math.sin(a + (r() - 0.5) * 0.8) * 8;
        g.lineBetween(x, y, nx, ny);
        x = nx;
        y = ny;
      }
    }
  });
}

export function generateAllTextures(scene: Phaser.Scene): void {
  makeTiles(scene);
  makeCharacters(scene);
  makeProps(scene);
  makeItems(scene);
  makeEffects(scene);
}
