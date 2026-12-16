import Phaser from 'phaser';
import { Game } from '../game/state';
import { generateAllTextures } from '../render/textures';
import { ART_SHEETS, BLENDER_MOBS, BLENDER_NPCS, BLENDER_PREFIX, BLENDER_PROPS, BLENDER_UI, HERO_SHEETS } from '../data/art';

/** 텍스처를 만들고 저장을 불러온 뒤 캐릭터 선택 화면으로 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  /** 그림 파일 불러오기 (못 불러와도 코드 그림으로 대신하니 게임은 돌아간다) */
  preload(): void {
    const base = import.meta.env.BASE_URL + 'art/';
    for (const a of Object.values(ART_SHEETS)) this.load.spritesheet(a.key, base + a.file, { frameWidth: a.frameW, frameHeight: a.frameH });
    // Blender 배경 물체 (없으면 코드 그림 그대로)
    for (const k of BLENDER_PROPS) this.load.image(BLENDER_PREFIX + k, base + 'props/' + k + '.png');
    for (const k of BLENDER_MOBS) this.load.image(BLENDER_PREFIX + k, base + 'mobs/' + k + '.png');
    for (const k of BLENDER_UI) this.load.image(k, base + 'ui/' + k + '.png');
    for (const k of BLENDER_NPCS) this.load.image(BLENDER_PREFIX + k, base + 'npcs/' + k + '.png');
    // 플레이어 사람 모델 그림 묶음 (있는 직업만)
    for (const [cls, h] of Object.entries(HERO_SHEETS)) if (h) this.load.spritesheet('hero_' + cls, base + h.file, { frameWidth: h.frameW, frameHeight: h.frameH });
  }

  create(): void {
    generateAllTextures(this);
    void Game.load().then(() => this.scene.start('Title'));
  }
}
