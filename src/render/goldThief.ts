// 보물 도둑 그림: 임프 그림을 밝기만 남기고 금빛으로 다시 칠한다 (붉은 임프에 색만 곱하면 주황색이 됨). 한 번만 만든다.

import Phaser from 'phaser';
import { BLENDER_PREFIX } from '../data/art';

export const THIEF_TEXTURE = BLENDER_PREFIX + 'thief';

const DARK = [40, 22, 4];
const MID = [205, 142, 34];
const LIGHT = [255, 240, 170];

export function ensureThiefTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(THIEF_TEXTURE)) return;
  const src = scene.textures.get(BLENDER_PREFIX + 'art_imp_hell').getSourceImage() as HTMLImageElement;
  const tex = scene.textures.createCanvas(THIEF_TEXTURE, src.width, src.height)!;
  const g = tex.getContext();
  g.drawImage(src, 0, 0);
  const im = g.getImageData(0, 0, src.width, src.height);
  const d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const l = Math.min(1, (Math.max(d[i], d[i + 1], d[i + 2]) / 255) * 1.25);
    const [a, b, t] = l < 0.6 ? [DARK, MID, l / 0.6] : [MID, LIGHT, (l - 0.6) / 0.4];
    for (let k = 0; k < 3; k++) d[i + k] = a[k] + (b[k] - a[k]) * t;
  }
  g.putImageData(im, 0, 0);
  tex.refresh();
}
