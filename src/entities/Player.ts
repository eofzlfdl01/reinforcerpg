// 플레이어(광전사): 이동, 소프트 타겟팅, 기본공격·내려찍기·회전베기, 그림.
// [ONLINE] 다른 플레이어는 이 클래스를 재사용하되 입력 대신 서버에서 받은 위치·행동으로 움직이게 한다.

import Phaser from 'phaser';
import { PLAYER_BASE, STAT_EFFECTS } from '../data/player';
import { SKILLS, type ChannelSkillData, type MeleeSkillData, type SkillId } from '../data/skills';
import { moveWithCollision, type Grid } from '../core/collision';
import { pickSoftTarget, type Targetable } from '../core/targeting';
import { normalize, type Vec2 } from '../core/vec';
import type { InputState } from '../input/inputState';
import { depthOf, isoX, isoY, screenDirToWorld, worldDirToScreen } from '../render/iso';
import { LAYER } from '../render/layers';
import { TEX } from '../render/textures';

export interface PlayerWorld {
  grid: Grid;
  targets: readonly Targetable[];
  /** 근접 스킬이 휘둘러지는 순간 */
  onMeleeStrike(skill: MeleeSkillData, facing: Vec2, focus: Targetable | null): void;
  /** 회전베기 한 번 타격 */
  onWhirlTick(skill: ChannelSkillData): void;
  /** 걸어가서 줍기가 도착했을 때 */
  onArriveAt(tag: unknown): void;
  /** 이번 프레임 스킬 슬롯 구성 */
  slots: (SkillId | null)[];
}

type PlayerState = 'normal' | 'attack' | 'channel' | 'dead';

interface Action {
  skill: MeleeSkillData;
  t: number;
  duration: number;
  windup: number;
  struck: boolean;
  focus: Targetable | null;
}

export class Player {
  x = 0;
  y = 0;
  radius = PLAYER_BASE.radius;
  level = PLAYER_BASE.level;
  hp: number;
  maxHp: number;
  alive = true;
  /** 바라보는 방향 (월드) */
  facing: Vec2 = { x: 1, y: 0 };

  private state: PlayerState = 'normal';
  private action: Action | null = null;
  private approach: { skill: MeleeSkillData; target: Targetable } | null = null;
  private walkTo: { x: number; y: number; tag: unknown } | null = null;
  private whirlT = 0;
  private whirlTickT = 0;
  private animT = 0;
  private hurtT = 0;
  private respawnT = 0;
  private moving = false;

  private body: Phaser.GameObjects.Image;
  private weapon: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, start: Vec2, private respawnPoint: Vec2) {
    this.x = start.x;
    this.y = start.y;
    this.maxHp = this.hp = PLAYER_BASE.baseHp + PLAYER_BASE.stats.vit * STAT_EFFECTS.vitHp;
    this.shadow = scene.add.image(0, 0, TEX.shadow).setDepth(LAYER.shadow);
    this.body = scene.add.image(0, 0, TEX.player).setOrigin(0.5, 0.95);
    this.weapon = scene.add.image(0, 0, TEX.axe).setOrigin(0.5, 0.92);
  }

  get defense(): number {
    return PLAYER_BASE.defense + PLAYER_BASE.stats.dex * STAT_EFFECTS.dexDefense;
  }

  get isChanneling(): boolean {
    return this.state === 'channel';
  }

  /** 아이템 라벨을 눌렀을 때: 그 위치까지 걸어간다 */
  setWalkTo(x: number, y: number, tag: unknown): void {
    if (!this.alive) return;
    this.walkTo = { x, y, tag };
    this.approach = null;
  }

  takeDamage(amount: number): boolean {
    if (!this.alive) return false;
    this.hp -= amount;
    this.hurtT = PLAYER_BASE.hurtFlash;
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      this.state = 'dead';
      this.action = null;
      this.approach = null;
      this.walkTo = null;
      this.respawnT = PLAYER_BASE.respawnDelay;
      this.body.setTint(0x502020).setRotation(1.4).setOrigin(0.5, 0.6);
      this.weapon.setVisible(false);
      return true;
    }
    return false;
  }

  update(dt: number, input: InputState, w: PlayerWorld): void {
    this.animT += dt;
    this.hurtT -= dt;

    if (this.state === 'dead') {
      this.respawnT -= dt;
      if (this.respawnT <= 0) this.respawn();
      this.render();
      return;
    }

    this.hp = Math.min(this.maxHp, this.hp + PLAYER_BASE.hpRegenPerSec * dt);

    // 조이스틱 → 월드 방향
    let mv: Vec2 = { x: 0, y: 0 };
    if (input.moveStrength > 0.05) {
      const wd = screenDirToWorld(input.moveX, input.moveY);
      const n = normalize(wd.x, wd.y);
      mv = { x: n.x * input.moveStrength, y: n.y * input.moveStrength };
      this.walkTo = null; // 직접 움직이면 자동 걷기 취소
    }

    // 회전베기 (채널링): 누르고 있는 동안 지속
    const whirlSlot = w.slots.indexOf('whirlwind');
    const whirlHeld = whirlSlot >= 0 && input.skillHeld[whirlSlot];
    if (whirlHeld && this.state !== 'attack') {
      this.state = 'channel';
      this.approach = null;
      this.walkTo = null;
    } else if (!whirlHeld && this.state === 'channel') {
      this.state = 'normal';
      this.whirlTickT = 0;
    }

    this.moving = false;
    if (this.state === 'channel') {
      const sk = SKILLS.whirlwind as ChannelSkillData;
      this.whirlT += dt;
      this.whirlTickT -= dt;
      if (this.whirlTickT <= 0) {
        this.whirlTickT += sk.tickInterval;
        w.onWhirlTick(sk);
      }
      if (mv.x !== 0 || mv.y !== 0) {
        this.move(w.grid, mv, PLAYER_BASE.moveSpeed * sk.moveSpeedMul, dt);
        this.facing = normalize(mv.x, mv.y);
      }
      this.render();
      return;
    }

    if (this.state === 'attack' && this.action) {
      const a = this.action;
      a.t += dt;
      if (!a.struck && a.t >= a.windup) {
        a.struck = true;
        w.onMeleeStrike(a.skill, this.facing, a.focus);
      }
      if (a.t >= a.duration) {
        this.action = null;
        this.state = 'normal';
      } else {
        this.render();
        return;
      }
    }

    // 새 공격 요청 (스킬이 기본공격보다 우선)
    let want: MeleeSkillData | null = null;
    for (let i = 0; i < w.slots.length; i++) {
      const id = w.slots[i];
      if (!id) continue;
      const sk = SKILLS[id];
      if (sk.kind === 'melee' && (input.skillHeld[i] || input.skillPressed[i])) {
        want = sk;
        break;
      }
    }
    if (!want && (input.attackHeld || input.attackPressed)) want = SKILLS.basicAttack as MeleeSkillData;

    if (want) {
      this.walkTo = null;
      const preferDir = mv.x !== 0 || mv.y !== 0 ? mv : null;
      const ti = pickSoftTarget(this, w.targets, want.acquireRange, preferDir);
      const target = ti >= 0 ? w.targets[ti] : null;
      if (target) {
        const d = Math.hypot(target.x - this.x, target.y - this.y) - target.radius - this.radius;
        if (d > want.reach * 0.85) {
          // 사거리 밖: 적에게 달려간다
          this.approach = { skill: want, target };
        } else {
          this.startAction(want, target);
        }
      } else {
        if (mv.x !== 0 || mv.y !== 0) this.facing = normalize(mv.x, mv.y);
        this.startAction(want, null);
      }
    }

    if (this.state === 'normal') {
      if (this.approach) {
        const t = this.approach.target;
        if (!t.alive || mv.x !== 0 || mv.y !== 0 || !want) {
          this.approach = null;
        } else {
          const d = Math.hypot(t.x - this.x, t.y - this.y) - t.radius - this.radius;
          if (d <= this.approach.skill.reach * 0.85) {
            const sk = this.approach.skill;
            this.approach = null;
            this.startAction(sk, t);
          } else {
            const dir = normalize(t.x - this.x, t.y - this.y);
            this.facing = dir;
            this.move(w.grid, dir, PLAYER_BASE.moveSpeed, dt);
          }
        }
      } else if (this.walkTo) {
        const dx = this.walkTo.x - this.x;
        const dy = this.walkTo.y - this.y;
        if (Math.hypot(dx, dy) < 0.5) {
          const tag = this.walkTo.tag;
          this.walkTo = null;
          w.onArriveAt(tag);
        } else {
          const dir = normalize(dx, dy);
          this.facing = dir;
          this.move(w.grid, dir, PLAYER_BASE.moveSpeed, dt);
        }
      } else if (mv.x !== 0 || mv.y !== 0) {
        this.facing = normalize(mv.x, mv.y);
        this.move(w.grid, mv, PLAYER_BASE.moveSpeed, dt);
      }
    }
    this.render();
  }

  private move(grid: Grid, dir: Vec2, speed: number, dt: number) {
    moveWithCollision(grid, this, dir.x * speed * dt, dir.y * speed * dt, this.radius);
    this.moving = true;
  }

  private startAction(skill: MeleeSkillData, focus: Targetable | null) {
    if (focus) this.facing = normalize(focus.x - this.x, focus.y - this.y);
    let duration = skill.duration;
    let windup = skill.windup;
    if (skill.id === 'basicAttack') {
      // 공격 속도에 맞춰 동작 길이 조정
      const cycle = 1 / PLAYER_BASE.attacksPerSec;
      windup = windup * (cycle / duration);
      duration = cycle;
    }
    this.action = { skill, t: 0, duration, windup, struck: false, focus };
    this.state = 'attack';
  }

  private respawn() {
    this.x = this.respawnPoint.x;
    this.y = this.respawnPoint.y;
    this.hp = this.maxHp;
    this.alive = true;
    this.state = 'normal';
    this.body.clearTint().setRotation(0).setOrigin(0.5, 0.95);
    this.weapon.setVisible(true);
  }

  screenPos(): { sx: number; sy: number } {
    return { sx: isoX(this.x, this.y), sy: isoY(this.x, this.y) };
  }

  private render() {
    const sx = isoX(this.x, this.y);
    const sy = isoY(this.x, this.y);
    const depth = depthOf(this.x, this.y);
    this.shadow.setPosition(sx, sy);
    if (this.state === 'dead') {
      this.body.setPosition(sx, sy).setDepth(LAYER.corpse + 1);
      return;
    }
    const fs = worldDirToScreen(this.facing.x, this.facing.y);
    const left = fs.x < 0;
    const side = left ? -1 : 1;
    const backFacing = fs.y < -0.1; // 화면 위쪽을 볼 때는 무기가 몸 뒤

    let bob = 0;
    let scaleX = 1;
    let scaleY = 1;
    let bodyRot = 0;
    let weaponRot = side * 0.5;
    let handX = side * 15;
    let handY = -34;

    if (this.state === 'channel') {
      // 회전베기: 몸을 빠르게 좌우로 뒤집고, 도끼가 몸 주위를 돈다
      const ang = this.whirlT * (SKILLS.whirlwind as ChannelSkillData).spinsPerSec * Math.PI * 2;
      const c = Math.cos(ang);
      scaleX = Math.max(0.25, Math.abs(c));
      this.body.setFlipX(c < 0);
      handX = Math.cos(ang) * 22;
      handY = -30 + Math.sin(ang) * 6;
      weaponRot = ang + Math.PI / 2;
      this.weapon.setPosition(sx + handX, sy + handY).setRotation(weaponRot);
      this.weapon.setDepth(depth + (Math.sin(ang) > 0 ? 1 : -1));
      this.body.setPosition(sx, sy).setDepth(depth).setScale(scaleX, 1).setRotation(0);
      this.applyHurtTint();
      return;
    }

    if (this.state === 'attack' && this.action) {
      const a = this.action;
      const heavy = a.skill.id === 'smash';
      if (a.t < a.windup) {
        const t = a.t / a.windup;
        // 들어 올리기
        weaponRot = side * Phaser.Math.Linear(0.5, heavy ? -2.6 : -1.8, easeOut(t));
        handY = -34 - (heavy ? 14 : 6) * t;
        bodyRot = -side * 0.12 * t;
        scaleY = 1 + (heavy ? 0.1 : 0.04) * t;
      } else {
        const t = Math.min(1, (a.t - a.windup) / Math.max(0.05, (a.duration - a.windup) * 0.5));
        // 내려치기
        weaponRot = side * Phaser.Math.Linear(heavy ? -2.6 : -1.8, heavy ? 2.2 : 1.9, easeOut(t));
        handX = side * (15 + 8 * t);
        handY = -34 + (heavy ? 10 : 4) * t;
        bodyRot = side * 0.15 * t;
        scaleY = 1 - (heavy ? 0.1 : 0.04) * t;
        scaleX = 1 + (heavy ? 0.08 : 0.03) * t;
      }
    } else if (this.moving) {
      bob = Math.abs(Math.sin(this.animT * 11)) * 3;
      weaponRot = side * (0.5 + Math.sin(this.animT * 11) * 0.15);
    } else {
      scaleY = 1 + Math.sin(this.animT * 2) * 0.015;
    }

    this.body
      .setPosition(sx, sy - bob)
      .setDepth(depth)
      .setFlipX(left)
      .setScale(scaleX, scaleY)
      .setRotation(bodyRot);
    this.weapon
      .setPosition(sx + handX, sy + handY - bob)
      .setRotation(weaponRot)
      .setFlipX(left)
      .setDepth(backFacing ? depth - 1 : depth + 1);
    this.applyHurtTint();
  }

  private applyHurtTint() {
    if (this.hurtT > 0) this.body.setTint(0xff6060);
    else this.body.clearTint();
  }

  /** 무기 끝 위치 (이펙트용) */
  weaponTip(): { sx: number; sy: number } {
    return { sx: this.weapon.x, sy: this.weapon.y - 40 };
  }
}

function easeOut(t: number): number {
  return 1 - (1 - t) * (1 - t);
}

