// 필드 장면: 맵, 플레이어, 몬스터, 전투, 드랍을 연결한다.
// 계산(피해, 드랍, 리젠, 길찾기)은 src/core/ 에, 수치는 src/data/ 에 있다.

import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { CAMERA, FOG, LIGHTING } from '../data/display';
import { DROPS } from '../data/drops';
import { FEEL } from '../data/feel';
import { ENHANCE_STONE, GRADES } from '../data/items';
import { FIELD_MAP } from '../data/map';
import { MONSTERS } from '../data/monsters';
import { PLAYER_BASE, STAT_EFFECTS } from '../data/player';
import { DEFAULT_SKILL_SLOTS, type ChannelSkillData, type MeleeSkillData, type SkillId } from '../data/skills';
import { SPAWN } from '../data/spawn';
import { computeDamage, computeSimpleDamage, type AttackInput } from '../core/combat';
import { rollMonsterDrops } from '../core/drops';
import { FlowField } from '../core/flowfield';
import { generateFieldMap, type FieldMap } from '../core/mapgen';
import { mathRng, randRange, SeededRng } from '../core/rng';
import { createSession, type Session } from '../core/session';
import { Spawner } from '../core/spawner';
import { targetsInArc, targetsInRadius, type Targetable } from '../core/targeting';
import { normalize, type Vec2 } from '../core/vec';
import { GroundItems, type GroundEntry, type PickupHandlers } from '../entities/GroundItems';
import { Monster, type MonsterWorld } from '../entities/Monster';
import { Player, type PlayerWorld } from '../entities/Player';
import { createInputState, type InputState } from '../input/inputState';
import { Effects } from '../render/effects';
import { GroundRenderer } from '../render/ground';
import { isoX, isoY } from '../render/iso';
import { LAYER } from '../render/layers';
import { Lighting } from '../render/lighting';
import { PropRenderer } from '../render/props';
import { TEX } from '../render/textures';

type FeelKind = 'basic' | 'heavy' | 'whirl';

export class FieldScene extends Phaser.Scene {
  readonly input2: InputState = createInputState();
  // [ONLINE] 세션(소지품)은 Phase 3에서 저장 계층을 통해 불러오고, 온라인화 시 서버에서 받는다.
  readonly session: Session = createSession();
  readonly slots: (SkillId | null)[] = [...DEFAULT_SKILL_SLOTS];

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

  private hitstopT = 0;
  private elapsed = 0;
  private spawnCheckT = 0;
  private whirlAngle = 0;
  private rng = mathRng; // [ONLINE] 전투·드랍 난수는 서버에서 굴린다.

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
    this.player = new Player(this, this.map.playerStart, this.map.playerStart);
    this.groundItems = new GroundItems(this, this.rng);
    this.spawner = new Spawner(this.map.monsterSpawnPoints, this.map, this.rng);
    for (const req of this.spawner.initialRequests()) this.spawnPack(req.pointIndex, req.monsterId, req.positions);

    for (let i = 0; i < FOG.count; i++) {
      const img = this.add
        .image(0, 0, TEX.fog)
        .setDepth(LAYER.fog)
        .setAlpha(FOG.alpha)
        .setScale(randRange(this.rng, 2.5, 4.5));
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

  private setupWorlds(): void {
    this.playerWorld = {
      grid: this.map,
      targets: this.monsters,
      slots: this.slots,
      onMeleeStrike: (skill, facing, focus) => this.onMeleeStrike(skill, facing, focus),
      onWhirlTick: (skill) => this.onWhirlTick(skill),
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
        this.session.gold += amount;
        sfx.gold();
      },
      onItem: (item) => {
        this.session.items.push(item);
        sfx.pickup();
        this.events.emit('toast', `${item.name} 획득`, GRADES[item.grade].color);
      },
      onStone: (count) => {
        this.session.stones += count;
        sfx.pickup();
        this.events.emit('toast', `${ENHANCE_STONE.name} 획득`, ENHANCE_STONE.color);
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

  private spawnPack(pointIndex: number, id: keyof typeof MONSTERS, positions: Vec2[]): void {
    for (const pos of positions) this.getMonster().spawn(MONSTERS[id], pos.x, pos.y, pointIndex);
  }

  // ───────────── 전투 ─────────────

  private playerAttack(skillMul: number): AttackInput {
    return {
      weaponMin: PLAYER_BASE.weapon.min,
      weaponMax: PLAYER_BASE.weapon.max,
      enhanceMul: 1,
      flatBonus: 0,
      statBonusPct: PLAYER_BASE.stats.str * STAT_EFFECTS.strPhysicalPct,
      optionPct: 0,
      skillMul,
      attackerLevel: this.player.level,
      physical: true,
      crushingChance: PLAYER_BASE.crushingChance,
    };
  }

  private applyHit(m: Monster, skillMul: number, kind: FeelKind, kbDir: Vec2): void {
    const res = computeDamage(this.playerAttack(skillMul), { defense: m.defense }, this.rng);
    const killed = m.takeHit(res.amount, kbDir, FEEL.knockback[kind], kind === 'heavy' ? 0.35 : 0.08);
    this.hitstopT = Math.max(this.hitstopT, FEEL.hitstop[kind], killed ? FEEL.hitstop.kill : 0);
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

  private onMeleeStrike(skill: MeleeSkillData, facing: Vec2, focus: Targetable | null): void {
    const p = this.player;
    const { sx, sy } = p.screenPos();
    const angle = Math.atan2(facing.y, facing.x);
    const heavy = skill.id === 'smash';
    sfx.swing();

    let hits: number[];
    if (skill.arcDeg === 0) {
      // 단일 대상
      const inFront = targetsInArc(p, facing, this.monsters, skill.reach + 0.4, 70);
      let idx = -1;
      if (focus && focus.alive) idx = this.monsters.indexOf(focus as Monster);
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
      hits = idx >= 0 ? [idx] : [];
    } else {
      hits = targetsInArc(p, facing, this.monsters, skill.reach, skill.arcDeg);
    }

    this.effects.slash(sx, sy - 28, angle, skill.reach * (heavy ? 0.9 : 1), heavy ? 0xffc890 : 0xffffff, heavy ? 0.22 : 0.16);

    if (heavy) {
      // 내려찍기: 대상 위치(없으면 앞쪽)에 충격파
      const t = hits.length ? this.monsters[hits[0]] : { x: p.x + facing.x * skill.reach * 0.8, y: p.y + facing.y * skill.reach * 0.8 };
      const tx = isoX(t.x, t.y);
      const ty = isoY(t.x, t.y);
      this.effects.shockwave(tx, ty, 1.4, 0xffb070);
      this.effects.decal(TEX.crack, tx, ty, 4, 0.8, 0.9);
      this.effects.dustBurst(tx, ty, 10);
      const s = FEEL.shake.heavy;
      this.cameras.main.shake(s.duration, s.intensity);
      if (!hits.length) sfx.heavyHit();
    }

    for (const i of hits) {
      const m = this.monsters[i];
      const kb = normalize(m.x - p.x, m.y - p.y);
      this.applyHit(m, skill.damageMul, heavy ? 'heavy' : 'basic', kb);
    }
  }

  private onWhirlTick(skill: ChannelSkillData): void {
    const p = this.player;
    const { sx, sy } = p.screenPos();
    sfx.whirlTick();
    this.whirlAngle += 2.3;
    this.effects.slash(sx, sy - 20, this.whirlAngle, skill.radius, 0xd8e0ff, 0.2);
    this.effects.slash(sx, sy - 20, this.whirlAngle + Math.PI, skill.radius, 0xd8e0ff, 0.2);
    for (const i of targetsInRadius(p, this.monsters, skill.radius)) {
      const m = this.monsters[i];
      this.applyHit(m, skill.damageMul, 'whirl', normalize(m.x - p.x, m.y - p.y));
    }
  }

  private onKill(m: Monster): void {
    sfx.monsterDeath();
    this.session.kills++;
    const { sx, sy } = m.screenPos();
    this.effects.decal(TEX.bloodDecal(Math.floor(Math.random() * 4)), sx, sy, FEEL.bloodLife, 1.2);
    this.effects.bloodBurst(sx, sy - 20, 16);
    // [ONLINE] 드랍 판정은 서버가 하고 결과만 내려준다.
    const drops = rollMonsterDrops({ monsterLevel: m.level, playerLevel: this.player.level }, this.rng);
    if (!drops.length) return;
    this.groundItems.spawnDrops(drops, m.x, m.y);
    if (drops.some((d) => d.kind === 'stone')) sfx.stone();
    if (drops.some((d) => d.kind === 'item')) sfx.itemDrop();
  }

  private onMonsterAttack(m: Monster): void {
    const p = this.player;
    const dmg = computeSimpleDamage(m.data.damage.min, m.data.damage.max, m.level, p.defense, this.rng);
    const died = p.takeDamage(dmg);
    const { sx, sy } = p.screenPos();
    this.effects.damageNumber(sx, sy - 80, dmg, 'playerHurt');
    this.effects.bloodBurst(sx, sy - 40, 5);
    sfx.playerHurt();
    const s = FEEL.shake.playerHurt;
    this.cameras.main.shake(s.duration, s.intensity);
    if (died) {
      this.events.emit('toast', '쓰러졌습니다…', '#ff4040');
      this.cameras.main.fadeOut(PLAYER_BASE.respawnDelay * 600, 0, 0, 0);
      this.time.delayedCall(PLAYER_BASE.respawnDelay * 1000 + 50, () => this.cameras.main.fadeIn(600));
    }
  }

  // ───────────── 아이템 라벨 터치 ─────────────

  /** UI 장면에서 화면 터치 좌표를 넘겨준다. 라벨을 눌렀으면 true */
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

  // ───────────── 매 프레임 ─────────────

  update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    this.elapsed += dt;
    let simDt = dt;
    if (this.hitstopT > 0) {
      this.hitstopT -= dt;
      simDt = 0;
    }

    const input = this.input2;
    this.flow.update(this.player);
    this.player.update(simDt, input, this.playerWorld);
    input.attackPressed = false;
    input.skillPressed.fill(false);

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

    const { sx, sy } = this.player.screenPos();
    if (this.player.isChanneling) this.lighting.addLight(sx, sy - 20, LIGHTING.effectGlowRadius, 0.5);
    this.lighting.render(dt, sx, sy - 30);
  }

  private separateBodies(): void {
    const ms = this.monsters;
    for (let i = 0; i < ms.length; i++) {
      const a = ms[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < ms.length; j++) {
        const b = ms[j];
        if (b.alive) a.separate(b);
      }
      // 플레이어와 겹치면 몹을 밀어냄 (회전베기 중엔 통과)
      const p = this.player;
      if (p.alive && !p.isChanneling) {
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
