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
    // 새로 올린 그림이 바로 보이게 (예전 그림 캐시 무시)
    const V = '?v=' + __ASSET_V__;
    for (const a of Object.values(ART_SHEETS)) this.load.spritesheet(a.key, base + a.file + V, { frameWidth: a.frameW, frameHeight: a.frameH });
    // Blender 배경 물체 (없으면 코드 그림 그대로)
    for (const k of BLENDER_PROPS) this.load.image(BLENDER_PREFIX + k, base + 'props/' + k + '.png' + V);
    for (const k of BLENDER_MOBS) this.load.image(BLENDER_PREFIX + k, base + 'mobs/' + k + '.png' + V);
    for (const k of BLENDER_UI) this.load.image(k, base + 'ui/' + k + '.png' + V);
    for (const k of BLENDER_NPCS) this.load.image(BLENDER_PREFIX + k, base + 'npcs/' + k + '.png' + V);
    // 플레이어 사람 모델 그림 묶음 (있는 직업만)
    for (const [cls, h] of Object.entries(HERO_SHEETS)) {
      if (!h) continue;
      this.load.atlas(`hero_${cls}_body`, base + h.atlas + '_body.png' + V, base + h.atlas + '_body.json' + V);
      for (let t = 1; t <= h.tiers; t++) this.load.atlas(`hero_${cls}_w${t}`, base + h.atlas + `_w${t}.png` + V, base + h.atlas + `_w${t}.json` + V);
      if (h.offhand) this.load.atlas(`hero_${cls}_off`, base + h.atlas + '_off.png' + V, base + h.atlas + '_off.json' + V);
      if (h.portrait) {
        this.load.atlas(`hero_${cls}_p_body`, base + h.atlas + '_p_body.png' + V, base + h.atlas + '_p_body.json' + V);
        for (let t = 1; t <= h.tiers; t++) this.load.atlas(`hero_${cls}_p_w${t}`, base + h.atlas + `_p_w${t}.png` + V, base + h.atlas + `_p_w${t}.json` + V);
        if (h.offhand) this.load.atlas(`hero_${cls}_p_off`, base + h.atlas + '_p_off.png' + V, base + h.atlas + '_p_off.json' + V);
      }
    }
  }

  create(): void {
    generateAllTextures(this);
    // 사람 모델 초상화 (상태창·캐릭터 만들기): 정면 초상화가 있으면 도끼에 기대 서서 숨쉬는 장면들, 없으면 옆모습 서기 장면.
    // 몸 + 무기 단계 층을 겹쳐 3:4 로 잘라 한 줄로 이어 붙임 (CSS 로 장면을 넘겨 숨쉬기)
    const cache = new Map<string, { still: string; strip: string; frames: number; sec: number; aspect: number }>();
    setHeroPortrait((cls, tier, off) => {
      const key = cls + tier + (off ? 'o' : '');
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
      // 숨쉬기: 서기 동작이 한 바퀴 이어지므로 처음부터 끝까지 차례로 (끝나면 처음으로)
      const order = [...Array(n).keys()];
      const layers = [pre + 'body', ...(off ? [pre + 'off'] : []), pre + `w${tier}`].filter((tk) => this.textures.exists(tk));
      const frameName = (fi: number) => (front ? `idle_p_${fi}` : 'idle_f_0');
      type Sss = { x: number; y: number; w: number; h: number };
      const sssOf = (fr: Phaser.Textures.Frame): Sss => (fr.customData as { spriteSourceSize?: Sss }).spriteSourceSize ?? { x: 0, y: 0, w: fr.cutWidth, h: fr.cutHeight };
      // 잘라낼 곳: 캐릭터를 크게 (정면 초상화는 칸 높이의 약 62% 가 사람 키 → 잘라낸 그림의 약 84%)
      const sh = front ? fh * 0.73 : fw * 0.44 * (4 / 3);
      const sy = Math.max(0, fh - foot - sh + (front ? 18 : 24));
      // 좌우: 몸 + 옆에 늘어뜨린 무기 전체가 들어오게 둘을 합친 너비의 가운데로 (큰 도끼는 몸보다 옆으로 넓음)
      let x0 = fw / 2 - (sh * 3) / 8;
      let x1 = fw / 2 + (sh * 3) / 8;
      for (const tk of layers) {
        for (const fi of order) {
          const fr = this.textures.getFrame(tk, frameName(fi));
          if (!fr) continue;
          const s = sssOf(fr);
          x0 = Math.min(x0, s.x - 8);
          x1 = Math.max(x1, s.x + s.w + 8);
        }
      }
      const sw = x1 - x0;
      const OH = 320;
      const OW = Math.round((OH * sw) / sh);
      const strip = document.createElement('canvas');
      strip.width = OW * order.length;
      strip.height = OH;
      const so = strip.getContext('2d')!;
      order.forEach((fi, k) => {
        const c = document.createElement('canvas');
        c.width = fw;
        c.height = fh;
        const g = c.getContext('2d')!;
        for (const tk of layers) {
          const fr = this.textures.getFrame(tk, frameName(fi));
          if (!fr) continue;
          const sss = sssOf(fr);
          g.drawImage(fr.source.image as CanvasImageSource, fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, sss.x, sss.y, fr.cutWidth, fr.cutHeight);
        }
        so.drawImage(c, x0, sy, sw, sh, OW * k, 0, OW, OH);
      });
      const still = document.createElement('canvas');
      still.width = OW;
      still.height = OH;
      still.getContext('2d')!.drawImage(strip, 0, 0, OW, OH, 0, 0, OW, OH);
      const out = { still: still.toDataURL(), strip: strip.toDataURL(), frames: order.length, sec: front ? H.portrait!.idleSec : 1, aspect: OW / OH };
      cache.set(key, out);
      return out;
    });
    void Game.load().then(() => this.scene.start('Title'));
  }
}
