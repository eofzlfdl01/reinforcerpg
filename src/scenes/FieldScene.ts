// 필드 장면: 맵, 플레이어, 몬스터, 전투, 드랍, 성장을 연결한다.
// 계산(피해, 드랍, 경험치, 스탯, 스킬 수치)은 src/core/ 에, 수치는 src/data/ 에 있다.

import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { CAMERA, FOG, LIGHTING } from '../data/display';
import { DROPS } from '../data/drops';
import { FEEL } from '../data/feel';
import { ENHANCE_STONE, GRADES, type ItemGrade } from '../data/items';
import { FIELD_MAP } from '../data/map';
import { MONSTERS } from '../data/monsters';
import { INVENTORY, PLAYER_BASE } from '../data/player';
import { POTIONS, type PotionKind } from '../data/potions';
import { BASIC_ATTACK, SKILLS, type LearnableSkillId } from '../data/skills';
import { SPAWN } from '../data/spawn';
import { addExp, addToInventory, createCharacter, expPenaltyMul, levelUp, type Character } from '../core/character';
import { computeDamage, computeSimpleDamage, type AttackInput } from '../core/combat';
import { rollMonsterDrops } from '../core/drops';
import { FlowField } from '../core/flowfield';
import { generateItem } from '../core/items';
import { generateFieldMap, type FieldMap } from '../core/mapgen';
import { mathRng, randRange, SeededRng } from '../core/rng';
import { skillValues, type SkillValues } from '../core/skillcalc';
import { Spawner } from '../core/spawner';
import { deriveStats, skillLevelOf, type Buffs, type DerivedStats } from '../core/stats';
import { targetsInArc, targetsInRadius, type Targetable } from '../core/targeting';
import { normalize, type Vec2 } from '../core/vec';
import { GroundItems, type GroundEntry, type PickupHandlers } from '../entities/GroundItems';
import { Monster, type MonsterWorld } from '../entities/Monster';
import { Player, type MeleeSpec, type PlayerWorld } from '../entities/Player';
import { createInputState, type InputState } from '../input/inputState';
import { Effects } from '../render/effects';
import { GroundRenderer } from '../render/ground';
import { isoX, isoY, screenDirToWorld } from '../render/iso';
import { LAYER } from '../render/layers';
import { Lighting } from '../render/lighting';
import { PropRenderer } from '../render/props';
import { TEX } from '../render/textures';

type FeelKind = 'basic' | 'heavy' | 'whirl';

interface ActiveBuff {
  t: number;
  values: Partial<Buffs>;
}

interface PotionEffect {
  perSec: number;
  t: number;
}

interface Scheduled {
  t: number;
  run: () => void;
}

export class FieldScene extends Phaser.Scene {
  readonly input2: InputState = createInputState();
  // [ONLINE] 캐릭터는 Phase 3에서 저장 계층을 통해 불러오고, 온라인화 시 서버에서 받는다.
  readonly character: Character = createCharacter();
  stats!: DerivedStats;
  /** 메뉴가 열려 있으면 게임 진행을 멈춘다 */
  // [ONLINE] 온라인(파티)에서는 메뉴를 열어도 세계가 멈추지 않아야 한다.
  paused = false;

  private map!: FieldMap;
  private flow!: FlowField;
  private ground!: GroundRenderer;
  private props!: PropRenderer;
  private lighting!: Lighting;
  private effects!: Effects;
  player!: Player;
  private monsters: Monster[] = [];
  private spawner!: Spawner;
  private groundItems!: GroundItems;
  private fog: { img: Phaser.GameObjects.Image; x: number; y: number; vx: number; vy: number }[] = [];
  private aimGfx!: Phaser.GameObjects.Graphics;

  private hitstopT = 0;
  private elapsed = 0;
  private spawnCheckT = 0;
  private whirlAngle = 0;
  private noManaT = 0;
  private rng = mathRng; // [ONLINE] 전투·드랍 난수는 서버에서 굴린다.
  readonly buffs = new Map<LearnableSkillId, ActiveBuff>();
  readonly potionEffects = new Map<PotionKind, PotionEffect>();
  private scheduled: Scheduled[] = [];
  private maxSpawnDist = 1;

  private playerWorld!: PlayerWorld;
  private monsterWorld!: MonsterWorld;
  private pickupHandlers!: PickupHandlers;

  constructor() {
    super('Field');
  }

  create(): void {
    this.map = generateFieldMap(
      {
        ...FIELD_MAP,
        spawnPointCount: SPAWN.spawnPointCount,
        minSpawnDistanceFromStart: SPAWN.minDistanceFromPlayer,
      },
      new SeededRng(FIELD_MAP.seed),
    );
    this.ground = new GroundRenderer(this, this.map);
    this.props = new PropRenderer(this, this.map.props, this.map.decor);
    this.effects = new Effects(this);
    this.lighting = new Lighting(this);
    this.flow = new FlowField(this.map, 32);
    this.aimGfx = this.add.graphics().setDepth(LAYER.decal + 20);

    this.stats = deriveStats(this.character);
    this.player = new Player(this, this.map.playerStart, this.map.playerStart);
    this.player.maxHp = this.player.hp = this.stats.maxHp;
    this.player.maxMana = this.player.mana = this.stats.maxMana;

    this.groundItems = new GroundItems(this, this.rng);
    this.spawner = new Spawner(this.map.monsterSpawnPoints, this.map, this.rng);
    const start = this.map.playerStart;
    this.maxSpawnDist = Math.max(1, ...this.map.monsterSpawnPoints.map((p) => Math.hypot(p.x - start.x, p.y - start.y)));
    for (const req of this.spawner.initialRequests()) this.spawnPack(req.pointIndex, req.monsterId, req.positions);

    for (let i = 0; i < FOG.count; i++) {
      const img = this.add.image(0, 0, TEX.fog).setDepth(LAYER.fog).setAlpha(FOG.alpha).setScale(randRange(this.rng, 2.5, 4.5));
      const ang = randRange(this.rng, 0, Math.PI * 2);
      this.fog.push({
        img,
        x: this.player.x + randRange(this.rng, -12, 12),
        y: this.player.y + randRange(this.rng, -12, 12),
        vx: Math.cos(ang) * FOG.driftSpeed,
        vy: Math.sin(ang) * FOG.driftSpeed,
      });
    }

    this.setupWorlds();

    const cam = this.cameras.main;
    const p = this.player.screenPos();
    cam.setScroll(p.sx - cam.width / 2, p.sy - 40 - cam.height / 2);
    cam.fadeIn(900, 0, 0, 0);

    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.onResize, this));

    this.scene.launch('UI');
  }

  private onResize(size: Phaser.Structs.Size): void {
    this.cameras.main.setSize(size.width, size.height);
    this.lighting.resize(size.width, size.height);
  }

  // ───────────── 능력치·스킬 ─────────────

  private currentBuffs(): Buffs {
    const b: Buffs = { dmgPct: 0, atkSpdPct: 0, moveSpdPct: 0, crushingPct: 0 };
    for (const ab of this.buffs.values()) {
      b.dmgPct += ab.values.dmgPct ?? 0;
      b.atkSpdPct += ab.values.atkSpdPct ?? 0;
      b.moveSpdPct += ab.values.moveSpdPct ?? 0;
      b.crushingPct += ab.values.crushingPct ?? 0;
    }
    return b;
  }

  /** 장비·레벨·버프가 바뀌면 다시 계산 (매 프레임 호출해도 가볍다) */
  refreshStats(): void {
    this.stats = deriveStats(this.character, this.currentBuffs());
    const p = this.player;
    p.maxHp = this.stats.maxHp;
    p.maxMana = this.stats.maxMana;
    p.hp = Math.min(p.hp, p.maxHp);
    p.mana = Math.min(p.mana, p.maxMana);
  }

  skillLevel(id: LearnableSkillId): number {
    return skillLevelOf(this.character, this.stats, id);
  }

  skill(id: LearnableSkillId): SkillValues | null {
    const lv = this.skillLevel(id);
    if (lv <= 0) return null;
    return skillValues(id, lv, this.stats.skillMods);
  }

  private spendMana(amount: number): boolean {
    if (this.player.mana >= amount) {
      this.player.mana -= amount;
      return true;
    }
    if (this.noManaT <= 0) {
      this.noManaT = 1.5;
      sfx.denied();
      this.events.emit('toast', '마나가 부족합니다', '#6f8cff');
    }
    return false;
  }

  private setupWorlds(): void {
    const self = this;
    this.playerWorld = {
      grid: this.map,
      targets: this.monsters,
      get slots() {
        return self.character.slots;
      },
      get moveSpeed() {
        return self.stats.moveSpeed;
      },
      get attacksPerSec() {
        return self.stats.attacksPerSec;
      },
      skill: (id) => this.skill(id),
      spendMana: (a) => this.spendMana(a),
      onMeleeStrike: (spec, i, facing, focus) => this.onMeleeStrike(spec, i, facing, focus),
      onChannelTick: (id) => this.onChannelTick(id),
      onInstant: (id) => this.onInstant(id),
      onLeapLand: (id, x, y) => this.onLeapLand(id, x, y),
      onLine: (id, dir) => this.onLine(id, dir),
      onArriveAt: (tag) => {
        const e = tag as GroundEntry;
        if (this.groundItems.has(e)) this.groundItems.pickUp(e, this.pickupHandlers);
      },
    };
    this.monsterWorld = {
      grid: this.map,
      flow: this.flow,
      rng: this.rng,
      player: this.player,
      onMonsterAttack: (m) => this.onMonsterAttack(m),
      alertPack: (m) => {
        for (const o of this.monsters) {
          if (o !== m && o.alive && o.pointIndex === m.pointIndex && Math.hypot(o.x - m.x, o.y - m.y) < 9) o.alert();
        }
      },
    };
    this.pickupHandlers = {
      onGold: (amount) => {
        this.character.gold += amount;
        sfx.gold();
      },
      onItem: (item) => {
        if (!addToInventory(this.character, item)) {
          sfx.denied();
          this.events.emit('toast', '가방이 가득 찼습니다', '#c0a080');
          return false;
        }
        sfx.pickup();
        this.events.emit('toast', `${item.name} 획득`, GRADES[item.grade].color);
        this.events.emit('changed');
        return true;
      },
      onStone: (count) => {
        this.character.stones += count;
        sfx.pickup();
        this.events.emit('toast', `${ENHANCE_STONE.name} 획득`, ENHANCE_STONE.color);
      },
      onPotion: (kind) => {
        const belt = this.character.belt;
        if (belt[kind] >= INVENTORY.beltMax) {
          sfx.denied();
          this.events.emit('toast', '벨트가 가득 찼습니다', '#c0a080');
          return false;
        }
        belt[kind]++;
        sfx.pickup();
        return true;
      },
    };
  }

  // ───────────── 몬스터 ─────────────

  private getMonster(): Monster {
    const free = this.monsters.find((m) => !m.inUse);
    if (free) return free;
    const m = new Monster(this);
    this.monsters.push(m);
    return m;
  }

  /** 시작 지점에서 멀수록 몹 레벨이 높다 */
  private zoneLevel(pointIndex: number): number {
    const p = this.spawner.pointPos(pointIndex);
    const s = this.map.playerStart;
    const t = Math.min(1, Math.hypot(p.x - s.x, p.y - s.y) / this.maxSpawnDist);
    const L = FIELD_MAP.monsterLevel;
    return Math.round(L.min + (L.max - L.min) * t);
  }

  private spawnPack(pointIndex: number, id: keyof typeof MONSTERS, positions: Vec2[]): void {
    const level = this.zoneLevel(pointIndex);
    for (const pos of positions) this.getMonster().spawn(MONSTERS[id], pos.x, pos.y, pointIndex, level);
  }

  // ───────────── 전투 ─────────────

  private playerAttack(skillMul: number): AttackInput {
    const s = this.stats;
    return {
      weaponMin: s.weaponMin,
      weaponMax: s.weaponMax,
      enhanceMul: 1, // [Phase 3] 강화 배율
      flatBonus: s.atkFlat,
      statBonusPct: s.physStatPct,
      optionPct: s.physOptionPct,
      skillMul,
      attackerLevel: this.character.level,
      physical: true,
      crushingChance: s.crushing,
    };
  }

  private applyHit(m: Monster, skillMul: number, kind: FeelKind, kbDir: Vec2, stun = 0): void {
    if (!m.alive) return;
    const res = computeDamage(this.playerAttack(skillMul), { defense: m.defense }, this.rng);
    const killed = m.takeHit(res.amount, kbDir, FEEL.knockback[kind], Math.max(stun, kind === 'heavy' ? 0.2 : 0.08));
    this.hitstopT = Math.max(this.hitstopT, FEEL.hitstop[kind], killed ? FEEL.hitstop.kill : 0);

    // 흡혈·마나 흡수
    const p = this.player;
    if (this.stats.lifeStealPct > 0) p.hp = Math.min(p.maxHp, p.hp + (res.amount * this.stats.lifeStealPct) / 100);
    if (this.stats.manaStealPct > 0) p.mana = Math.min(p.maxMana, p.mana + (res.amount * this.stats.manaStealPct) / 100);

    const { sx, sy } = m.screenPos();
    const top = sy - m.bodyHeight() * 0.7;
    this.effects.damageNumber(sx, top - 10, res.amount, res.crushing ? 'crushing' : kind === 'heavy' ? 'heavy' : 'normal');
    this.effects.bloodBurst(sx, top + 10, kind === 'heavy' ? 14 : 6);
    this.effects.sparkBurst(sx, top + 10, kind === 'heavy' ? 10 : 4);
    if (kind === 'heavy') sfx.heavyHit();
    else sfx.hit();
    if (res.crushing) {
      const s = FEEL.shake.crushing;
      this.cameras.main.shake(s.duration, s.intensity);
      sfx.heavyHit();
    }
    if (killed) this.onKill(m);
  }

  private hitArea(x: number, y: number, radius: number, skillMul: number, kind: FeelKind, stun = 0): void {
    for (const i of targetsInRadius({ x, y }, this.monsters, radius)) {
      const m = this.monsters[i];
      this.applyHit(m, skillMul, kind, normalize(m.x - x, m.y - y), stun);
    }
  }

  private onMeleeStrike(spec: MeleeSpec, hitIndex: number, facing: Vec2, focus: Targetable | null): void {
    const p = this.player;
    const { sx, sy } = p.screenPos();
    const angle = Math.atan2(facing.y, facing.x);
    sfx.swing();

    if (spec.id === 'smash') {
      const v = this.skill('smash')!;
      // 단일 대상: 조준한 적, 없으면 앞쪽 가장 가까운 적
      const inFront = targetsInArc(p, facing, this.monsters, spec.reach + 0.4, 70);
      let idx = focus && focus.alive ? this.monsters.indexOf(focus as Monster) : -1;
      if (idx < 0 || !inFront.includes(idx)) {
        let best = Infinity;
        for (const i of inFront) {
          const d = Math.hypot(this.monsters[i].x - p.x, this.monsters[i].y - p.y);
          if (d < best) {
            best = d;
            idx = i;
          }
        }
      }
      const tgt = idx >= 0 ? this.monsters[idx] : null;
      const tx = tgt ? tgt.x : p.x + facing.x * spec.reach * 0.8;
      const ty = tgt ? tgt.y : p.y + facing.y * spec.reach * 0.8;
      const lv = v.level;
      const tint = lv >= 20 ? 0xff5040 : 0xffb070;
      this.effects.slash(sx, sy - 28, angle, spec.reach * 0.9, lv >= 20 ? 0xff9070 : 0xffc890, 0.22);
      this.effects.shockwave(isoX(tx, ty), isoY(tx, ty), Math.max(1.4, v.p.splashRadius), tint);
      this.effects.decal(TEX.crack, isoX(tx, ty), isoY(tx, ty), 4, lv >= 20 ? 1.2 : 0.8, 0.9);
      this.effects.dustBurst(isoX(tx, ty), isoY(tx, ty), 10);
      const s = FEEL.shake.heavy;
      this.cameras.main.shake(s.duration, s.intensity);
      if (tgt) this.applyHit(tgt, v.p.damage, 'heavy', normalize(tgt.x - p.x, tgt.y - p.y), v.p.stun);
      else sfx.heavyHit();
      // 10레벨부터 대상 주변 충격파
      if (v.p.splashRadius > 0) {
        for (const i of targetsInRadius({ x: tx, y: ty }, this.monsters, v.p.splashRadius)) {
          const m = this.monsters[i];
          if (m === tgt) continue;
          this.applyHit(m, v.p.damage * v.p.splashDamage, 'basic', normalize(m.x - tx, m.y - ty));
        }
      }
      return;
    }

    const mul = spec.id === 'doubleStrike' ? this.skill('doubleStrike')!.p.damage : BASIC_ATTACK.damageMul;
    const flip = spec.id === 'doubleStrike' && hitIndex % 2 === 1 ? Math.PI : 0;
    this.effects.slash(sx, sy - 28, angle + flip * 0.15, spec.reach, spec.id === 'doubleStrike' ? 0xffe0b0 : 0xffffff, 0.14);
    for (const i of targetsInArc(p, facing, this.monsters, spec.reach, spec.arcDeg)) {
      const m = this.monsters[i];
      this.applyHit(m, mul, 'basic', normalize(m.x - p.x, m.y - p.y));
    }
  }

  private onChannelTick(id: LearnableSkillId): void {
    const v = this.skill(id);
    if (!v) return;
    const p = this.player;
    const { sx, sy } = p.screenPos();
    sfx.whirlTick();
    this.whirlAngle += 2.3;
    const tint = v.level >= 20 ? 0xff6050 : 0xd8e0ff;
    this.effects.slash(sx, sy - 20, this.whirlAngle, v.p.radius, tint, 0.2);
    this.effects.slash(sx, sy - 20, this.whirlAngle + Math.PI, v.p.radius, tint, 0.2);
    this.hitArea(p.x, p.y, v.p.radius, v.p.damage, 'whirl');
  }

  private onInstant(id: LearnableSkillId): void {
    const v = this.skill(id);
    if (!v) return;
    const p = this.player;
    const { sx, sy } = p.screenPos();
    sfx.shout();
    switch (id) {
      case 'battleCry':
        this.buffs.set(id, { t: v.p.duration, values: { dmgPct: v.p.dmgPct } });
        this.effects.shockwave(sx, sy, 2.5, 0xff4030, 0.5);
        this.events.emit('toast', `전투 함성: 피해 +${Math.round(v.p.dmgPct)}%`, '#ff8060');
        break;
      case 'frenzy':
        this.buffs.set(id, { t: v.p.duration, values: { atkSpdPct: v.p.atkSpd, moveSpdPct: v.p.moveSpd, crushingPct: v.p.crushing } });
        this.effects.shockwave(sx, sy, 2, 0xff2020, 0.45);
        this.effects.sparkBurst(sx, sy - 40, 20);
        this.events.emit('toast', '광폭화!', '#ff5040');
        break;
      case 'terror': {
        this.effects.shockwave(sx, sy, v.p.radius, 0x8040ff, 0.6);
        for (const i of targetsInRadius(p, this.monsters, v.p.radius)) this.monsters[i].fear(v.p.duration);
        break;
      }
      case 'warRoar': {
        this.effects.shockwave(sx, sy, v.p.radius, 0xffa040, 0.5);
        this.effects.dustBurst(sx, sy, 16);
        const s = FEEL.shake.heavy;
        this.cameras.main.shake(s.duration * 1.5, s.intensity * 1.3);
        this.hitArea(p.x, p.y, v.p.radius, v.p.damage, 'heavy', v.p.stun);
        break;
      }
    }
    this.refreshStats();
  }

  private onLeapLand(id: LearnableSkillId, x: number, y: number): void {
    const v = this.skill(id);
    if (!v) return;
    const sx = isoX(x, y);
    const sy = isoY(x, y);
    this.effects.dustBurst(sx, sy, id === 'leapSlam' ? 16 : 8);
    this.effects.shockwave(sx, sy, v.p.radius, id === 'leapSlam' ? 0xffb070 : 0xa09080);
    sfx.heavyHit();
    if (id === 'leapSlam') {
      this.effects.decal(TEX.crack, sx, sy, 4, 1 + v.p.radius * 0.2, 0.9);
      const s = FEEL.shake.heavy;
      this.cameras.main.shake(s.duration, s.intensity * 1.2);
      this.hitArea(x, y, v.p.radius, v.p.damage, 'heavy', 0.3);
    } else {
      // 도약: 피해 없이 주변을 밀어낸다
      for (const i of targetsInRadius({ x, y }, this.monsters, v.p.radius)) {
        const m = this.monsters[i];
        m.takeHit(0, normalize(m.x - x, m.y - y), FEEL.knockback.heavy, 0.2);
      }
    }
  }

  private onLine(id: LearnableSkillId, dir: Vec2): void {
    const v = this.skill(id);
    if (!v) return;
    const p = this.player;
    const count = Math.round(v.p.count);
    const ox = p.x;
    const oy = p.y;
    sfx.heavyHit();
    for (let k = 0; k < count; k++) {
      const d = 1 + k * v.p.spacing;
      const x = ox + dir.x * d;
      const y = oy + dir.y * d;
      this.scheduled.push({
        t: k * v.p.interval,
        run: () => {
          const sx = isoX(x, y);
          const sy = isoY(x, y);
          this.effects.shockwave(sx, sy, v.p.radius, v.level >= 20 ? 0xff4020 : 0xffa050, 0.3);
          this.effects.dustBurst(sx, sy, 6);
          this.effects.sparkBurst(sx, sy - 10, 6);
          this.effects.decal(TEX.crack, sx, sy, 3, 0.6 + v.p.radius * 0.2, 0.8);
          const s = FEEL.shake.crushing;
          this.cameras.main.shake(s.duration, s.intensity);
          sfx.heavyHit();
          this.hitArea(x, y, v.p.radius, v.p.damage, 'basic', 0.1);
        },
      });
    }
  }

  private onKill(m: Monster): void {
    sfx.monsterDeath();
    const c = this.character;
    c.kills++;
    const { sx, sy } = m.screenPos();
    this.effects.decal(TEX.bloodDecal(Math.floor(Math.random() * 4)), sx, sy, FEEL.bloodLife, 1.2);
    this.effects.bloodBurst(sx, sy - 20, 16);

    // 경험치 // [ONLINE] 경험치 지급은 서버가 확정 (파티 분배 포함)
    const exp = Math.max(1, Math.round(m.expValue * expPenaltyMul(c.level, m.level)));
    const levels = addExp(c, exp);
    if (levels > 0) this.onLevelUp(levels);

    // [ONLINE] 드랍 판정은 서버가 하고 결과만 내려준다.
    const drops = rollMonsterDrops(
      { monsterLevel: m.level, playerLevel: c.level, magicFindPct: this.stats.magicFindPct, goldFindPct: this.stats.goldFindPct },
      this.rng,
    );
    if (!drops.length) return;
    this.groundItems.spawnDrops(drops, m.x, m.y);
    if (drops.some((d) => d.kind === 'stone')) sfx.stone();
    if (drops.some((d) => d.kind === 'item' || d.kind === 'potion')) sfx.itemDrop();
  }

  private onLevelUp(levels: number): void {
    this.refreshStats();
    const p = this.player;
    p.hp = p.maxHp;
    p.mana = p.maxMana;
    const { sx, sy } = p.screenPos();
    this.effects.beam(sx, sy, 0xffd890);
    sfx.levelUp();
    this.events.emit('toast', `레벨 업! Lv ${this.character.level}${levels > 1 ? ` (+${levels})` : ''}`, '#ffd890');
    this.events.emit('changed');
  }

  private onMonsterAttack(m: Monster): void {
    const p = this.player;
    if (p.isAirborne) return; // 도약 중에는 맞지 않음
    const dmg = computeSimpleDamage(m.damageMin, m.damageMax, m.level, this.stats.defense, this.rng);
    const died = p.takeDamage(dmg);
    const { sx, sy } = p.screenPos();
    this.effects.damageNumber(sx, sy - 80, dmg, 'playerHurt');
    this.effects.bloodBurst(sx, sy - 40, 5);
    sfx.playerHurt();
    const s = FEEL.shake.playerHurt;
    this.cameras.main.shake(s.duration, s.intensity);
    if (died) {
      this.buffs.clear();
      this.potionEffects.clear();
      this.events.emit('toast', '쓰러졌습니다…', '#ff4040');
      this.cameras.main.fadeOut(PLAYER_BASE.respawnDelay * 600, 0, 0, 0);
      this.time.delayedCall(PLAYER_BASE.respawnDelay * 1000 + 50, () => this.cameras.main.fadeIn(600));
    }
  }

  // ───────────── 물약 (벨트) ─────────────

  /** 물약 마시기: 수 초에 걸쳐 회복. 같은 종류는 겹치지 않고 시간만 갱신 */
  usePotion(kind: PotionKind): void {
    const c = this.character;
    if (!this.player.alive || c.belt[kind] <= 0) {
      sfx.denied();
      return;
    }
    c.belt[kind]--;
    const def = POTIONS[kind];
    const total = def.restore + def.perLevel * c.level;
    this.potionEffects.set(kind, { perSec: total / def.duration, t: def.duration });
    sfx.potion();
  }

  // ───────────── 아이템 라벨 터치 ─────────────

  tryTapLabel(screenX: number, screenY: number): boolean {
    const wp = this.cameras.main.getWorldPoint(screenX, screenY);
    const e = this.groundItems.labelAt(wp.x, wp.y);
    if (!e) return false;
    const pos = this.groundItems.positionOf(e);
    if (Math.hypot(pos.x - this.player.x, pos.y - this.player.y) <= DROPS.itemPickupRange) {
      this.groundItems.pickUp(e, this.pickupHandlers);
    } else {
      this.player.setWalkTo(pos.x, pos.y, e);
    }
    return true;
  }

  /** 가방에서 버린 아이템을 발밑에 떨어뜨린다 */
  dropOnGround(item: import('../core/items').Item): void {
    this.groundItems.spawnDrops([{ kind: 'item', item }], this.player.x, this.player.y);
  }

  // ───────────── 테스트 버튼 ─────────────

  debugLevelUp(n: number): void {
    let gained = 0;
    for (let i = 0; i < n; i++) {
      const before = this.character.level;
      levelUp(this.character);
      if (this.character.level > before) gained++;
    }
    this.character.exp = 0;
    if (gained) this.onLevelUp(gained);
  }

  debugGiveItems(grade: ItemGrade, count: number): void {
    const lv = Math.max(1, this.character.level);
    let given = 0;
    for (let i = 0; i < count; i++) {
      if (addToInventory(this.character, generateItem(lv, grade, this.rng))) given++;
    }
    this.events.emit('toast', `${GRADES[grade].name} 아이템 ${given}개 받음`, GRADES[grade].color);
    this.events.emit('changed');
  }

  debugFill(): void {
    this.character.belt.hp = this.character.belt.mp = INVENTORY.beltMax;
    this.character.stones += 10;
    this.player.hp = this.player.maxHp;
    this.player.mana = this.player.maxMana;
  }

  // ───────────── 매 프레임 ─────────────

  update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    const input = this.input2;
    if (this.paused) {
      input.attackPressed = false;
      input.skillPressed.fill(false);
      input.skillReleased.fill(false);
      this.lighting.render(0, this.player.screenPos().sx, this.player.screenPos().sy - 30);
      return;
    }
    this.elapsed += dt;
    this.noManaT -= dt;
    let simDt = dt;
    if (this.hitstopT > 0) {
      this.hitstopT -= dt;
      simDt = 0;
    }

    this.tickBuffsAndRegen(simDt);
    this.refreshStats();

    this.flow.update(this.player);
    this.player.update(simDt, input, this.playerWorld);
    input.attackPressed = false;
    input.skillPressed.fill(false);
    for (let i = 0; i < 4; i++) {
      if (input.skillReleased[i]) input.aim[i].active = false;
      input.skillReleased[i] = false;
    }

    for (let i = this.scheduled.length - 1; i >= 0; i--) {
      const s = this.scheduled[i];
      s.t -= simDt;
      if (s.t <= 0) {
        this.scheduled.splice(i, 1);
        s.run();
      }
    }

    for (const m of this.monsters) m.update(simDt, this.monsterWorld);
    if (simDt > 0) this.separateBodies();

    this.spawnCheckT -= dt;
    if (this.spawnCheckT <= 0) {
      this.spawnCheckT = 1;
      const counts = new Array(this.spawner.pointCount).fill(0);
      let total = 0;
      for (const m of this.monsters) {
        if (m.alive) {
          total++;
          if (m.pointIndex >= 0) counts[m.pointIndex]++;
        }
      }
      for (const req of this.spawner.update(this.elapsed, this.player, (i) => counts[i], total)) {
        this.spawnPack(req.pointIndex, req.monsterId, req.positions);
      }
    }

    this.groundItems.update(dt, this.player.x, this.player.y, this.player.alive, this.lighting, this.pickupHandlers, this.elapsed);
    this.effects.update(dt);
    this.updateFog(dt);
    this.updateCamera(dt);
    this.drawAim();

    const { sx, sy } = this.player.screenPos();
    if (this.player.isChanneling) this.lighting.addLight(sx, sy - 20, LIGHTING.effectGlowRadius, 0.5);
    this.lighting.render(dt, sx, sy - 30);
  }

  private tickBuffsAndRegen(dt: number): void {
    for (const [id, b] of this.buffs) {
      b.t -= dt;
      if (b.t <= 0) this.buffs.delete(id);
    }
    const p = this.player;
    if (!p.alive) return;
    p.hp = Math.min(p.maxHp, p.hp + this.stats.hpRegen * dt);
    p.mana = Math.min(p.maxMana, p.mana + this.stats.manaRegen * dt);
    for (const [kind, e] of this.potionEffects) {
      const step = Math.min(dt, e.t);
      e.t -= dt;
      if (kind === 'hp') p.hp = Math.min(p.maxHp, p.hp + e.perSec * step);
      else p.mana = Math.min(p.maxMana, p.mana + e.perSec * step);
      if (e.t <= 0) this.potionEffects.delete(kind);
    }
  }

  /** 위치 지정 스킬을 끌어서 조준하는 동안 바닥에 표시 */
  private drawAim(): void {
    const g = this.aimGfx;
    g.clear();
    const slots = this.character.slots;
    for (let i = 0; i < 4; i++) {
      const id = slots[i];
      const aim = this.input2.aim[i];
      if (!id || !aim.active || !SKILLS[id].aim) continue;
      const v = this.skill(id);
      if (!v) continue;
      const p = this.player;
      const wd = screenDirToWorld(aim.dx, aim.dy);
      const dir = normalize(wd.x, wd.y);
      const ok = p.mana >= v.mana;
      const color = ok ? 0xffc070 : 0x6080ff;
      if (SKILLS[id].kind === 'line') {
        const n = Math.round(v.p.count);
        for (let k = 0; k < n; k++) {
          const d = 1 + k * v.p.spacing;
          this.isoCircle(g, p.x + dir.x * d, p.y + dir.y * d, v.p.radius, color);
        }
      } else {
        const d = v.p.range * aim.amount;
        this.isoCircle(g, p.x + dir.x * d, p.y + dir.y * d, Math.max(0.6, v.p.radius), color);
      }
    }
  }

  private isoCircle(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, color: number): void {
    const sx = isoX(x, y);
    const sy = isoY(x, y);
    const rw = r * Math.SQRT2 * 36;
    g.lineStyle(3, color, 0.9).strokeEllipse(sx, sy, rw * 2, rw);
    g.fillStyle(color, 0.15).fillEllipse(sx, sy, rw * 2, rw);
  }

  private separateBodies(): void {
    const ms = this.monsters;
    const p = this.player;
    const passThrough = p.isChanneling || p.isAirborne;
    for (let i = 0; i < ms.length; i++) {
      const a = ms[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < ms.length; j++) {
        const b = ms[j];
        if (b.alive) a.separate(b);
      }
      if (p.alive && !passThrough) {
        const dx = a.x - p.x;
        const dy = a.y - p.y;
        const min = a.radius + p.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 < min * min && d2 > 1e-8) {
          const d = Math.sqrt(d2);
          const push = min - d;
          a.x += (dx / d) * push * 0.8;
          a.y += (dy / d) * push * 0.8;
          p.x -= (dx / d) * push * 0.2;
          p.y -= (dy / d) * push * 0.2;
        }
      }
    }
  }

  private updateFog(dt: number): void {
    const p = this.player;
    for (const f of this.fog) {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (Math.abs(f.x - p.x) > 16 || Math.abs(f.y - p.y) > 16) {
        f.x = p.x + randRange(this.rng, -12, 12);
        f.y = p.y + randRange(this.rng, -12, 12);
      }
      f.img.setPosition(isoX(f.x, f.y), isoY(f.x, f.y) - 30);
    }
  }

  private updateCamera(dt: number): void {
    const cam = this.cameras.main;
    const { sx, sy } = this.player.screenPos();
    const tx = sx - cam.width / 2;
    const ty = sy - 40 - cam.height / 2;
    const k = 1 - Math.pow(1 - CAMERA.followLerp, dt * 60);
    cam.scrollX += (tx - cam.scrollX) * k;
    cam.scrollY += (ty - cam.scrollY) * k;
    const view = new Phaser.Geom.Rectangle(cam.scrollX, cam.scrollY, cam.width, cam.height);
    this.ground.cull(view);
    this.props.cull(view);
    this.props.fadeOccluders(sx, sy - 30);
  }
}
