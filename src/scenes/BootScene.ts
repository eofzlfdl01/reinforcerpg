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
      if (h.portrait) {
        this.load.atlas(`hero_${cls}_p_body`, base + h.atlas + '_p_body.png', base + h.atlas + '_p_body.json');
        for (let t = 1; t <= h.tiers; t++) this.load.atlas(`hero_${cls}_p_w${t}`, base + h.atlas + `_p_w${t}.png`, base + h.atlas + `_p_w${t}.json`);
      }
    }
  }

  create(): void {
    generateAllTextures(this);
    // 사람 모델 초상화 (상태창·캐릭터 만들기): 정면 초상화가 있으면 도끼에 기대 서서 숨쉬는 장면들, 없으면 옆모습 서기 장면.
    // 몸 + 무기 단계 층을 겹쳐 3:4 로 잘라 한 줄로 이어 붙임 (CSS 로 장면을 넘겨 숨쉬기)
    const cache = new Map<string, { still: string; strip: string; frames: number }>();
    setHeroPortrait((cls, tier) => {
      const key = cls + tier;
      const hit = cache.get(key);
      if (hit) return hit;
      const H = HERO_SHEETS[cls];
      if (!H) return null;
      const front = !!H.portrait && this.textures.exists(`hero_${cls}_p_body`);
      const pre = front ? `hero_${cls}_p_` : `hero_${cls}_`;
      if (!this.textures.exists(pre + 'body')) return null;
      const fw = front ? H.portrait!.frameW : H.frameW;
      const fh = front ? H.portrait!.frameH : H.frameH;
      const foot = front ? H.portrait!.foot : H.foot;
      const n = front ? H.portrait!.idle : 1;
      // 숨쉬기: 0 → 끝 → 1 (왕복)
      const order = n > 1 ? [...Array(n).keys(), ...Array.from({ length: n - 2 }, (_, i) => n - 2 - i)] : [0];
      const OW = 180;
      const OH = 240;
      const strip = document.createElement('canvas');
      strip.width = OW * order.length;
      strip.height = OH;
      const so = strip.getContext('2d')!;
      // 잘라낼 곳: 캐릭터 키 + 머리 위 여유 (정면 초상화는 칸 높이의 약 62% 가 사람 키)
      const sh = front ? fh * 0.84 : fw * 0.44 * (OH / OW); // 정면: 땅에 댄 도끼날까지 들어오게 넉넉히
      const sw = sh * (OW / OH);
      const sy = Math.max(0, fh - foot - sh + (front ? 36 : 24));
      order.forEach((fi, k) => {
        const c = document.createElement('canvas');
        c.width = fw;
        c.height = fh;
        const g = c.getContext('2d')!;
        for (const tk of [pre + 'body', pre + `w${tier}`]) {
          if (!this.textures.exists(tk)) continue;
          const fr = this.textures.getFrame(tk, front ? `idle_p_${fi}` : 'idle_f_0');
          if (!fr) continue;
          const sss = (fr.customData as { spriteSourceSize?: { x: number; y: number } }).spriteSourceSize ?? { x: 0, y: 0 };
          g.drawImage(fr.source.image as CanvasImageSource, fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, sss.x, sss.y, fr.cutWidth, fr.cutHeight);
        }
        so.drawImage(c, (fw - sw) / 2, sy, sw, sh, OW * k, 0, OW, OH);
      });
      const still = document.createElement('canvas');
      still.width = OW;
      still.height = OH;
      still.getContext('2d')!.drawImage(strip, 0, 0, OW, OH, 0, 0, OW, OH);
      const out = { still: still.toDataURL(), strip: strip.toDataURL(), frames: order.length };
      cache.set(key, out);
      return out;
    });
    void Game.load().then(() => this.scene.start('Title'));
  }
}
