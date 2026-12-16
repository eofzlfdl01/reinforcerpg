import Phaser from 'phaser';
import { Game } from '../game/state';
import { generateAllTextures } from '../render/textures';
import { setHeroPortrait } from '../render/icons';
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
    for (const [cls, h] of Object.entries(HERO_SHEETS)) {
      if (!h) continue;
      this.load.atlas(`hero_${cls}_body`, base + h.atlas + '_body.png', base + h.atlas + '_body.json');
      for (let t = 1; t <= h.tiers; t++) this.load.atlas(`hero_${cls}_w${t}`, base + h.atlas + `_w${t}.png`, base + h.atlas + `_w${t}.json`);
    }
  }

  create(): void {
    generateAllTextures(this);
    // 사람 모델 초상화: 서 있는 앞모습 첫 장면 (몸 + 무기 단계), 빈 곳을 잘라 확대
    const cache = new Map<string, string>();
    setHeroPortrait((cls, tier) => {
      const key = cls + tier;
      const hit = cache.get(key);
      if (hit) return hit;
      const body = `hero_${cls}_body`;
      if (!this.textures.exists(body)) return null;
      const H = HERO_SHEETS[cls]!;
      const c = document.createElement('canvas');
      c.width = H.frameW;
      c.height = H.frameH;
      const g = c.getContext('2d')!;
      for (const k of [body, `hero_${cls}_w${tier}`]) {
        if (!this.textures.exists(k)) continue;
        const fr = this.textures.getFrame(k, 'idle_f_0');
        if (!fr) continue;
        const sss = (fr.customData as { spriteSourceSize?: { x: number; y: number } }).spriteSourceSize ?? { x: 0, y: 0 };
        g.drawImage(fr.source.image as CanvasImageSource, fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, sss.x, sss.y, fr.cutWidth, fr.cutHeight);
      }
      // 초상화 틀(3:4)에 맞게: 캐릭터가 있는 위쪽을 잘라 씀
      const out = document.createElement('canvas');
      out.width = 180;
      out.height = 240;
      const o = out.getContext('2d')!;
      const sw = H.frameW * 0.44; // 캐릭터 키(약 130px) + 머리 위 여유
      const sh = sw * (240 / 180);
      o.drawImage(c, (H.frameW - sw) / 2, Math.max(0, H.frameH - H.foot - sh + 24), sw, sh, 0, 0, 180, 240);
      const url = out.toDataURL();
      cache.set(key, url);
      return url;
    });
    void Game.load().then(() => this.scene.start('Title'));
  }
}
