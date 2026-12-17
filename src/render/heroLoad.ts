// 사람 모델 그림 묶음 불러오기·다듬기.
// 폰 메모리를 아끼려고 정면 초상화(선택창·상태창)는 모든 직업을 처음에 불러오고,
// 필드 그림(몸 3벌·투구·무기·보조·부위 지도)은 지금 캐릭터 직업 것만 필드에 들어갈 때 불러온다.

import Phaser from 'phaser';
import { HERO_SHEETS } from '../data/art';

/** 그 직업의 그림 묶음을 불러오기 목록에 넣는다 (이미 있으면 건너뜀). portrait = 정면 초상화 */
export function queueHeroAtlases(scene: Phaser.Scene, cls: string, portrait: boolean): void {
  const h = HERO_SHEETS[cls];
  if (!h) return;
  const base = import.meta.env.BASE_URL + 'art/';
  const V = '?v=' + __ASSET_V__;
  const pre = portrait ? 'p_' : '';
  const add = (tag: string) => {
    const key = `hero_${cls}_${pre}${tag}`;
    if (scene.textures.exists(key)) return;
    scene.load.atlas(key, `${base}${h.atlas}_${pre}${tag}.png${V}`, `${base}${h.atlas}_${pre}${tag}.json${V}`);
  };
  if (h.looks) {
    for (let L = 1; L <= h.looks; L++) {
      add(`body${L}`);
      if (h.helms) add(`helm${L}`);
      if (h.mask && !portrait) add(`mask${L}`);
    }
  } else add('body');
  for (let t = 1; t <= h.tiers; t++) add(`w${t}`);
  if (h.offhand) {
    if (h.offTiers) for (let t = 1; t <= h.offTiers; t++) add(`off${t}`);
    else add('off');
  }
}

/**
 * 부위 지도(빨강 = 갑옷·허리띠, 초록 = 장갑, 파랑 = 신발)를 부위마다 흰 실루엣 그림 3장으로 나눈다 (<지도>_r/_g/_b).
 * 장면 이름·잘라낸 자리는 지도와 똑같아서 몸 그림 위에 그대로 겹쳐 빛을 입힐 수 있음. 필요할 때 한 번만 만든다
 */
export function ensureMaskChannels(scene: Phaser.Scene, cls: string, look: number): boolean {
  const src = `hero_${cls}_mask${look}`;
  if (!scene.textures.exists(src)) return false;
  if (scene.textures.exists(`${src}_r`)) return true;
  const tex = scene.textures.get(src);
  const img = tex.getSourceImage() as HTMLImageElement | HTMLCanvasElement;
  const w = img.width;
  const h = img.height;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const data = g.getImageData(0, 0, w, h).data;
  ['r', 'g', 'b'].forEach((ch, ci) => {
    const ct = scene.textures.createCanvas(`${src}_${ch}`, w, h);
    if (!ct) return;
    const cg = ct.getContext();
    const out = cg.createImageData(w, h);
    const o = out.data;
    for (let i = 0; i < data.length; i += 4) {
      o[i] = o[i + 1] = o[i + 2] = 255;
      o[i + 3] = (data[i + ci] * data[i + 3]) / 255;
    }
    cg.putImageData(out, 0, 0);
    ct.refresh();
    for (const name of tex.getFrameNames()) {
      const f = tex.get(name);
      const nf = ct.add(name, 0, f.cutX, f.cutY, f.cutWidth, f.cutHeight);
      if (nf && f.trimmed) nf.setTrim(f.realWidth, f.realHeight, f.x, f.y, f.cutWidth, f.cutHeight);
    }
  });
  return true;
}
