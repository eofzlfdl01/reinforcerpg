// 임시 그래픽: 코드로 그린 도형을 텍스처로 만든다.
// 나중에 스프라이트 에셋으로 바꿀 때는 같은 텍스처 키(TEX)로 이미지를 로드하면 된다.

import Phaser from 'phaser';
import { makeBossArt } from './bossArt';
import { makePropArt } from './propArt';
import { makeFxArt } from './fxArt';
import { ISO } from '../data/display';
import { RIFT_THEMES, type RiftThemeId } from '../data/riftThemes';
import { THEMES, type ThemeData, type ThemeId } from '../data/themes';

export const TEX = {
  tiles: 'tiles',
  shadow: 'shadow',
  player: 'player_berserker',
  axe: 'weapon_axe',
  tree: (v: number) => `tree_${v}`,
  deadTree: (v: number) => `deadtree_${v}`,
  rock: (v: number) => `rock_${v}`,
  stump: 'stump',
  grass: (v: number) => `grass_${v}`,
  pebbles: 'pebbles',
  bones: (v: number) => `bones_${v}`,
  coin: 'coin',
  itemWeapon: 'item_weapon',
  itemArmor: 'item_armor',
  itemJewel: 'item_jewel',
  stone: 'stone',
  goldStone: 'goldStone',
  potion: 'potion',
  beam: 'beam',
  npc: 'npc',
  chest: 'chest',
  sack: 'sack',
  anvil: 'anvil',
  waypoint: 'waypoint',
  portal: 'portal',
  altar: 'altar',
  fence: (v: number) => `fence_${v}`,
  tent: (v: number) => `tent_${v}`,
  crate: 'crate',
  campfire: 'campfire',
  torch: 'torch',
  essence: 'essence',
  scroll: 'scroll',
  aura: 'aura',
  light: 'light',
  slash: 'slash',
  ring: 'ring',
  spark: 'spark',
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

/** 지역 분위기별 바닥 타일 텍스처 이름 */
export function tilesKey(theme: ThemeId, rift?: RiftThemeId): string {
  if (rift) return `tiles_rift_${rift}`;
  return theme === 'forest' ? TEX.tiles : `tiles_${theme}`;
}

function makeTiles(scene: Phaser.Scene) {
  const W = ISO.tileWidth;
  const H = ISO.tileHeight;
  const cellW = W + 4;
  const cellH = H + 4;
  const looks: [string, ThemeData][] = [
    ...(Object.keys(THEMES) as ThemeId[]).map((id): [string, ThemeData] => [tilesKey(id), THEMES[id]]),
    ...(Object.keys(RIFT_THEMES) as RiftThemeId[]).map((id): [string, ThemeData] => [tilesKey('rift', id), RIFT_THEMES[id].look]),
  ];
  for (const [key, th] of looks) {
    gen(scene, key, cellW * 4, cellH * 2, (g) => {
      for (let i = 0; i < 4; i++) {
        const r = prng(i + 3);
        // 살짝 크게 그려서 타일 사이 틈을 없앤다
        g.fillStyle(th.ground[i], 1);
        diamond(g, i * cellW, 0, W + 4, H + 4);
        for (let k = 0; k < 14; k++) {
          g.fillStyle(r() < 0.5 ? th.speck[0] : th.speck[1], 0.5);
          const px = i * cellW + 2 + W / 2 + (r() - 0.5) * W * 0.6;
          const py = 2 + H / 2 + (r() - 0.5) * H * 0.5;
          g.fillRect(px, py, 2, 1);
        }
        g.fillStyle(th.blocked[i], 1);
        diamond(g, i * cellW, cellH, W + 4, H + 4);
        for (let k = 0; k < 10; k++) {
          g.fillStyle(th.speck[1], 0.6);
          const px = i * cellW + 2 + W / 2 + (r() - 0.5) * W * 0.6;
          const py = cellH + 2 + H / 2 + (r() - 0.5) * H * 0.5;
          g.fillRect(px, py, 3, 1);
        }
      }
    });
    const tex = scene.textures.get(key);
    for (let i = 0; i < 4; i++) {
      tex.add(TILE_FRAME.ground(i), 0, i * cellW, 0, cellW, cellH);
      tex.add(TILE_FRAME.forest(i), 0, i * cellW, cellH, cellW, cellH);
    }
  }
}

/** 2~5액트·균열 그림: 지형 소품과 몬스터 */
function makeActs(scene: Phaser.Scene) {
  for (let v = 0; v < 4; v++) {
    const r = prng(300 + v);
    // 사막: 선인장
    gen(scene, `cactus_${v}`, 70, 110, (g) => {
      g.fillStyle(0x4a5a2a, 1);
      g.fillRoundedRect(28, 10, 14, 100, 7);
      const ah = 30 + r() * 30;
      g.fillRoundedRect(8, ah, 10, 30, 5);
      g.fillRect(8, ah + 22, 24, 8);
      const bh = 20 + r() * 30;
      g.fillRoundedRect(52, bh, 10, 26, 5);
      g.fillRect(38, bh + 18, 22, 8);
      g.fillStyle(0x5e6e36, 1);
      g.fillRect(31, 12, 3, 96);
    });
    // 눈: 침엽수
    gen(scene, `pine_${v}`, 90, 160, (g) => {
      g.fillStyle(0x2a2018, 1);
      g.fillRect(41, 120, 8, 40);
      for (let k = 0; k < 4; k++) {
        const y = 20 + k * 28;
        const w = 20 + k * 14 + r() * 6;
        g.fillStyle(0x1e2e26, 1);
        g.fillTriangle(45, y - 10, 45 - w, y + 30, 45 + w, y + 30);
        g.fillStyle(0xdde6ee, 0.9);
        g.fillTriangle(45, y - 10, 45 - w * 0.6, y + 12, 45 + w * 0.5, y + 10);
      }
    });
  }
  // 사막: 무덤 비석
  gen(scene, 'tomb', 50, 60, (g) => {
    g.fillStyle(0x6a5e4a, 1);
    g.fillRoundedRect(8, 6, 34, 50, { tl: 16, tr: 16, bl: 2, br: 2 });
    g.fillStyle(0x4a4030, 1);
    g.fillRect(22, 14, 6, 26);
    g.fillRect(14, 22, 22, 6);
    g.fillStyle(0x3a3020, 1);
    g.fillRect(4, 54, 42, 6);
  });
  // 지옥·균열: 가시 바위
  gen(scene, 'spike', 60, 90, (g) => {
    g.fillStyle(0x3a1810, 1);
    g.fillTriangle(10, 90, 22, 10, 34, 90);
    g.fillTriangle(26, 90, 40, 30, 54, 90);
    g.fillTriangle(2, 90, 8, 50, 16, 90);
    g.fillStyle(0xff5010, 0.7);
    g.fillTriangle(20, 70, 22, 30, 25, 70);
  });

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
  gen(scene, TEX.goldStone, 22, 30, (g) => {
    g.fillStyle(0xb87810, 1);
    g.fillTriangle(11, 0, 22, 14, 11, 30);
    g.fillStyle(0xffd040, 1);
    g.fillTriangle(11, 0, 0, 14, 11, 30);
    g.fillStyle(0xfff6d0, 1);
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
  makeAct1(scene);
  makeActs(scene);
  makeBossArt(scene);
  makePropArt(scene);
  makeFxArt(scene, { slash: TEX.slash, ring: TEX.ring, spark: TEX.spark });
}

/** 1액트 몬스터·마을·시설 */
function makeAct1(scene: Phaser.Scene) {
  // NPC: 두건 쓴 인물 (NPC마다 색을 입힌다)
  gen(scene, TEX.npc, 44, 70, (g) => {
    g.fillStyle(0x1a1410, 1);
    g.fillRect(14, 54, 6, 15);
    g.fillRect(24, 54, 6, 15);
    g.fillStyle(0xcfc0a8, 1);
    g.fillTriangle(22, 12, 4, 60, 40, 60);
    g.fillStyle(0xa89880, 1);
    g.fillTriangle(22, 20, 12, 60, 32, 60);
    g.fillStyle(0xcfc0a8, 1);
    g.fillCircle(22, 14, 10);
    g.fillStyle(0x2a2018, 1);
    g.fillCircle(22, 17, 6);
    g.fillStyle(0xe0c8a8, 1);
    g.fillCircle(22, 18, 4);
  });
  // 보물 도둑이 멘 자루
  gen(scene, TEX.sack, 26, 28, (g) => {
    g.fillStyle(0x120a04, 1).fillEllipse(13, 17, 25, 22).fillRect(8, 1, 10, 9);
    g.fillStyle(0x8a6234, 1).fillEllipse(13, 17, 21, 18).fillRect(10, 2, 6, 7);
    g.fillStyle(0xb08850, 1).fillEllipse(10, 14, 9, 8);
    g.fillStyle(0xe8c050, 1).fillRect(8, 7, 10, 2);
  });
  gen(scene, TEX.chest, 54, 44, (g) => {
    g.fillStyle(0x4a3018, 1);
    g.fillRect(4, 16, 46, 26);
    g.fillStyle(0x5e3e20, 1);
    g.fillRoundedRect(4, 4, 46, 16, 6);
    g.fillStyle(0xa08040, 1);
    g.fillRect(4, 18, 46, 3);
    g.fillRect(24, 14, 6, 10);
    g.fillRect(4, 4, 3, 38);
    g.fillRect(47, 4, 3, 38);
  });
  gen(scene, TEX.anvil, 60, 44, (g) => {
    g.fillStyle(0x3a2a1a, 1);
    g.fillRect(18, 26, 24, 18);
    g.fillStyle(0x4a4a52, 1);
    g.fillRect(10, 10, 40, 14);
    g.fillTriangle(50, 10, 60, 14, 50, 20);
    g.fillStyle(0x6a6a74, 1);
    g.fillRect(10, 10, 40, 3);
    g.fillStyle(0xff8030, 1);
    g.fillCircle(12, 36, 5);
  });
  gen(scene, TEX.waypoint, 110, 60, (g) => {
    g.fillStyle(0x3a3a40, 1);
    g.fillEllipse(55, 32, 108, 50);
    g.fillStyle(0x24242a, 1);
    g.fillEllipse(55, 30, 90, 40);
    g.lineStyle(3, 0x60a0ff, 0.9);
    g.strokeEllipse(55, 30, 70, 30);
    g.strokeEllipse(55, 30, 40, 17);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.fillStyle(0x80c0ff, 1);
      g.fillCircle(55 + Math.cos(a) * 35, 30 + Math.sin(a) * 15, 2.5);
    }
  });
  gen(scene, TEX.portal, 70, 110, (g) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle(i % 2 ? 0x3060ff : 0x60a0ff, 0.25 + i * 0.08);
      g.fillEllipse(35, 55, 66 - i * 7, 106 - i * 11);
    }
    g.fillStyle(0xe0f0ff, 0.9);
    g.fillEllipse(35, 55, 10, 26);
  });
  gen(scene, TEX.altar, 130, 100, (g) => {
    g.fillStyle(0x2a2626, 1);
    g.fillEllipse(65, 78, 128, 40);
    g.fillStyle(0x3a3434, 1);
    g.fillRect(35, 36, 60, 40);
    g.fillStyle(0x4a4242, 1);
    g.fillRect(30, 30, 70, 10);
    g.fillStyle(0x6a1010, 0.9);
    g.fillEllipse(65, 34, 40, 8);
    g.fillStyle(0xd8cfbf, 1);
    g.fillCircle(65, 22, 10);
    g.fillStyle(0x1a0a0a, 1);
    g.fillCircle(61, 21, 3);
    g.fillCircle(69, 21, 3);
    for (const x of [14, 116]) {
      g.fillStyle(0x3a3434, 1);
      g.fillRect(x - 5, 20, 10, 60);
      g.fillStyle(0xff6020, 1);
      g.fillCircle(x, 18, 5);
    }
  });
  for (let v = 0; v < 2; v++) {
    gen(scene, TEX.fence(v), 50, 40, (g) => {
      g.fillStyle(0x4a3420, 1);
      for (let i = 0; i < 3; i++) g.fillTriangle(6 + i * 18, 40, 12 + i * 18, 2, 18 + i * 18, 40);
      g.fillStyle(0x3a2818, 1);
      g.fillRect(2, 22, 46, 5);
    });
    gen(scene, TEX.tent(v), 110, 90, (g) => {
      g.fillStyle(v ? 0x5a4a3a : 0x4a3a2e, 1);
      g.fillTriangle(55, 4, 2, 88, 108, 88);
      g.fillStyle(0x2a2018, 1);
      g.fillTriangle(55, 30, 40, 88, 70, 88);
      g.lineStyle(3, 0x3a2a1a, 1);
      g.lineBetween(55, 0, 55, 10);
    });
  }
  gen(scene, TEX.crate, 40, 40, (g) => {
    g.fillStyle(0x5a4028, 1);
    g.fillRect(4, 8, 32, 30);
    g.lineStyle(2, 0x3a2818, 1);
    g.strokeRect(4, 8, 32, 30);
    g.lineBetween(4, 8, 36, 38);
  });
  gen(scene, TEX.campfire, 70, 60, (g) => {
    g.fillStyle(0x3a3434, 1);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.fillEllipse(35 + Math.cos(a) * 24, 44 + Math.sin(a) * 10, 12, 8);
    }
    g.fillStyle(0xff6010, 1);
    g.fillTriangle(20, 46, 35, 6, 50, 46);
    g.fillStyle(0xffc040, 1);
    g.fillTriangle(27, 46, 35, 20, 43, 46);
  });
  gen(scene, TEX.torch, 20, 70, (g) => {
    g.fillStyle(0x4a3420, 1);
    g.fillRect(8, 16, 4, 54);
    g.fillStyle(0xff7020, 1);
    g.fillTriangle(4, 18, 10, 0, 16, 18);
    g.fillStyle(0xffd060, 1);
    g.fillTriangle(7, 18, 10, 6, 13, 18);
  });
  gen(scene, TEX.essence, 24, 24, (g) => {
    g.fillStyle(0x40ff80, 0.4);
    g.fillCircle(12, 12, 12);
    g.fillStyle(0x40ff80, 1);
    g.fillCircle(12, 12, 7);
    g.fillStyle(0x0a2a10, 1);
    g.fillEllipse(12, 12, 3, 8);
  });
  gen(scene, TEX.scroll, 22, 18, (g) => {
    g.fillStyle(0xd8c8a0, 1);
    g.fillRect(3, 3, 16, 12);
    g.fillStyle(0xa08860, 1);
    g.fillRect(1, 1, 20, 3);
    g.fillRect(1, 14, 20, 3);
  });
  // 오라 바닥: 선 없는 부드러운 번짐 (유저: 겹친 원 테두리가 구림)
  if (!scene.textures.exists(TEX.aura)) {
    const ct = scene.textures.createCanvas(TEX.aura, 128, 64);
    if (ct) {
      const cg = ct.getContext();
      cg.save();
      cg.scale(1, 0.5);
      const gr = cg.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,0.55)');
      gr.addColorStop(0.45, 'rgba(255,255,255,0.22)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      cg.fillStyle = gr;
      cg.fillRect(0, 0, 128, 128);
      cg.restore();
      ct.refresh();
    }
  }
}
