// 미니맵: 쿼터뷰 방향 그대로 맵을 작게 그린다. 가본 곳만 밝혀진다.

import Phaser from 'phaser';
import { TILE_GROUND, type FieldMap } from '../core/mapgen';

export type MarkerKind = 'player' | 'pack' | 'subboss' | 'subbossDead' | 'altar' | 'altarActive' | 'boss' | 'waypoint' | 'gate' | 'exit' | 'portal' | 'npc';

export interface MapMarker {
  x: number;
  y: number;
  kind: MarkerKind;
}

const REVEAL_RADIUS = 13;

export class MinimapTexture {
  readonly key: string;
  readonly width: number;
  readonly height: number;
  private tex: Phaser.Textures.CanvasTexture;
  private ctx: CanvasRenderingContext2D;
  private seen: Uint8Array;
  private dirty = false;

  constructor(scene: Phaser.Scene, private map: FieldMap, id: string, revealAll: boolean) {
    this.key = `minimap_${id}`;
    if (scene.textures.exists(this.key)) scene.textures.remove(this.key);
    this.width = map.width + map.height + 2;
    this.height = Math.ceil((map.width + map.height) / 2) + 2;
    this.tex = scene.textures.createCanvas(this.key, this.width, this.height)!;
    this.ctx = this.tex.getContext();
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.seen = new Uint8Array(map.width * map.height);
    if (revealAll) {
      for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) this.revealTile(x, y);
      this.tex.refresh();
    }
  }

  /** 월드 좌표 → 미니맵 픽셀 */
  toPixel(x: number, y: number): { px: number; py: number } {
    return { px: x - y + this.map.height + 1, py: (x + y) / 2 + 1 };
  }

  private revealTile(x: number, y: number): void {
    const i = y * this.map.width + x;
    if (this.seen[i]) return;
    this.seen[i] = 1;
    const { px, py } = this.toPixel(x + 0.5, y + 0.5);
    this.ctx.fillStyle = this.map.tiles[i] === TILE_GROUND ? 'rgba(150,135,105,0.85)' : 'rgba(30,38,26,0.75)';
    this.ctx.fillRect(Math.floor(px - 1), Math.floor(py), 2, 1);
    this.dirty = true;
  }

  reveal(cx: number, cy: number): void {
    const r = REVEAL_RADIUS;
    const x0 = Math.max(0, Math.floor(cx - r));
    const x1 = Math.min(this.map.width - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const y1 = Math.min(this.map.height - 1, Math.ceil(cy + r));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) this.revealTile(x, y);
      }
    }
    if (this.dirty) {
      this.dirty = false;
      this.tex.refresh();
    }
  }
}
