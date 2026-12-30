// 강령술사 소환수: 해골 전사·해골 마법사·뼈 골렘.
// 가장 가까운 적에게 다가가 싸우고, 적이 없으면 나를 따라다닌다. 몹은 가까운 소환수를 대신 노린다 (WorldScene).

import Phaser from 'phaser';
import { ALLY_LOOK, MINIONS, MINION_FADE, MINION_FORMATION, MINION_LEASH, MINION_LIE, MINION_RISE, MINION_SEEK, MINION_SPACING, type MinionKind } from '../data/minions';
import { MOB_ANIM, MOB_SHEETS, mobSheetKey } from '../data/mobArt';
import { moveWithCollision, type Grid } from '../core/collision';
import { normalize, type Vec2 } from '../core/vec';
import { depthOf, isoX, isoY } from '../render/iso';
import { LAYER } from '../render/layers';
import type { Monster } from './Monster';
import type { HitSpec } from './PlayerAttacks';

export interface Minion {
  kind: MinionKind;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  /** 피해 범위 (스킬 수치 + 캐릭터 레벨) */
  dmgMin: number;
  dmgMax: number;
  slowPct: number;
  /** 몹이 이 거리 안이면 이 소환수를 노린다 */
  aggro: number;
  atkCd: number;
  img: Phaser.GameObjects.Image;
  /** 그림 속 키 (px) — 체력 막대 자리 */
  tall: number;
  hurtT: number;
  /** 흐른 시간 (숨쉬기·일어서기) */
  t: number;
  /** 걷기 그림이 어디까지 돌았는지 (0~1) */
  stride: number;
  /** 때리려고 팔을 드는 중인지, 든 뒤 흐른 시간 */
  aim: boolean;
  swingT: number;
  /** 때린 뒤 흐른 시간 */
  hitT: number;
}

export interface MinionHooks {
  /** 소환수의 공격이 몹에 맞음 (피해·처치는 내 것으로 계산) */
  hit(m: Monster, spec: HitSpec, from: Vec2): void;
  /** 원거리 소환수가 탄을 쏜다 (맞으면 spec 피해) */
  bolt(fromX: number, fromY: number, toX: number, toY: number, spec: HitSpec): void;
  /** 소환수가 쓰러짐 */
  died(mi: Minion): void;
}

export class MinionManager {
  readonly list: Minion[] = [];
  private gfx: Phaser.GameObjects.Graphics;
  /** 내 편 발밑 원 */
  private rings: Phaser.GameObjects.Graphics;

  constructor(private scene: Phaser.Scene) {
    this.gfx = scene.add.graphics().setDepth(1e6);
    this.rings = scene.add.graphics().setDepth(LAYER.shadow + 1);
  }

  /** 그림을 못 불러왔으면 (끊긴 인터넷) 이 사냥터의 다른 몹 그림으로 */
  private tex(kind: MinionKind): string {
    const has = (t: string) => this.scene.textures.exists(mobSheetKey(t));
    const art = MINIONS[kind].art;
    return mobSheetKey(has(art) ? art : Object.keys(MOB_SHEETS).find(has) ?? art);
  }

  count(kind: MinionKind): number {
    return this.list.filter((m) => m.alive && m.kind === kind).length;
  }

  spawn(kind: MinionKind, x: number, y: number, stats: { hp: number; dmgMin: number; dmgMax: number; slowPct?: number; aggro?: number }): Minion {
    const d = MINIONS[kind];
    const key = this.tex(kind);
    const img = this.scene.add.image(0, 0, key, 'idle_0').setScale(d.scale).setAlpha(0);
    const meta = (this.scene.textures.get(key).customData as { meta?: { foot: number; tall: number } }).meta ?? { foot: 0, tall: img.height };
    img.setOrigin(0.5, 1 - meta.foot / img.height);
    const mi: Minion = {
      kind, x, y, radius: d.radius, hp: stats.hp, maxHp: stats.hp, alive: true,
      dmgMin: stats.dmgMin, dmgMax: stats.dmgMax, slowPct: stats.slowPct ?? 0, aggro: stats.aggro ?? d.aggro,
      atkCd: 0.3, img, tall: meta.tall, hurtT: 0, t: 0, stride: Math.random(), aim: false, swingT: 0, hitT: 9,
    };
    this.list.push(mi);
    return mi;
  }

  /** 가장 오래된 것 하나를 없앤다 (최대 수를 넘을 때) */
  removeOldest(kind: MinionKind): void {
    const i = this.list.findIndex((m) => m.alive && m.kind === kind);
    if (i >= 0) this.kill(this.list[i], false);
  }

  /** 모두 돌려보낸다 (합체) */
  dismissAll(): void {
    for (const mi of this.list) if (mi.alive) this.kill(mi, false);
  }

  damage(mi: Minion, amount: number): void {
    if (!mi.alive) return;
    mi.hp -= amount * (1 - MINIONS[mi.kind].armor);
    mi.hurtT = 0.12;
    if (mi.hp <= 0) this.kill(mi, true);
  }

  private kill(mi: Minion, byDamage: boolean): void {
    mi.alive = false;
    const img = mi.img;
    const fade = (delay: number, duration: number) => this.scene.tweens.add({ targets: img, alpha: 0, delay, duration, onComplete: () => img.destroy() });
    if (!byDamage) {
      fade(0, 260);
      return;
    }
    // 와르르 무너져 잠깐 누워 있다가 사라진다
    const A = MOB_ANIM;
    this.scene.tweens.addCounter({
      from: 0, to: A.fallN, duration: A.fall * 1000,
      onUpdate: (tw) => img.active && img.setFrame(`death_${Math.min(A.fallN - 1, Math.floor(tw.getValue() ?? 0))}`),
      onComplete: () => img.active && img.setDepth(LAYER.corpse).setTint(A.corpseTint),
    });
    fade((A.fall + MINION_LIE) * 1000, MINION_FADE * 1000);
    this.hooks?.died(mi);
  }

  /** 지금 상태에 맞는 장면 (걸음은 실제로 움직인 거리만큼 나아가서 미끄러지지 않는다) */
  private frame(mi: Minion, moved: number, dt: number): string {
    const A = MOB_ANIM;
    const d = MINIONS[mi.kind];
    if (mi.t < MINION_RISE) return `death_${Math.max(0, A.fallN - 1 - Math.floor((mi.t / MINION_RISE) * A.fallN))}`;
    if (mi.aim) {
      const k = mi.swingT / d.swing;
      return `a1_${k > A.swingAt ? 2 : k > A.swingAt * 0.4 ? 1 : 0}`;
    }
    if (mi.hitT < A.hitHold) return 'a1_3';
    if (mi.hitT < A.hitTotal) return 'a1_4';
    if (!moved) return 'idle_0';
    mi.stride = (mi.stride + Math.min(moved / d.cycle, (A.maxFps / A.walk) * dt)) % 1;
    return `walk_${Math.floor(mi.stride * A.walk) % A.walk}`;
  }

  private hooks: MinionHooks | null = null;

  update(dt: number, grid: Grid, player: Vec2, monsters: readonly Monster[], hooks: MinionHooks, rng: () => number): void {
    this.hooks = hooks;
    const g = this.gfx;
    g.clear();
    const A = ALLY_LOOK;
    const ground = this.rings.clear().fillStyle(A.ring, A.fill).lineStyle(A.width, A.ring, A.line);
    // 따라올 자리: 살아 있는 순서대로 내 주변 원 위에 (여러 줄)
    const alive = this.list.filter((m) => m.alive);
    const F = MINION_FORMATION;
    const slotOf = new Map<Minion, Vec2>();
    alive.forEach((mi, k) => {
      const ring = Math.floor(k / F.perRing);
      const inRing = Math.min(F.perRing, alive.length - ring * F.perRing);
      const a = ((k % F.perRing) / inRing) * Math.PI * 2 + ring * 0.5 + 0.3;
      const r = F.radius + ring * F.ringGap;
      slotOf.set(mi, { x: player.x + Math.cos(a) * r, y: player.y + Math.sin(a) * r });
    });
    for (let i = this.list.length - 1; i >= 0; i--) {
      const mi = this.list[i];
      if (!mi.alive) {
        this.list.splice(i, 1);
        continue;
      }
      const d = MINIONS[mi.kind];
      mi.atkCd -= dt;
      mi.hurtT -= dt;
      mi.hitT += dt;
      mi.t += dt;
      const rising = mi.t < MINION_RISE;
      // 나에게서 너무 멀어지면 곁으로
      const toP = Math.hypot(player.x - mi.x, player.y - mi.y);
      if (toP > MINION_LEASH) {
        mi.x = player.x + (rng() - 0.5) * 2;
        mi.y = player.y + (rng() - 0.5) * 2;
      }
      // 싸울 적: 나와 가까운 곳의 가장 가까운 적
      let target: Monster | null = null;
      let best = MINION_SEEK;
      for (const m of monsters) {
        if (!m.alive || m.asleep) continue;
        if (Math.hypot(m.x - player.x, m.y - player.y) > MINION_SEEK + 2) continue;
        const dd = Math.hypot(m.x - mi.x, m.y - mi.y);
        if (dd < best) {
          best = dd;
          target = m;
        }
      }
      let moveDir: Vec2 | null = null;
      let face: Vec2 | null = null;
      if (rising) {
        // 뼈가 모여 일어서는 중
      } else if (target) {
        const reach = d.range + target.radius + mi.radius;
        if (best > reach * 0.9) moveDir = normalize(target.x - mi.x, target.y - mi.y);
        // 다가가는 끝에 팔을 미리 들어서, 때리는 순간이 공격 간격에 딱 맞게 (움직임이 생겨도 때리는 빠르기는 그대로)
        const near = best <= reach + d.moveSpeed * d.swing * 0.5;
        if (!near || mi.atkCd > d.swing) mi.aim = false;
        else if (mi.aim) mi.swingT += dt;
        else {
          mi.aim = true;
          mi.swingT = mi.atkCd > 0 ? d.swing - mi.atkCd : 0;
        }
        if (mi.aim) face = { x: target.x - mi.x, y: target.y - mi.y };
        if (mi.aim && best <= reach && mi.atkCd <= 0 && mi.swingT >= d.swing) {
          mi.atkCd = d.interval * (0.9 + rng() * 0.2) + Math.max(-d.swing / 2, mi.atkCd);
          mi.aim = false;
          mi.hitT = 0;
          const spec: HitSpec = mi.kind === 'skeletonMage'
            ? { magMin: mi.dmgMin, magMax: mi.dmgMax, element: 'cold', slowPct: mi.slowPct, slowDur: 1.5 }
            : { magMin: mi.dmgMin, magMax: mi.dmgMax, element: 'physical', knock: mi.kind === 'boneGolem' ? 'heavy' : 'basic' };
          if (mi.kind === 'skeletonMage') hooks.bolt(mi.x, mi.y, target.x, target.y, spec);
          else hooks.hit(target, spec, { x: mi.x, y: mi.y });
        }
      } else {
        mi.aim = false;
        const slot = slotOf.get(mi);
        if (slot && Math.hypot(slot.x - mi.x, slot.y - mi.y) > 0.4) moveDir = normalize(slot.x - mi.x, slot.y - mi.y);
      }
      const x0 = mi.x;
      const y0 = mi.y;
      if (moveDir) moveWithCollision(grid, mi, moveDir.x * d.moveSpeed * dt, moveDir.y * d.moveSpeed * dt, mi.radius);
      const moved = Math.hypot(mi.x - x0, mi.y - y0);
      // 서로 밀어내기 (겹쳐 보이지 않게)
      for (const o of alive) {
        if (o === mi) continue;
        const dx = mi.x - o.x;
        const dy = mi.y - o.y;
        const dd = Math.hypot(dx, dy);
        const want = (mi.radius + o.radius) * MINION_SPACING;
        if (dd < want && dd > 1e-4) {
          const push = Math.min(want - dd, 3 * dt) * 0.5;
          moveWithCollision(grid, mi, (dx / dd) * push, (dy / dd) * push, mi.radius);
        } else if (dd <= 1e-4) {
          moveWithCollision(grid, mi, (rng() - 0.5) * 0.1, (rng() - 0.5) * 0.1, mi.radius);
        }
      }
      // 그리기
      const sx = isoX(mi.x, mi.y);
      const sy = isoY(mi.x, mi.y);
      const f = this.frame(mi, moved, dt);
      const breath = f === 'idle_0' ? 1 + Math.sin(mi.t * MOB_ANIM.breath.speed) * MOB_ANIM.breath.amp : 1;
      mi.img.setFrame(f).setAlpha(Math.min(1, mi.t / 0.12)).setScale(d.scale, d.scale * breath).setPosition(sx, sy).setDepth(depthOf(mi.x, mi.y));
      const look = face ?? moveDir;
      if (look) mi.img.setFlipX(look.x - look.y < 0);
      if (mi.hurtT > 0) mi.img.setTint(0xff9090);
      else mi.img.setTint(A.tint);
      const rw = d.radius * 2 * A.px;
      ground.fillEllipse(sx, sy, rw, rw / 2).strokeEllipse(sx, sy, rw, rw / 2);
      // 체력 막대 (다쳤을 때만)
      if (mi.hp < mi.maxHp) {
        const w = 26;
        const top = sy - mi.tall * d.scale - 8;
        g.fillStyle(0x000000, 0.6).fillRect(sx - w / 2, top, w, 3);
        g.fillStyle(0x60e090, 0.9).fillRect(sx - w / 2, top, (w * Math.max(0, mi.hp)) / mi.maxHp, 3);
      }
    }
  }

  clear(): void {
    for (const mi of this.list) mi.img.destroy();
    this.list.length = 0;
    this.gfx.clear();
    this.rings.clear();
  }
}
