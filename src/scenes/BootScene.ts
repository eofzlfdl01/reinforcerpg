import Phaser from 'phaser';
import { Game } from '../game/state';
import { Cloud } from '../game/cloud';
import { LEARNABLE_SKILLS } from '../data/skills';
import { FX_IMAGES, FX_SHEETS } from '../data/skillFx';
import { GROUND_GLOWING, GROUND_MARK } from '../data/townArt';
import { DENT, WARN_CELL, WARN_SHEETS } from '../data/warnFx';
import { THEMES } from '../data/themes';
import { generateAllTextures } from '../render/textures';
import { setHeroPortrait, setHeroPortraitPart } from '../render/icons';
import { heroStill, queueHeroAtlases, shineAlpha, shineOf, spotOf } from '../render/heroLoad';
import { HERO_PARTS, type HeroLooks, type HeroPart, sameLook } from '../core/heroMix';
import { ART_SHEETS, BLENDER_NPCS, BLENDER_PREFIX, BLENDER_PROPS, BLENDER_UI, HERO_SHEETS, heroBodyKey, heroOffKey } from '../data/art';

/** 텍스처를 만들고 저장을 불러온 뒤 캐릭터 선택 화면으로 */
/** 점들 → 그릴 수 있는 그림 */
function canvasOf(q: { w: number; h: number; px: Uint8ClampedArray }): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = q.w;
  c.height = q.h;
  c.getContext('2d')!.putImageData(new ImageData(q.px as Uint8ClampedArray<ArrayBuffer>, q.w, q.h), 0, 0);
  return c;
}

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
    for (const k of BLENDER_UI) this.load.image(k, base + 'ui/' + k + '.png' + V);
    // 스킬 이펙트 (data/skillFx.ts)
    for (const k of FX_IMAGES) this.load.image(k, base + 'fx/' + k + '.png' + V);
    for (const [k, f] of Object.entries(FX_SHEETS)) this.load.spritesheet(k, base + 'fx/' + k + '.' + (f.ext ?? 'png') + V, { frameWidth: f.w, frameHeight: f.h });
    // 공격 바닥 안내, 충격파, 맞은 자리 (data/warnFx.ts)
    for (const s of WARN_SHEETS) this.load.spritesheet(s.key, base + 'fx/' + s.key + '.webp' + V, { frameWidth: WARN_CELL[s.shape].w, frameHeight: WARN_CELL[s.shape].h });
    this.load.spritesheet(DENT.key, base + 'fx/' + DENT.key + '.webp' + V, { frameWidth: DENT.w, frameHeight: DENT.h });
    for (const k of ['fx_wave', 'fx_aim']) this.load.image(k, base + 'fx/' + k + '.webp' + V);
    // 들판 바닥 무늬 (용암 틈, 늪 웅덩이 …)
    const mark = { frameWidth: GROUND_MARK.w, frameHeight: GROUND_MARK.h };
    for (const k of Object.keys(THEMES)) this.load.spritesheet('gm_' + k, base + 'fx/gm_' + k + '.webp' + V, mark);
    for (const k of GROUND_GLOWING) this.load.spritesheet(`gm_${k}_glow`, base + `fx/gm_${k}_glow.webp` + V, mark);
    // 스킬 아이콘: AI 그림 (유저 14~19번). 같은 이름이면 UIScene 이 코드 그림을 만들지 않음
    for (const id of LEARNABLE_SKILLS) this.load.image(`skillicon_${id}`, base + 'skills/' + id + '.png' + V);
    for (const k of BLENDER_NPCS) this.load.image(BLENDER_PREFIX + k, base + 'npcs/' + k + '.png' + V);
    // 플레이어 사람 모델: 정면 초상화(선택창·상태창)만 모든 직업 — 필드 그림은 필드에 들어갈 때 그 직업 것만 (폰 메모리)
    for (const cls of Object.keys(HERO_SHEETS)) queueHeroAtlases(this, cls, true);
  }

  create(): void {
    generateAllTextures(this);
    // 사람 모델 초상화 (상태창·캐릭터 만들기): 정면 초상화가 있으면 그 서기 장면, 없으면 옆모습 서기 장면.
    // 몸 + 무기 단계 층을 겹쳐 3:4 로 자른 한 장 (숨쉬기는 CSS 가 통째로)
    const cache = new Map<string, { still: string; aspect: number }>();
    /** 초상화마다 잘라낸 자리 (부위 빛 띠를 똑같이 자르려고) */
    const crops = new Map<string, { x0: number; sy: number; sw: number; sh: number; OW: number; OH: number; fw: number; fh: number }>();
    const partCache = new Map<string, string | null>();
    const keyOf = (cls: string, tier: number, off: number, k: HeroLooks, helm: number) => `${cls}${tier}o${off}k${HERO_PARTS.map((p) => k[p]).join('')}h${helm}`;
    setHeroPortrait((cls, tier, off, looks, helm) => {
      const key = keyOf(cls, tier, off, looks, helm);
      const hit = cache.get(key);
      if (hit) return hit;
      const H = HERO_SHEETS[cls];
      if (!H) return null;
      const front = !!H.portrait && this.textures.exists(heroBodyKey(cls, looks.armor, true));
      const pre = front ? `hero_${cls}_p_` : `hero_${cls}_`;
      const bodyKey = heroBodyKey(cls, looks.armor, front);
      if (!this.textures.exists(bodyKey)) return null;
      // 부위마다 다른 모습이면 합친 몸 (이름표가 아직 없으면 갑옷 모습 한 벌로, 다음에 다시)
      const plain = sameLook(looks) !== null;
      const mix = front && !plain ? heroStill(this, cls, looks, 'idle_p_0') : null;
      const fw = front ? H.portrait!.frameW : H.frameW;
      const fh = front ? H.portrait!.frameH : H.frameH;
      const foot = front ? H.portrait!.foot : H.foot;
      const offKey = heroOffKey(cls, off, front);
      const layers = [bodyKey, ...(offKey ? [offKey] : []), ...(helm ? [pre + `helm${helm}`] : []), pre + `w${tier}`].filter((tk) => this.textures.exists(tk));
      const frameName = front ? 'idle_p_0' : 'idle_f_0';
      // 잘라낼 곳: 캐릭터를 크게 (정면 초상화는 칸 높이의 약 62% 가 사람 키 → 잘라낸 그림의 약 84%)
      const sh = front ? fh * 0.73 : fw * 0.44 * (4 / 3);
      const sy = Math.max(0, fh - foot - sh + (front ? 18 : 24));
      // 좌우: 몸 + 옆에 늘어뜨린 무기 전체가 들어오게 둘을 합친 너비의 가운데로 (큰 도끼는 몸보다 옆으로 넓음)
      let x0 = fw / 2 - (sh * 3) / 8;
      let x1 = fw / 2 + (sh * 3) / 8;
      for (const tk of layers) {
        const fr = this.textures.getFrame(tk, frameName);
        if (!fr) continue;
        const s = tk === bodyKey && mix ? { x: mix.ox, w: mix.w } : spotOf(fr);
        x0 = Math.min(x0, s.x - 8);
        x1 = Math.max(x1, s.x + s.w + 8);
      }
      const sw = x1 - x0;
      const OH = 320;
      const OW = Math.round((OH * sw) / sh);
      const c = document.createElement('canvas');
      c.width = fw;
      c.height = fh;
      const g = c.getContext('2d')!;
      for (const tk of layers) {
        const fr = this.textures.getFrame(tk, frameName);
        if (!fr) continue;
        if (tk === bodyKey && mix) {
          g.drawImage(canvasOf(mix), mix.ox, mix.oy);
          continue;
        }
        const sss = spotOf(fr);
        g.drawImage(fr.source.image as CanvasImageSource, fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, sss.x, sss.y, fr.cutWidth, fr.cutHeight);
      }
      const still = document.createElement('canvas');
      still.width = OW;
      still.height = OH;
      still.getContext('2d')!.drawImage(c, x0, sy, sw, sh, 0, 0, OW, OH);
      const out = { still: still.toDataURL(), aspect: OW / OH };
      if (plain || mix) cache.set(key, out);
      if (front) crops.set(key, { x0, sy, sw, sh, OW, OH, fw, fh });
      return out;
    });
    // 강화 빛 층 (가방·캐릭터 만들기 초상화): 부위 하나만 초상화와 같은 자리로 자른 그림.
    // part = w(무기) / off(보조) / helm(투구) / armor·pants·gloves·boots. 앞에 있는 무기·보조·투구에 가려지는 곳은 뺌
    setHeroPortraitPart((cls, tier, off, looks, helm, part) => {
      const key = keyOf(cls, tier, off, looks, helm);
      const pk = `${key}:${part}`;
      if (partCache.has(pk)) return partCache.get(pk)!;
      const cr = crops.get(key);
      if (!cr) return null;
      const pre = `hero_${cls}_p_`;
      const offKey = heroOffKey(cls, off, true);
      const wKey = tier ? `${pre}w${tier}` : null;
      const helmKey = helm ? `${pre}helm${helm}` : null;
      let src: string | null = null;
      let lit: ReturnType<typeof shineOf> | null = null;
      let cut: (string | null)[] = [];
      if (part === 'w') src = wKey;
      else if (part === 'off') src = offKey;
      else if (part === 'helm') {
        src = helmKey;
        cut = [wKey, offKey];
      } else {
        const f = heroStill(this, cls, looks, 'idle_p_0');
        if (!f) return null; // 이름표가 아직 없음 → 다음에 다시
        lit = shineOf(f, part as HeroPart, false);
        cut = [wKey, offKey, helmKey];
      }
      if (!lit && (!src || !this.textures.exists(src))) {
        partCache.set(pk, null);
        return null;
      }
      const c = document.createElement('canvas');
      c.width = cr.fw;
      c.height = cr.fh;
      const g = c.getContext('2d')!;
      const draw = (tk: string) => {
        const fr = this.textures.getFrame(tk, 'idle_p_0');
        const s = fr && spotOf(fr);
        if (fr && s) g.drawImage(fr.source.image as CanvasImageSource, fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, s.x, s.y, fr.cutWidth, fr.cutHeight);
      };
      if (lit) g.drawImage(canvasOf(lit), lit.ox, lit.oy);
      else draw(src!);
      // 투구도 다른 부위처럼 밝은 곳이 더 빛나게 (검은 털·그늘까지 한 색으로 칠해지지 않게)
      if (part === 'helm') {
        const im = g.getImageData(0, 0, c.width, c.height);
        for (let i = 0; i < im.data.length; i += 4) im.data[i + 3] *= shineAlpha(im.data[i], im.data[i + 1], im.data[i + 2]);
        g.putImageData(im, 0, 0);
      }
      g.globalCompositeOperation = 'destination-out';
      for (const tk of cut) if (tk && this.textures.exists(tk)) draw(tk);
      const cut1 = document.createElement('canvas');
      cut1.width = cr.OW;
      cut1.height = cr.OH;
      cut1.getContext('2d')!.drawImage(c, cr.x0, cr.sy, cr.sw, cr.sh, 0, 0, cr.OW, cr.OH);
      const url = cut1.toDataURL();
      partCache.set(pk, url);
      return url;
    });
    void Game.load().then(async () => {
      // 로그인해 둔 사람이면 서버와 맞춘 뒤 시작 (인터넷이 느리면 몇 초만 기다림)
      if (!Game.loadFailed && Cloud.link) {
        const { width, height } = this.scale;
        this.add.text(width / 2, height / 2, '저장을 맞추는 중…', { fontFamily: 'serif', fontSize: '22px', color: '#b8a58a' }).setOrigin(0.5);
        await Cloud.start().catch(() => null);
      }
      this.scene.start('Title');
    });
  }
}
