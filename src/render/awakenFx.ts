// 각성기의 모습 (data/awakenings.ts). 켜는 순간의 연출, 켜져 있는 동안 둘레에 도는 것, 강령술사의 합체와 검령의 공격.
// 유저: 캐릭터 몸 모습은 바뀌지 않는다, 효과는 어둡고 절제되게.

import Phaser from 'phaser';
import type { LearnableSkillId } from '../data/skills';
import type { Element } from '../data/monsters';
import { FUSE_COLOR } from '../data/skillFx';
import { SPIRIT } from '../data/awakenings';
import { Settings } from '../game/settings';
import { ISO_UNIT, isoX, isoY } from './iso';
import { LAYER } from './layers';
import type { BodyLayer, BuffRig, SkillFx } from './skillFx';

const ADD = Phaser.BlendModes.ADD;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const easeOut = (k: number) => 1 - (1 - k) * (1 - k);
const low = () => Settings.quality === 'low';

/** 켜는 순간 */
export function awakenStart(S: SkillFx, id: LearnableSkillId, sx: number, sy: number, body: () => BodyLayer[]): void {
  if (id === 'awBerserker') {
    S.heartbeat(0xff3010, 1, 0.2, sx, sy);
    S.echo(body(), 0xff4020, 0.5, 0.9);
    S.fx.shockwave(sx, sy, 2.6, 0xff3a18, 0.45);
    S.ringPuffs(sx, sy, 2.2, 0x7a1c12, 14, 0.6);
    S.fx.hitBurst(sx, sy - 36, 'blood', 14);
    S.fx.dent(sx, sy, 1.5, 3);
    S.groundGlow(sx, sy, 2, 0xd82010, 0.7);
    S.light(sx, sy - 30, 260, 0.6);
  } else if (id === 'awPaladin') {
    // 빛이 부드럽게 내려앉는다 (천벌처럼 꽂히지 않게)
    S.groundGlow(sx, sy, 3.4, 0xffdc90, 1.1);
    S.echo(body(), 0xffe8b8, 0.6, 0.75);
    for (let i = 0; i < (low() ? 14 : 30); i++) lightFlake(S, sx + rnd(-150, 150), sy + rnd(-70, 70), rnd(120, 230), rnd(0.8, 1.5));
    S.light(sx, sy - 40, 300, 0.9);
  } else if (id === 'awMage') {
    S.sigil(sx, sy, 'fx_sigil_arcane', 1.7, 0xb898ff, 0.9, 2.2, 0.8);
    const els: Element[] = ['fire', 'cold', 'light'];
    els.forEach((el, i) => {
      const a0 = (i / 3) * Math.PI * 2;
      for (let n = 0; n < 5; n++) {
        const im = S.take('fx_glow').setBlendMode(ADD).setTint(FUSE_COLOR[el]).setDepth(LAYER.glowOverDark);
        S.play(im, 0.55, (k, g) => {
          const q = Math.max(0, k - n * 0.035);
          const w = a0 + q * 5.5;
          const R = 118 * (1 - easeOut(q)) + 34;
          const s = (44 - n * 7) * Math.min(1, k * 6);
          g.setPosition(sx + Math.cos(w) * R, sy - 40 + Math.sin(w) * R * 0.5).setDisplaySize(s, s).setAlpha(0.85 * Math.min(1, (1 - k) * 4));
        });
      }
    });
    S.light(sx, sy - 40, 240, 0.6);
  } else if (id === 'awArcher') {
    // 양옆으로 분신이 갈라졌다가 몸으로 돌아온다
    for (const side of [-1, 1]) for (let n = 0; n < 5; n++) S.echo(body(), 0x4cc890, 0.2 + n * 0.07, 0.5 - n * 0.06, true, side * (10 + n * 13), 0);
    S.fx.shockwave(sx, sy, 2, 0x70e0a8, 0.4);
    S.ringPuffs(sx, sy, 1.8, 0x5a9a7a, 10, 0.5);
    S.light(sx, sy - 30, 200, 0.45);
  }
}

/** 불멸의 광기가 끝나기 직전: 둘레의 피가 줄기줄기 몸으로 빨려 든다. 달리는 중이어도 몸을 따라간다 */
export function rageGather(S: SkillFx, at: () => { sx: number; sy: number }, life: number): void {
  const n = low() ? 16 : 38;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd(-0.2, 0.2);
    const R = rnd(95, 190);
    const wait = rnd(0, 0.45);
    const turn = rnd(0.5, 1.1);
    // 어두운 핏줄기 사이로 몇 가닥만 달아오른다
    const hot = i % 4 === 0;
    const thick = hot ? rnd(5, 7) : rnd(7, 11);
    const im = S.take('fx_glow').setTint(hot ? 0xff3412 : 0x8c0804).setBlendMode(hot ? ADD : Phaser.BlendModes.NORMAL).setDepth(LAYER.glowOverDark);
    let px = NaN;
    let py = NaN;
    S.play(im, life, (k, g) => {
      const q = Math.max(0, Math.min(1, (k - wait) / (1 - wait)));
      const e = q * q;
      const { sx, sy } = at();
      const w = a + turn * e;
      const d = R * (1 - e);
      const x = sx + Math.cos(w) * d;
      const y = sy - 34 * e - 4 + Math.sin(w) * d * 0.5;
      const v = Number.isNaN(px) ? 0 : Math.hypot(x - px, y - py);
      if (v > 0.2) g.setRotation(Math.atan2(y - py, x - px));
      px = x;
      py = y;
      g.setPosition(x, y).setDisplaySize(thick * 1.6 + Math.min(84, v * 5.5), thick * (1 - 0.35 * e)).setAlpha(q > 0 ? Math.min(1, q * 5) * Math.min(1, (1 - q) * 7) * 0.95 : 0);
    });
  }
}

/** 불멸의 광기 끝: 모인 피가 터지며 체력이 찬다 */
export function rageBurst(S: SkillFx, sx: number, sy: number): void {
  S.heartbeat(0xff5030, 1, 0.3, sx, sy);
  for (const [c, size, a, t] of [[0xb01006, 200, 0.75, 0.5], [0xff4420, 92, 0.8, 0.3]] as const) {
    const im = S.take('fx_glow').setBlendMode(ADD).setTint(c).setPosition(sx, sy - 38).setDepth(LAYER.glowOverDark);
    S.play(im, t, (k, i) => i.setDisplaySize(size * (0.4 + 0.8 * easeOut(k)), size * (0.4 + 0.8 * easeOut(k))).setAlpha(a * (1 - k)));
  }
  S.fx.shockwave(sx, sy, 2.2, 0xe02a14, 0.42);
  S.groundGlow(sx, sy, 1.7, 0xb01408, 0.6);
  S.ringPuffs(sx, sy, 1.9, 0x7a1c12, 12, 0.6);
  S.fx.hitBurst(sx, sy - 36, 'blood', 12);
  // 몸을 타고 피어오르는 핏빛
  for (let i = 0; i < (low() ? 7 : 16); i++) {
    const im = S.take('fx_ember').setBlendMode(ADD).setTint(i % 3 ? 0xff4a28 : 0xffb090).setDepth(LAYER.glowOverDark);
    const x = sx + rnd(-26, 26);
    const h = rnd(60, 130);
    const s = rnd(0.28, 0.6);
    const y0 = sy - rnd(0, 30);
    S.play(im, rnd(0.5, 0.95), (k, g) => g.setPosition(x, y0 - h * easeOut(k)).setScale(s * (1 - 0.5 * k)).setAlpha(Math.min(1, k * 8) * (1 - k)));
  }
  S.light(sx, sy - 40, 260, 0.55);
}

/** 천천히 내려앉는 빛 알갱이 하나. h = 떨어지기 시작하는 높이 */
export function lightFlake(S: SkillFx, sx: number, sy: number, h: number, life: number): void {
  const im = S.take('fx_ember').setBlendMode(ADD).setTint(Math.random() < 0.4 ? 0xffffff : 0xffdc96).setDepth(LAYER.glowOverDark);
  const s = rnd(0.35, 0.8);
  const sway = rnd(4, 14);
  const w = rnd(0, 6);
  S.play(im, life, (k, i) => i.setPosition(sx + Math.sin(k * 4 + w) * sway, sy - h * (1 - k)).setScale(s * (1 - 0.35 * k)).setAlpha(Math.min(1, k * 5) * Math.min(1, (1 - k) * 3) * 0.9));
}

/** 빛에 닿은 적: 몸이 은은히 달아오르고 빛이 피어오름 */
export function graceTouch(S: SkillFx, sx: number, sy: number, h: number): void {
  const im = S.take('fx_glow').setBlendMode(ADD).setTint(0xffd48a).setPosition(sx, sy - h * 0.5).setDepth(sy + 2);
  S.play(im, 0.42, (k, i) => i.setDisplaySize(h * (0.8 + 0.3 * k), h * (1.05 + 0.3 * k)).setAlpha(0.6 * (1 - k)));
  S.fx.auraMote(sx, sy - h * 0.4, h * 0.3, 0xffe2a0);
}

/** 수호의 빛: 나를 따라오는 옅은 빛살 몇 줄기와 넓은 바닥 빛. 단단한 기둥도 고리도 없다 */
export function graceRig(S: SkillFx, r: number, color: number): BuffRig {
  const R = r * ISO_UNIT;
  const pool = S.take('fx_glow').setBlendMode(ADD).setTint(color);
  const n = low() ? 3 : 6;
  const rays = Array.from({ length: n }, (_, i) => ({
    im: S.take('fx_pillar').setOrigin(0.5, 0.985).setBlendMode(ADD).setTint(i % 2 ? color : 0xfff4dc),
    a: (i / n) * Math.PI * 2, k: rnd(0.25, 0.8), w: rnd(58, 120), h: rnd(300, 400), ph: rnd(0, 6), sp: rnd(0.5, 0.9),
  }));
  let t = 0;
  let flake = 0;
  let x = NaN;
  let y = NaN;
  return {
    update: (dt, sx, sy) => {
      t += dt;
      // 빛은 한 박자 늦게 따라온다
      if (Number.isNaN(x) || Math.hypot(sx - x, sy - y) > 400) { x = sx; y = sy; }
      const f = 1 - Math.exp(-6 * dt);
      x += (sx - x) * f;
      y += (sy - y) * f;
      const on = easeOut(Math.min(1, t / 0.6));
      pool.setPosition(x, y).setDepth(LAYER.shadow + 3).setDisplaySize(R * 2.5 * on, R * 1.25 * on).setAlpha((0.27 + Math.sin(S.clock * 1.9) * 0.04) * on);
      for (const q of rays) {
        const a = q.a + t * 0.22;
        const px = x + Math.cos(a) * R * q.k;
        const py = y + Math.sin(a) * R * q.k * 0.5;
        q.im.setPosition(px, py + 6).setDepth(py + 1).setRotation(0.16).setDisplaySize(q.w * (1 + Math.sin(t * q.sp + q.ph) * 0.15), q.h).setAlpha(Math.max(0, 0.17 + Math.sin(t * q.sp * 1.7 + q.ph) * 0.1) * on);
      }
      flake -= dt;
      if (flake <= 0 && dt > 0) {
        flake = low() ? 0.12 : 0.045;
        const a = rnd(0, 6.283);
        const d = Math.sqrt(Math.random()) * R * 0.95;
        lightFlake(S, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.5, rnd(90, 190), rnd(0.9, 1.6));
      }
      if (dt > 0) S.light(x, y - 30, R * 1.4, 0.05);
    },
    free: () => {
      S.give(pool);
      for (const q of rays) S.give(q.im);
    },
  };
}

/** 원소 융합: 배워 둔 속성의 구슬이 둘레를 돈다 */
export function orbRig(S: SkillFx, els: Element[]): BuffRig {
  const orbs = els.map((el, i) => ({
    el, a: (i / els.length) * Math.PI * 2,
    big: S.take('fx_glow').setBlendMode(ADD).setTint(FUSE_COLOR[el]),
    core: S.take('fx_glow').setBlendMode(ADD).setTint(0xffffff),
    drop: 0,
  }));
  let t = 0;
  return {
    update: (dt, sx, sy, depth) => {
      t += dt;
      const on = easeOut(Math.min(1, t / 0.5));
      for (const o of orbs) {
        const a = o.a + t * 2.3;
        const s = Math.sin(a);
        const x = sx + Math.cos(a) * 46;
        const y = sy - 46 + s * 17 + Math.sin(t * 3 + o.a) * 4;
        const d = depth + (s > 0 ? 0.6 : -0.6);
        const q = (0.86 + 0.14 * s) * on * (1 + Math.sin(t * 9 + o.a * 3) * 0.06);
        o.big.setPosition(x, y).setDepth(d).setDisplaySize(42 * q, 42 * q).setAlpha(0.9);
        o.core.setPosition(x, y).setDepth(d + 0.01).setDisplaySize(15 * q, 15 * q).setAlpha(0.95);
        if (dt <= 0) continue;
        o.drop -= dt;
        if (o.drop > 0) continue;
        if (o.el === 'light') {
          o.drop = rnd(0.12, 0.3);
          const b = rnd(0, 6.283);
          S.fx.lightning(x, y, x + Math.cos(b) * 20, y + Math.sin(b) * 20, FUSE_COLOR.light, 0);
          continue;
        }
        o.drop = low() ? 0.09 : 0.045;
        const im = S.take('fx_ember').setBlendMode(ADD).setTint(FUSE_COLOR[o.el]).setDepth(d - 0.01);
        const up = o.el === 'fire' ? -20 : 14;
        const k0 = rnd(0.35, 0.6);
        S.play(im, 0.4, (k, i) => i.setPosition(x + rnd(-0.4, 0.4), y + up * k).setScale(k0 * (1 - k)).setAlpha(0.9 * (1 - k)));
      }
    },
    free: () => orbs.forEach((o) => { S.give(o.big); S.give(o.core); }),
  };
}

// ───────────── 강령술사: 합체 ─────────────

const SOUL = 0x4fe08c;

/** 소환수 하나가 뼈와 혼불로 흩어져 가운데로 빨려 든다 */
export function soulDrain(S: SkillFx, x0: number, y0: number, x1: number, y1: number, life: number): void {
  S.puff(x0, y0 - 18, 0x3c7a58, 0.8, 0.5, 0, -20, 0.6);
  S.fx.dustBurst(x0, y0, 5);
  const side = Math.random() < 0.5 ? -1 : 1;
  const nx = -(y1 - y0);
  const ny = x1 - x0;
  const nl = Math.hypot(nx, ny) || 1;
  const n = low() ? 5 : 9;
  for (let i = 0; i < n; i++) {
    const bone = i % 3 === 2;
    const im = bone ? S.take(`fx_boneshard_${i % 3 === 2 ? Math.floor(rnd(0, 3)) : 0}`) : S.take('fx_glow').setBlendMode(ADD).setTint(SOUL);
    im.setDepth(LAYER.glowOverDark);
    const wait = (i / n) * 0.3;
    const bend = rnd(22, 70) * side;
    const h0 = rnd(10, 46);
    S.play(im, life, (k, g, dt) => {
      const q = Math.max(0, Math.min(1, (k - wait) / (1 - wait)));
      const e = q * q * (3 - 2 * q);
      const b = Math.sin(e * Math.PI) * bend;
      g.setPosition(x0 + (x1 - x0) * e + (nx / nl) * b, y0 - h0 + (y1 - 60 - y0 + h0) * e + (ny / nl) * b * 0.5).setAlpha(q > 0 ? Math.min(1, q * 8, (1 - q) * 8) * (bone ? 1 : 0.55) : 0);
      if (bone) g.setScale(0.34 * (1 - 0.4 * e)).setRotation(g.rotation + 14 * dt);
      else g.setDisplaySize(21 * (1 - 0.35 * e), 21 * (1 - 0.35 * e));
    });
  }
}

/** 가운데에서 뼈바람이 감겨 오르고, 끝나는 순간 혼불이 터진다 */
export function mergeGather(S: SkillFx, sx: number, sy: number, life: number): void {
  const dark = S.take('fx_char').setPosition(sx, sy).setDepth(LAYER.decal + 1);
  S.play(dark, life + 1.2, (k, i) => i.setDisplaySize(230 * easeOut(Math.min(1, k * 2)), 115 * easeOut(Math.min(1, k * 2))).setAlpha(0.7 * Math.min(1, k * 6, (1 - k) * 3)));
  for (let q = 0; q < (low() ? 2 : 4); q++) {
    const f = S.takeFlat('fx_swirl');
    f.img.setTint(q % 2 ? 0x9affc0 : SOUL);
    const im = S.take('__WHITE').setVisible(false);
    S.play(im, life + 0.15, (k) => {
      im.setVisible(false);
      const d = (210 - q * 38) * (0.35 + 0.65 * easeOut(Math.min(1, k * 1.6)));
      f.holder.setPosition(sx, sy - q * 34 * easeOut(k)).setDepth(q ? sy + q : LAYER.decal + 9);
      f.img.setDisplaySize(d, d).setAlpha(0.7 * Math.min(1, k * 5, (1 - k) * 4));
      f.img.rotation += 0.2 + q * 0.03;
    }, () => S.giveFlat(f));
  }
  S.light(sx, sy - 40, 260, life + 0.3);
}

export function mergeBurst(S: SkillFx, sx: number, sy: number): void {
  S.fx.shockwave(sx, sy, 2.6, SOUL, 0.45);
  S.fx.dent(sx, sy, 1.7, 3);
  S.ringPuffs(sx, sy, 2.4, 0x3c7a58, 16, 0.65);
  S.groundGlow(sx, sy, 2.4, 0x2fae6a, 0.6);
  soulFlash(S, sx, sy - 60, 190);
  S.light(sx, sy - 50, 320, 0.5);
}

function soulFlash(S: SkillFx, x: number, y: number, size: number): void {
  for (const [c, k0, a] of [[SOUL, 1, 0.8], [0xe8fff0, 0.5, 0.9]] as const) {
    const im = S.take('fx_glow').setBlendMode(ADD).setTint(c).setPosition(x, y).setDepth(LAYER.glowOverDark);
    S.play(im, 0.3, (k, i) => i.setDisplaySize(size * k0 * (0.4 + 0.8 * easeOut(k)), size * k0 * (0.4 + 0.8 * easeOut(k))).setAlpha(a * (1 - k)));
  }
}

/** 두 칼이 양쪽에서 쓸고 지나간 자국. face = 바라보는 쪽 (화면에서 오른쪽 = 1) */
export function spiritSweep(S: SkillFx, x: number, y: number, face: number, radius: number): void {
  const sx = isoX(x, y);
  const sy = isoY(x, y);
  const len = radius * ISO_UNIT * 1.75;
  // 앞쪽으로 휘어진 칼바람 두 겹 (위·아래 칼이 엇갈려 지나간다)
  for (const [h, tilt, flip, wait] of [[70, 0.16, 1, 0], [44, -0.14, -1, 0.05]] as const) {
    for (const [w, a, col] of [[1, 0.75, 0x2fbf78], [0.86, 0.95, 0xd8ffe8]] as const) {
      const im = S.take('fx_swirl').setBlendMode(ADD).setTint(col).setDepth(sy + 6);
      S.play(im, 0.26 + wait, (k, i) => {
        const q = Math.max(0, (k * (0.26 + wait) - wait) / 0.26);
        const d = len * w * (0.72 + 0.34 * easeOut(q));
        i.setPosition(sx + face * 26, sy - h).setDisplaySize(d, d * 0.34).setFlipX(flip * face < 0).setRotation(tilt * face).setAlpha(q > 0 ? a * (1 - q) : 0);
      });
    }
  }
  S.cut(sx + face * 58, sy - 56, face * 0.12, len * 0.8, 0x3fce86, 0.2, face < 0, 0xe4fff0);
  S.fx.dustBurst(sx + face * 50, sy, 8);
}

/** 던진 혼불이 떨어져 터진다 */
export function spiritBurst(S: SkillFx, x0: number, y0: number, x: number, y: number, radius: number, fly: number, land: () => void): void {
  const ax = isoX(x0, y0);
  const ay = isoY(x0, y0) - 92;
  const sx = isoX(x, y);
  const sy = isoY(x, y);
  for (let n = 0; n < 5; n++) {
    const im = S.take('fx_glow').setBlendMode(ADD).setTint(n ? SOUL : 0xf0fff4).setDepth(LAYER.glowOverDark);
    S.play(im, fly + n * 0.02, (k, i) => {
      const q = Math.min(1, k);
      const s = n ? 78 - n * 11 : 32;
      i.setPosition(ax + (sx - ax) * q, ay + (sy - 12 - ay) * q - Math.sin(q * Math.PI) * 26).setDisplaySize(s, s).setAlpha(0.95);
    }, n ? undefined : () => {
      land();
      const n2 = low() ? 7 : 13;
      soulFlash(S, sx, sy - 24, radius * ISO_UNIT * 2);
      S.fx.shockwave(sx, sy, radius, SOUL, 0.4);
      S.groundGlow(sx, sy, radius, 0x2fae6a, 0.6);
      S.ringPuffs(sx, sy, radius, 0x3f8a62, 12, 0.6);
      // 혼불이 사방으로 솟구친다
      for (let i = 0; i < n2; i++) {
        const a = (i / n2) * Math.PI * 2 + rnd(-0.2, 0.2);
        const d = radius * ISO_UNIT * rnd(0.45, 0.95);
        const w = S.take('fx_wisp', 0).setBlendMode(ADD).setTint(SOUL).setOrigin(0.82, 0.5).setDepth(LAYER.glowOverDark);
        const h = rnd(40, 96);
        S.play(w, rnd(0.34, 0.5), (k, g) => {
          const e = easeOut(k);
          const px = sx + Math.cos(a) * d * e;
          const py = sy + Math.sin(a) * d * e * 0.5 - Math.sin(k * Math.PI) * h - 8;
          g.setRotation(Math.atan2(py - g.y, px - g.x || 0.01)).setPosition(px, py).setFrame(Math.floor(k * 20 + i) % 24).setScale(0.62 * (1 - 0.4 * k)).setAlpha(Math.min(1, (1 - k) * 2.4));
        });
      }
      S.light(sx, sy - 30, radius * 120, 0.45);
    });
  }
}

/** 검령이 흩어져 소환수들의 자리로 돌아간다 */
export function spiritSplit(S: SkillFx, sx: number, sy: number, to: { sx: number; sy: number }[]): void {
  S.fx.shockwave(sx, sy, 2, SOUL, 0.4);
  S.ringPuffs(sx, sy, 1.8, 0x3c7a58, 12, 0.55);
  soulFlash(S, sx, sy - 60, 110);
  for (const t of to) {
    for (let n = 0; n < (low() ? 2 : 4); n++) {
      const im = S.take('fx_glow').setBlendMode(ADD).setTint(SOUL).setDepth(LAYER.glowOverDark);
      const h = rnd(30, 90);
      S.play(im, SPIRIT.split + n * 0.03, (k, i) => {
        const e = easeOut(k);
        i.setPosition(sx + (t.sx - sx) * e, sy - h * (1 - e) - Math.sin(k * Math.PI) * 30 + (t.sy - sy) * e).setDisplaySize(20 - n * 3, 20 - n * 3).setAlpha(0.6 * Math.min(1, (1 - k) * 5));
      });
    }
  }
}
