// 보스 기술 그림을 세우고 움직인다. 시간은 게임 시간(멈추면 같이 멈춤)으로 흐른다.
// 그림을 못 불러왔으면 조용히 건너뛴다 (바닥 표시와 불꽃은 그대로 나오니 싸움에는 지장 없음).

import type Phaser from 'phaser';
import { BOSS_FX as F, BOSS_FX_GROUPS, bossFxKey, type BossFxGroup } from '../data/bossFx';
import { Settings } from '../game/settings';
import type { Vec2 } from '../core/vec';
import { ISO_UNIT, isoX, isoY } from './iso';
import { LAYER } from './layers';

type Img = Phaser.GameObjects.Image;
interface Seq { n: number; foot: number; s: number }
interface Live { img: Img; t: number; /** 서둘러 끝내기: 이 시각으로 건너뜀 */ end?: number; step(t: number, img: Img): boolean }

/** 이 사냥터에 필요한 묶음만 불러오고 나머지는 지운다 */
export function queueBossFx(scene: Phaser.Scene, groups: BossFxGroup[]): void {
  const base = import.meta.env.BASE_URL + 'art/bossfx/';
  for (const g of BOSS_FX_GROUPS) {
    const k = bossFxKey(g);
    const has = scene.textures.exists(k);
    if (!groups.includes(g)) {
      if (has) scene.textures.remove(k);
    } else if (!has) scene.load.atlas(k, `${base}${k}.webp?v=${__ASSET_V__}`, `${base}${k}.json?v=${__ASSET_V__}`);
  }
}

const out3 = (k: number): number => 1 - (1 - k) ** 3;
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);

export class BossFx {
  private live: Live[] = [];

  constructor(private scene: Phaser.Scene, private light: (sx: number, sy: number, r: number, life: number) => void) {}

  seq(g: BossFxGroup, name: string): Seq | null {
    const k = bossFxKey(g);
    if (!this.scene.textures.exists(k)) return null;
    return (this.scene.textures.get(k).customData as { meta?: { seq?: Record<string, Seq> } }).meta?.seq?.[name] ?? null;
  }

  /** 발밑을 (sx, sy)에 맞춘 그림 한 장 */
  image(g: BossFxGroup, name: string, i: number, sx: number, sy: number, size = 1): Img | null {
    const q = this.seq(g, name);
    if (!q) return null;
    return this.scene.add.image(sx, sy, bossFxKey(g), `${name}_${i}`).setOrigin(0.5, 1 - q.foot).setScale(q.s * size).setDepth(sy + 1);
  }

  private play(img: Img | null, step: (t: number, img: Img) => boolean): Img | null {
    if (!img) return null;
    this.live.push({ img, t: 0, step });
    step(0, img);
    return img;
  }

  /** 오래 서 있던 것을 바로 들어가게 (보스가 죽었을 때) */
  hurry(img: Img): void {
    const l = this.live.find((q) => q.img === img);
    if (l?.end) l.t = Math.max(l.t, l.end);
  }

  /**
   * 공간이 갈라진 틈: 위에서 아래로 금이 그어지고 → 멈칫 → 벌어져 있다가 → stay 초에 닫힌다. 그림이 없으면 false.
   * tip = 긋는 칼끝 자리 (불꽃), slit = 다 그었을 때, wide = 다 벌어졌을 때
   */
  tear(sx: number, sy: number, stay: number, on: { tip(x: number, y: number): void; slit(): void; wide(): void; tick(t: number): void }): boolean {
    const C = F.tear;
    const q = this.seq('tear', 'tear');
    const img = this.image('tear', 'tear', 0, sx, sy);
    if (!q || !img) return false;
    img.setScale(q.s * C.w, q.s * C.h);
    const H = img.displayHeight;
    const top = sy - H * (1 - q.foot);
    let done = 0;
    const glow = (depth: number) => this.scene.add.image(sx, sy, 'fx_glow').setBlendMode('ADD').setTint(0x7a30d0).setDepth(depth);
    this.play(img, (t, im) => {
      const g = Math.min(1, t / C.cut);
      const o = Math.max(0, Math.min(1, (t - C.cut - C.hold) / C.open));
      const c = Math.max(0, (t - stay) / C.close);
      const e = o * o * (3 - 2 * o) * (1 - Math.min(1, c * 1.15)) ** 2;
      im.setFrame(`tear_${Math.round(e * (q.n - 1))}`).setCrop(0, 0, im.frame.realWidth, im.frame.realHeight * g);
      im.setX(sx + (o > 0 && o < 1 ? Math.sin(t * 70) * 1.6 : 0)).setAlpha(Math.max(0, 1 - Math.max(0, c - 0.75) * 4));
      if (g < 1) on.tip(sx, top + H * g);
      if (g >= 1 && done < 1) {
        done = 1;
        on.slit();
      }
      if (o >= 1 && done < 2) {
        done = 2;
        on.wide();
      }
      this.light(sx, sy - H * 0.45, 130 + e * 190, 0.08);
      on.tick(t);
      return c < 1;
    });
    // 바닥에 번지는 보랏빛
    this.play(glow(LAYER.decal + 6), (t, im) => {
      const o = Math.max(0, Math.min(1, (t - C.cut) / (C.hold + C.open)));
      const c = Math.max(0, (t - stay) / C.close);
      im.setDisplaySize(120 + o * 300, 50 + o * 130).setAlpha(0.6 * o * (1 - Math.min(1, c)) * (0.9 + Math.sin(t * 9) * 0.1));
      return c < 1;
    });
    return true;
  }

  /** 쓰러진 몹들에게서 빠져나온 빛이 한곳으로 모여든다 (화면 좌표). sec초 뒤에 done. 바닥의 빛은 stay초 더 */
  gather(sx: number, sy: number, from: { x: number; y: number }[], sec: number, stay: number, done: () => void): void {
    from.forEach((a, i) => {
      const late = (i / from.length) * sec * 0.35;
      const fly = sec - late;
      const side = (i % 2 ? 1 : -1) * (30 + ((i * 37) % 50));
      const len = Math.max(1, Math.hypot(sx - a.x, sy - a.y));
      const cx = (a.x + sx) / 2 - ((sy - a.y) / len) * side;
      const cy = (a.y + sy) / 2 + ((sx - a.x) / len) * side - 70;
      const size = 0.42 + ((i * 29) % 20) / 100;
      this.play(this.scene.add.image(a.x, a.y, 'fx_wisp').setBlendMode('ADD').setTint(0x9a55f0).setOrigin(0.82, 0.5).setDepth(LAYER.glowOverDark).setAlpha(0), (t, im) => {
        const k = Math.min(1, Math.max(0, (t - late) / fly));
        const e = k * k * (1.6 - 0.6 * k);
        const u = 1 - e;
        const y0 = a.y - 12 - 16 * Math.min(1, k * 4);
        const y1 = sy - 22;
        im.setPosition(u * u * a.x + 2 * u * e * cx + e * e * sx, u * u * y0 + 2 * u * e * cy + e * e * y1);
        im.setRotation(k < 0.04 ? -Math.PI / 2 : Math.atan2(2 * u * (cy - y0) + 2 * e * (y1 - cy), 2 * u * (cx - a.x) + 2 * e * (sx - cx)));
        im.setFrame(Math.floor(t * 24 + i * 5) % 24).setScale(size * (1 - 0.35 * e)).setAlpha(Math.min(1, k * 7) * 0.9);
        if (i % 3 === 0 && k > 0) this.light(im.x, im.y, 70, 0.05);
        return t < sec;
      });
    });
    let open = true;
    this.play(this.scene.add.image(sx, sy, 'fx_glow').setBlendMode('ADD').setTint(0x7a30d0).setDepth(LAYER.decal + 6).setAlpha(0), (t, im) => {
      const o = Math.min(1, t / sec) ** 2;
      const c = Math.max(0, (t - sec - stay) / 0.5);
      im.setDisplaySize(90 + o * 300, 40 + o * 130).setAlpha(0.65 * o * (1 - Math.min(1, c)) * (0.9 + Math.sin(t * 11) * 0.1));
      this.light(sx, sy - 30, 60 + o * 190, 0.08);
      if (open && t >= sec) {
        open = false;
        done();
      }
      return c < 1;
    });
    // 갈라진 땅: 어두운 구멍이 벌어졌다가 다 솟으면 아문다 (솟는 몸의 잘린 아래를 가린다)
    const wide = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - sec * 0.45) / (sec * 0.6)));
      const c = Math.min(1, Math.max(0, (t - sec - stay) / 0.7));
      return k * (2 - k) * (1 - c * c);
    };
    const pit = (key: string, depth: number, step: (im: Img, w: number, t: number) => void, frame?: number) =>
      this.play(this.scene.add.image(sx, sy + 2, key, frame).setDepth(depth < 100 ? LAYER.decal + depth : sy + 1).setAlpha(0), (t, im) => {
        step(im, wide(t), t);
        return t < sec + stay + 0.75;
      });
    pit('fx_glow', 7, (im, w) => im.setTint(0x04010a).setDisplaySize(230 * w, 104 * w).setAlpha(0.96 * Math.min(1, w * 2)));
    // 몸 앞을 가리는 어두운 김: 다 솟을 때쯤 걷힌다
    for (const [dx, big] of [[-34, 1], [30, 1.1], [0, 1.35]]) {
      pit('fx_glow', 100, (im, w, t) => im.setTint(0x140a22).setPosition(sx + dx + Math.sin(t * 2.3 + dx) * 6, sy + 5).setDisplaySize(120 * big, 40 * big).setAlpha(0.95 * w * Math.min(1, Math.max(0, (sec + stay - t) / (stay * 0.35)))));
    }
    [0, 2, 3].forEach((f, i) => {
      const at = (im: Img, w: number) => im.setFlipX(i === 1).setScale((0.95 + i * 0.16) * (0.35 + 0.65 * w));
      pit('gm_rift', 8, (im, w) => at(im, w).setAlpha(Math.min(1, w * 1.6)), f);
      pit('gm_rift_glow', 9, (im, w, t) => at(im, w).setBlendMode('ADD').setAlpha(Math.min(1, w * 1.6) * (0.75 + Math.sin(t * 9 + i) * 0.2)), f);
    });
  }

  /** 빛 덩이들이 한곳에서 솟아 사방으로 날아간다 (화면 좌표). 군주가 다시 일으킨 왕들 */
  soar(sx: number, sy: number, colors: number[]): void {
    colors.forEach((c, i) => {
      const a = Math.PI * (1.08 + (0.84 * i) / Math.max(1, colors.length - 1)); // 왼쪽에서 오른쪽까지, 위로
      const late = 0.12 + ((i * 2) % colors.length) * 0.09;
      const ex = sx + Math.cos(a) * 620;
      const ey = sy - 60 + Math.sin(a) * 420;
      const cx = sx + Math.cos(a) * 60;
      const cy = sy - 190;
      const fly = (tail: boolean) =>
        this.play(this.scene.add.image(sx, sy, tail ? 'fx_wisp' : 'fx_glow').setBlendMode('ADD').setTint(c).setOrigin(tail ? 0.82 : 0.5, 0.5).setDepth(LAYER.glowOverDark).setAlpha(0), (t, im) => {
          const k = Math.min(1, Math.max(0, (t - late) / 1.5));
          const e = k * (0.35 + 0.65 * k);
          const u = 1 - e;
          im.setPosition(u * u * sx + 2 * u * e * cx + e * e * ex, u * u * (sy - 20) + 2 * u * e * cy + e * e * ey);
          const al = Math.min(1, k * 9) * Math.min(1, (1 - k) * 3);
          if (tail) im.setRotation(Math.atan2(2 * u * (cy - sy + 20) + 2 * e * (ey - cy), 2 * u * (cx - sx) + 2 * e * (ex - cx))).setFrame(Math.floor(t * 24 + i * 5) % 24).setScale(1.15).setAlpha(al);
          else im.setDisplaySize(96, 96).setAlpha(al * 0.7);
          if (tail && k > 0) this.light(im.x, im.y, 120, 0.05);
          return k < 1;
        });
      fly(false);
      fly(true);
    });
  }

  update(dt: number): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const l = this.live[i];
      l.t += dt;
      if (l.step(l.t, l.img)) continue;
      l.img.destroy();
      this.live.splice(i, 1);
    }
  }

  clear(): void {
    for (const l of this.live) l.img.destroy();
    this.live = [];
  }

  /** 자라나는 장면을 넘기며 솟았다가, 머물고, 거꾸로 들어간다. peak = 다 솟은 장면 (그 뒤 장면은 머무는 동안 넘어감) */
  rise(g: BossFxGroup, name: string, x: number, y: number, o: { up: number; stay: number; down: number; size?: number; peak?: number; delay?: number; flip?: boolean; melt?: boolean }): Img | null {
    const q = this.seq(g, name);
    if (!q) return null;
    const last = q.n - 1;
    const peak = o.peak ?? last;
    const d = o.delay ?? 0;
    const img = this.image(g, name, 0, isoX(x, y), isoY(x, y), o.size)!.setFlipX(o.flip ?? Math.random() < 0.5).setVisible(false);
    this.play(img, (t0, im) => {
      const t = t0 - d;
      if (t < 0) return true;
      im.setVisible(true);
      let f = peak;
      if (t < o.up) f = Math.round(out3(t / o.up) * peak);
      else if (t < o.up + o.stay) f = peak + Math.min(last - peak, Math.floor(((t - o.up) / (o.stay * 0.7)) * (last - peak + 1)));
      else {
        const k = (t - o.up - o.stay) / o.down;
        if (k >= 1) return false;
        f = o.melt ? last : Math.round((1 - k * k) * peak);
        im.setAlpha(o.melt ? 1 - k : Math.min(1, (1 - k) * 2.5));
      }
      im.setFrame(`${name}_${f}`);
      return true;
    });
    this.live[this.live.length - 1].end = d + o.up + o.stay;
    return img;
  }

  /** 한 장짜리 (얼음 칼날): 아래에서 위로 자라난다 */
  grow(g: BossFxGroup, name: string, x: number, y: number, o: { up: number; stay: number; down: number; size?: number; delay?: number }): Img | null {
    const q = this.seq(g, name);
    if (!q) return null;
    const d = o.delay ?? 0;
    const s = q.s * (o.size ?? 1);
    const img = this.image(g, name, Math.floor(Math.random() * q.n), isoX(x, y), isoY(x, y), o.size)!.setFlipX(Math.random() < 0.5);
    return this.play(img, (t0, im) => {
      const t = Math.max(0, t0 - d);
      let k = Math.min(1, t / o.up);
      k = k < 1 ? k * k * (3 - 2 * k) * 1.1 : 1 + 0.1 * Math.max(0, 1 - (t - o.up) / 0.12);
      const e = (t - o.up - o.stay) / o.down;
      if (e >= 1) return false;
      im.setScale(s, s * Math.max(0.001, e > 0 ? k * (1 - e * e) : k)).setAlpha(e > 0 ? 1 - e * 0.7 : 1);
      return true;
    });
  }

  /** 불타는 바위가 at초 뒤 (x, y)에 떨어져 박히고, 타다가 식는다. r = 맞는 반지름(칸) */
  meteor(x: number, y: number, at: number, r: number): void {
    const M = F.meteor;
    const f = this.seq('meteor', 'fall');
    if (!f) return;
    const sx = isoX(x, y);
    const sy = isoY(x, y);
    const size = (r * ISO_UNIT * M.size) / 76;
    const from = Math.random() * f.n;
    const img = this.image('meteor', 'fall', 0, sx, sy, size * 0.9)!.setDepth(LAYER.glowOverDark + 1).setVisible(false);
    // 그림 속 바위 가운데가 떨어질 자리에 오게 (바위는 그림 발밑에서 왼쪽 27, 위 51)
    const ox = 27 * size * 0.9;
    const oy = 40 * size * 0.9;
    this.play(img, (t, im) => {
      const left = at - t;
      if (left <= 0) {
        this.crater(sx, sy, size);
        return false;
      }
      if (left > M.fall) return true;
      const k = (left / M.fall) ** 1.15 * M.dist;
      im.setVisible(true).setFrame(`fall_${Math.floor(from + t * 16) % f.n}`).setPosition(sx + ox + k * 0.6, sy + oy - k * 0.8);
      this.light(im.x - ox, im.y - oy, 150, 0.05);
      return true;
    });
  }

  private crater(sx: number, sy: number, size: number): void {
    const M = F.meteor;
    const q = this.seq('meteor', 'hit');
    if (!q) return;
    // 바위 더미는 그 자리에 선 사람보다 뒤에 (내가 안 가리게)
    this.play(this.image('meteor', 'hit', 0, sx, sy, size)?.setDepth(sy - 26) ?? null, (t, im) => {
      const k = t / M.burn;
      if (t >= M.burn + M.fade) return false;
      im.setFrame(`hit_${Math.min(q.n - 1, Math.floor(k ** 0.8 * q.n))}`).setAlpha(k < 1 ? 1 : 1 - (t - M.burn) / M.fade);
      if (k < 0.8) this.light(sx, sy - 20, 150 * (1 - k * 0.6), 0.05);
      return true;
    });
  }

  /** 썩은 열매: land초에 땅에 떨어져 눌리고, 부풀다가 burst초에 터진다 */
  fruit(x: number, y: number, land: number, burst: number): void {
    const C = F.fruit;
    const q = this.seq('fruit', 'sit');
    if (!q) return;
    const sx = isoX(x, y);
    const sy = isoY(x, y);
    const s = q.s * C.size * rnd(0.9, 1.1);
    const spin = rnd(-2.4, 2.4);
    const late = rnd(0, 0.07); // 한꺼번에 터지되 도장 찍은 듯 똑같지는 않게
    const img = this.image('fruit', 'sit', 0, sx, sy)!.setFlipX(Math.random() < 0.5).setVisible(false);
    this.play(img, (t, im) => {
      const left = land - t;
      if (left > C.fall) return true;
      im.setVisible(true);
      if (left > 0) {
        const k = left / C.fall;
        // 떨어질수록 빠르게
        im.setPosition(sx, sy - C.high * (1 - (1 - k) ** 2)).setRotation(spin * k).setScale(s * 0.94, s * 1.06).setAlpha(Math.min(1, (1 - k) * 4));
        return true;
      }
      const a = t - land;
      if (t >= burst + late) {
        this.pop(sx, sy, s / q.s);
        return false;
      }
      const k = a / (burst - land);
      // 떨어져 눌렸다가 되튀고, 터지기 직전에는 떨린다
      const sq = Math.exp(-a * 9) * Math.cos(a * 26) * 0.24;
      const shake = k > 0.72 ? Math.sin(t * 62) * (k - 0.72) * 5 : 0;
      im.setFrame(`sit_${Math.min(q.n - 1, Math.floor(k * k * q.n))}`).setRotation(0).setAlpha(1).setPosition(sx + shake, sy).setScale(s * (1 + sq), s * (1 - sq));
      return true;
    });
  }

  /** 열매가 터지며 독즙과 껍질이 튄다 (솥이 뱉은 독은 껍질 없이) */
  pop(sx: number, sy: number, size: number, g: BossFxGroup = 'fruit', name = 'pop'): void {
    const C = F.fruit;
    const q = this.seq(g, name);
    if (!q) return;
    this.play(this.image(g, name, 0, sx, sy, size * C.popSize)!.setFlipX(Math.random() < 0.5), (t, im) => {
      if (t >= C.pop + C.fade) return false;
      im.setFrame(`${name}_${Math.min(q.n - 1, Math.floor((t / C.pop) ** 0.8 * q.n))}`).setAlpha(t < C.pop ? 1 : 1 - (t - C.pop) / C.fade);
      return true;
    });
  }

  /** (x0, y0) 화면 자리에서 (x, y) 칸으로 sec초 동안 포물선으로 날아가는 덩이 */
  lob(g: BossFxGroup, name: string, x0: number, y0: number, x: number, y: number, sec: number, high: number, size = 1): void {
    const q = this.seq(g, name);
    if (!q) return;
    const x1 = isoX(x, y);
    const y1 = isoY(x, y);
    this.play(this.image(g, name, 0, x0, y0, size)!.setOrigin(0.5, 0.5), (t, im) => {
      const k = t / sec;
      if (k >= 1) return false;
      im.setFrame(`${name}_${Math.floor(t * 12) % q.n}`).setPosition(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * high).setDepth(y0 + (y1 - y0) * k + 30);
      return true;
    });
  }

  /** 장면을 sec초에 한 번 넘기고, stay초 남았다가 fade초에 사라진다 (솥이 깨지는 장면) */
  once(g: BossFxGroup, name: string, sx: number, sy: number, size: number, sec: number, stay: number, fade: number): void {
    const q = this.seq(g, name);
    if (!q) return;
    this.play(this.image(g, name, 0, sx, sy, size), (t, im) => {
      if (t >= sec + stay + fade) return false;
      im.setFrame(`${name}_${Math.min(q.n - 1, Math.floor((t / sec) * q.n))}`).setAlpha(1 - Math.max(0, t - sec - stay) / fade);
      return true;
    });
  }

  /** 앞쪽 절반을 쓸고 간 불길. a = 월드 방향(라디안), r = 반지름(칸) */
  fan(x: number, y: number, a: number, r: number): void {
    // 화면에서 본 바닥 방향: 0 오른쪽, 90 아래. 왼쪽은 뒤집어서
    const phi = Math.atan2(Math.sin(a) + Math.cos(a), Math.cos(a) - Math.sin(a)) * (180 / Math.PI);
    const left = Math.abs(phi) > 90;
    const p = left ? (phi > 0 ? 180 - phi : -180 - phi) : phi;
    const name = `d${Math.max(0, Math.min(4, Math.round((p + 90) / 45)))}`;
    const sx = isoX(x, y);
    const sy = isoY(x, y);
    const img = this.image('fan', name, 0, sx, sy, (r * ISO_UNIT) / 281);
    const S = F.fan.steps;
    const all = S.reduce((n, v) => n + v, 0);
    this.play(img?.setDepth(LAYER.glowOverDark).setFlipX(left) ?? null, (t, im) => {
      if (t >= all) return false;
      let i = 0;
      for (let u = t - S[0]; u >= 0 && i < S.length - 1; u -= S[i]) i++;
      im.setFrame(`${name}_${i}`).setAlpha(Math.min(1, ((all - t) / S[S.length - 1]) * 1.2));
      this.light(sx + Math.cos(phi / (180 / Math.PI)) * r * 34, sy + Math.sin(phi / (180 / Math.PI)) * r * 17 - 20, r * 60 * (1 - t / all), 0.05);
      return true;
    });
  }

  /** 서리 숨결: 입김이 부채꼴로 밀려 나가고, 지나간 자리에 얼음 칼날이 돋는다 */
  breath(x: number, y: number, a: number, half: number, len: number, spots: Vec2[]): void {
    const B = F.breath;
    const q = this.seq('ice', 'mist');
    if (!q) return;
    const n = Settings.quality === 'low' ? B.puffs / 2 : B.puffs;
    for (let i = 0; i < n; i++) {
      const b = a + (((i + 0.5) / n) * 2 - 1) * half * 0.85;
      const far = len * rnd(0.55, 1);
      const d = rnd(0, 0.16);
      const s = q.s * rnd(0.8, 1.2);
      const img = this.image('ice', 'mist', i % q.n, isoX(x, y), isoY(x, y))!.setFlipX(i % 2 > 0).setAlpha(0);
      this.play(img, (t0, im) => {
        const t = t0 - d;
        if (t < 0) return true;
        if (t >= B.life) return false;
        const k = 1 - (1 - Math.min(1, t / B.go)) ** 2;
        const r = 0.7 + (far - 0.7) * k;
        const gx = x + Math.cos(b) * r;
        const gy = y + Math.sin(b) * r;
        im.setPosition(isoX(gx, gy), isoY(gx, gy) - 34 * (1 - k)).setDepth(isoY(gx, gy) + 6).setScale(s * (0.35 + 0.95 * k), s * (0.5 + 0.9 * k)).setAlpha(0.8 * Math.min(1, t / 0.06) * Math.min(1, (B.life - t) / 0.4));
        return true;
      });
    }
    for (const c of spots) {
      const r = Math.hypot(c.x - x, c.y - y);
      this.grow('ice', 'spike', c.x + rnd(-0.25, 0.25), c.y + rnd(-0.25, 0.25), { ...F.spike, size: 0.5 + r * 0.07, delay: 0.05 + (r / len) * B.go * 0.8 });
    }
  }

  /** 서 있던 그림이 땅속으로 스러진다 (열린 석관) */
  linger(g: BossFxGroup, name: string, frame: number, sx: number, sy: number, size: number, stay: number, fade: number): void {
    this.play(this.image(g, name, frame, sx, sy, size), (t, im) => {
      if (t >= stay + fade) return false;
      im.setAlpha(t < stay ? 1 : 1 - (t - stay) / fade);
      return true;
    });
  }

  /** 다 솟은 그림이 거꾸로 내려앉는다 */
  sinkBack(g: BossFxGroup, name: string, sx: number, sy: number, size: number, sec: number, delay = 0): void {
    const q = this.seq(g, name);
    if (!q) return;
    this.play(this.image(g, name, q.n - 1, sx, sy, size), (t0, im) => {
      const k = Math.max(0, t0 - delay) / sec;
      if (k >= 1) return false;
      im.setFrame(`${name}_${Math.round((1 - k * k) * (q.n - 1))}`).setAlpha(Math.min(1, (1 - k) * 3));
      return true;
    });
  }
}
