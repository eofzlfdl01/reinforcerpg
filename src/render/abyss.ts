// 균열의 군주, 마지막 별빛: 땅이 별이 뜬 어둠으로 바뀌고 둥근 빛 하나만 남는다.
// 바닥 그림 한 장을 화면만큼 깔고 빛의 자리만 도려낸다. 가장자리는 부드러운 테로 가린다.

import Phaser from 'phaser';
import { canvasTex } from './bossArt';
import { ISO_UNIT } from './iso';
import { LAYER } from './layers';

const SKY = 'fx_abyss';
const RIM = 'fx_abyss_rim';
/** 테 그림 반쪽이 빛 반지름의 몇 배인가 */
const PAD = 1.35;

function paint(scene: Phaser.Scene): void {
  if (scene.textures.exists(SKY)) return;
  const S = 512;
  canvasTex(scene, SKY, S, S, (c) => {
    c.fillStyle = '#07040e';
    c.fillRect(0, 0, S, S);
    let n = 7;
    const rnd = (): number => {
      n = (n * 16807) % 2147483647;
      return n / 2147483647;
    };
    // 이어 붙여도 티가 안 나게 끝에 걸친 것은 반대쪽에도 그린다
    const wrap = (x: number, y: number, r: number, draw: (x: number, y: number) => void): void => {
      for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx > -r && x + dx < S + r && y + dy > -r && y + dy < S + r) draw(x + dx, y + dy);
    };
    for (let i = 0; i < 26; i++) {
      const r = 50 + rnd() * 110;
      const col = ['74,36,140', '46,24,104', '98,44,150'][i % 3];
      const a = 0.12 + rnd() * 0.14;
      wrap(rnd() * S, rnd() * S, r, (x, y) => {
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(${col},${a})`);
        g.addColorStop(1, `rgba(${col},0)`);
        c.fillStyle = g;
        c.fillRect(x - r, y - r, r * 2, r * 2);
      });
    }
    for (let i = 0; i < 190; i++) {
      const big = i % 19 === 0;
      const r = big ? 1.7 : 0.6 + rnd() * 0.7;
      const a = big ? 1 : 0.45 + rnd() * 0.5;
      wrap(rnd() * S, rnd() * S, 8, (x, y) => {
        if (big) {
          const g = c.createRadialGradient(x, y, 0, x, y, 7);
          g.addColorStop(0, 'rgba(190,150,255,0.5)');
          g.addColorStop(1, 'rgba(190,150,255,0)');
          c.fillStyle = g;
          c.fillRect(x - 7, y - 7, 14, 14);
        }
        c.fillStyle = `rgba(226,214,255,${a})`;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
      });
    }
  });
  const R = 256;
  canvasTex(scene, RIM, R, R, (c) => {
    const edge = 1 / PAD;
    const g = c.createRadialGradient(R / 2, R / 2, 0, R / 2, R / 2, R / 2);
    g.addColorStop(0, 'rgba(8,4,16,0)');
    g.addColorStop(edge * 0.8, 'rgba(8,4,16,0)');
    g.addColorStop(edge, 'rgba(8,4,16,0.95)');
    g.addColorStop(1, 'rgba(8,4,16,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, R, R);
  });
}

export class Abyss {
  private sky: Phaser.GameObjects.TileSprite;
  private rim: Phaser.GameObjects.Image;
  private ring: Phaser.GameObjects.Graphics;
  private glow: Phaser.GameObjects.Image;
  private hole: Phaser.GameObjects.Graphics;
  private mask: Phaser.Display.Masks.GeometryMask;

  constructor(private scene: Phaser.Scene) {
    paint(scene);
    this.hole = scene.make.graphics({}, false);
    this.mask = this.hole.createGeometryMask().setInvertAlpha(true);
    this.sky = scene.add.tileSprite(0, 0, 64, 64, SKY).setDepth(LAYER.decal + 40).setMask(this.mask);
    this.rim = scene.add.image(0, 0, RIM).setDepth(LAYER.decal + 41);
    this.glow = scene.add.image(0, 0, 'fx_glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xa596e6).setDepth(LAYER.decal + 42);
    this.ring = scene.add.graphics().setDepth(LAYER.glowOverDark).setBlendMode(Phaser.BlendModes.ADD);
  }

  /** 빛의 가운데(화면 좌표)와 반지름(칸). k = 바닥이 바뀐 만큼 0~1, warn = 내가 빛 밖이라 테가 더 밝아진다 */
  draw(sx: number, sy: number, r: number, k: number, warn: number, t: number): void {
    const v = this.scene.cameras.main.worldView;
    const wide = Math.ceil(v.width / 64 + 2) * 64;
    const high = Math.ceil(v.height / 64 + 2) * 64;
    if (this.sky.width !== wide || this.sky.height !== high) this.sky.setSize(wide, high);
    // 땅보다 느리게 밀려서 까마득히 아래로 보인다
    this.sky.setPosition(v.centerX, v.centerY).setTilePosition(v.centerX * 0.72, v.centerY * 0.72 + t * 5).setAlpha(k * 0.94);
    const R = r * ISO_UNIT;
    this.hole.clear().fillStyle(0xffffff).fillEllipse(sx, sy, R * 2, R, 48);
    this.rim.setPosition(sx, sy).setDisplaySize(R * 2 * PAD, R * PAD).setAlpha(k);
    this.glow.setPosition(sx, sy).setDisplaySize(R * 2.5, R * 1.25).setAlpha(0.36 * k);
    const a = k * (0.4 + 0.08 * Math.sin(t * 2.6) + 0.4 * warn);
    this.ring.clear();
    for (const [w, n] of [[7, 0.16], [3.5, 0.3], [1.2, 0.8]] as const) this.ring.lineStyle(w, 0xbfa8ff, a * n).strokeEllipse(sx, sy, R * 1.95, R * 0.975, 48);
  }

  destroy(): void {
    this.sky.clearMask();
    this.mask.destroy();
    for (const o of [this.sky, this.rim, this.ring, this.glow, this.hole]) o.destroy();
  }
}
