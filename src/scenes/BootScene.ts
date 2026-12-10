import Phaser from 'phaser';
import { Game } from '../game/state';
import { generateAllTextures } from '../render/textures';

/** 텍스처를 만들고 저장을 불러온 뒤 캐릭터 선택 화면으로 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    generateAllTextures(this);
    void Game.load().then(() => this.scene.start('Title'));
  }
}
