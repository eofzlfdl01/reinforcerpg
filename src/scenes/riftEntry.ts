// 균열 입장 연출 (유저: 바로 어두워지지 말고 열쇠가 깨지고 문이 돌며 빨려 들어가게).
// 열쇠가 문으로 날아가 꽂힘 → 금이 가고 산산조각 → 소용돌이가 점점 빨라지며 주변을 빨아들임
// → 캐릭터는 발을 끌며 버티다 선 채로 끌려가고, 문에 닿은 앞쪽부터 빛으로 흩어진다 (유저: 돌면서 작아지는 건 웃김).
// 게임이 멈춘 동안 화면(트윈)만 움직인다. 끝나면 done.

import Phaser from 'phaser';
import { RIFT_ENTRY as T } from '../data/townArt';
import { Settings } from '../game/settings';
import type { BodyLayer } from '../render/skillFx';
import { LAYER } from '../render/layers';
import { TEX } from '../render/textures';
import { sfx } from '../audio/sfx';

export interface RiftEntryInput {
  scene: Phaser.Scene;
  /** 문 구멍 가운데 (화면 세계 좌표) */
  gate: { x: number; y: number };
  swirl: Phaser.GameObjects.Image;
  /** 캐릭터 발 위치와 지금 몸 그림들 */
  foot: { x: number; y: number };
  body: BodyLayer[];
  /** 진짜 캐릭터 숨기기 */
  hideBody(): void;
  /** 끌려갈 때 자세 (data/townArt.ts RIFT_POSE) */
  pose?: { flinch: string; drag: string; fly: string };
  /** 깨질 열쇠 그림. 없으면(열쇠 없이 들어가는 층) 바로 빨려 들어감 */
  keyTex?: string;
  done(): void;
}

export function playRiftEntry(o: RiftEntryInput): void {
  const { scene, gate, swirl, foot } = o;
  const ADD = Phaser.BlendModes.ADD;
  const top = LAYER.glowOverDark;
  const low = Settings.quality === 'low';
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);
  const cam = scene.cameras.main;
  const glow = (x: number, y: number, size: number, color: number, alpha: number) => scene.add.image(x, y, 'fx_glow').setBlendMode(ADD).setTint(color).setDisplaySize(size, size).setAlpha(alpha).setDepth(top);

  // 문이 빨아들이기 시작하는 때와 끝
  const pull = o.keyTex ? T.shatter : T.fly / 2;
  const total = T.total - T.shatter + pull;
  cam.pan((gate.x * 2 + foot.x) / 3, (gate.y * 2 + foot.y - 40) / 3, total, 'Sine.easeInOut');
  cam.zoomTo(cam.zoom * T.zoom, total, 'Sine.easeIn');

  // 소용돌이: 점점 빨라지고 밝아진다
  const spin = { v: swirl.angle };
  scene.tweens.add({ targets: spin, v: spin.v - T.spin, duration: total, ease: 'Cubic.easeIn', onUpdate: () => swirl.setAngle(spin.v % 360) });
  const core = glow(gate.x, gate.y, 40, 0x9a48f0, 0);
  scene.tweens.add({ targets: core, alpha: 0.9, displayWidth: 190, displayHeight: 220, delay: pull, duration: total - pull, ease: 'Quad.easeIn' });
  if (o.keyTex) breakKey(o, o.keyTex, glow);
  else {
    scene.time.delayedCall(pull, () => {
      cam.shake(220, 0.004);
      sfx.portal();
    });
  }


  // 빨려 드는 빛줄기와 먼지
  scene.time.delayedCall(pull + 120, () => {
    scene.time.addEvent({ delay: low ? 60 : 26, repeat: Math.floor((total - pull - 300) / (low ? 60 : 26)), callback: () => {
      const a = rnd(0, Math.PI * 2);
      const r = rnd(120, 230);
      const x = gate.x + Math.cos(a) * r;
      const y = gate.y + Math.sin(a) * r * 0.75;
      const q = scene.add.image(x, y, 'fx_streak').setOrigin(1, 0.5).setBlendMode(ADD).setTint(Math.random() < 0.3 ? 0xe8d0ff : 0x8a48d8).setDisplaySize(rnd(30, 80), rnd(3, 7)).setRotation(Math.atan2(gate.y - y, gate.x - x)).setAlpha(0).setDepth(top + 1);
      scene.tweens.add({ targets: q, x: gate.x, y: gate.y, alpha: { from: 0, to: 0.85 }, duration: rnd(260, 420), ease: 'Cubic.easeIn', onComplete: () => q.destroy() });
    } });
  });

  // 캐릭터: 움찔 → 발을 끌며 버팀 → 발이 떨어져 선 채로 끌려감 → 문에 닿은 앞쪽부터 빛으로 흩어짐
  scene.time.delayedCall(pull, () => pullIn(o));
  scene.time.delayedCall(total, o.done);
}

/** 열쇠: 가슴께에서 떠올라 문 가운데로 → 덜덜 떨다 깨짐 */
function breakKey(o: RiftEntryInput, keyTex: string, glow: (x: number, y: number, size: number, color: number, alpha: number) => Phaser.GameObjects.Image): void {
  const { scene, gate, foot } = o;
  const top = LAYER.glowOverDark;
  const cam = scene.cameras.main;
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);
  const key = scene.add.image(foot.x, foot.y - 60, keyTex).setDepth(top + 2).setAlpha(0);
  key.setScale(T.keySize / key.width);
  const s0 = key.scaleX;
  const kg = glow(key.x, key.y, 70, 0xb070ff, 0);
  const near = { x: gate.x + (foot.x - gate.x) * 0.12, y: gate.y + (foot.y - 60 - gate.y) * 0.12 };
  scene.tweens.add({ targets: [key, kg], alpha: { value: 1, duration: 160 }, x: { value: near.x, duration: T.fly, ease: 'Cubic.easeInOut' }, y: { value: near.y, duration: T.fly, ease: 'Back.easeOut' } });
  sfx.gold();
  scene.time.delayedCall(T.fly, () => {
    scene.tweens.add({ targets: key, angle: { from: -5, to: 5 }, duration: 38, yoyo: true, repeat: Math.floor((T.shatter - T.fly) / 76) });
    scene.tweens.add({ targets: kg, displayWidth: 130, displayHeight: 130, duration: T.shatter - T.fly, ease: 'Quad.easeIn' });
  });
  scene.time.delayedCall(T.shatter, () => {
    sfx.enhanceDestroy();
    cam.shake(220, 0.006);
    // 조각: 열쇠 그림을 칸으로 쪼개 밖으로 튀었다가 문 속으로 빨려 듦
    const C = 3;
    const w = key.width / C;
    const h = key.height / C;
    for (let i = 0; i < C * C; i++) {
      const cx = i % C;
      const cy = Math.floor(i / C);
      const p = scene.add.image(key.x, key.y, keyTex).setCrop(cx * w, cy * h, w, h).setOrigin((cx + 0.5) / C, (cy + 0.5) / C).setScale(s0).setDepth(top + 2);
      p.setPosition(key.x + ((cx + 0.5) * w - key.width / 2) * s0, key.y + ((cy + 0.5) * h - key.height / 2) * s0);
      const a = Math.atan2(cy - 1, cx - 1) + rnd(-0.5, 0.5);
      scene.tweens.add({ targets: p, x: p.x + Math.cos(a) * rnd(34, 74), y: p.y + Math.sin(a) * rnd(26, 56), angle: rnd(-220, 220), duration: 240, ease: 'Cubic.easeOut', onComplete: () => {
        scene.tweens.add({ targets: p, x: gate.x, y: gate.y, scale: 0.04, angle: p.angle - 260, delay: rnd(0, 160), duration: 380, ease: 'Cubic.easeIn', onComplete: () => p.destroy() });
      } });
    }
    key.destroy();
    scene.tweens.add({ targets: kg, displayWidth: 320, displayHeight: 320, alpha: 0, duration: 300, onComplete: () => kg.destroy() });
    sfx.portal();
  });
}

/** 0~1 로 자르기 */
const cut = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => cut(v) ** 2 * (3 - 2 * cut(v));

/** 몸이 흩어지는 가장자리 그림: 왼쪽은 꽉 차고 오른쪽은 비고, 사이는 연기처럼 뜯긴 모양. rim = 그 가장자리만 */
function meltTex(scene: Phaser.Scene): { mask: string; rim: string } {
  const mask = 'fx_riftmelt';
  const rim = 'fx_riftmelt_rim';
  if (scene.textures.exists(mask)) return { mask, rim };
  const S = 256;
  // 씨앗이 정해진 흔들림: 볼 때마다 같은 모양
  let seed = 7;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const blobs = Array.from({ length: 150 }, () => ({ x: r(), y: r() * S, s: 4 + r() * 11 }));
  const draw = (key: string, band: boolean) => {
    const t = scene.textures.createCanvas(key, S, S)!;
    const c = t.getContext();
    const g = c.createLinearGradient(S / 2 - 22, 0, S / 2 - 4, 0);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, S, S);
    for (const b of blobs) {
      const x = S / 2 - 18 + b.x ** 1.7 * 34;
      const q = c.createRadialGradient(x, b.y, 0, x, b.y, b.s * (1 - b.x * 0.55));
      q.addColorStop(0, 'rgba(255,255,255,0.95)');
      q.addColorStop(0.6, 'rgba(255,255,255,0.7)');
      q.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = q;
      c.fillRect(x - b.s, b.y - b.s, b.s * 2, b.s * 2);
    }
    if (band) {
      // 꽉 찬 쪽을 지워 가장자리만 남김
      c.globalCompositeOperation = 'destination-out';
      const e = c.createLinearGradient(S / 2 - 22, 0, S / 2 - 2, 0);
      e.addColorStop(0, 'rgba(0,0,0,1)');
      e.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = e;
      c.fillRect(0, 0, S, S);
    }
    t.refresh();
  };
  draw(mask, false);
  draw(rim, true);
  return { mask, rim };
}

function pullIn(o: RiftEntryInput): void {
  const { scene, gate, foot } = o;
  const ADD = Phaser.BlendModes.ADD;
  const top = LAYER.glowOverDark;
  const low = Settings.quality === 'low';
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);
  const cam = scene.cameras.main;
  const MID = 46; // 발에서 몸 가운데까지
  const layers = [...o.body].sort((a, b) => a.depth - b.depth);
  o.hideBody();

  // 몸을 세 벌: 원래 색 / 보랏빛 그림자 / 흩어지는 가장자리의 빛
  const make = (tint: number | null, depth: number) => {
    const box = scene.add.container(foot.x, foot.y).setDepth(depth);
    for (const L of layers) {
      const im = scene.add.image(L.x - foot.x, L.y - foot.y, L.key, L.frame).setOrigin(L.ox, L.oy).setScale(L.scaleX, L.scaleY).setFlipX(L.flip);
      if (tint !== null) im.setTintFill(tint);
      box.add(im);
    }
    return box;
  };
  const shade = scene.add.image(foot.x, foot.y, 'fx_glow').setTint(0x000000).setDisplaySize(74, 26).setAlpha(0.6).setDepth(top - 4);
  const body = make(null, top + 0.2); // 빛나는 문 앞에 서 있으니 빛보다 앞 (그림자가 또렷하게)
  const dark = make(0x2a0c58, top + 0.3).setAlpha(0);
  const rim = low ? null : make(0xa868ff, top + 0.4).setAlpha(0);
  rim?.each((im: Phaser.GameObjects.Image) => im.setBlendMode(ADD));
  const all = rim ? [body, dark, rim] : [body, dark];
  let posed = '';
  const pose = (name?: string) => {
    if (!name || posed === name) return;
    posed = name;
    const f = name.replace('_', '_b_');
    for (const b of all) b.each((im: Phaser.GameObjects.Image) => im.texture.has(f) && im.setFrame(f));
  };

  const dx = gate.x - foot.x;
  const lean = T.lean * Phaser.Math.Clamp(dx / 30, -1, 1);
  // 버티는 동안은 문 아래 땅 쪽으로 끌려감
  const gd = { x: dx, y: gate.y + 78 - foot.y };
  const gl = Math.hypot(gd.x, gd.y) || 1;
  const slide = Math.min(T.drag, gl * 0.5);
  const from = { x: foot.x + (gd.x / gl) * slide, y: foot.y + (gd.y / gl) * slide - MID };
  const to = { x: gate.x, y: gate.y + 6 };
  const ang = Math.atan2(to.y - from.y, to.x - from.x);
  const dir = { x: Math.cos(ang), y: Math.sin(ang) };

  let edge: Phaser.GameObjects.Image | null = null;
  let edgeRim: Phaser.GameObjects.Image | null = null;
  const startMelt = () => {
    const tex = meltTex(scene);
    edge = scene.make.image({ key: tex.mask, add: false }).setRotation(ang).setDisplaySize(300, 300);
    const m = edge.createBitmapMask();
    body.setMask(m);
    dark.setMask(m);
    if (rim) {
      edgeRim = scene.make.image({ key: tex.rim, add: false }).setRotation(ang).setDisplaySize(300, 300);
      rim.setMask(edgeRim.createBitmapMask());
    }
  };

  /** 몸에서 뜯겨 나온 빛 부스러기가 소용돌이를 그리며 문 가운데로 (움직이는 쪽으로 길쭉하게) */
  const mote = (x: number, y: number) => {
    const q = scene.add.image(x, y, 'fx_streak').setOrigin(0.8, 0.5).setBlendMode(ADD).setTint(Math.random() < 0.35 ? 0xe8d0ff : 0x9a58f0).setDepth(top + 1).setDisplaySize(3, 2).setAlpha(0);
    const wide = rnd(1.6, 3.6);
    const r0 = Math.hypot(x - gate.x, y - gate.y);
    const a0 = Math.atan2(y - gate.y, x - gate.x);
    const turn = rnd(0.7, 2.1);
    const p = { k: 0 };
    let px = x;
    let py = y;
    scene.tweens.add({ targets: p, k: 1, duration: rnd(240, 480), ease: 'Quad.easeIn', onUpdate: () => {
      const r = r0 * (1 - p.k);
      const a = a0 - turn * p.k;
      const nx = gate.x + Math.cos(a) * r;
      const ny = gate.y + Math.sin(a) * r;
      const v = Math.hypot(nx - px, ny - py);
      q.setPosition(nx, ny).setRotation(Math.atan2(ny - py, nx - px)).setDisplaySize(4 + Math.min(20, v * 3.2), wide * (1 - p.k * 0.5)).setAlpha(1 - p.k * 0.3);
      px = nx;
      py = ny;
    }, onComplete: () => q.destroy() });
  };

  /** 끌리는 발에서 뒤로 밀려나는 흙먼지 */
  const puff = (x: number, y: number) => {
    const q = scene.add.image(x, y, TEX.dust).setTint(0xa88a70).setScale(rnd(0.4, 0.7), rnd(0.28, 0.45)).setAlpha(rnd(0.6, 0.9)).setDepth(top + 0.5);
    scene.tweens.add({ targets: q, x: x - (gd.x / gl) * rnd(12, 34) + rnd(-6, 6), y: y - rnd(2, 12), scaleX: q.scaleX * 2.1, scaleY: q.scaleY * 2.1, alpha: 0, duration: rnd(320, 560), ease: 'Quad.easeOut', onComplete: () => q.destroy() });
  };

  let dustAt = 0;
  let moteAt = 0;
  const clock = { t: T.shatter };
  scene.tweens.add({
    targets: clock, t: T.gone, duration: T.gone - T.shatter,
    onUpdate: () => {
      const t = clock.t;
      const b = cut((t - T.shatter) / (T.lift - T.shatter));
      const u = cut((t - T.lift) / (T.gone - T.lift));
      pose(u > 0 ? o.pose?.fly : b < 0.2 ? o.pose?.flinch : o.pose?.drag);
      const e = u ** 1.75;
      const size = 1 + (T.shrink - 1) * e;
      // 깨지는 충격에 뒤로 움찔했다가 문 쪽으로 기운다
      const jolt = Math.sin(cut(b / 0.3) * Math.PI) * 0.5;
      const rot = lean * (smooth((b - 0.15) / 0.6) - jolt + e * 0.7);
      const g = smooth((b - 0.12) / 0.88) * 0.8 + b * 0.2;
      const shiver = b > 0.2 && u < 0.4 ? Math.sin(t * 0.11) * 0.9 * (1 - u / 0.4) : 0;
      const mx = foot.x + (from.x - foot.x) * g + (to.x - from.x) * e + shiver;
      const my = foot.y - MID + (from.y + MID - foot.y) * g + (to.y - from.y) * e;
      // 몸 가운데(mx, my)가 길을 따라가고 발은 그 아래에
      const fx = mx - Math.sin(rot) * MID * size * u;
      const fy = my + MID * (1 - u) + Math.cos(rot) * MID * size * u;
      for (const x of all) x.setPosition(fx, fy).setRotation(rot).setScale(size * (1 - 0.05 * e), size * (1 + 0.07 * e));
      shade.setPosition(fx, foot.y + (from.y + MID - foot.y) * g).setAlpha(0.6 * (1 - cut(u / 0.5)));
      dark.setAlpha(0.88 * smooth((t - T.lift - 60) / (T.gone - T.lift - 160)));

      if (u <= 0 && b > 0.18 && t > dustAt) {
        dustAt = t + 45;
        for (let i = 0; i < (low ? 1 : 2); i++) puff(fx + rnd(-10, 8), fy + rnd(-2, 3));
      }
      if (t >= T.melt) {
        if (!edge) startMelt();
        const m = (t - T.melt) / (T.gone - T.melt);
        const off = (58 - 118 * m) * size;
        const ex = mx + dir.x * off;
        const ey = my + dir.y * off;
        edge!.setPosition(ex, ey);
        edgeRim?.setPosition(ex, ey);
        rim?.setAlpha(1);
        while (t > moteAt) {
          moteAt = Math.max(moteAt, T.melt) + (low ? 20 : 4);
          const w = rnd(-1, 1) * 26 * size;
          mote(ex - dir.y * w + rnd(-5, 5), ey + dir.x * w + rnd(-5, 5));
        }
      }
    },
    onComplete: () => {
      for (const x of all) x.clearMask().destroy();
      edge?.destroy();
      edgeRim?.destroy();
      shade.destroy();
      swallow();
    },
  });

  // 다 삼킨 문이 한 번 크게 번쩍
  const swallow = () => {
    sfx.portal();
    const hole = o.swirl.parentContainer;
    if (hole) scene.tweens.add({ targets: hole, scaleX: hole.scaleX * 1.1, scaleY: hole.scaleY * 1.1, duration: 90, yoyo: true, ease: 'Quad.easeOut' });
    // 화면도 문 속으로 따라 들어가며 어두워진다 (까매지는 건 WorldScene.goTo)
    const ms = T.total - T.gone + 400;
    cam.pan(gate.x, gate.y, ms, 'Quad.easeIn', true);
    cam.zoomTo(cam.zoom * T.dive, ms, 'Quad.easeIn', true);
    const w = scene.add.image(gate.x, gate.y, 'fx_glow').setBlendMode(ADD).setTint(0x9a50f0).setDisplaySize(120, 140).setDepth(top + 3);
    scene.tweens.add({ targets: w, displayWidth: 420, displayHeight: 440, alpha: 0, duration: 380, ease: 'Quad.easeOut' });
  };
}
