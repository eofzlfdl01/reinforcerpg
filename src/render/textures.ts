// 임시 그래픽: 코드로 그린 도형을 텍스처로 만든다.
// 나중에 스프라이트 에셋으로 바꿀 때는 같은 텍스처 키(TEX)로 이미지를 로드하면 된다.

import Phaser from 'phaser';
import { makeBossArt } from './bossArt';
import { makePropArt } from './propArt';
import { makeFxArt } from './fxArt';
import { makeMonsterArt } from './monsterArt';
import { MONSTER_ART, type SkinId } from '../data/monsters';
import { ISO } from '../data/display';
import { THEMES, type ThemeId } from '../data/themes';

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
  gateArch: 'gate_arch',
  fence: (v: number) => `fence_${v}`,
  tent: (v: number) => `tent_${v}`,
  crate: 'crate',
  campfire: 'campfire',
  torch: 'torch',
  projArrow: 'proj_arrow',
  projOrb: 'proj_orb',
  essence: 'essence',
  scroll: 'scroll',
  aura: 'aura',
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

/** 지역 분위기별 바닥 타일 텍스처 이름 */
export function tilesKey(theme: ThemeId): string {
  return theme === 'forest' ? TEX.tiles : `tiles_${theme}`;
}

function makeTiles(scene: Phaser.Scene) {
  const W = ISO.tileWidth;
  const H = ISO.tileHeight;
  const cellW = W + 4;
  const cellH = H + 4;
  for (const [id, th] of Object.entries(THEMES) as [ThemeId, (typeof THEMES)[ThemeId]][]) {
    const key = tilesKey(id);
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
  // 덫
  gen(scene, 'trap_tex', 44, 26, (g) => {
    g.fillStyle(0x4a4a50, 1);
    g.fillEllipse(22, 16, 40, 18);
    g.fillStyle(0xa0a0a8, 1);
    for (let i = 0; i < 7; i++) g.fillTriangle(6 + i * 5, 16, 8 + i * 5, 2, 10 + i * 5, 16);
    g.fillStyle(0xff4020, 1);
    g.fillCircle(22, 16, 3);
  });
  // 심판의 망치 (흰색으로 그려 색을 입힌다)
  gen(scene, 'hammer_tex', 34, 34, (g) => {
    g.fillStyle(0xffffff, 0.35);
    g.fillCircle(17, 17, 16);
    g.fillStyle(0xffffff, 1);
    g.fillRect(6, 6, 22, 10);
    g.fillRect(15, 16, 4, 14);
  });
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

  // 두꺼비
  gen(scene, 'mon_toad', 64, 48, (g) => {
    g.fillStyle(0x4a6030, 1);
    g.fillEllipse(32, 32, 54, 30);
    g.fillStyle(0x5a7038, 1);
    g.fillEllipse(32, 26, 40, 18);
    g.fillStyle(0x80a050, 1);
    for (const [x, y] of [[20, 26], [40, 22], [30, 34], [46, 32]]) g.fillCircle(x, y, 3);
    g.fillStyle(0xe0d040, 1);
    g.fillCircle(20, 14, 6);
    g.fillCircle(44, 14, 6);
    g.fillStyle(0x101010, 1);
    g.fillRect(18, 12, 4, 5);
    g.fillRect(42, 12, 4, 5);
    g.fillStyle(0x3a5028, 1);
    g.fillEllipse(10, 44, 16, 8);
    g.fillEllipse(54, 44, 16, 8);
  });
  // 벌레·쥐 떼 (작은 다리 많은 몸)
  gen(scene, 'mon_insect', 48, 32, (g) => {
    g.lineStyle(2, 0x2a2018, 1);
    for (let i = 0; i < 3; i++) {
      g.lineBetween(14 + i * 9, 18, 8 + i * 9, 30);
      g.lineBetween(18 + i * 9, 18, 24 + i * 9, 30);
    }
    g.fillStyle(0x4a3a2a, 1);
    g.fillEllipse(24, 18, 34, 16);
    g.fillStyle(0x5a4a34, 1);
    g.fillEllipse(40, 14, 12, 10);
    g.fillStyle(0xff4020, 1);
    g.fillCircle(43, 12, 1.6);
  });
  // 미라
  gen(scene, 'mon_mummy', 44, 66, (g) => {
    g.fillStyle(0xb8a888, 1);
    g.fillRect(14, 44, 7, 21);
    g.fillRect(24, 44, 7, 21);
    g.fillRoundedRect(10, 20, 24, 28, 5);
    g.fillRect(2, 24, 10, 6);
    g.fillRect(32, 24, 10, 6);
    g.fillCircle(22, 13, 9);
    g.lineStyle(1, 0x7a6a50, 1);
    for (let y = 8; y < 64; y += 4) g.lineBetween(10, y, 34, y + 2);
    g.fillStyle(0x40ff60, 1);
    g.fillCircle(19, 12, 1.8);
    g.fillCircle(25, 12, 1.8);
  });
  // 스카라브
  gen(scene, 'mon_scarab', 56, 36, (g) => {
    g.lineStyle(2, 0x1a1408, 1);
    for (let i = 0; i < 3; i++) {
      g.lineBetween(16 + i * 10, 22, 10 + i * 10, 34);
      g.lineBetween(20 + i * 10, 22, 26 + i * 10, 34);
    }
    g.fillStyle(0x2a3a4a, 1);
    g.fillEllipse(28, 20, 40, 24);
    g.fillStyle(0x4a6a80, 1);
    g.fillEllipse(24, 16, 22, 10);
    g.lineStyle(2, 0x1a2230, 1);
    g.lineBetween(28, 8, 28, 32);
    g.fillStyle(0x1a2230, 1);
    g.fillEllipse(48, 18, 12, 10);
    g.fillTriangle(52, 12, 56, 4, 54, 14);
  });
  // 설인
  gen(scene, 'mon_yeti', 76, 88, (g) => {
    g.fillStyle(0xc8ccd4, 1);
    g.fillRect(22, 62, 12, 25);
    g.fillRect(42, 62, 12, 25);
    g.fillEllipse(38, 42, 56, 50);
    g.fillRect(4, 30, 14, 42);
    g.fillRect(58, 30, 14, 42);
    g.fillStyle(0xdde2ea, 1);
    g.fillCircle(38, 16, 14);
    g.fillStyle(0x5a6a80, 1);
    g.fillEllipse(38, 20, 16, 10);
    g.fillStyle(0x1a2a50, 1);
    g.fillCircle(33, 12, 2.5);
    g.fillCircle(43, 12, 2.5);
    g.fillStyle(0xffffff, 1);
    g.fillTriangle(33, 24, 35, 30, 37, 24);
    g.fillTriangle(39, 24, 41, 30, 43, 24);
  });
  // 임프
  gen(scene, 'mon_imp', 44, 50, (g) => {
    g.fillStyle(0x8a2a1a, 1);
    g.fillRect(14, 34, 5, 15);
    g.fillRect(25, 34, 5, 15);
    g.fillEllipse(22, 28, 22, 20);
    g.fillStyle(0x5a1a10, 1);
    g.fillTriangle(10, 22, 0, 10, 14, 28);
    g.fillTriangle(34, 22, 44, 10, 30, 28);
    g.fillStyle(0xa83a22, 1);
    g.fillCircle(22, 14, 8);
    g.fillStyle(0xd8c8a8, 1);
    g.fillTriangle(16, 9, 14, 0, 19, 7);
    g.fillTriangle(28, 9, 30, 0, 25, 7);
    g.fillStyle(0xffd040, 1);
    g.fillCircle(19, 14, 1.8);
    g.fillCircle(25, 14, 1.8);
  });
  // 악마
  gen(scene, 'mon_demon', 84, 100, (g) => {
    g.fillStyle(0x4a1410, 1);
    g.fillTriangle(0, 30, 24, 44, 14, 70);
    g.fillTriangle(84, 30, 60, 44, 70, 70);
    g.fillStyle(0x6a1e14, 1);
    g.fillRect(26, 70, 12, 29);
    g.fillRect(46, 70, 12, 29);
    g.fillEllipse(42, 50, 48, 50);
    g.fillStyle(0x7a2418, 1);
    g.fillRect(14, 38, 12, 34);
    g.fillRect(58, 38, 12, 34);
    g.fillCircle(42, 22, 13);
    g.fillStyle(0x2a1a14, 1);
    g.fillTriangle(32, 14, 24, 0, 36, 10);
    g.fillTriangle(52, 14, 60, 0, 48, 10);
    g.fillStyle(0xffa020, 1);
    g.fillCircle(37, 21, 2.5);
    g.fillCircle(47, 21, 2.5);
    g.fillStyle(0xff6010, 0.8);
    g.fillEllipse(42, 52, 14, 18);
  });
  // 눈알 기둥 (균열 전용)
  gen(scene, 'mon_eye', 50, 80, (g) => {
    g.fillStyle(0x6a2a5a, 1);
    g.fillTriangle(10, 80, 25, 20, 40, 80);
    g.lineStyle(3, 0x4a1a40, 1);
    g.lineBetween(18, 60, 6, 40);
    g.lineBetween(32, 56, 46, 36);
    g.fillStyle(0xf0e0e0, 1);
    g.fillCircle(25, 20, 14);
    g.fillStyle(0xc03030, 1);
    g.fillCircle(25, 22, 7);
    g.fillStyle(0x100008, 1);
    g.fillCircle(25, 22, 3.5);
    g.lineStyle(1, 0xc04040, 0.8);
    g.lineBetween(12, 16, 20, 20);
    g.lineBetween(36, 12, 30, 18);
  });
  // ───── 장별 새 몬스터 그림 (유저 결정: 색만 바꾼 몹 대신 실루엣이 다른 몹) ─────
  // 늪 마녀 (꼬부랑 노파 + 비뚤어진 지팡이)
  gen(scene, 'mon_hag', 52, 70, (g) => {
    g.lineStyle(3, 0x4a3420, 1);
    g.lineBetween(42, 10, 38, 68);
    g.fillStyle(0x80c060, 1);
    g.fillCircle(42, 9, 4);
    g.fillStyle(0x2e3a26, 1);
    g.fillTriangle(8, 68, 40, 68, 22, 22);
    g.fillEllipse(22, 34, 26, 26);
    g.fillStyle(0x8a9a78, 1);
    g.fillEllipse(17, 22, 14, 13);
    g.fillStyle(0x3a2a1a, 1);
    g.fillTriangle(8, 16, 26, 12, 12, 46);
    g.fillStyle(0xd0f060, 1);
    g.fillCircle(14, 22, 1.8);
    g.fillStyle(0x8a9a78, 1);
    g.fillTriangle(10, 26, 4, 30, 12, 29);
    g.fillRect(30, 30, 12, 4);
  });
  // 늪 괴수 (넓적한 몸, 이끼, 큰 입)
  gen(scene, 'mon_bogbeast', 84, 80, (g) => {
    g.fillStyle(0x3a4a2a, 1);
    g.fillRect(16, 56, 14, 22);
    g.fillRect(54, 56, 14, 22);
    g.fillEllipse(42, 44, 78, 52);
    g.fillStyle(0x5a7a3a, 1);
    for (const [x, y] of [[20, 30], [36, 22], [56, 26], [68, 38], [28, 46]]) g.fillCircle(x, y, 6);
    g.fillStyle(0x1a1a10, 1);
    g.fillEllipse(42, 52, 40, 14);
    g.fillStyle(0xe0e0c0, 1);
    for (let x = 26; x <= 58; x += 6) g.fillTriangle(x, 46, x + 3, 52, x + 6, 46);
    g.fillStyle(0xf0d040, 1);
    g.fillCircle(30, 34, 3);
    g.fillCircle(54, 34, 3);
  });
  // 부패의 어머니 (거대한 알주머니 몸 + 다리)
  gen(scene, 'mon_brood', 140, 170, (g) => {
    g.lineStyle(7, 0x3a4a20, 1);
    for (let i = 0; i < 4; i++) {
      g.lineBetween(70, 100, 14 + i * 10, 166 - i * 22);
      g.lineBetween(70, 100, 126 - i * 10, 166 - i * 22);
    }
    g.fillStyle(0x6a8a3a, 1);
    g.fillEllipse(70, 92, 110, 96);
    g.fillStyle(0x9ab060, 1);
    for (const [x, y, r] of [[42, 78, 13], [70, 66, 15], [98, 80, 12], [56, 108, 11], [86, 110, 12]]) g.fillCircle(x, y, r);
    g.fillStyle(0xd8e8a0, 0.8);
    for (const [x, y] of [[42, 78], [70, 66], [98, 80], [56, 108], [86, 110]]) g.fillCircle(x - 3, y - 3, 4);
    g.fillStyle(0x4a5a2a, 1);
    g.fillEllipse(70, 38, 46, 36);
    g.fillStyle(0xe0f040, 1);
    for (const [x, y] of [[58, 34], [66, 30], [74, 30], [82, 34]]) g.fillCircle(x, y, 3);
    g.fillStyle(0x1a1a10, 1);
    g.fillEllipse(70, 48, 22, 8);
  });
  // 사막 골렘 (사암 덩어리 + 빛나는 룬)
  gen(scene, 'mon_golem', 80, 92, (g) => {
    g.fillStyle(0xa08050, 1);
    g.fillRect(18, 64, 16, 26);
    g.fillRect(46, 64, 16, 26);
    g.fillRect(14, 28, 52, 40);
    g.fillRect(2, 30, 14, 40);
    g.fillRect(64, 30, 14, 40);
    g.fillStyle(0xc0a070, 1);
    g.fillRect(26, 6, 28, 24);
    g.lineStyle(2, 0x6a5030, 1);
    g.strokeRect(14, 28, 52, 40);
    g.lineBetween(14, 48, 66, 48);
    g.lineBetween(40, 28, 40, 48);
    g.fillStyle(0x40e0ff, 1);
    g.fillRect(31, 14, 6, 4);
    g.fillRect(43, 14, 6, 4);
    g.fillRect(36, 54, 8, 8);
  });
  // 자칼 사제 (자칼 머리 + 로브 + 금 목걸이)
  gen(scene, 'mon_jackal', 50, 72, (g) => {
    g.fillStyle(0x3a2a50, 1);
    g.fillTriangle(6, 72, 44, 72, 25, 24);
    g.fillStyle(0xe0b040, 1);
    g.fillEllipse(25, 30, 26, 8);
    g.fillStyle(0x1a1410, 1);
    g.fillCircle(25, 16, 9);
    g.fillTriangle(18, 10, 15, -2, 22, 8);
    g.fillTriangle(32, 10, 35, -2, 28, 8);
    g.fillTriangle(25, 14, 38, 19, 25, 22);
    g.fillStyle(0xffd040, 1);
    g.fillCircle(27, 14, 1.8);
    g.lineStyle(3, 0xe0b040, 1);
    g.lineBetween(42, 20, 42, 70);
    g.fillStyle(0xe0b040, 1);
    g.fillCircle(42, 18, 4);
  });
  // 얼음 망령 (떠 있는 로브 + 얼음 왕관)
  gen(scene, 'mon_wraith', 54, 76, (g) => {
    g.fillStyle(0x6080b0, 0.85);
    g.fillTriangle(6, 40, 48, 40, 27, 76);
    g.fillEllipse(27, 40, 42, 34);
    g.fillStyle(0xa0c8f0, 0.9);
    g.fillEllipse(27, 22, 22, 22);
    g.fillStyle(0x0a1020, 1);
    g.fillEllipse(27, 24, 14, 12);
    g.fillStyle(0x80f0ff, 1);
    g.fillCircle(23, 23, 2);
    g.fillCircle(31, 23, 2);
    g.fillStyle(0xe0f8ff, 1);
    for (let i = 0; i < 5; i++) g.fillTriangle(15 + i * 6, 12, 18 + i * 6, 0 + (i % 2) * 4, 21 + i * 6, 12);
    g.lineStyle(2, 0xc0e8ff, 0.8);
    g.lineBetween(8, 42, 0, 56);
    g.lineBetween(46, 42, 54, 56);
  });
  // 얼음 심장 (거대 수정 골렘)
  gen(scene, 'mon_crystal', 140, 170, (g) => {
    g.fillStyle(0x4a6a9a, 1);
    g.fillRect(40, 120, 22, 48);
    g.fillRect(78, 120, 22, 48);
    g.fillTriangle(20, 130, 70, 40, 120, 130);
    g.fillStyle(0x80b0e0, 1);
    g.fillTriangle(10, 90, 30, 30, 44, 100);
    g.fillTriangle(130, 90, 110, 30, 96, 100);
    g.fillTriangle(50, 60, 70, 0, 90, 60);
    g.fillStyle(0xc0e8ff, 1);
    g.fillTriangle(60, 56, 70, 14, 80, 56);
    g.fillTriangle(16, 80, 30, 40, 36, 86);
    g.fillStyle(0xff4080, 1);
    g.fillCircle(70, 92, 12);
    g.fillStyle(0xffc0e0, 1);
    g.fillCircle(66, 88, 4);
  });
  // 지옥견 (네 발 + 불타는 갈기)
  gen(scene, 'mon_hound', 64, 44, (g) => {
    g.fillStyle(0x3a1410, 1);
    g.fillRect(12, 28, 6, 15);
    g.fillRect(24, 28, 6, 15);
    g.fillRect(40, 28, 6, 15);
    g.fillRect(50, 28, 6, 15);
    g.fillEllipse(32, 26, 44, 18);
    g.fillTriangle(8, 24, 0, 18, 10, 30);
    g.fillStyle(0xff6020, 1);
    for (let x = 18; x < 48; x += 6) g.fillTriangle(x, 18, x + 3, 6, x + 6, 18);
    g.fillStyle(0x4a1a12, 1);
    g.fillEllipse(54, 20, 18, 14);
    g.fillTriangle(56, 16, 64, 20, 56, 24);
    g.fillStyle(0xffd040, 1);
    g.fillCircle(56, 18, 1.8);
  });
  // 타락한 왕 (왕관·뿔·망토·대검)
  gen(scene, 'mon_demonlord', 140, 170, (g) => {
    g.fillStyle(0x3a0a10, 1);
    g.fillTriangle(20, 168, 70, 50, 120, 168);
    g.fillStyle(0x5a1a1a, 1);
    g.fillRect(48, 110, 18, 58);
    g.fillRect(74, 110, 18, 58);
    g.fillEllipse(70, 86, 64, 64);
    g.fillStyle(0x2a2020, 1);
    g.fillEllipse(70, 84, 50, 40);
    g.fillStyle(0x7a2a1a, 1);
    g.fillCircle(70, 40, 18);
    g.fillStyle(0xd8c8a8, 1);
    g.fillTriangle(56, 32, 36, 4, 62, 26);
    g.fillTriangle(84, 32, 104, 4, 78, 26);
    g.fillStyle(0xe0b040, 1);
    for (let i = 0; i < 5; i++) g.fillTriangle(56 + i * 6, 26, 59 + i * 6, 14, 62 + i * 6, 26);
    g.fillStyle(0xff3010, 1);
    g.fillCircle(64, 40, 3);
    g.fillCircle(76, 40, 3);
    g.lineStyle(6, 0x9a9aa8, 1);
    g.lineBetween(112, 40, 122, 150);
    g.fillStyle(0xe0b040, 1);
    g.fillRect(104, 60, 22, 6);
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
  makeAct1(scene);
  makeActs(scene);
  makeBossArt(scene);
  makePropArt(scene);
  makeFxArt(scene, { slash: TEX.slash, ring: TEX.ring, spark: TEX.spark, projOrb: TEX.projOrb });
  makeMonsterArt(scene, [...new Set(Object.values(MONSTER_ART).map((v) => v!.join('|')))].map((k) => k.split('|') as [string, SkinId]));
  // 강령술사 소환수
  makeMonsterArt(scene, [['skeleton', 'necro'], ['shaman', 'necro'], ['golem', 'necro']]);
}

/** 1액트 몬스터·마을·시설 */
function makeAct1(scene: Phaser.Scene) {
  // 해골 전사
  gen(scene, 'mon_skeleton', 44, 64, (g) => {
    g.fillStyle(0xcfc6b2, 1);
    g.fillRect(16, 44, 4, 19);
    g.fillRect(25, 44, 4, 19);
    g.fillRect(19, 22, 6, 24);
    for (let i = 0; i < 4; i++) g.fillRect(13, 24 + i * 5, 18, 2);
    g.fillCircle(22, 13, 9);
    g.fillStyle(0x1a1010, 1);
    g.fillCircle(19, 12, 2.4);
    g.fillCircle(25, 12, 2.4);
    g.fillRect(18, 18, 8, 2);
    g.fillStyle(0x8a8a90, 1);
    g.fillRect(36, 16, 4, 30);
    g.fillStyle(0xcfc6b2, 1);
    g.fillRect(29, 26, 8, 3);
  });
  // 해골 궁수
  gen(scene, 'mon_archer', 48, 64, (g) => {
    g.fillStyle(0xbdb4a0, 1);
    g.fillRect(16, 44, 4, 19);
    g.fillRect(25, 44, 4, 19);
    g.fillRect(19, 22, 6, 24);
    for (let i = 0; i < 4; i++) g.fillRect(13, 24 + i * 5, 18, 2);
    g.fillCircle(22, 13, 9);
    g.fillStyle(0x3a2a1a, 1);
    g.fillTriangle(12, 8, 32, 8, 22, 0);
    g.fillStyle(0xff5030, 1);
    g.fillCircle(19, 12, 2);
    g.fillCircle(25, 12, 2);
    g.lineStyle(3, 0x5a3a20, 1);
    g.beginPath();
    g.arc(30, 30, 16, -1.2, 1.2, false);
    g.strokePath();
    g.lineStyle(1, 0xd0c0a0, 1);
    g.lineBetween(36, 15, 36, 45);
  });
  // 타락한 사제
  gen(scene, 'mon_cultist', 48, 68, (g) => {
    g.fillStyle(0x2a1a2a, 1);
    g.fillTriangle(24, 8, 6, 66, 42, 66);
    g.fillStyle(0x3a2238, 1);
    g.fillTriangle(24, 14, 12, 66, 36, 66);
    g.fillStyle(0x1a0e1a, 1);
    g.fillCircle(24, 16, 10);
    g.fillStyle(0x70ff60, 1);
    g.fillCircle(21, 17, 1.8);
    g.fillCircle(27, 17, 1.8);
    g.fillStyle(0x5a3a20, 1);
    g.fillRect(40, 10, 3, 56);
    g.fillStyle(0x70e050, 1);
    g.fillCircle(41.5, 9, 4);
  });
  // 부푼 시체
  gen(scene, 'mon_bloater', 60, 60, (g) => {
    g.fillStyle(0x4a5a3a, 1);
    g.fillRect(18, 44, 7, 15);
    g.fillRect(35, 44, 7, 15);
    g.fillStyle(0x6a7a4a, 1);
    g.fillCircle(30, 32, 22);
    g.fillStyle(0x8a9a5a, 1);
    g.fillCircle(22, 26, 6);
    g.fillCircle(38, 36, 5);
    g.fillCircle(30, 42, 4);
    g.fillStyle(0x5a6a3a, 1);
    g.fillCircle(30, 8, 8);
    g.fillStyle(0x200a0a, 1);
    g.fillRect(25, 11, 10, 3);
  });
  // 무덤 트롤
  gen(scene, 'mon_troll', 72, 84, (g) => {
    g.fillStyle(0x3a4038, 1);
    g.fillRect(20, 58, 12, 25);
    g.fillRect(40, 58, 12, 25);
    g.fillStyle(0x52584a, 1);
    g.fillEllipse(36, 40, 52, 44);
    g.fillStyle(0x464c40, 1);
    g.fillRect(4, 30, 12, 40);
    g.fillRect(56, 30, 12, 40);
    g.fillStyle(0x5e6454, 1);
    g.fillCircle(36, 16, 12);
    g.fillStyle(0xd8cfbf, 1);
    g.fillTriangle(28, 22, 30, 30, 32, 22);
    g.fillTriangle(40, 22, 42, 30, 44, 22);
    g.fillStyle(0xffa020, 1);
    g.fillCircle(31, 13, 2);
    g.fillCircle(41, 13, 2);
    g.fillStyle(0x4a3420, 1);
    g.fillRect(60, 40, 8, 40);
  });
  // 뼈 주술사
  gen(scene, 'mon_shaman', 48, 66, (g) => {
    g.fillStyle(0x4a2a18, 1);
    g.fillTriangle(24, 16, 8, 64, 40, 64);
    g.fillStyle(0xcfc6b2, 1);
    g.fillCircle(24, 14, 9);
    g.fillStyle(0xd8cfbf, 1);
    g.fillTriangle(15, 10, 8, 0, 18, 6);
    g.fillTriangle(33, 10, 40, 0, 30, 6);
    g.fillStyle(0xff7020, 1);
    g.fillCircle(21, 14, 2);
    g.fillCircle(27, 14, 2);
    g.fillStyle(0x6a4a2a, 1);
    g.fillRect(40, 8, 3, 56);
    g.fillStyle(0xcfc6b2, 1);
    g.fillCircle(41.5, 8, 5);
  });
  // 보스: 숲의 타락자
  gen(scene, 'mon_horror', 140, 170, (g) => {
    g.fillStyle(0x2a1e16, 1);
    g.fillTriangle(40, 170, 60, 90, 70, 170);
    g.fillTriangle(80, 170, 80, 90, 100, 170);
    g.fillStyle(0x3a2a1e, 1);
    g.fillEllipse(70, 90, 80, 90);
    g.lineStyle(10, 0x2a1e16, 1);
    g.lineBetween(36, 80, 4, 40);
    g.lineBetween(4, 40, 10, 10);
    g.lineBetween(104, 80, 136, 44);
    g.lineBetween(136, 44, 128, 12);
    g.lineStyle(5, 0x2a1e16, 1);
    g.lineBetween(50, 50, 30, 4);
    g.lineBetween(90, 50, 112, 2);
    g.fillStyle(0x1e2a1a, 1);
    for (const [x, y, r] of [[30, 20, 14], [110, 18, 16], [70, 30, 18], [50, 40, 12], [92, 42, 12]]) g.fillCircle(x, y, r);
    g.fillStyle(0x100808, 1);
    g.fillEllipse(70, 92, 40, 30);
    g.fillStyle(0x90ff40, 1);
    g.fillCircle(56, 80, 5);
    g.fillCircle(84, 80, 5);
    g.fillStyle(0xd8cfbf, 1);
    for (let i = 0; i < 6; i++) g.fillTriangle(54 + i * 6, 96, 57 + i * 6, 108, 60 + i * 6, 96);
  });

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
  gen(scene, TEX.gateArch, 120, 120, (g) => {
    g.fillStyle(0x3a2a1a, 1);
    g.fillRect(10, 20, 14, 100);
    g.fillRect(96, 20, 14, 100);
    g.fillRect(4, 12, 112, 14);
    g.fillStyle(0x5a4028, 1);
    g.fillRect(4, 12, 112, 4);
    g.fillStyle(0xd8cfbf, 1);
    g.fillCircle(60, 19, 7);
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
  gen(scene, TEX.projArrow, 30, 8, (g) => {
    g.fillStyle(0x8a6a40, 1);
    g.fillRect(4, 3, 20, 2);
    g.fillStyle(0xc0c0c8, 1);
    g.fillTriangle(22, 0, 30, 4, 22, 8);
    g.fillStyle(0xd0d0d0, 1);
    g.fillTriangle(0, 1, 6, 4, 0, 7);
  });
  gen(scene, TEX.projOrb, 24, 24, (g) => {
    g.fillStyle(0xffffff, 0.35);
    g.fillCircle(12, 12, 12);
    g.fillStyle(0xffffff, 0.8);
    g.fillCircle(12, 12, 7);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(12, 12, 4);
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
