// 시야 조명: 화면 전체를 어둠으로 덮고, 빛나는 곳만 지운다.
// (캐릭터 횃불 반경 + 아이템·이펙트 자체 발광)

import Phaser from 'phaser';
import { LIGHTING } from '../data/display';
import { LAYER } from './layers';
import { TEX } from './textures';

interface LightRequest {
  sx: number; // 월드 화면 좌표 (카메라 적용 전)
  sy: number;
  radius: number;
  intensity: number;
}

export class Lighting {
  private rt: Phaser.GameObjects.RenderTexture;
  private stamp: Phaser.GameObjects.Image;
  private lights: LightRequest[] = [];
  private flickerT = 0;

  constructor(private scene: Phaser.Scene) {
    const { width, height } = scene.scale;
    this.rt = scene.add.renderTexture(0, 0, width, height).setOrigin(0, 0).setScrollFactor(0).setDepth(LAYER.darkness);
    this.stamp = scene.make.image({ key: TEX.light, add: false }).setOrigin(0.5);
  }

  resize(width: number, height: number): void {
    this.rt.resize(width, height);
  }

  /** 이번 프레임에 켤 빛 추가 (화면 좌표 = 월드의 isoX/isoY) */
  addLight(sx: number, sy: number, radius: number, intensity = 1): void {
    this.lights.push({ sx, sy, radius, intensity });
  }

  /** 매 프레임 마지막에 호출 */
  render(dt: number, torchSx: number, torchSy: number, darkness: number = LIGHTING.darkness): void {
    const cam = this.scene.cameras.main;
    this.flickerT += dt;
    const flicker = 1 + Math.sin(this.flickerT * 11) * LIGHTING.torchFlicker * 0.6 + Math.sin(this.flickerT * 23.7) * LIGHTING.torchFlicker * 0.4;

    this.rt.clear();
    this.rt.fill(0x000000, darkness);
    // 횃불: 큰 빛 + 중심을 한 번 더 지워 더 밝게
    this.erase(torchSx - cam.scrollX, torchSy - cam.scrollY, LIGHTING.torchRadius * flicker, 1);
    this.erase(torchSx - cam.scrollX, torchSy - cam.scrollY, LIGHTING.torchRadius * 0.55 * flicker, 0.8);
    for (const l of this.lights) {
      this.erase(l.sx - cam.scrollX, l.sy - cam.scrollY, l.radius, l.intensity);
    }
    this.lights.length = 0;
  }

  private erase(x: number, y: number, radius: number, alpha: number) {
    const w = this.rt.width;
    const h = this.rt.height;
    if (x + radius < 0 || y + radius < 0 || x - radius > w || y - radius > h) return;
    // 바닥은 쿼터뷰라 빛도 가로로 넓은 타원
    this.stamp.setScale((radius * 2) / 256, (radius * 1.3) / 256).setAlpha(alpha);
    this.rt.erase(this.stamp, x, y);
  }
}
