// 나무·바위·바닥 장식 렌더링. 수천 개를 다 만들지 않고,
// 화면 근처에 있는 것만 이미지를 빌려 쓰고(풀링) 화면 밖으로 나가면 반납한다.

import Phaser from 'phaser';
import type { MapDecor, MapProp } from '../core/mapgen';
import { isoX, isoY } from './iso';
import { LAYER } from './layers';
import { TEX } from './textures';
import { THEMES, type ThemeData, type ThemeId } from '../data/themes';
import { ART_SHEETS, BLENDER_PREFIX, THEME_ART } from '../data/art';
import { GROUND_GLOW, GROUND_GLOWING, GROUND_MARK, TOWN_ART, type FireSpot } from '../data/townArt';
import { groundGlow, LivePool, townFire, type Live } from './live';

interface Placed {
  key: string;
  /** 그림 파일(스프라이트 시트)의 프레임 */
  frame?: number;
  originX?: number;
  sx: number;
  sy: number;
  scale: number;
  originY: number;
  depth: number;
  tint?: number;
  flipX: boolean;
  alpha: number;
  /** 캐릭터를 가리는 폭의 절반 (화면 픽셀) */
  half?: number;
  /** 위에서 타는 불 */
  fire?: FireSpot;
  /** 일렁이는 빛: 그림 이름과 두 장 */
  glow?: { key: string; frames: [number, number]; alpha: number };
}

const BUCKET = 256; // 화면 픽셀 단위 격자 크기
const MARGIN = 220; // 화면 밖 여유 (큰 나무가 잘리지 않게)

export class PropRenderer {
  private items: Placed[] = [];
  private buckets = new Map<string, number[]>();
  private active = new Map<number, Phaser.GameObjects.Image>();
  private pool: Phaser.GameObjects.Image[] = [];
  /** 화면 근처에서 움직이고 있는 불·빛 */
  private lives = new Map<number, Live>();
  private livePool: LivePool;
  private clock = Math.random() * 100;
  private lastX = Infinity;
  private lastY = Infinity;

  constructor(private scene: Phaser.Scene, props: MapProp[], decor: MapDecor[], theme: ThemeId = 'forest', look?: ThemeData) {
    this.livePool = new LivePool(scene);
    const th = look ?? THEMES[theme];
    const art = THEME_ART[theme];
    // 자리마다 늘 같은 그림이 나오게 (좌표로 정하는 난수)
    const hash = (x: number, y: number, k: number) => {
      const h = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453;
      return h - Math.floor(h);
    };
    const useArt = (sheetIds: string[], p: MapProp): boolean => {
      const ids = sheetIds.filter((id) => scene.textures.exists(ART_SHEETS[id]?.key));
      if (!ids.length) return false;
      const a = ART_SHEETS[ids[Math.floor(hash(p.x, p.y, 1) * ids.length)]];
      const frame = a.frames[Math.floor(hash(p.x, p.y, 2) * a.frames.length)];
      const sx = isoX(p.x, p.y);
      const sy = isoY(p.x, p.y);
      this.add({ key: a.key, frame, originX: a.pivotX / a.frameW, originY: a.pivotY / a.frameH, sx, sy, scale: a.scale * (0.9 + hash(p.x, p.y, 3) * 0.2), depth: sy, flipX: false, alpha: 1, tint: a.tint });
      return true;
    };
    for (const p of props) {
      const own = p.art ? TOWN_ART[p.art] : undefined;
      if (own && scene.textures.exists(BLENDER_PREFIX + p.art)) {
        const sy = isoY(p.x, p.y);
        this.add({ key: BLENDER_PREFIX + p.art, sx: isoX(p.x, p.y), sy, scale: 0.5, originY: own.originY, depth: own.flat ? LAYER.decor : sy, flipX: false, alpha: 1, half: own.half, fire: own.fire, glow: own.glow ? { key: BLENDER_PREFIX + p.art + '_glow', frames: [0, 1], alpha: GROUND_GLOW.town } : undefined });
        continue;
      }
      if (p.kind === 'build') continue;
      if (art?.deadTree && p.kind === 'deadTree' && useArt(art.deadTree, p)) continue;
      if (art?.tree && p.kind === 'tree' && useArt(art.tree, p)) continue;
      if (art?.scatter && (p.kind === 'rock' || p.kind === 'stump') && hash(p.x, p.y, 4) < art.scatter.chance && useArt(art.scatter.sheets, p)) continue;
      let tint: number | undefined;
      let key: string;
      let originY = 0.95;
      switch (p.kind) {
        case 'tree':
          key = th.treeTexture === 'tree' ? TEX.tree(p.variant) : th.treeTexture === 'deadTree' ? TEX.deadTree(p.variant) : `${th.treeTexture}_${p.variant}`;
          tint = th.treeTint;
          break;
        case 'deadTree':
          key = th.deadTreeTexture === 'deadTree' ? TEX.deadTree(p.variant) : th.deadTreeTexture;
          tint = th.deadTreeTint;
          if (th.deadTreeTexture !== 'deadTree') originY = 0.92;
          break;
        case 'rock':
          key = TEX.rock(p.variant);
          originY = 0.7;
          tint = th.rockTint;
          break;
        case 'fence':
          key = TEX.fence(p.variant);
          originY = 0.9;
          tint = th.tentTint;
          break;
        case 'tent':
          key = TEX.tent(p.variant);
          originY = 0.85;
          tint = th.tentTint;
          break;
        case 'crate':
          key = TEX.crate;
          originY = 0.85;
          break;
        case 'campfire':
          key = TEX.campfire;
          originY = 0.75;
          break;
        case 'torch':
          key = TEX.torch;
          originY = 0.95;
          break;
        default:
          key = TEX.stump;
          originY = 0.8;
      }
      const sx = isoX(p.x, p.y);
      const sy = isoY(p.x, p.y);
      this.add({ key, sx, sy, scale: p.scale, originY, depth: sy, flipX: p.kind !== 'fence' && p.variant % 2 === 1, alpha: 1, tint });
    }
    for (const d of decor) {
      let key: string;
      if (d.kind === 'pool') {
        const f = d.variant % GROUND_MARK.n;
        const n = GROUND_MARK.n;
        const s = GROUND_MARK.scale * (0.8 + hash(d.x, d.y, 5) * 0.45);
        this.add({ key: 'gm_' + theme, frame: f, sx: isoX(d.x, d.y), sy: isoY(d.x, d.y), scale: s, originY: 0.5, depth: LAYER.decor, flipX: hash(d.x, d.y, 6) < 0.5, alpha: 1, glow: GROUND_GLOWING.includes(theme) ? { key: `gm_${theme}_glow`, frames: [f, f + n], alpha: GROUND_GLOW.field } : undefined });
        continue;
      }
      switch (d.kind) {
        case 'grass':
          key = TEX.grass(d.variant);
          break;
        case 'bones':
          key = TEX.bones(d.variant);
          break;
        default:
          key = TEX.pebbles;
      }
      const sx = isoX(d.x, d.y);
      const sy = isoY(d.x, d.y);
      this.add({ key, sx, sy, scale: 1, originY: 0.5, depth: LAYER.decor, flipX: d.variant >= 2, alpha: 1 });
    }
  }

  private add(p: Placed) {
    const i = this.items.length;
    this.items.push(p);
    const k = `${Math.floor(p.sx / BUCKET)},${Math.floor(p.sy / BUCKET)}`;
    let b = this.buckets.get(k);
    if (!b) this.buckets.set(k, (b = []));
    b.push(i);
  }

  /** 캐릭터를 가리는 앞쪽 나무는 반투명하게 */
  fadeOccluders(px: number, py: number): void {
    for (const [i, img] of this.active) {
      const p = this.items[i];
      if (p.depth < 0) continue; // 바닥 장식
      const occludes =
        p.depth > py && Math.abs(p.sx - px) < (p.half ?? 45 * p.scale) && py > p.sy - img.displayHeight * p.originY;
      const target = occludes ? 0.35 : p.alpha;
      if (img.alpha !== target) img.setAlpha(Phaser.Math.Linear(img.alpha, target, 0.25));
    }
  }

  /** 불과 빛을 움직임 */
  update(dt: number): void {
    this.clock += dt;
    for (const [i, l] of this.lives) l.update(this.clock, dt, this.active.get(i)?.alpha ?? 1);
  }

  cull(view: Phaser.Geom.Rectangle): void {
    // 카메라가 조금 움직였을 땐 생략
    if (Math.abs(view.x - this.lastX) < 24 && Math.abs(view.y - this.lastY) < 24) return;
    this.lastX = view.x;
    this.lastY = view.y;

    const x0 = view.x - MARGIN;
    const y0 = view.y - MARGIN;
    const x1 = view.right + MARGIN;
    const y1 = view.bottom + MARGIN * 1.5;
    const visible = new Set<number>();
    for (let by = Math.floor(y0 / BUCKET); by <= Math.floor(y1 / BUCKET); by++) {
      for (let bx = Math.floor(x0 / BUCKET); bx <= Math.floor(x1 / BUCKET); bx++) {
        const b = this.buckets.get(`${bx},${by}`);
        if (!b) continue;
        for (const i of b) {
          const p = this.items[i];
          if (p.sx >= x0 && p.sx <= x1 && p.sy >= y0 && p.sy <= y1) visible.add(i);
        }
      }
    }
    for (const [i, img] of this.active) {
      if (!visible.has(i)) {
        img.setVisible(false);
        this.pool.push(img);
        this.active.delete(i);
        this.lives.get(i)?.free();
        this.lives.delete(i);
      }
    }
    for (const i of visible) {
      if (this.active.has(i)) continue;
      const p = this.items[i];
      const img = this.pool.pop() ?? this.scene.add.image(0, 0, p.key);
      img
        .setTexture(p.key, p.frame)
        .setPosition(p.sx, p.sy)
        .setOrigin(p.originX ?? 0.5, p.originY)
        .setScale(p.scale)
        .setFlipX(p.flipX)
        .setAlpha(p.alpha)
        .setDepth(p.depth)
        .setVisible(true);
      if (p.tint !== undefined) img.setTint(p.tint);
      else img.clearTint();
      this.active.set(i, img);
      if (p.glow && this.scene.textures.exists(p.glow.key)) this.lives.set(i, groundGlow(this.livePool, p.glow.key, p.glow.frames, p.sx, p.sy, p.scale, p.flipX, p.glow.alpha));
      else if (p.fire) this.lives.set(i, townFire(this.livePool, p.fire, p.sx, p.sy, p.depth));
    }
  }
}
