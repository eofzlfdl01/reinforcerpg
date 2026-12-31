// 펫: 머리 위를 맴돌다가 장비가 떨어지면 내려가 움켜쥐고 돌아와 건네준다.
// 자리는 모두 화면 픽셀: (x, y) = 발밑 땅, h = 땅에서 몸 가운데까지 높이.

import Phaser from 'phaser';
import { PET_MOVE as M, PETS, type PetId } from '../data/pets';
import type { Item } from '../core/items';
import { isoX, isoY } from '../render/iso';
import { LAYER } from '../render/layers';
import { TEX } from '../render/textures';
import type { GroundEntry, GroundItems, PickupHandlers } from './GroundItems';

type Mode = 'follow' | 'down' | 'grab' | 'back';

const ease = (k: number) => k * k * (3 - 2 * k);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = Phaser.Math.Clamp;

export class Pet {
  private img: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private x = 0;
  private y = 0;
  private h = M.height;
  private vx = 0;
  private vy = 0;
  private vh = 0;
  private placed = false;
  private mode: Mode = 'follow';
  private t = 0;
  private dur = 1;
  private from = { x: 0, y: 0, h: 0 };
  private load: GroundEntry[] = [];
  /** 움켜쥔 뒤 흐른 시간 */
  private heldT = 0;
  private tossed: { e: GroundEntry; t: number; x: number; y: number }[] = [];
  private clock = 0;
  private beat = 0;
  /** 내려갈 때: 하던 날갯짓을 마치고 날개를 접기 시작한 뒤 흐른 시간 (-1 = 아직) */
  private tuck = -1;
  /** 캐릭터의 어느 쪽에 머무나 (-1 = 화면 왼쪽) */
  private side = -1;
  private look = 1;
  private lastHero = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene, readonly id: PetId) {
    const p = PETS[id];
    this.shadow = scene.add.image(0, 0, TEX.shadow).setDepth(LAYER.shadow);
    this.img = scene.add.image(0, 0, p.file, 'fly_0').setScale(0.5);
  }

  destroy(ground: GroundItems): void {
    this.putBack(ground);
    this.img.destroy();
    this.shadow.destroy();
  }

  /** 물고 있던 것을 원래 자리에 도로 내려놓는다 (쓰러졌을 때, 펫을 바꿀 때) */
  putBack(ground: GroundItems): void {
    for (const e of [...this.load, ...this.tossed.map((q) => q.e)]) if (ground.has(e)) ground.letGo(e, e.x, e.y);
    this.load = [];
    this.tossed = [];
    this.mode = 'follow';
  }

  /** 물고 있던 것을 바로 건넨다 (다른 곳으로 떠날 때) */
  handAll(ground: GroundItems, h: PickupHandlers): void {
    for (const e of [...this.load.filter((x) => x.held), ...this.tossed.map((q) => q.e)]) if (ground.has(e)) ground.pickUp(e, h);
    this.putBack(ground);
  }

  /** hero = 월드 자리. want = 물어 올 장비인가 (carry = 이번에 이미 고른 수) */
  update(dt: number, hero: { x: number; y: number; alive: boolean }, ground: GroundItems, h: PickupHandlers, want: (item: Item, carry: number) => boolean): void {
    const hx = isoX(hero.x, hero.y);
    const hy = isoY(hero.x, hero.y);
    if (!this.placed) {
      this.placed = true;
      this.x = hx + this.side * M.side;
      this.y = hy;
      this.lastHero = { x: hx, y: hy };
    }
    this.clock += dt;
    const walk = (hx - this.lastHero.x) / Math.max(dt, 1e-3);
    this.lastHero = { x: hx, y: hy };
    if (Math.abs(walk) > 40) this.side = walk > 0 ? -1 : 1;
    const px = this.x;
    const py = this.y;
    const ph = this.h;

    const aim = this.load[0];
    this.load = this.load.filter((e) => ground.has(e));
    // 가던 것을 직접 주웠으면 지금 자리에서 다음 것으로
    if (this.mode === 'down' && this.load.length && this.load[0] !== aim) this.go('down', this.downTime(this.load[0]));
    if (this.mode === 'follow') this.follow(dt, hx, hy);
    else this.trip(dt, hx, hy, ground);
    ground.notice(hero.x, hero.y, M.range);
    if (this.mode === 'follow' && hero.alive) this.seek(hero, ground, want);

    if (this.mode !== 'follow') {
      this.vx = (this.x - px) / Math.max(dt, 1e-3);
      this.vy = (this.y - py) / Math.max(dt, 1e-3);
      this.vh = (this.h - ph) / Math.max(dt, 1e-3);
    }
    this.draw(dt, hx, walk);
    this.giveAll(dt, hx, hy, hero, ground, h);
  }

  /** 등 뒤 머리 위에서 용수철처럼 따라온다 */
  private follow(dt: number, hx: number, hy: number): void {
    const tx = hx + this.side * M.side;
    const th = M.height + Math.sin(this.clock * 1.9) * M.bob;
    const n = Math.max(1, Math.ceil(dt / 0.017));
    const s = dt / n;
    for (let i = 0; i < n; i++) {
      this.vx += ((tx - this.x) * M.pull - this.vx * M.drag) * s;
      this.vy += ((hy - this.y) * M.pull - this.vy * M.drag) * s;
      this.vh += ((th - this.h) * M.pull - this.vh * M.drag) * s;
      this.x += this.vx * s;
      this.y += this.vy * s;
      this.h += this.vh * s;
    }
  }

  private seek(hero: { x: number; y: number }, ground: GroundItems, want: (item: Item, carry: number) => boolean): void {
    const all = ground.fetchable(hero.x, hero.y, M.far, M.wait, (i) => want(i, 0));
    if (!all.length) return;
    const far = (e: GroundEntry) => Math.hypot(isoX(e.x, e.y) - this.x, isoY(e.x, e.y) - this.y);
    const first = all.reduce((a, b) => (far(b) < far(a) ? b : a));
    this.load = [first];
    for (const e of all) {
      if (this.load.length >= M.hands) break;
      if (e !== first && Math.hypot(e.x - first.x, e.y - first.y) <= M.near && e.drop.kind === 'item' && want(e.drop.item, this.load.length)) this.load.push(e);
    }
    this.go('down', this.downTime(first));
  }

  private downTime(e: GroundEntry): number {
    return clamp(Math.hypot(isoX(e.x, e.y) - this.x, isoY(e.x, e.y) - this.y) / M.downSpeed, M.downMin, M.downMax);
  }

  private go(mode: Mode, dur: number): void {
    this.mode = mode;
    this.t = 0;
    this.dur = dur;
    this.from = { x: this.x, y: this.y, h: this.h };
  }

  private trip(dt: number, hx: number, hy: number, ground: GroundItems): void {
    this.t += dt;
    const k = Math.min(1, this.t / this.dur);
    const f = this.from;
    const e = this.load[0];
    if (!e) {
      this.mode = 'follow'; // 가는 사이에 직접 주웠다
      return;
    }
    if (this.mode === 'down') {
      const gx = isoX(e.x, e.y);
      const gy = isoY(e.x, e.y);
      const a = Math.max(0, (k - 0.16) / 0.84);
      const m = k ** 1.35;
      this.x = lerp(f.x, gx - Math.sign(gx - f.x || 1) * 7, m);
      this.y = lerp(f.y, gy + 1, m);
      this.h = lerp(f.h, PETS[this.id].low, a ** 1.7) + (k < 0.4 ? Math.sin((k / 0.4) * Math.PI) * 9 : 0);
      if (k > 0.7) for (const x of this.load) x.label?.setVisible(false); // 이름표가 내려앉는 모습을 가리지 않게
      if (k >= 1) this.go('grab', M.grab);
    } else if (this.mode === 'grab') {
      // 앞으로 쓸려 가며 움켜쥔다
      const way = Math.sign(this.look);
      this.x = f.x + way * 20 * (1 - (1 - k) ** 2);
      this.h = PETS[this.id].low - Math.sin(k * Math.PI) * 3 + k * k * 9;
      if (k > 0.35) for (const x of this.load) if (!x.held) ground.hold(x);
      if (k >= 1) this.go('back', clamp(Math.hypot(hx - this.x, hy - this.y) / M.backSpeed, M.backMin, M.backMax));
    } else {
      const m = ease(k);
      const tx = hx + (f.x < hx ? -1 : 1) * 16;
      this.x = lerp(f.x, tx, m);
      this.y = lerp(f.y, hy + 1, m);
      this.h = lerp(f.h, M.give, 1 - (1 - k) ** 1.8) + Math.sin(k * Math.PI) * 10;
      if (k >= 1) {
        for (const x of this.load) this.tossed.push({ e: x, t: 0, x: x.img.x, y: x.img.y });
        this.load = [];
        this.mode = 'follow';
      }
    }
  }

  private draw(dt: number, hx: number, walk: number): void {
    const L = PETS[this.id];
    const F = L.frames;
    const k = Math.min(1, this.t / this.dur);
    let frame: string;
    if (this.mode === 'down') {
      if (this.tuck < 0) {
        this.beat += (dt * M.finish) / L.beat;
        if (this.beat >= 1) this.tuck = 0;
      } else this.tuck += dt;
      frame = this.tuck < 0 ? `fly_${Math.floor(this.beat * F.fly) % F.fly}` : `dive_${Math.min(F.dive - 1, Math.floor((this.tuck / M.tuck) * F.dive))}`;
    }
    else if (this.mode === 'grab') frame = `grab_${Math.min(F.grab - 1, Math.floor(k * F.grab))}`;
    else {
      const load = this.mode === 'back';
      // 빨리 따라갈수록 조금 더 바삐
      const hurry = load ? 1 : 1 + clamp(Math.hypot(this.vx, this.vy) / 600, 0, 0.35);
      this.beat = (this.beat + (dt * hurry) / (load ? L.beatLoad : L.beat)) % 1;
      const n = load ? F.carry : F.fly;
      frame = `${load ? 'carry' : 'fly'}_${Math.floor(this.beat * n) % n}`;
    }
    if (this.mode === 'grab') {
      this.beat = 0; // 움켜쥔 뒤에는 날개를 든 자세부터
      this.tuck = -1;
    }
    // 바라보는 쪽: 움직이는 쪽, 가만히 있으면 캐릭터 쪽
    const dir = this.mode !== 'follow' ? this.vx : Math.abs(walk) > 40 ? walk : hx - this.x;
    if (Math.abs(dir) > 14) this.look = dir > 0 ? 1 : -1;
    const lean = clamp(this.vx / 1500, -0.14, 0.14);
    const sy = this.y - this.h;
    const depth = this.y + (this.mode === 'follow' ? 6 : 12);
    this.img.setFrame(frame).setPosition(this.x, sy).setFlipX(this.look < 0).setRotation(lean).setDepth(depth);
    const up = clamp(this.h / M.height, 0, 1.2);
    this.shadow.setPosition(this.x, this.y).setScale(lerp(0.95, 0.62, up), lerp(0.9, 0.6, up)).setAlpha(lerp(0.85, 0.45, up));
    // 발에 매달리거나 입에 문 물건
    this.heldT = this.load[0]?.held ? this.heldT + dt : 0;
    this.load.forEach((e, i) => {
      if (!e.held) return;
      const a = ease(Math.min(1, this.heldT / (i ? M.pullIn : M.clutch))); // 옆에 있던 것은 조금 늦게 끌려온다
      const gx = this.x + L.hold.x * this.look + (i ? (i === 1 ? -9 : 9) : 0) + Math.sin(this.clock * 7 + i) * 1.2 - this.vx * 0.012;
      const gy = sy + L.hold.y + (i ? 3 : 0);
      e.img.setPosition(lerp(isoX(e.x, e.y), gx, a), lerp(isoY(e.x, e.y), gy, a)).setDepth(depth + (L.front ? 1 : -1) - i * 0.01);
      e.img.setAngle((((e.id * 47) % 50) - 25) * 0.4 + Math.sin(this.clock * 6 + i * 2) * 5 - clamp(this.vx / 30, -9, 9));
    });
  }

  /** 건넨 물건이 캐릭터 몸으로 빨려 들어가고 가방에 들어간다 */
  private giveAll(dt: number, hx: number, hy: number, hero: { x: number; y: number }, ground: GroundItems, h: PickupHandlers): void {
    for (let i = this.tossed.length - 1; i >= 0; i--) {
      const q = this.tossed[i];
      q.t += dt / M.toss;
      if (!ground.has(q.e)) {
        this.tossed.splice(i, 1);
        continue;
      }
      const k = Math.min(1, q.t);
      q.e.img.setPosition(lerp(q.x, hx, k), lerp(q.y, hy - 34, k * k)).setScale(q.e.scale * (1 - 0.55 * k)).setDepth(hy + 5);
      if (k < 1) continue;
      this.tossed.splice(i, 1);
      ground.pickUp(q.e, h);
      if (ground.has(q.e)) ground.letGo(q.e, hero.x, hero.y); // 가방이 가득 차서 못 넣었다 → 발밑에
    }
  }
}
