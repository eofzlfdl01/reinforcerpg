// 망자의 검령 (강령술사 각성기): 소환수가 모두 합쳐진 하나. 가까운 적을 찾아다니며 두 칼로 휩쓸고, 몇 번에 한 번 혼불을 던져 터뜨린다.
// 쓰러지지 않고, 가까운 몹은 나 대신 이쪽을 노린다. 숫자는 data/awakenings.ts SPIRIT.

import Phaser from 'phaser';
import { SPIRIT } from '../data/awakenings';
import { ALLY_LOOK, MINION_LEASH, MINION_SEEK } from '../data/minions';
import { MOB_ANIM, mobSheetKey } from '../data/mobArt';
import { moveWithCollision, type Grid } from '../core/collision';
import { normalize, type Vec2 } from '../core/vec';
import { depthOf, isoX, isoY } from '../render/iso';
import { LAYER } from '../render/layers';
import type { Monster } from './Monster';

export interface SpiritHooks {
  /** 두 칼이 둘레를 휩쓰는 순간. face = 화면에서 보는 쪽 */
  sweep(x: number, y: number, face: number, at: Vec2): void;
  /** 혼불을 던지는 순간 */
  burst(fromX: number, fromY: number, x: number, y: number): void;
}

export class Spirit {
  alive = true;
  readonly radius = SPIRIT.radius;
  readonly aggro = SPIRIT.aggro;
  private img: Phaser.GameObjects.Image;
  private ring: Phaser.GameObjects.Graphics;
  private stride = 0;
  private t = 0;
  private act: { kind: 'a1' | 'a2'; t: number; done: boolean; at: Vec2 } | null = null;
  private count = 0;
  private face = 1;

  static ready(scene: Phaser.Scene): boolean {
    return scene.textures.exists(mobSheetKey(SPIRIT.art));
  }

  /** speed = 때리는 빠르기 (1 = 보통) */
  constructor(private scene: Phaser.Scene, public x: number, public y: number) {
    const key = mobSheetKey(SPIRIT.art);
    this.img = scene.add.image(0, 0, key, 'idle_0').setAlpha(0);
    const meta = (scene.textures.get(key).customData as { meta?: { foot: number } }).meta ?? { foot: 0 };
    this.img.setOrigin(0.5, 1 - meta.foot / this.img.height);
    this.ring = scene.add.graphics().setDepth(LAYER.shadow + 1);
  }

  update(dt: number, grid: Grid, player: Vec2, monsters: readonly Monster[], hooks: SpiritHooks): void {
    if (!this.alive) return;
    this.t += dt;
    const S = SPIRIT;
    if (Math.hypot(player.x - this.x, player.y - this.y) > MINION_LEASH) {
      this.x = player.x + 1;
      this.y = player.y;
    }
    let target: Monster | null = null;
    let best = MINION_SEEK + 1;
    for (const m of monsters) {
      if (!m.alive || m.asleep || m.gone || Math.hypot(m.x - player.x, m.y - player.y) > MINION_SEEK + 3) continue;
      const d = Math.hypot(m.x - this.x, m.y - this.y) - m.radius;
      if (d < best) {
        best = d;
        target = m;
      }
    }
    let dir: Vec2 | null = null;
    let moved = 0;
    if (this.act) {
      const a = this.act;
      const D = a.kind === 'a1' ? S.sweep : S.burst;
      a.t += dt;
      if (!a.done && a.t >= D.sec * D.at) {
        a.done = true;
        if (a.kind === 'a1') hooks.sweep(this.x, this.y, this.face, a.at);
        else hooks.burst(this.x, this.y, a.at.x, a.at.y);
      }
      if (a.t >= D.sec) this.act = null;
    }
    if (!this.act && target && this.t > 0.25) {
      const burst = this.count % (S.burst.every + 1) === S.burst.every;
      const D = burst ? S.burst : S.sweep;
      if (best <= D.reach) {
        this.act = { kind: burst ? 'a2' : 'a1', t: 0, done: false, at: { x: target.x, y: target.y } };
        this.count++;
        this.look(target.x - this.x, target.y - this.y);
      } else dir = normalize(target.x - this.x, target.y - this.y);
    } else if (!this.act && !target) {
      const dx = player.x - this.x;
      const dy = player.y - this.y;
      if (Math.hypot(dx, dy) > 1.9) dir = normalize(dx, dy);
    }
    if (dir) {
      const x0 = this.x;
      const y0 = this.y;
      moveWithCollision(grid, this, dir.x * S.moveSpeed * dt, dir.y * S.moveSpeed * dt, this.radius);
      moved = Math.hypot(this.x - x0, this.y - y0);
      this.look(dir.x, dir.y);
    }
    // 장면
    let f: string;
    if (this.act) f = `${this.act.kind}_${Math.min(9, Math.floor((this.act.t / (this.act.kind === 'a1' ? S.sweep : S.burst).sec) * 10))}`;
    else if (moved > 0) {
      this.stride = (this.stride + Math.min(moved / S.cycle, (MOB_ANIM.maxFps / 8) * dt)) % 1;
      f = `walk_${Math.floor(this.stride * 8) % 8}`;
    } else f = `idle_${Math.floor((this.t / S.idleSec) * 8) % 8}`;
    const sx = isoX(this.x, this.y);
    const sy = isoY(this.x, this.y);
    // 소용돌이 속에서 솟아오른다
    const k = Math.min(1, this.t / 0.3);
    const up = 1 - (1 - k) * (1 - k);
    this.img.setFrame(f).setPosition(sx, sy).setDepth(depthOf(this.x, this.y)).setAlpha(k).setScale(S.scale * (0.7 + 0.3 * up), S.scale * up).setFlipX(this.face < 0);
    const w = this.radius * 2 * ALLY_LOOK.px;
    this.ring.clear().fillStyle(ALLY_LOOK.ring, ALLY_LOOK.fill).lineStyle(ALLY_LOOK.width, ALLY_LOOK.ring, ALLY_LOOK.line).fillEllipse(sx, sy, w, w / 2).strokeEllipse(sx, sy, w, w / 2);
  }

  private look(dx: number, dy: number): void {
    if (Math.abs(dx - dy) > 0.05) this.face = dx - dy < 0 ? -1 : 1;
  }

  /** 흩어져 사라짐 */
  end(): void {
    if (!this.alive) return;
    this.alive = false;
    this.ring.destroy();
    const img = this.img;
    this.scene.tweens.add({ targets: img, alpha: 0, scaleY: img.scaleY * 0.6, duration: 240, onComplete: () => img.destroy() });
  }

  destroy(): void {
    this.alive = false;
    this.ring.destroy();
    this.img.destroy();
  }
}
