import Phaser from 'phaser';
import { generateAllTextures } from '../render/textures';

/** 텍스처를 만들고 게임 장면을 시작한다 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    generateAllTextures(this);
    this.scene.start('Field');
  }
}
