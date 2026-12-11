// 시야 조명: 화면 전체를 어둠으로 덮고, 빛나는 곳만 지운다.
// (캐릭터 횃불 반경 + 아이템·이펙트 자체 발광)
// 성능: 어둠은 부드러운 그라데이션이라 낮은 해상도로 그려 늘려도 티가 안 난다 (높음 1/2, 낮음 1/4).

import Phaser from 'phaser';
import { LIGHTING } from '../data/display';
import { Settings } from '../game/settings';
import { LAYER } from './layers';
import { TEX } from './textures';

interface LightRequest {
  sx: number; // 월드 화면 좌표 (카메라 적용 전)
  sy: number;
  radius: number;
  intensity: number;
}

/** 한 프레임에 그릴 수 있는 빛 개수 (많으면 느려짐) */
const MAX_LIGHTS = 28;

export class Lighting {
  private rt: Phaser.GameObjects.RenderTexture;
  private stamp: Phaser.GameObjects.Image;
  private lights: LightRequest[] = [];
  private flickerT = 0;
  private q = 0.5;

  constructor(private scene: Phaser.Scene) {
    this.q = Settings.quality === 'low' ? 0.25 : 0.5;
    const { width, height } = scene.scale;
    this.rt = scene.add
      .renderTexture(0, 0, Math.ceil(width * this.q), Math.ceil(height * this.q))
      .setOrigin(0, 0)
      .setScale(1 / this.q)
      .setScrollFactor(0)
      .setDepth(LAYER.darkness);
    this.stamp = scene.make.image({ key: TEX.light, add: false }).setOrigin(0.5);
  }

  resize(width: number, height: number): void {
    this.rt.resize(Math.ceil(width * this.q), Math.ceil(height * this.q));
  }

  /** 이번 프레임에 켤 빛 추가 (화면 좌표 = 월드의 isoX/isoY) */
  addLight(sx: number, sy: number, radius: number, intensity = 1): void {
    if (this.lights.length < MAX_LIGHTS) this.lights.push({ sx, sy, radius, intensity });
  }

  /** 매 프레임 마지막에 호출 */
  render(dt: number, torchSx: number, torchSy: number, darkness: number = LIGHTING.darkness): void {
    const cam = this.scene.cameras.main;
    this.flickerT += dt;
    const flicker = 1 + Math.sin(this.flickerT * 11) * LIGHTING.torchFlicker * 0.6 + Math.sin(this.flickerT * 23.7) * LIGHTING.torchFlicker * 0.4;

    this.rt.clear();
    this.rt.fill(0x000000, darkness);
    this.erase(torchSx - cam.scrollX, torchSy - cam.scrollY, LIGHTING.torchRadius * flicker, 1);
    this.erase(torchSx - cam.scrollX, torchSy - cam.scrollY, LIGHTING.torchRadius * 0.55 * flicker, 0.8);
    for (const l of this.lights) this.erase(l.sx - cam.scrollX, l.sy - cam.scrollY, l.radius, l.intensity);
    this.lights.length = 0;
  }

  private erase(x: number, y: number, radius: number, alpha: number) {
    const q = this.q;
    const w = this.rt.width / q;
    const h = this.rt.height / q;
    if (x + radius * 2 < -w * 0.3 || y + radius < -h * 0.3 || x - radius * 2 > w * 1.3 || y - radius > h * 1.3) return;
    // 바닥은 쿼터뷰라 빛도 가로로 넓은 타원
    this.stamp.setScale(((radius * 2) / 256) * q, ((radius * 1.3) / 256) * q).setAlpha(alpha);
    this.rt.erase(this.stamp, x * q, y * q);
  }
}
