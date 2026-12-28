// 사람 모델 그림 묶음 불러오기·다듬기.
// 폰 메모리를 아끼려고 정면 초상화(선택창·상태창)는 모든 직업을 처음에 불러오고,
// 필드 그림(몸 3벌·투구·무기·보조·부위 지도)은 지금 캐릭터 직업 것만 필드에 들어갈 때 불러온다.

import Phaser from 'phaser';
import { HERO_SHEETS, heroBodyKey, MASK_FEET_FRAC, PMASK_SCALE } from '../data/art';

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
    // 0 = 갑옷 없는 모습 (몸·부위 지도만, 투구 그림은 없음)
    for (let L = 0; L <= h.looks; L++) {
      add(`body${L}`);
      if (h.helms && L > 0) add(`helm${L}`);
      if (h.mask && !portrait) add(`mask${L}`);
    }
  } else add('body');
  for (let t = 1; t <= h.tiers; t++) add(`w${t}`);
  if (h.offhand) {
    if (h.offTiers) for (let t = 1; t <= h.offTiers; t++) add(`off${t}`);
    else add('off');
  }
}

/** 정면 초상화 부위 지도 (선택창·가방 강화 빛): 필요한 직업·모습만 불러옴 (폰 메모리) */
export function queuePortraitMasks(scene: Phaser.Scene, cls: string, looks: number[]): void {
  const h = HERO_SHEETS[cls];
  if (!h?.pmask) return;
  const base = import.meta.env.BASE_URL + 'art/';
  const V = '?v=' + __ASSET_V__;
  for (const L of new Set(looks)) {
    const key = `hero_${cls}_p_mask${L}`;
    if (!scene.textures.exists(key)) scene.load.atlas(key, `${base}${h.atlas}_p_mask${L}.png${V}`, `${base}${h.atlas}_p_mask${L}.json${V}`);
  }
}

/**
 * 부위 지도(빨강 = 갑옷, 초록 = 장갑, 파랑 = 다리)를 부위마다 흰 그림으로 나눈다 (<지도>_r/_g/_b/_f).
 * 밝기는 그 자리 갑옷의 명암대로 (강화 빛이 색 덩어리가 아니라 쇠에 비친 빛처럼 보이게).
 * 파랑은 높이로 한 번 더 나눔: 발 쪽 = _f (신발), 그 위 = _b (바지). 발 높이 = data/art MASK_FEET_FRAC
 * 장면 이름·잘라낸 자리는 지도와 똑같아서 몸 그림 위에 그대로 겹쳐 빛을 입힐 수 있음. 필요할 때 한 번만 만든다
 */
export function ensureMaskChannels(scene: Phaser.Scene, cls: string, look: number, portrait = false): boolean {
  const src = `hero_${cls}_${portrait ? 'p_' : ''}mask${look}`;
  if (!scene.textures.exists(src)) return false;
  if (scene.textures.exists(`${src}_f`)) return true;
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
  // 몸 그림의 명암: 부위 지도와 같은 자리에 겹쳐 그려 읽는다
  const S0 = HERO_SHEETS[cls];
  const bodyTex = scene.textures.exists(heroBodyKey(cls, look, portrait)) ? scene.textures.get(heroBodyKey(cls, look, portrait)) : null;
  let lum: Uint8ClampedArray | null = null;
  if (S0 && bodyTex) {
    const k0 = portrait ? PMASK_SCALE : 1;
    const bi = bodyTex.getSourceImage() as HTMLImageElement;
    g.clearRect(0, 0, w, h);
    for (const name of tex.getFrameNames()) {
      if (!bodyTex.has(name)) continue;
      const m = tex.get(name);
      const b = bodyTex.get(name);
      g.save();
      g.beginPath();
      g.rect(m.cutX, m.cutY, m.cutWidth, m.cutHeight);
      g.clip();
      g.drawImage(bi, b.cutX, b.cutY, b.cutWidth, b.cutHeight, m.cutX - m.x + b.x * k0, m.cutY - m.y + b.y * k0, b.cutWidth * k0, b.cutHeight * k0);
      g.restore();
    }
    lum = g.getImageData(0, 0, w, h).data;
  }
  // 발 높이 (원래 칸 좌표): 발끝 - 키 × 비율. 키 = 서 있는 장면의 맨 위 ~ 발끝
  const S = HERO_SHEETS[cls];
  if (!S) return false;
  const F = portrait && S.portrait ? S.portrait : S;
  const k = portrait ? PMASK_SCALE : 1; // 초상화 지도는 절반 크기
  const footY = (F.frameH - F.foot) * k;
  const idleName = portrait ? 'idle_p_0' : 'idle_f_0';
  const idle = tex.has(idleName) ? tex.get(idleName) : null;
  const feetLine = footY - (idle ? footY - idle.y : F.frameH * k * 0.7) * MASK_FEET_FRAC;
  (['r', 'g', 'b', 'f'] as const).forEach((ch) => {
    const ci = ch === 'f' ? 2 : 'rgb'.indexOf(ch);
    if (scene.textures.exists(`${src}_${ch}`)) scene.textures.remove(`${src}_${ch}`);
    const ct = scene.textures.createCanvas(`${src}_${ch}`, w, h);
    if (!ct) return;
    const cg = ct.getContext();
    const out = cg.createImageData(w, h);
    const o = out.data;
    for (let i = 0; i < data.length; i += 4) {
      o[i] = o[i + 1] = o[i + 2] = 255;
      const lit = lum ? Math.min(1, 0.1 + ((lum[i] * 0.3 + lum[i + 1] * 0.59 + lum[i + 2] * 0.11) / 255) * 2) : 1;
      o[i + 3] = ((data[i + ci] * data[i + 3]) / 255) * lit;
    }
    cg.putImageData(out, 0, 0);
    // 다리(_b)는 발 높이 아래를, 발(_f)은 그 위를 지운다 (장면마다 잘라낸 자리 기준)
    if (ch === 'b' || ch === 'f') {
      for (const name of tex.getFrameNames()) {
        const fr = tex.get(name);
        const cut = Math.max(0, Math.min(fr.cutHeight, Math.round(feetLine - fr.y)));
        if (ch === 'b') cg.clearRect(fr.cutX, fr.cutY + cut, fr.cutWidth, fr.cutHeight - cut);
        else cg.clearRect(fr.cutX, fr.cutY, fr.cutWidth, cut);
      }
    }
    ct.refresh();
    for (const name of tex.getFrameNames()) {
      const f = tex.get(name);
      const nf = ct.add(name, 0, f.cutX, f.cutY, f.cutWidth, f.cutHeight);
      if (nf && f.trimmed) nf.setTrim(f.realWidth, f.realHeight, f.x, f.y, f.cutWidth, f.cutHeight);
    }
  });
  return true;
}
