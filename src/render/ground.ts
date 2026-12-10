// 바닥 타일 렌더링. 맵을 16×16 덩어리로 나눠 화면에 보이는 덩어리만 그린다.

import Phaser from 'phaser';
import { ISO } from '../data/display';
import { TILE_GROUND, type FieldMap } from '../core/mapgen';
import { isoX, isoY } from './iso';
import { LAYER } from './layers';
import { TEX, TILE_FRAME } from './textures';

const CHUNK = 16;

interface Chunk {
  blitter: Phaser.GameObjects.Blitter;
  bounds: Phaser.Geom.Rectangle;
}

export class GroundRenderer {
  private chunks: Chunk[] = [];

  constructor(scene: Phaser.Scene, map: FieldMap, tilesKey: string = TEX.tiles) {
    const cellW = ISO.tileWidth + 4;
    const cellH = ISO.tileHeight + 4;
    for (let cy = 0; cy < map.height; cy += CHUNK) {
      for (let cx = 0; cx < map.width; cx += CHUNK) {
        const blitter = scene.add.blitter(0, 0, tilesKey).setDepth(LAYER.ground);
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        // 뒤쪽(화면 위)부터 그려야 겹침이 자연스럽다
        for (let y = cy; y < Math.min(cy + CHUNK, map.height); y++) {
          for (let x = cx; x < Math.min(cx + CHUNK, map.width); x++) {
            const i = y * map.width + x;
            const v = map.groundVariant[i];
            const frame = map.tiles[i] === TILE_GROUND ? TILE_FRAME.ground(v) : TILE_FRAME.forest(v);
            const sx = isoX(x + 0.5, y + 0.5) - cellW / 2;
            const sy = isoY(x + 0.5, y + 0.5) - cellH / 2;
            blitter.create(sx, sy, frame);
            minX = Math.min(minX, sx);
            minY = Math.min(minY, sy);
            maxX = Math.max(maxX, sx + cellW);
            maxY = Math.max(maxY, sy + cellH);
          }
        }
        this.chunks.push({ blitter, bounds: new Phaser.Geom.Rectangle(minX, minY, maxX - minX, maxY - minY) });
      }
    }
  }

  /** 카메라에 보이는 덩어리만 켠다 */
  cull(view: Phaser.Geom.Rectangle): void {
    for (const c of this.chunks) {
      c.blitter.setVisible(Phaser.Geom.Intersects.RectangleToRectangle(view, c.bounds));
    }
  }
}
