// 몬스터: 상태(배회/추격/공격 준비/귀환/사망)와 그림.
// [ONLINE] 파티 플레이에서는 몹 상태를 서버가 관리하고, 클라이언트는 받은 위치를 그리기만 한다.

import Phaser from 'phaser';
import { FEEL } from '../data/feel';
import { MONSTER_SCALING, type MonsterData } from '../data/monsters';
import { moveWithCollision, type Grid } from '../core/collision';
import type { FlowField } from '../core/flowfield';
import { randRange, type Rng } from '../core/rng';
import type { Targetable } from '../core/targeting';
import { dist, normalize, type Vec2 } from '../core/vec';
import { depthOf, isoX, isoY, worldDirToScreen } from '../render/iso';
import { LAYER } from '../render/layers';
import { TEX } from '../render/textures';

type MonsterState = 'idle' | 'chase' | 'windup' | 'recover' | 'return' | 'flee' | 'dead';

export interface MonsterWorld {
  grid: Grid;
  flow: FlowField;
  rng: Rng;
  player: Vec2 & { radius: number; alive: boolean };
  /** 몬스터 공격이 플레이어에게 닿았을 때 */
  onMonsterAttack(m: Monster): void;
  /** 같은 무리 깨우기 */
  alertPack(m: Monster): void;
}

export class Monster implements Targetable {
  data!: MonsterData;
  x = 0;
  y = 0;
  radius = 0.3;
  alive = false;
  /** 풀에서 사용 중인지 (시체 상태 포함) */
  inUse = false;
  hp = 1;
  maxHp = 1;
  level = 1;
  pointIndex = -1;
  homeX = 0;
  homeY = 0;
  defense = 0;
  damageMin = 1;
  damageMax = 1;
  expValue = 1;

  private state: MonsterState = 'idle';
  private stateT = 0;
  private wander: Vec2 | null = null;
  private attackCd = 0;
  private kbx = 0;
  private kby = 0;
  private flashT = 0;
  private stunT = 0;
  private animT = Math.random() * 10;
  private corpseT = 0;
  private facingLeft = false;

  private body: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private hpBg: Phaser.GameObjects.Rectangle;
  private hpFill: Phaser.GameObjects.Rectangle;

  constructor(scene: Phaser.Scene) {
    this.shadow = scene.add.image(0, 0, TEX.shadow).setDepth(LAYER.shadow).setVisible(false);
    this.body = scene.add.image(0, 0, TEX.ghoul).setVisible(false);
    this.hpBg = scene.add.rectangle(0, 0, 40, 5, 0x000000, 0.8).setVisible(false);
    this.hpFill = scene.add.rectangle(0, 0, 38, 3, 0xb01818, 1).setOrigin(0, 0.5).setVisible(false);
  }

  spawn(data: MonsterData, x: number, y: number, pointIndex: number, level: number): void {
    this.data = data;
    const L = Math.max(0, level - 1);
    this.level = level;
    this.defense = Math.round(data.defense * (1 + MONSTER_SCALING.defense * L));
    this.damageMin = data.damage.min * (1 + MONSTER_SCALING.damage * L);
    this.damageMax = data.damage.max * (1 + MONSTER_SCALING.damage * L);
    this.expValue = Math.round(data.exp * (1 + MONSTER_SCALING.exp * L));
    this.x = this.homeX = x;
    this.y = this.homeY = y;
    this.radius = data.radius;
    this.hp = this.maxHp = Math.round(data.hp * (1 + MONSTER_SCALING.hp * L));
    this.pointIndex = pointIndex;
    this.alive = true;
    this.inUse = true;
    this.state = 'idle';
    this.stateT = Math.random() * 2;
    this.wander = null;
    this.attackCd = 0;
    this.kbx = this.kby = 0;
    this.flashT = 0;
    this.stunT = 0;
    const key = data.id === 'wolf' ? TEX.wolf : TEX.ghoul;
    this.body
      .setTexture(key)
      .setOrigin(0.5, 0.95)
      .setVisible(true)
      .setAlpha(0)
      .setRotation(0)
      .clearTint();
    this.shadow.setVisible(true).setScale(data.id === 'wolf' ? 1.1 : 1, 1);
    this.hpBg.setVisible(false);
    this.hpFill.setVisible(false);
  }


  /** 피해를 받음. 죽으면 true */
  takeHit(amount: number, kbDir: Vec2, kbSpeed: number, stun: number): boolean {
    if (!this.alive) return false;
    this.hp -= amount;
    this.flashT = FEEL.flashTime;
    const k = kbSpeed * (1 - this.data.knockbackResist);
    this.kbx += kbDir.x * k;
    this.kby += kbDir.y * k;
    this.stunT = Math.max(this.stunT, stun);
    if (this.state === 'windup') {
      // 맞으면 공격 준비가 끊김
      this.state = 'recover';
      this.stateT = 0.25;
    }
    if (this.state === 'idle' || this.state === 'return') this.state = 'chase';
    if (this.hp <= 0) {
      this.die();
      return true;
    }
    return false;
  }

  /** 공포: 플레이어에게서 달아난다 */
  fear(duration: number): void {
    if (!this.alive) return;
    this.state = 'flee';
    this.stateT = duration;
  }

  alert(): void {
    if (this.alive && (this.state === 'idle' || this.state === 'return')) this.state = 'chase';
  }

  private die(): void {
    this.alive = false;
    this.state = 'dead';
    this.corpseT = FEEL.corpseLife;
    this.hp = 0;
    this.hpBg.setVisible(false);
    this.hpFill.setVisible(false);
    // 시체: 쓰러진 모양으로 어둡게
    this.body
      .setTint(0x5a3030)
      .setRotation(this.facingLeft ? -1.35 : 1.35)
      .setDepth(LAYER.corpse)
      .setOrigin(0.5, 0.6);
    this.shadow.setVisible(false);
  }

  update(dt: number, w: MonsterWorld): void {
    if (!this.inUse) return;
    this.animT += dt;

    if (this.state === 'dead') {
      this.corpseT -= dt;
      if (this.corpseT < 1) this.body.setAlpha(Math.max(0, this.corpseT));
      if (this.corpseT <= 0) this.release();
      return;
    }

    if (this.body.alpha < 1) this.body.setAlpha(Math.min(1, this.body.alpha + dt * 2));
    this.flashT -= dt;
    this.attackCd -= dt;
    this.stateT -= dt;

    // 넉백 이동
    if (Math.abs(this.kbx) + Math.abs(this.kby) > 0.01) {
      moveWithCollision(w.grid, this, this.kbx * dt, this.kby * dt, this.radius);
      const f = Math.max(0, 1 - FEEL.knockbackFriction * dt);
      this.kbx *= f;
      this.kby *= f;
    }

    let moveX = 0;
    let moveY = 0;
    let speed = this.data.moveSpeed;
    const p = w.player;
    const dPlayer = dist(this, p);
    const reach = this.data.attackRange + p.radius + this.radius;

    if (this.stunT > 0) {
      this.stunT -= dt;
    } else {
      switch (this.state) {
        case 'idle': {
          if (p.alive && dPlayer < this.data.aggroRange) {
            this.state = 'chase';
            w.alertPack(this);
            break;
          }
          // 집 근처 배회
          if (this.stateT <= 0) {
            this.stateT = randRange(w.rng, 2, 5);
            this.wander =
              w.rng.next() < 0.6
                ? { x: this.homeX + randRange(w.rng, -3, 3), y: this.homeY + randRange(w.rng, -3, 3) }
                : null;
          }
          if (this.wander && dist(this, this.wander) > 0.3) {
            const d = normalize(this.wander.x - this.x, this.wander.y - this.y);
            moveX = d.x;
            moveY = d.y;
            speed *= this.data.wanderSpeedMul;
          }
          break;
        }
        case 'chase': {
          if (!p.alive || dist(this, { x: this.homeX, y: this.homeY }) > this.data.leashRange) {
            this.state = 'return';
            break;
          }
          if (dPlayer <= reach) {
            if (this.attackCd <= 0) {
              this.state = 'windup';
              this.stateT = this.data.attackWindup;
            }
            break;
          }
          const step = w.flow.distanceAt(this.x, this.y) > 1 ? w.flow.nextStep(this.x, this.y) : null;
          const tgt = step ?? p;
          const d = normalize(tgt.x - this.x, tgt.y - this.y);
          moveX = d.x;
          moveY = d.y;
          break;
        }
        case 'windup': {
          if (this.stateT <= 0) {
            if (p.alive && dPlayer <= reach + 0.35) w.onMonsterAttack(this);
            this.attackCd = this.data.attackInterval;
            this.state = 'recover';
            this.stateT = 0.2;
          }
          break;
        }
        case 'flee': {
          if (this.stateT <= 0) {
            this.state = 'chase';
            break;
          }
          const d = normalize(this.x - p.x, this.y - p.y);
          moveX = d.x;
          moveY = d.y;
          speed *= 0.9;
          break;
        }
        case 'recover': {
          if (this.stateT <= 0) this.state = 'chase';
          break;
        }
        case 'return': {
          const home = { x: this.homeX, y: this.homeY };
          if (dist(this, home) < 1) {
            this.state = 'idle';
            this.hp = this.maxHp;
            break;
          }
          const d = normalize(home.x - this.x, home.y - this.y);
          moveX = d.x;
          moveY = d.y;
          this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.2 * dt);
          break;
        }
      }
    }

    if (moveX !== 0 || moveY !== 0) {
      moveWithCollision(w.grid, this, moveX * speed * dt, moveY * speed * dt, this.radius);
      const sd = worldDirToScreen(moveX, moveY);
      if (Math.abs(sd.x) > 0.1) this.facingLeft = sd.x < 0;
    } else if (this.state === 'windup' || this.state === 'chase') {
      const sd = worldDirToScreen(p.x - this.x, p.y - this.y);
      if (Math.abs(sd.x) > 0.1) this.facingLeft = sd.x < 0;
    }

    this.render(moveX !== 0 || moveY !== 0);
  }

  /** 겹친 몹끼리 밀어내기 */
  separate(other: Monster): void {
    const dx = other.x - this.x;
    const dy = other.y - this.y;
    const min = this.radius + other.radius;
    const d2 = dx * dx + dy * dy;
    if (d2 >= min * min || d2 < 1e-8) return;
    const d = Math.sqrt(d2);
    const push = (min - d) * 0.5;
    const nx = dx / d;
    const ny = dy / d;
    this.x -= nx * push;
    this.y -= ny * push;
    other.x += nx * push;
    other.y += ny * push;
  }

  private render(moving: boolean): void {
    const sx = isoX(this.x, this.y);
    const sy = isoY(this.x, this.y);
    this.shadow.setPosition(sx, sy);
    let bob = 0;
    let scaleY = 1;
    let lean = 0;
    if (this.state === 'windup') {
      const t = 1 - Math.max(0, this.stateT) / this.data.attackWindup;
      lean = (this.facingLeft ? 1 : -1) * 0.25 * t; // 뒤로 젖힘
      scaleY = 1 + 0.08 * t;
    } else if (this.state === 'recover') {
      lean = (this.facingLeft ? -1 : 1) * 0.2;
    } else if (moving) {
      const f = this.data.id === 'wolf' ? 16 : 9;
      bob = Math.abs(Math.sin(this.animT * f)) * 3;
      scaleY = 1 + Math.sin(this.animT * f * 2) * 0.03;
    } else {
      scaleY = 1 + Math.sin(this.animT * 2.5) * 0.02;
    }
    const flip = this.data.id === 'wolf' ? this.facingLeft : !this.facingLeft;
    this.body
      .setPosition(sx, sy - bob)
      .setDepth(depthOf(this.x, this.y))
      .setFlipX(flip)
      .setRotation(lean)
      .setScale(1, scaleY);
    if (this.flashT > 0) this.body.setTintFill(0xffffff);
    else this.body.clearTint();

    if (this.hp < this.maxHp) {
      const top = sy - this.body.height - 8;
      const ratio = Math.max(0, this.hp / this.maxHp);
      this.hpBg.setPosition(sx, top).setDepth(this.body.depth + 1).setVisible(true);
      this.hpFill
        .setPosition(sx - 19, top)
        .setSize(38 * ratio, 3)
        .setDepth(this.body.depth + 2)
        .setVisible(true);
    } else {
      this.hpBg.setVisible(false);
      this.hpFill.setVisible(false);
    }
  }

  release(): void {
    this.inUse = false;
    this.alive = false;
    this.body.setVisible(false);
    this.shadow.setVisible(false);
    this.hpBg.setVisible(false);
    this.hpFill.setVisible(false);
  }

  screenPos(): { sx: number; sy: number } {
    return { sx: isoX(this.x, this.y), sy: isoY(this.x, this.y) };
  }

  bodyHeight(): number {
    return this.body.height;
  }
}
