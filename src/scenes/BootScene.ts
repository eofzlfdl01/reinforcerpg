import Phaser from 'phaser';
import { Game } from '../game/state';
import { generateAllTextures } from '../render/textures';
import { ART_SHEETS } from '../data/art';

/** 텍스처를 만들고 저장을 불러온 뒤 캐릭터 선택 화면으로 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  /** 그림 파일 불러오기 (못 불러와도 코드 그림으로 대신하니 게임은 돌아간다) */
  preload(): void {
    const base = import.meta.env.BASE_URL + 'art/';
    for (const a of Object.values(ART_SHEETS)) this.load.spritesheet(a.key, base + a.file, { frameWidth: a.frameW, frameHeight: a.frameH });
  }

  create(): void {
    generateAllTextures(this);
    void Game.load().then(() => this.scene.start('Title'));
  }
}
