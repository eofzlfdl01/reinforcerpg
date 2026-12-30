// 강화 연출: 어두워진 화면 가운데 큰 모루에서 아이템을 두드리고, 숨 멎는 순간 금 사이로 빛이 새고, 결과가 갈린다.
// 그림 = tools/blender/forge_show.py (모루·망치: 찬 빛 한 장 + 달아오른 쇠의 빛만 한 장), 숫자 = data/forgeShow.ts.
// 금(보로노이 모서리)과 조각(보로노이 칸)이 같은 모양이라, 금 간 그대로 조각나고 그대로 다시 붙는다.

import { FORGE_SHOW as F } from '../data/forgeShow';

export type ForgeResult = 'success' | 'fail' | 'drop' | 'destroy' | 'protected' | 'held';

export interface ForgeArt {
  anvil: HTMLImageElement;
  anvilGlow: HTMLImageElement;
  hammer: HTMLImageElement;
  hammerGlow: HTMLImageElement;
  scroll: HTMLImageElement;
  gold: HTMLImageElement;
}

export interface ForgeSound {
  hammer(): void;
  forgeCrack(k: number): void;
  forgeBeat(): void;
  enhanceSuccess(): void;
  enhanceFail(): void;
  enhanceDrop(): void;
  enhanceDestroy(): void;
  forgeBreak(): void;
  forgeMend(): void;
  rareDrop(big: boolean): void;
}

export interface ForgeInput {
  icon: HTMLImageElement;
  /** 지금 단계 */
  from: number;
  /** 끝난 뒤 단계 */
  to: number;
  result: ForgeResult;
  /** 아래에 뜨는 결과 글 */
  text: string;
  textColor: string;
  art: ForgeArt;
  sound: ForgeSound;
  low?: boolean;
  shake?: boolean;
}

interface P { x: number; y: number }
interface Spark { x: number; y: number; vx: number; vy: number; t: number; life: number; w: number; c: number; floor: number }
interface Puff { x: number; y: number; vx: number; vy: number; t: number; life: number; r: number; a: number; c: number }
interface Shard { cv: HTMLCanvasElement; ox: number; oy: number; x: number; y: number; vx: number; vy: number; a: number; va: number; tip: number; vt: number; hx: number; hy: number; ha: number; floor: number }

const R = 320; // 아이템 그림 한 변
const PAD = 70; // 빛이 번질 자리
const G = R + PAD * 2;
const cut = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => cut(v) ** 2 * (3 - 2 * cut(v));
const out = (v: number) => 1 - (1 - cut(v)) ** 3;
const back = (v: number) => 1 + 2.4 * (cut(v) - 1) ** 3 + 1.4 * (cut(v) - 1) ** 2;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const rgb = (c: number, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
const mix = (a: number, b: number, k: number) => [16, 8, 0].reduce((s, h) => s | (Math.round(lerp((a >> h) & 255, (b >> h) & 255, k)) << h), 0);
const canvas = (w: number, h = w) => Object.assign(document.createElement('canvas'), { width: w, height: h });

/** 달아오른 쇠의 색 (0 = 검은 쇠, 1 = 흰 쇠) */
const HEAT: [number, number, number, number][] = [[0, 16, 6, 5], [0.22, 78, 12, 5], [0.42, 170, 34, 8], [0.6, 236, 92, 16], [0.78, 255, 166, 58], [1, 255, 236, 190]];
function heatColor(t: number): [number, number, number] {
  for (let i = 1; i < HEAT.length; i++) {
    if (t <= HEAT[i][0]) {
      const a = HEAT[i - 1];
      const b = HEAT[i];
      const k = (t - a[0]) / (b[0] - a[0]);
      return [lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k)];
    }
  }
  return [255, 236, 190];
}

export class ForgeShow {
  t = 0;
  over = false;
  private g: CanvasRenderingContext2D;
  private S: number;
  private cx: number;
  private cy: number;
  private tier = F.tiers[0];
  /** 숨 멎는 때의 시작, 결과가 갈리는 때 */
  private hushAt: number;
  readonly resultAt: number;
  private light: number;
  private item = canvas(R);
  private hot: HTMLCanvasElement[] = [];
  private gray = canvas(R);
  private crackDark = canvas(R);
  private cores = new Map<number, HTMLCanvasElement>();
  private glows = new Map<number, HTMLCanvasElement>();
  private halos = new Map<number, HTMLCanvasElement>();
  private anvils = new Map<number, HTMLCanvasElement>();
  private hammerLit: HTMLCanvasElement;
  private cells: P[][] = [];
  private c0: P = { x: R / 2, y: R / 2 };
  private body = canvas(R);
  private tmp = canvas(G);
  private sparks: Spark[] = [];
  private puffs: Puff[] = [];
  private shards: Shard[] = [];
  private puffCv = canvas(64);
  private fired = new Set<string>();
  private jolt: { t: number; px: number } = { t: 9, px: 0 };
  private flash = { t: 9, a: 0, c: 0xffffff, len: 0.25 };
  private spike = 0;
  private freeze = 1;
  private skipped = false;

  constructor(cv: HTMLCanvasElement, private W: number, private H: number, dpr: number, private o: ForgeInput) {
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    this.g = cv.getContext('2d')!;
    this.g.scale(dpr, dpr);
    this.S = Math.min(W / 844, H / 390);
    this.cx = W / 2;
    this.cy = H * 0.5 + 6 * this.S;
    const goal = o.from + 1;
    for (const t of F.tiers) if (goal >= t.from) this.tier = t;
    this.hushAt = this.tier.hits[this.tier.hits.length - 1] + 260;
    this.resultAt = this.hushAt + this.tier.hush;
    this.light = F.light.reduce((c, l) => (goal >= l.from ? l.color : c), F.light[0].color);
    this.prepare();
    this.hammerLit = this.tint(o.art.hammerGlow, F.heat);
  }

  /** +10 성공 */
  private get golden(): boolean {
    return this.o.result === 'success' && this.o.to >= 10;
  }

  get endAt(): number {
    return this.resultAt + F.show[this.golden ? 'golden' : this.o.result];
  }

  /** 누르면: 결과 전에는 바로 결과로, 결과 뒤에는 닫기 */
  tap(): void {
    if (this.t < F.tapFrom) return;
    if (this.t < this.resultAt) {
      this.skipped = true;
      this.t = this.resultAt;
      this.sparks.length = 0;
    } else if (this.t > this.resultAt + 350) this.t = Math.max(this.t, this.endAt);
  }

  // ───────── 준비: 그림을 미리 만들어 둠 ─────────

  private tint(src: CanvasImageSource & { width: number; height: number }, c: number): HTMLCanvasElement {
    const k = canvas(src.width, src.height);
    const g = k.getContext('2d')!;
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = rgb(c);
    g.fillRect(0, 0, k.width, k.height);
    return k;
  }

  private anvilLit(c: number): HTMLCanvasElement {
    let k = this.anvils.get(c);
    if (!k) this.anvils.set(c, (k = this.tint(this.o.art.anvilGlow, c)));
    return k;
  }

  private prepare(): void {
    const g = this.item.getContext('2d', { willReadFrequently: true })!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(this.o.icon, 0, 0, R, R);
    const im = g.getImageData(0, 0, R, R);
    const d = im.data;
    this.dropCrumbs(d);
    g.putImageData(im, 0, 0);
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (let i = 0; i < R * R; i++) if (d[i * 4 + 3] > 128) { sx += i % R; sy += Math.floor(i / R); n++; }
    if (n) this.c0 = { x: sx / n, y: sy / n };
    // 달아오른 그림 두 장 (붉게 / 주황으로): 원래 밝기를 따라 뜨거움을 달리해 무늬가 살아 있게
    const lum = (i: number) => (d[i * 4] * 0.35 + d[i * 4 + 1] * 0.5 + d[i * 4 + 2] * 0.15) / 255;
    for (const [base, gain] of [[0.2, 0.55], [0.44, 0.72]] as const) {
      const k = canvas(R);
      const q = k.getContext('2d')!;
      const m = q.createImageData(R, R);
      for (let i = 0; i < R * R; i++) {
        const far = Math.hypot((i % R) - this.c0.x, Math.floor(i / R) - this.c0.y) / R;
        const c = heatColor(cut(base + gain * lum(i) - far * 0.2));
        m.data[i * 4] = c[0];
        m.data[i * 4 + 1] = c[1];
        m.data[i * 4 + 2] = c[2];
        m.data[i * 4 + 3] = d[i * 4 + 3];
      }
      q.putImageData(m, 0, 0);
      this.hot.push(k);
    }
    const q = this.gray.getContext('2d')!;
    const m = q.createImageData(R, R);
    for (let i = 0; i < R * R; i++) {
      const v = 18 + lum(i) * 105;
      m.data[i * 4] = v;
      m.data[i * 4 + 1] = v * 0.98;
      m.data[i * 4 + 2] = v * 1.02;
      m.data[i * 4 + 3] = d[i * 4 + 3];
    }
    q.putImageData(m, 0, 0);
    this.makeCracks(d);
    const pg = this.puffCv.getContext('2d')!;
    const r = pg.createRadialGradient(32, 32, 2, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,0.5)');
    r.addColorStop(0.5, 'rgba(255,255,255,0.18)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    pg.fillStyle = r;
    pg.fillRect(0, 0, 64, 64);
  }

  /** 옆 그림에서 딸려 온 부스러기 지우기: 가장자리에 붙은 작은 덩어리 */
  private dropCrumbs(d: Uint8ClampedArray): void {
    const seen = new Uint8Array(R * R);
    const limit = R * R * 0.012;
    for (let s = 0; s < R * R; s++) {
      if (seen[s] || d[s * 4 + 3] < 24) continue;
      const list = [s];
      seen[s] = 1;
      let edge = false;
      for (let h = 0; h < list.length; h++) {
        const i = list[h];
        const x = i % R;
        const y = (i - x) / R;
        if (x < 2 || y < 2 || x > R - 3 || y > R - 3) edge = true;
        for (const j of [x > 0 ? i - 1 : -1, x < R - 1 ? i + 1 : -1, i - R, i + R]) if (j >= 0 && j < R * R && !seen[j] && d[j * 4 + 3] >= 24) { seen[j] = 1; list.push(j); }
      }
      if (edge && list.length < limit) for (const i of list) d[i * 4 + 3] = 0;
    }
  }

  private makeCracks(d: Uint8ClampedArray): void {
    const seeds: P[] = [];
    for (let k = 0; k < 4000 && seeds.length < F.shards; k++) {
      const p = { x: rnd(8, R - 8), y: rnd(8, R - 8) };
      if (d[(Math.floor(p.y) * R + Math.floor(p.x)) * 4 + 3] < 128) continue;
      const near = Math.hypot(p.x - this.c0.x, p.y - this.c0.y) / R;
      if (seeds.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > 26 + near * 62)) seeds.push(p);
    }
    // 같은 모서리는 어느 칸에서 봐도 똑같이 삐뚤빼뚤하게
    const jag = (a: P, b: P): P[] => {
      const flip = a.x > b.x + 0.01 || (Math.abs(a.x - b.x) <= 0.01 && a.y > b.y);
      const [p, q] = flip ? [b, a] : [a, b];
      const L = Math.hypot(q.x - p.x, q.y - p.y);
      let s = (Math.round(p.x) * 73856093) ^ (Math.round(p.y) * 19349663) ^ (Math.round(q.x) * 83492791) ^ (Math.round(q.y) * 2971215);
      const r = () => (s = Math.imul(s ^ (s >>> 13), 1274126177) ^ (s >>> 7)) / 4294967296;
      const n = Math.max(1, Math.round(L / 20));
      const mid: P[] = [];
      for (let i = 1; i < n; i++) {
        const k = i / n;
        const w = r() * Math.min(13, L * 0.16);
        mid.push({ x: lerp(p.x, q.x, k) - ((q.y - p.y) / L) * w, y: lerp(p.y, q.y, k) + ((q.x - p.x) / L) * w });
      }
      return flip ? mid.reverse() : mid;
    };
    const lines: P[][] = [];
    for (let i = 0; i < seeds.length; i++) {
      let poly: (P & { j?: number })[] = [{ x: -4, y: -4 }, { x: R + 4, y: -4 }, { x: R + 4, y: R + 4 }, { x: -4, y: R + 4 }];
      let tags: number[] = [-1, -1, -1, -1];
      for (let j = 0; j < seeds.length; j++) {
        if (j === i) continue;
        const a = seeds[i];
        const b = seeds[j];
        const side = (p: P) => (p.x - (a.x + b.x) / 2) * (b.x - a.x) + (p.y - (a.y + b.y) / 2) * (b.y - a.y);
        const np: P[] = [];
        const nt: number[] = [];
        for (let k = 0; k < poly.length; k++) {
          const p = poly[k];
          const q = poly[(k + 1) % poly.length];
          const sp = side(p);
          const sq = side(q);
          if (sp <= 0) { np.push(p); nt.push(tags[k]); }
          if (sp <= 0 !== sq <= 0) {
            const u = sp / (sp - sq);
            np.push({ x: lerp(p.x, q.x, u), y: lerp(p.y, q.y, u) });
            nt.push(sp <= 0 ? j : tags[k]);
          }
        }
        poly = np;
        tags = nt;
      }
      const full: P[] = [];
      poly.forEach((p, k) => {
        const q = poly[(k + 1) % poly.length];
        full.push(p);
        if (tags[k] < 0) return;
        const mid = jag(p, q);
        full.push(...mid);
        if (tags[k] > i) lines.push([p, ...mid, q]);
      });
      this.cells.push(full);
    }
    const ink = (k: HTMLCanvasElement, style: string, add: number, mul: number) => {
      const c = k.getContext('2d')!;
      c.strokeStyle = style;
      c.lineCap = c.lineJoin = 'round';
      for (const l of lines) for (let i = 1; i < l.length; i++) {
        const far = Math.hypot((l[i].x + l[i - 1].x) / 2 - this.c0.x, (l[i].y + l[i - 1].y) / 2 - this.c0.y) / R;
        c.lineWidth = Math.max(0.6, (1 - far * 1.35) * 4.2) * mul + add;
        c.beginPath();
        c.moveTo(l[i - 1].x, l[i - 1].y);
        c.lineTo(l[i].x, l[i].y);
        c.stroke();
      }
      c.globalCompositeOperation = 'destination-in';
      c.drawImage(this.item, 0, 0);
      c.globalCompositeOperation = 'source-over';
    };
    ink(this.crackDark, 'rgba(6,3,5,0.95)', 2.4, 1);
    const want = [this.light];
    if (this.o.result === 'protected') want.push(F.protect);
    if (this.o.result === 'held') want.push(F.gold);
    if (this.o.result === 'destroy' || this.o.result === 'protected') want.push(0xffe0c8);
    for (const c of want) {
      const core = canvas(R);
      ink(core, rgb(mix(c, 0xffffff, 0.55)), 0.2, 0.62);
      this.cores.set(c, core);
      const glow = canvas(G);
      const q = glow.getContext('2d')!;
      q.shadowColor = rgb(c);
      for (const [blur, a] of [[30, 1], [12, 1], [4, 0.9]] as const) {
        q.shadowBlur = blur;
        q.globalAlpha = a;
        q.drawImage(core, PAD, PAD);
      }
      this.glows.set(c, glow);
    }
  }

  /** 아이템 둘레로 번지는 빛 */
  private halo(c: number): HTMLCanvasElement {
    let k = this.halos.get(c);
    if (!k) {
      k = canvas(G);
      const q = k.getContext('2d')!;
      q.shadowColor = rgb(c);
      for (const b of [44, 20, 9]) {
        q.shadowBlur = b;
        q.drawImage(this.item, PAD, PAD);
      }
      this.halos.set(c, k);
    }
    return k;
  }

  // ───────── 시간 ─────────

  step(dt: number): void {
    if (this.over) return;
    const before = this.t;
    this.t += dt * 1000;
    const T = this.tier;
    const s = this.o.sound;
    if (!this.skipped) {
      T.hits.forEach((h, i) => this.once(`hit${i}`, h, () => this.strike(i)));
      [0.1, 0.4, 0.72].forEach((k, i) => this.once(`crack${i}`, this.hushAt + T.hush * k, () => {
        s.forgeBeat();
        s.forgeCrack(i);
        this.jolt = { t: 0, px: 1.6 + i };
        this.burst(this.cx, this.cy - 8 * this.S, 4 + i * 3, this.light, 90, 150);
      }));
    }
    if (this.t >= this.resultAt) this.outcome();
    const k = dt * this.freeze;
    const S = this.S;
    for (const p of this.sparks) {
      p.t += k;
      p.vy += 760 * S * k;
      // 처음엔 확 튀고 금세 느려진다
      p.vx *= Math.exp(-3.2 * k);
      p.vy *= Math.exp(-3.2 * k);
      p.x += p.vx * k;
      p.y += p.vy * k;
      if (p.y > p.floor && p.vy > 0 && Math.abs(p.x - this.cx) < 168 * S) {
        p.y = p.floor;
        p.vy *= -0.38;
        p.vx *= 0.7;
      }
    }
    this.sparks = this.sparks.filter((p) => p.t < p.life);
    for (const p of this.puffs) {
      p.t += k;
      p.x += p.vx * k;
      p.y += p.vy * k;
      p.vx *= 1 - 1.2 * k;
    }
    this.puffs = this.puffs.filter((p) => p.t < p.life);
    for (const p of this.shards) {
      if (k <= 0) break;
      p.vy += 900 * S * k;
      p.x += p.vx * k;
      p.y += p.vy * k;
      p.a += p.va * k;
      p.tip += p.vt * k;
      const on = p.x > this.cx - 168 * S && p.x < this.cx + 172 * S;
      if (on && p.y > p.floor && p.vy > 0 && p.y < p.floor + 40 * S) {
        p.y = p.floor;
        if (p.vy < 90 * S) { p.vy = 0; p.vx *= 0.8; p.va *= 0.7; p.vt = 0; p.tip = lerp(p.tip, Math.round(p.tip / Math.PI) * Math.PI + 0.9, 0.3); }
        else { p.vy *= -0.3; p.vx *= 0.55; p.va *= 0.5; p.vt *= 0.5; }
      }
    }
    this.jolt.t += dt;
    this.flash.t += dt;
    this.spike *= Math.exp(-dt * 7);
    if (this.t >= this.endAt + F.close) this.over = true;
    void before;
  }

  private once(key: string, at: number, f: () => void): void {
    if (this.t < at || this.fired.has(key)) return;
    this.fired.add(key);
    f();
  }

  private burst(x: number, y: number, n: number, c: number, lo: number, hi: number, up = 0.9): void {
    const S = this.S;
    if (this.o.low) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const a = rnd(-Math.PI, 0) * up - (Math.PI * (1 - up)) / 2;
      const v = rnd(lo, hi) * S * (0.45 + Math.random() ** 2);
      this.sparks.push({ x: x + rnd(-10, 10) * S, y, vx: Math.cos(a) * v * 1.35, vy: Math.sin(a) * v, t: 0, life: rnd(0.25, 0.85), w: rnd(0.9, 2.6) * S, c, floor: this.cy + rnd(-34, 48) * S });
    }
  }

  private smoke(x: number, y: number, n: number, c: number, a = 0.5): void {
    const S = this.S;
    for (let i = 0; i < n; i++) this.puffs.push({ x: x + rnd(-46, 46) * S, y: y + rnd(-16, 16) * S, vx: rnd(-16, 16) * S, vy: rnd(-46, -16) * S, t: rnd(-0.25, 0), life: rnd(0.8, 1.6), r: rnd(24, 52) * S, a, c });
  }

  private strike(i: number): void {
    this.o.sound.hammer();
    this.jolt = { t: 0, px: F.shake.hit * (1 + i * 0.25) };
    this.spike = 1;
    this.flash = { t: 0, a: 0.16 + i * 0.05, c: 0xffa050, len: 0.14 };
    this.burst(this.cx, this.cy - 14 * this.S, F.sparks + i * 14, F.heat, 520, 1500);
    this.burst(this.cx, this.cy - 8 * this.S, F.sparks / 2, F.heat, 420, 1200, 0.28);
    this.smoke(this.cx, this.cy - 10 * this.S, 3, 0x6a4a3a, 0.35);
  }

  private breakUp(): void {
    const S = this.S;
    const D = this.poseAt();
    this.compose();
    for (const poly of this.cells) {
      const xs = poly.map((p) => p.x);
      const ys = poly.map((p) => p.y);
      const x0 = Math.max(0, Math.floor(Math.min(...xs)) - 1);
      const y0 = Math.max(0, Math.floor(Math.min(...ys)) - 1);
      const x1 = Math.min(R, Math.ceil(Math.max(...xs)) + 1);
      const y1 = Math.min(R, Math.ceil(Math.max(...ys)) + 1);
      if (x1 <= x0 || y1 <= y0) continue;
      const k = canvas(x1 - x0, y1 - y0);
      const c = k.getContext('2d')!;
      c.beginPath();
      poly.forEach((p, i) => (i ? c.lineTo(p.x - x0, p.y - y0) : c.moveTo(p.x - x0, p.y - y0)));
      c.closePath();
      c.save();
      c.clip();
      c.drawImage(this.body, -x0, -y0);
      c.restore();
      // 부러진 면: 위쪽 모서리는 밝게, 아래는 어둡게
      c.globalCompositeOperation = 'source-atop';
      c.lineWidth = 3;
      c.strokeStyle = 'rgba(0,0,0,0.6)';
      c.stroke();
      c.translate(-0.8, -1.2);
      c.lineWidth = 1.2;
      c.strokeStyle = 'rgba(255,220,190,0.5)';
      c.stroke();
      // 아이템 칸의 자리 → 화면 자리
      const mx = (x0 + x1) / 2 - R / 2;
      const my = (y0 + y1) / 2 - R / 2;
      const cs = Math.cos(D.rot);
      const sn = Math.sin(D.rot);
      const u = D.d / R;
      const hx = D.x + (mx * cs - my * sn) * u;
      const hy = D.y + (mx * sn + my * cs) * u * D.sy;
      const a = Math.atan2(hy - (D.y + 14 * S), hx - D.x);
      const v = rnd(150, 400) * S;
      this.shards.push({ cv: k, ox: mx, oy: my, x: hx, y: hy, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5 - rnd(90, 280) * S, a: D.rot, va: rnd(-7, 7), tip: 0, vt: rnd(-9, 9), hx, hy, ha: D.rot, floor: this.cy + rnd(-30, 44) * S });
    }
  }

  private outcome(): void {
    const at = this.resultAt;
    const s = this.o.sound;
    const S = this.S;
    const { cx, cy } = this;
    const r = this.o.result;
    if (r === 'success') {
      this.once('win', at + 170, () => {
        s.enhanceSuccess();
        if (this.golden) s.rareDrop(true);
        this.flash = { t: 0, a: 0.75, c: mix(this.light, 0xffffff, 0.45), len: 0.4 };
        this.jolt = { t: 0, px: F.shake.success };
        this.spike = 1.4;
        this.burst(cx, cy - 20 * S, 60, this.light, 420, 1250);
        this.burst(cx, cy - 20 * S, 26, 0xffd0a0, 320, 900);
      });
      this.once('stamp', at + 500, () => {
        s.forgeBeat();
        this.jolt = { t: 0, px: F.shake.hit };
        this.burst(cx + 146 * S, cy - 112 * S, 14, this.light, 200, 560);
      });
      // +10: 황금 불똥이 잠깐 더 흩날림
      if (this.golden) for (let i = 0; i < 4; i++) this.once(`rain${i}`, at + 700 + i * 260, () => this.burst(cx + rnd(-50, 50) * S, cy - 60 * S, 16, this.light, 260, 800));
    } else if (r === 'drop' || r === 'fail') {
      this.once('lose', at + 60, () => (r === 'drop' ? s.enhanceDrop() : s.enhanceFail()));
      this.once('cool', at + 220, () => {
        this.smoke(cx, cy - 18 * S, this.o.low ? 5 : 11, 0x8a8c96, 0.5);
        this.jolt = { t: 0, px: 3 };
      });
    } else if (r === 'destroy' || r === 'protected') {
      this.once('break', at + 120, () => {
        if (r === 'destroy') s.enhanceDestroy();
        else s.forgeBreak();
        this.breakUp();
        this.flash = { t: 0, a: 0.55, c: mix(this.light, 0xffffff, 0.6), len: 0.22 };
        this.jolt = { t: 0, px: F.shake.destroy };
        this.spike = 1.2;
        this.burst(cx, cy - 16 * S, 40, this.light, 340, 1000);
        this.smoke(cx, cy - 8 * S, 6, 0x4a4048, 0.5);
      });
      if (r === 'protected') {
        this.freeze = this.t > at + 300 && this.t < at + 1300 ? 0.02 : 1;
        this.once('save', at + 330, () => {
          this.flash = { t: 0, a: 0.3, c: F.protect, len: 0.5 };
        });
        this.once('mend', at + 1300, () => {
          s.forgeMend();
          this.shards.length = 0;
          this.flash = { t: 0, a: 0.6, c: F.protect, len: 0.4 };
          this.jolt = { t: 0, px: F.shake.success };
          this.spike = 1.2;
          this.burst(cx, cy - 16 * S, 34, F.protect, 280, 800);
        });
      }
    } else {
      this.once('lose', at + 60, () => s.enhanceFail());
      this.once('cool', at + 200, () => this.smoke(cx, cy - 18 * S, 6, 0x8a8c96, 0.4));
      for (let i = 0; i < 5; i++) this.once(`drip${i}`, at + 760 + i * 80, () => this.burst(cx + rnd(-20, 20) * S, cy - 20 * S, 5, F.gold, 50, 150));
      this.once('mend', at + 1240, () => {
        s.forgeMend();
        this.flash = { t: 0, a: 0.5, c: F.gold, len: 0.4 };
        this.jolt = { t: 0, px: F.shake.success };
        this.spike = 1.2;
        this.burst(cx, cy - 16 * S, 36, F.gold, 280, 800);
      });
    }
  }

  /** 결과가 갈린 뒤 지난 시간 (ms, 전이면 음수) */
  private get since(): number {
    return this.t - this.resultAt;
  }

  // ───────── 아이템 한 장면 ─────────

  private heat(): number {
    const hits = this.tier.hits;
    let h = 0;
    for (let i = 0; i < hits.length; i++) h += out((this.t - hits[i]) / 160) / hits.length;
    if (this.skipped) h = 1;
    h *= lerp(1, 0.38, smooth((this.t - this.hushAt) / (this.tier.hush * 0.8)));
    const s = this.since;
    if (s > 0) h *= 1 - cut(s / (this.o.result === 'success' ? 170 : 420));
    return h;
  }

  /** 금이 퍼진 정도 0~1: 심장이 뛸 때마다 툭툭 번진다 */
  private crackK(): number {
    if (this.skipped) return 1;
    const q = (this.t - this.hushAt) / this.tier.hush;
    return 0.34 * out((q - 0.1) / 0.09) + 0.3 * out((q - 0.4) / 0.09) + 0.36 * out((q - 0.72) / 0.12);
  }

  private poseAt(): { x: number; y: number; d: number; sy: number; rot: number } {
    const S = this.S;
    let lay = 1;
    let up = 0;
    let size = 1;
    const last = this.tier.hits.reduce((a, h) => (this.t >= h ? h : a), -999);
    const hop = Math.sin(cut((this.t - last - 40) / 190) * Math.PI) * 7;
    const s = this.since;
    if (this.o.result === 'success' && s > 170) {
      const k = back((s - 170) / 380);
      lay = 1 - k;
      up = 34 * k;
      size = 1 + 0.12 * k;
    }
    const open = out(this.t / F.open);
    const hush = this.t > this.hushAt && s < 0 ? (this.t - this.hushAt) / this.tier.hush : 0;
    const tr = hush > 0.1 ? Math.sin(this.t * 0.13) * 1.1 * hush : 0;
    return { x: this.cx + tr * S, y: this.cy - (12 + up + hop + (1 - open) * 30) * S, d: 214 * S * size * lerp(0.8, 1, open), sy: lerp(1, 0.72, lay), rot: lerp(0, -0.1, lay) };
  }

  /** 지금 아이템의 겉모습을 body 에 그린다 */
  private compose(): void {
    const g = this.body.getContext('2d')!;
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, R, R);
    g.drawImage(this.item, 0, 0);
    const h = this.heat();
    const s = this.since;
    const r = this.o.result;
    g.globalAlpha = cut(h / 0.5);
    g.drawImage(this.hot[0], 0, 0);
    g.globalAlpha = cut((h - 0.45) / 0.5);
    g.drawImage(this.hot[1], 0, 0);
    // 숨 멎는 동안은 어둡게 가라앉음 (금만 빛나게)
    const hush = smooth((this.t - this.hushAt) / 300) * (s > 0 ? 1 - cut(s / 200) : 1);
    if (hush > 0) {
      g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = 0.5 * hush;
      g.fillStyle = '#0a0508';
      g.fillRect(0, 0, R, R);
      g.globalCompositeOperation = 'source-over';
    }
    if (s > 0 && (r === 'drop' || r === 'held' || r === 'fail')) {
      const stop = r === 'held' ? 1 - smooth((s - 900) / 340) : 1 - 0.65 * smooth((s - 700) / 700);
      g.globalAlpha = 0.95 * smooth(s / 300) * stop;
      g.drawImage(this.gray, 0, 0);
    }
    g.globalAlpha = 1;
    const seen = this.crackSeen();
    if (seen.k > 0 && seen.a > 0) {
      g.save();
      g.beginPath();
      g.arc(this.c0.x, this.c0.y, seen.k * R * 0.82, 0, 7);
      g.clip();
      g.globalAlpha = seen.a;
      g.drawImage(this.crackDark, 0, 0);
      for (const [c, a] of seen.light) {
        g.globalAlpha = cut(a);
        g.drawImage(this.cores.get(c)!, 0, 0);
      }
      g.restore();
    }
    if (r === 'success' && s > 0 && s < 700) {
      // 금 사이의 빛이 아이템 전체로 번짐
      const k = s / 170;
      const rad = Math.max(1, k * R * 0.85);
      const q = g.createRadialGradient(this.c0.x, this.c0.y, 0, this.c0.x, this.c0.y, rad);
      q.addColorStop(0, '#fff');
      q.addColorStop(0.7, rgb(mix(this.light, 0xffffff, 0.5)));
      q.addColorStop(1, rgb(this.light, k > 1 ? 1 : 0));
      g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = s < 170 ? 1 : 1 - smooth((s - 170) / 380);
      g.fillStyle = q;
      g.fillRect(0, 0, R, R);
      g.globalCompositeOperation = 'source-over';
    }
    g.globalAlpha = 1;
  }

  /** 금이 보이는 정도와 그 속의 빛 [색, 세기] */
  private crackSeen(): { k: number; a: number; light: [number, number][] } {
    const s = this.since;
    const r = this.o.result;
    const beat = 0.8 + 0.2 * Math.sin(this.t * 0.02);
    if (s <= 0) {
      const q = cut((this.t - this.hushAt) / this.tier.hush);
      return { k: this.crackK(), a: 1, light: [[this.light, (0.45 + 0.6 * q) * beat]] };
    }
    if (r === 'success') return { k: 1, a: 1 - cut((s - 100) / 90), light: [[this.light, 1]] };
    if (r === 'destroy' || (r === 'protected' && s < 1300)) return { k: 1, a: 1, light: [[this.light, r === 'destroy' ? 1 - smooth((s - 150) / 700) : 1 - 0.8 * smooth((s - 150) / 300)], [0xffe0c8, cut(s / 110)]] };
    if (r === 'protected') return { k: 1, a: 1 - smooth((s - 1600) / 600), light: [[F.protect, 1]] };
    // 꺼져 가는 불빛처럼 깜빡이다 꺼짐
    const die = (1 - cut(s / 300)) * (Math.sin(s * 0.09) > -0.2 ? 1 : 0.25);
    if (r === 'held') return { k: 1, a: 1 - smooth((s - 1650) / 450), light: [[this.light, die], [F.gold, 1.1 * smooth((s - 780) / 420)]] };
    return { k: 1, a: 1 - smooth((s - 350) / 500), light: [[this.light, die]] };
  }

  // ───────── 그리기 ─────────

  draw(): void {
    const { g, W, H, S, cx, cy, t } = this;
    const s = this.since;
    const r = this.o.result;
    const art = this.o.art;
    const open = smooth(t / F.open) * (1 - smooth((t - this.endAt) / F.close));
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, W, H);
    g.save();
    g.globalAlpha = open;
    g.fillStyle = `rgba(6,4,7,${this.tier.dark})`;
    g.fillRect(0, 0, W, H);

    const h = this.heat();
    const hush = smooth((t - this.hushAt) / 320) * (s > 0 ? 1 - smooth(s / 260) : 1);
    const flick = 0.92 + 0.08 * Math.sin(t * 0.021) * Math.sin(t * 0.013 + 2);
    const add = () => (g.globalCompositeOperation = 'lighter');
    const over = () => (g.globalCompositeOperation = 'source-over');
    const alpha = (a: number) => (g.globalAlpha = cut(a) * open);

    // 뒤쪽 화덕의 불빛
    add();
    for (const [x, y, rad, a] of [[0.1, 0.42, 0.42, 0.2], [0.93, 0.3, 0.3, 0.1]] as const) {
      const q = g.createRadialGradient(W * x, H * y, 0, W * x, H * y, W * rad);
      q.addColorStop(0, `rgba(190,70,20,${a * flick * (1 - hush * 0.92)})`);
      q.addColorStop(1, 'rgba(190,70,20,0)');
      g.fillStyle = q;
      g.fillRect(0, 0, W, H);
    }
    over();

    // 쿵 내려앉는 출렁임
    let jx = 0;
    let jy = 0;
    if (this.o.shake !== false && this.jolt.t < 0.5) {
      const k = Math.exp(-this.jolt.t * 9);
      jy = Math.sin(this.jolt.t * 9 * Math.PI * 2 + 0.6) * this.jolt.px * k * S;
      jx = Math.sin(this.jolt.t * 13 * Math.PI) * this.jolt.px * 0.35 * k * S;
    }
    g.translate(jx, jy);

    // 모루
    const u = 0.56 * S;
    const ax = cx - 566 * u;
    const ay = cy - 167 * u;
    const aw = art.anvil.width * u;
    const ah = art.anvil.height * u;
    alpha(lerp(1, 0.42, hush) * (r === 'destroy' ? 1 - 0.45 * smooth((s - 300) / 700) : 1));
    g.drawImage(art.anvil, ax, ay, aw, ah);
    add();
    const lit = (c: number, a: number) => {
      if (a <= 0.01) return;
      alpha(a);
      g.drawImage(this.anvilLit(c), ax, ay, aw, ah);
      if (a > 1) {
        alpha(a - 1);
        g.drawImage(this.anvilLit(c), ax, ay, aw, ah);
      }
    };
    const seen = this.crackSeen();
    lit(F.heat, h * 0.85 * flick + this.spike * 0.8 * (s < 0 ? 1 : 0));
    const glowOf = (c: number) => seen.light.reduce((q, [k, a]) => (k === c ? q + a : q), 0) * seen.a * seen.k;
    lit(this.light, glowOf(this.light) * 0.75 + (r === 'success' && s > 170 ? 0.35 + this.spike * 0.8 : 0) + (r === 'destroy' && s > 0 ? this.spike * 0.7 : 0));
    if (r === 'protected' && s > 300) lit(F.protect, s < 1300 ? 0.7 : this.spike * 0.9 + glowOf(F.protect) * 0.5);
    if (r === 'held' && s > 500) lit(F.gold, glowOf(F.gold) * 0.6 + this.spike * 0.8 + smooth((s - 480) / 200) * (1 - smooth((s - 1100) / 300)) * 0.4);
    over();

    const D = this.poseAt();
    const broken = (r === 'destroy' && s >= 120) || (r === 'protected' && s >= 120 && s < 1300);
    // 모루에 닿은 그림자
    alpha(0.55 * (1 - h) * (broken ? 0 : 1) * cut(1 - (cy - D.y - 12 * S) / (60 * S)));
    const sh = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    sh.addColorStop(0, 'rgba(0,0,0,0.9)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.save();
    g.translate(cx, cy + 2 * S);
    g.scale(D.d * 0.56, D.d * 0.3);
    g.fillStyle = sh;
    g.fillRect(-1, -1, 2, 2);
    g.restore();

    if (r === 'success' && s > 170) this.beams(D, s);

    const put = (img: HTMLCanvasElement, w: number, a: number, k = 1) => {
      if (a <= 0.01) return;
      alpha(a);
      g.save();
      g.translate(D.x, D.y);
      g.scale(1, D.sy);
      g.rotate(D.rot);
      const z = ((D.d * w) / R) * k;
      g.drawImage(img, -z / 2, -z / 2, z, z);
      g.restore();
    };
    if (!broken) {
      this.compose();
      add();
      put(this.halo(F.heat), G, h * 0.55 * flick);
      if (r === 'success' && s > 120) put(this.halo(this.light), G, (0.75 + 0.25 * Math.sin(t * 0.006)) * smooth((s - 120) / 120));
      if (r === 'protected' && s > 1300) put(this.halo(F.protect), G, 0.9 * (1 - smooth((s - 1500) / 700)));
      if (r === 'held' && s > 1240) put(this.halo(F.gold), G, 0.9 * (1 - smooth((s - 1450) / 700)));
      over();
      put(this.body, R, 1);
      // 금에서 새어 나오는 빛과 빛줄기
      if (seen.k > 0 && seen.a > 0) {
        add();
        for (const [c, a] of seen.light) {
          if (a <= 0.02) continue;
          const m = this.tmp.getContext('2d')!;
          m.globalCompositeOperation = 'source-over';
          m.clearRect(0, 0, G, G);
          m.drawImage(this.glows.get(c)!, 0, 0);
          const q = m.createRadialGradient(this.c0.x + PAD, this.c0.y + PAD, 0, this.c0.x + PAD, this.c0.y + PAD, Math.max(1, seen.k * R * 0.9));
          q.addColorStop(0.75, 'rgba(0,0,0,1)');
          q.addColorStop(1, 'rgba(0,0,0,0)');
          m.globalCompositeOperation = 'destination-in';
          m.fillStyle = q;
          m.fillRect(0, 0, G, G);
          put(this.tmp, G, a * seen.a);
          if (!this.o.low) for (let i = 1; i <= 7; i++) put(this.tmp, G, a * seen.a * 0.2 * (1 - i / 8), 1 + i * 0.075);
        }
        over();
      }
    } else this.drawShards(s, alpha, add, over);

    // 연기
    for (const p of this.puffs) {
      if (p.t < 0) continue;
      const k = p.t / p.life;
      alpha(p.a * Math.sin(Math.min(1, k * 3) * (Math.PI / 2)) * (1 - k));
      const z = p.r * (1 + k * 1.4) * 2;
      g.drawImage(this.puffTint(p.c), p.x - z / 2, p.y - z / 2, z, z);
    }
    if (r === 'protected') this.drawScroll(s, alpha, add, over);
    if (r === 'held') this.drawGold(s, alpha, add, over);

    // 불똥
    add();
    g.lineCap = 'round';
    for (const p of this.sparks) {
      const k = p.t / p.life;
      alpha(1 - k * k);
      g.strokeStyle = rgb(mix(p.c, 0xffffff, 0.65 * (1 - k)));
      g.lineWidth = p.w * (1 - k * 0.5);
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.lineTo(p.x - p.vx * 0.02 - 0.1, p.y - p.vy * 0.02);
      g.stroke();
    }
    over();
    if (s <= 0) this.drawNumber(s, alpha);
    this.drawHammer(alpha, add, over, h);

    if (this.flash.t < this.flash.len) {
      add();
      alpha(1);
      const q = g.createRadialGradient(cx, cy - 20 * S, 0, cx, cy - 20 * S, W * 0.6);
      const a = this.flash.a * (1 - this.flash.t / this.flash.len) ** 2;
      q.addColorStop(0, rgb(this.flash.c, a));
      q.addColorStop(0.35, rgb(this.flash.c, a * 0.45));
      q.addColorStop(1, rgb(this.flash.c, 0));
      g.fillStyle = q;
      g.fillRect(-20, -20, W + 40, H + 40);
      over();
    }
    if (s > 0) this.drawNumber(s, alpha);
    g.restore();
    if (s > 0) this.drawText(s, open);
  }

  private puffTints = new Map<number, HTMLCanvasElement>();
  private puffTint(c: number): HTMLCanvasElement {
    let k = this.puffTints.get(c);
    if (!k) {
      k = canvas(64);
      const q = k.getContext('2d')!;
      q.drawImage(this.puffCv, 0, 0);
      q.globalCompositeOperation = 'source-in';
      q.fillStyle = rgb(c);
      q.fillRect(0, 0, 64, 64);
      this.puffTints.set(c, k);
    }
    return k;
  }

  /** 성공: 아이템 뒤로 천천히 도는 옅은 빛살과 모루 위로 퍼지는 고리 */
  private beams(D: { x: number; y: number; d: number }, s: number): void {
    const { g, S } = this;
    g.globalCompositeOperation = 'lighter';
    const a = smooth((s - 170) / 160) * (0.2 + 0.3 * (1 - smooth((s - 300) / 900)));
    g.save();
    g.translate(D.x, D.y);
    g.rotate(s * 0.00022);
    const L = 210 * S;
    const q = g.createRadialGradient(0, 0, 20 * S, 0, 0, L);
    q.addColorStop(0, rgb(this.light, a));
    q.addColorStop(1, rgb(this.light, 0));
    g.fillStyle = q;
    for (let i = 0; i < 11; i++) {
      const w = 0.05 + 0.07 * Math.abs(Math.sin(i * 2.3));
      const b = (i / 11) * Math.PI * 2 + Math.sin(i * 5.1) * 0.2;
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, L, b - w, b + w);
      g.closePath();
      g.fill();
    }
    g.restore();
    const k = (s - 170) / 420;
    if (k < 1) {
      g.save();
      g.translate(this.cx, this.cy);
      g.scale(1, 0.5);
      g.strokeStyle = rgb(mix(this.light, 0xffffff, 0.4), (1 - k) ** 2);
      g.lineWidth = 9 * S * (1 - k) + 0.5;
      g.beginPath();
      g.arc(0, 0, lerp(40, 260, out(k)) * S, 0, 7);
      g.stroke();
      g.restore();
    }
    g.globalCompositeOperation = 'source-over';
  }

  private drawShards(s: number, alpha: (a: number) => number, add: () => void, over: () => void): void {
    const { g } = this;
    const D = this.poseAt();
    const u = D.d / R;
    const saved = this.o.result === 'protected';
    // 다시 붙기: 멈췄던 조각이 제자리로 빨려 든다
    const home = saved ? cut((s - 960) / 340) ** 3 : 0;
    for (const p of this.shards) {
      const x = lerp(p.x, p.hx, home);
      const y = lerp(p.y, p.hy, home);
      const a = lerp(p.a, p.ha, home);
      const tip = lerp(p.tip, 0, home);
      const w = p.cv.width * u;
      const hh = p.cv.height * u;
      g.save();
      g.translate(x, y);
      g.scale(1, D.sy * Math.max(0.16, Math.abs(Math.cos(tip))));
      g.rotate(a);
      alpha(saved ? 1 : 1 - smooth((s - 1300) / 600));
      g.drawImage(p.cv, -w / 2, -hh / 2, w, hh);
      // 조각에 남은 빛이 식어 간다
      if (!saved) {
        alpha(0.72 * smooth((s - 200) / 800) * (1 - smooth((s - 1300) / 600)));
        g.drawImage(this.shardLit(p, 0x0c090a), -w / 2, -hh / 2, w, hh);
      } else if (s > 330) {
        add();
        alpha(0.35 + 0.15 * Math.sin(s * 0.012 + p.ox));
        g.drawImage(this.shardLit(p, F.protect), -w / 2, -hh / 2, w, hh);
        over();
      }
      g.restore();
    }
  }

  private lits = new Map<Shard, HTMLCanvasElement>();
  private shardLit(p: Shard, c: number): HTMLCanvasElement {
    let k = this.lits.get(p);
    if (!k) {
      k = canvas(p.cv.width, p.cv.height);
      const q = k.getContext('2d')!;
      q.drawImage(p.cv, 0, 0);
      q.globalCompositeOperation = 'source-in';
      q.fillStyle = rgb(c);
      q.fillRect(0, 0, k.width, k.height);
      this.lits.set(p, k);
    }
    return k;
  }

  /** 보호 주문서: 조각 위에 떠올라 대신 타 버린다 */
  private burnt = canvas(192);
  private drawScroll(s: number, alpha: (a: number) => number, add: () => void, over: () => void): void {
    if (s < 330 || s > 1150) return;
    const { g, S, cx, cy } = this;
    const k = (s - 330) / 820;
    const come = out((s - 330) / 140);
    const x = cx;
    const y = cy - lerp(104, 122, come) * S - Math.sin(k * 3) * 4 * S;
    const z = 116 * S * lerp(1.5, 1, come);
    add();
    const q = g.createRadialGradient(x, y, 0, x, y, 130 * S);
    q.addColorStop(0, rgb(F.protect, 0.55 * come * (1 - smooth((k - 0.75) / 0.25))));
    q.addColorStop(0.45, rgb(F.protect, 0.16 * come * (1 - smooth((k - 0.75) / 0.25))));
    q.addColorStop(1, rgb(F.protect, 0));
    alpha(1);
    g.fillStyle = q;
    g.fillRect(x - 140 * S, y - 140 * S, 280 * S, 280 * S);
    over();
    // 아래에서 위로 타 올라감: 타는 가장자리는 들쭉날쭉
    const b = this.burnt.getContext('2d')!;
    const N = 192;
    const line = (i: number) => N * (1.12 - 1.35 * smooth((k - 0.2) / 0.72)) + Math.sin(i * 0.09 + 1) * 9 + Math.sin(i * 0.31 + s * 0.012) * 4;
    b.globalCompositeOperation = 'source-over';
    b.clearRect(0, 0, N, N);
    b.drawImage(this.o.art.scroll, 0, N * 0.03, N, N * 0.94);
    b.globalCompositeOperation = 'source-atop';
    for (const [off, c] of [[-20, 'rgba(20,10,8,0.75)'], [-9, 'rgba(120,190,255,1)'], [-3, 'rgba(240,250,255,1)']] as const) {
      b.fillStyle = c;
      b.beginPath();
      b.moveTo(0, N);
      for (let i = 0; i <= N; i += 6) b.lineTo(i, line(i) + off);
      b.lineTo(N, N);
      b.fill();
    }
    b.globalCompositeOperation = 'destination-out';
    b.beginPath();
    b.moveTo(0, N);
    for (let i = 0; i <= N; i += 6) b.lineTo(i, line(i));
    b.lineTo(N, N);
    b.fill();
    alpha(come);
    g.drawImage(this.burnt, x - z / 2, y - z / 2, z, z);
    if (k > 0.2 && k < 0.92 && Math.random() < 0.8) this.sparks.push({ x: x + rnd(-34, 34) * S, y: y + (line(96) / N - 0.5) * z, vx: rnd(-20, 20) * S, vy: rnd(-130, -50) * S, t: 0, life: 0.012, w: 1.4 * S, c: F.protect, floor: 9999 });
  }

  /** 황금 강화석: 녹아서 금 사이로 흘러든다 */
  private drawGold(s: number, alpha: (a: number) => number, add: () => void, over: () => void): void {
    if (s < 460 || s > 1240) return;
    const { g, S, cx, cy } = this;
    const come = out((s - 460) / 140);
    const melt = smooth((s - 640) / 520);
    const y = cy - lerp(104, 126, come) * S;
    add();
    const q = g.createRadialGradient(cx, y, 0, cx, y, 120 * S);
    q.addColorStop(0, rgb(F.gold, 0.6 * come * (1 - smooth((s - 1050) / 190))));
    q.addColorStop(0.45, rgb(F.gold, 0.17 * come * (1 - smooth((s - 1050) / 190))));
    q.addColorStop(1, rgb(F.gold, 0));
    alpha(1);
    g.fillStyle = q;
    g.fillRect(cx - 130 * S, y - 130 * S, 260 * S, 260 * S);
    over();
    const img = this.o.art.gold;
    const hh = 98 * S * lerp(1.5, 1, come);
    const ww = (hh * img.width) / img.height;
    alpha(come * (1 - smooth((melt - 0.8) / 0.2)));
    g.save();
    g.translate(cx, y + hh * 0.5);
    g.scale(1 - melt * 0.25, 1 - melt * 0.62);
    g.drawImage(img, -ww / 2, -hh, ww, hh);
    g.restore();
    // 쇳물 줄기
    add();
    for (let i = 0; i < 4; i++) {
      const a = 700 + i * 90;
      const k = (s - a) / 300;
      if (k <= 0 || k >= 1.4) continue;
      const x = cx + (i - 1.5) * 13 * S;
      const y0 = y + hh * 0.42;
      const y1 = cy - 16 * S;
      const top = lerp(y0, y1, cut(k - 0.4) ** 2);
      const low = lerp(y0, y1, cut(k * 1.3) ** 2);
      alpha(1);
      const w = (3.4 - Math.abs(i - 1.5) * 0.8) * S;
      for (const [m, c] of [[3.2, rgb(0xff8a10, 0.35)], [1, rgb(0xffe08a, 1)]] as const) {
        g.strokeStyle = c;
        g.lineWidth = w * m;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(x, top);
        g.lineTo(x, Math.max(top + 1, low));
        g.stroke();
      }
    }
    over();
  }

  private drawHammer(alpha: (a: number) => number, add: () => void, over: () => void, heat: number): void {
    if (this.skipped) return;
    const { g, S, cx, cy, t } = this;
    const hits = this.tier.hits;
    const last = hits[hits.length - 1];
    if (t > last + 520 || t < 40) return;
    // 각도: 0 = 닿음, 클수록 높이 듦. 천천히 들고 → 무겁게 내려치고 → 살짝 튄다
    const angle = (q: number): number => {
      const i = hits.findIndex((h) => q < h);
      const next = i < 0 ? null : hits[i];
      const prev = i < 0 ? last : i > 0 ? hits[i - 1] : null;
      const lift = 0.82 + 0.1 * (i < 0 ? hits.length : i);
      if (next !== null && q > next - 95) return lift * (1 - ((q - next + 95) / 95) ** 2.2);
      if (prev !== null && q < prev + 45) return 0;
      const from = prev === null ? hits[0] - 390 : prev + 45;
      const to = next === null ? last + 480 : next - 95;
      return (prev === null ? 1.25 - 0.43 * smooth((q - from) / (to - from)) : lerp(0, next === null ? 1.3 : lift, smooth((q - from) / (to - from)) * 0.9 + out((q - from) / 130) * 0.1));
    };
    const away = t > last + 60 ? smooth((t - last - 60) / 420) : 1 - smooth(t / 260);
    const u = 0.5 * S;
    const put = (q: number, a: number) => {
      const w = angle(q);
      g.save();
      g.translate(cx + (318 + away * 190) * S, cy - (72 + w * 26 + away * 20) * S);
      g.rotate(w);
      const img = this.o.art.hammer;
      alpha(a);
      g.drawImage(img, -766 * u, -184 * u, img.width * u, img.height * u);
      const near = cut(1 - w * 1.4) * (0.35 + heat * 0.8) + this.spike * 0.7 * cut(1 - w * 2);
      if (near > 0.02) {
        add();
        alpha(a * near);
        g.drawImage(this.hammerLit, -766 * u, -184 * u, img.width * u, img.height * u);
        over();
      }
      g.restore();
    };
    const fast = Math.abs(angle(t) - angle(t - 16)) > 0.09;
    if (fast) for (let i = 9; i >= 1; i--) put(t - i * 2.4, 0.11);
    put(t, fast ? 0.75 : 1);
  }

  private digits(text: string, x: number, y: number, size: number, c: string, glow: string | null, blur: number): void {
    const { g } = this;
    g.save();
    g.translate(x, y);
    g.font = `700 ${size}px serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = size * 0.12;
    g.strokeStyle = 'rgba(0,0,0,0.85)';
    g.strokeText(text, 0, 0);
    if (glow) {
      g.shadowColor = glow;
      g.shadowBlur = blur;
    }
    g.fillStyle = c;
    g.fillText(text, 0, 0);
    if (glow) g.fillText(text, 0, 0);
    g.restore();
  }

  private drawNumber(s: number, alpha: (a: number) => number): void {
    const { g, S, cx, cy, t } = this;
    const r = this.o.result;
    const x = cx + 142 * S;
    const y = cy - 118 * S; // 모루 위 어두운 곳, 망치 자루보다 위
    const from = `+${this.o.from}`;
    const to = `+${this.o.to}`;
    const show = smooth((t - 80) / 200);
    const hush = smooth((t - this.hushAt) / 300) * (s > 0 ? 1 - smooth(s / 200) : 1);
    const plain = (a: number, dx = 0, dy = 0, rot = 0) => {
      alpha(a);
      g.save();
      g.translate(x + dx * S, y + dy * S);
      g.rotate(rot);
      this.digits(from, 0, 0, 38 * S, '#e8e2d6', null, 0);
      g.restore();
    };
    if (s <= 0) return plain(show * (1 - hush * 0.75));
    if (r === 'success') {
      if (s < 170) plain(1 - s / 170);
      if (s > 390) {
        const k = cut((s - 390) / 110);
        alpha(k);
        const c = rgb(mix(this.light, 0xffffff, 0.72));
        this.digits(to, x + (this.golden ? 22 : 6) * S, y + 8 * S, 66 * S * lerp(2.7, 1, k ** 2.4), c, rgb(this.light), (10 + 8 * Math.max(0, 1 - (s - 500) / 500)) * S);
      }
      return;
    }
    if (r === 'destroy') {
      if (s > 120) plain(1 - smooth((s - 120) / 500), 0, ((s - 120) / 100) ** 2 * 1.6, (s - 120) * 0.0006);
      else plain(1);
      return;
    }
    if (r === 'protected') {
      if (s > 1300) {
        const k = cut((s - 1300) / 120);
        alpha(1);
        this.digits(from, x, y, 40 * S * lerp(1.7, 1, out(k)), '#e6f2ff', rgb(F.protect), 14 * S * (1 - smooth((s - 1700) / 600)) + 2);
      } else plain(s < 120 ? 1 : 0.35);
      return;
    }
    if (r === 'held') {
      // 떨어지려다 붙잡힌다
      if (s > 1240) {
        const k = cut((s - 1240) / 120);
        alpha(1);
        this.digits(from, x, y, 40 * S * lerp(1.7, 1, out(k)), '#fff0c0', rgb(F.gold), 14 * S * (1 - smooth((s - 1640) / 600)) + 2);
      } else {
        const k = smooth((s - 220) / 260);
        plain(lerp(1, 0.6, k), 3 * k, 20 * k + (s > 480 ? Math.sin(s * 0.05) * 0.8 : 0), 0.32 * k);
      }
      return;
    }
    if (r === 'fail') return plain(1);
    const q = Math.max(0, s - 260) / 1000;
    // 숫자가 모루로 떨어져 한 번 튀고 사라짐
    const land = 0.42;
    if (q < 0.85) plain(1 - smooth((q - 0.55) / 0.3), q * 34, q < land ? 114 * (q / land) ** 2 : 114 - 16 * Math.sin(cut((q - land) / 0.2) * Math.PI), Math.min(q, land + 0.1) * 2.6);
    if (s > 760) {
      const k = out((s - 760) / 220);
      alpha(k);
      this.digits(to, x, y + (1 - k) * -10 * S, 38 * S, '#a8968c', null, 0);
    }
  }

  private drawText(s: number, open: number): void {
    const { g, W, H, S } = this;
    const at = { success: 620, fail: 300, drop: 860, destroy: 700, protected: 1420, held: 1360 }[this.o.result];
    const k = smooth((s - at) / 220);
    if (k <= 0) return;
    g.globalAlpha = k * open;
    g.font = `700 ${Math.max(15, 20 * S)}px serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const y = H - 30 * S;
    const w = g.measureText(this.o.text).width / 2 + 60 * S;
    const q = g.createLinearGradient(W / 2 - w, 0, W / 2 + w, 0);
    q.addColorStop(0, 'rgba(0,0,0,0)');
    q.addColorStop(0.25, 'rgba(0,0,0,0.75)');
    q.addColorStop(0.75, 'rgba(0,0,0,0.75)');
    q.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = q;
    g.fillRect(W / 2 - w, y - 17 * S, w * 2, 34 * S);
    g.fillStyle = this.o.textColor;
    g.fillText(this.o.text, W / 2, y);
    g.globalAlpha = 1;
  }
}
