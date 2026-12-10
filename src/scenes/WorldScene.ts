// 월드 장면: 마을 또는 필드 하나를 그린다. 지역을 옮기면 이 장면을 다시 시작한다.
// 계산(피해, 드랍, 경험치, 스탯, 스킬 수치, 강화)은 src/core/ 에, 수치는 src/data/ 에 있다.

import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { AREAS, WAYPOINTS, type AreaId, type FieldAreaData, type NpcData, type TownAreaData } from '../data/areas';
import { CAMERA, FOG, LIGHTING, TOWN } from '../data/display';
import { DROPS } from '../data/drops';
import { FEEL } from '../data/feel';
import { ENHANCE_STONE, GRADES, type ItemGrade } from '../data/items';
import { BOSS_PATTERNS, MONSTERS, type BossPatternId, type Element, type MonsterId } from '../data/monsters';
import { INVENTORY, PLAYER_BASE } from '../data/player';
import { POTIONS, type PotionKind } from '../data/potions';
import { BASIC_ATTACK, SKILLS, type LearnableSkillId } from '../data/skills';
import { SPAWN } from '../data/spawn';
import { actProgress, addExp, addToInventory, expPenaltyMul, levelUp, type Character } from '../core/character';
import { isWalkable } from '../core/collision';
import { computeDamage, computeSimpleDamage, type AttackInput } from '../core/combat';
import { rollMonsterDrops } from '../core/drops';
import { FlowField } from '../core/flowfield';
import { generateItem, type Item } from '../core/items';
import { generateFieldMap, generateTownMap, type FieldMap } from '../core/mapgen';
import { mathRng, randRange, SeededRng } from '../core/rng';
import { skillValues, type SkillValues } from '../core/skillcalc';
import { Spawner } from '../core/spawner';
import { deriveStats, skillLevelOf, type Buffs, type DerivedStats } from '../core/stats';
import { targetsInArc, targetsInRadius, type Targetable } from '../core/targeting';
import { normalize, type Vec2 } from '../core/vec';
import { GroundItems, type GroundEntry, type PickupHandlers } from '../entities/GroundItems';
import { Hazards } from '../entities/Hazards';
import { Monster, type MonsterWorld, type PatternMotion } from '../entities/Monster';
import { Player, type MeleeSpec, type PlayerWorld } from '../entities/Player';
import { Game } from '../game/state';
import { createInputState, type InputState } from '../input/inputState';
import { Effects } from '../render/effects';
import { GroundRenderer } from '../render/ground';
import { ISO_UNIT, isoX, isoY, screenDirToWorld } from '../render/iso';
import { LAYER } from '../render/layers';
import { Lighting } from '../render/lighting';
import type { MapMarker } from '../render/minimap';
import { PropRenderer } from '../render/props';
import { TEX } from '../render/textures';

type FeelKind = 'basic' | 'heavy' | 'whirl';
export type Entry = 'start' | 'gate' | 'waypoint' | 'portal' | 'death';

interface ActiveBuff {
  t: number;
  values: Partial<Buffs>;
}

interface Scheduled {
  t: number;
  run: () => void;
}

export interface Interactable {
  id: string;
  kind: NpcData['id'] | 'altar' | 'exit';
  x: number;
  y: number;
  label: Phaser.GameObjects.Text;
  sprite: Phaser.GameObjects.Image;
}

interface SubbossSlot {
  id: MonsterId;
  pos: Vec2;
  level: number;
  monster: Monster | null;
  respawnAt: number | null;
}

const NPC_TINT: Partial<Record<NpcData['id'], number>> = {
  general: 0x9aa0c0,
  weapon: 0xc09070,
  armor: 0x90a890,
  smith: 0xc07050,
};

export class WorldScene extends Phaser.Scene {
  readonly input2: InputState = createInputState();
  stats!: DerivedStats;
  /** 메뉴·상점이 열려 있으면 게임 진행을 멈춘다 */
  // [ONLINE] 온라인(파티)에서는 메뉴를 열어도 세계가 멈추지 않아야 한다.
  paused = false;
  areaId: AreaId = 'act1Town';
  area!: FieldAreaData | TownAreaData;
  map!: FieldMap;

  private entry: Entry = 'start';
  private flow!: FlowField;
  private ground!: GroundRenderer;
  private props!: PropRenderer;
  private lighting!: Lighting;
  private effects!: Effects;
  private hazards!: Hazards;
  player!: Player;
  private monsters: Monster[] = [];
  private spawner: Spawner | null = null;
  private groundItems!: GroundItems;
  private fog: { img: Phaser.GameObjects.Image; x: number; y: number; vx: number; vy: number }[] = [];
  private aimGfx!: Phaser.GameObjects.Graphics;
  readonly interactables: Interactable[] = [];
  private subbosses: SubbossSlot[] = [];
  private boss: Monster | null = null;
  private lightProps: { sx: number; sy: number; r: number }[] = [];

  private hitstopT = 0;
  private elapsed = 0;
  private spawnCheckT = 0;
  private sleepCheckT = 0;
  private whirlAngle = 0;
  private noManaT = 0;
  private dotAcc = 0;
  private dotT = 0;
  private transitioning = false;
  private howlT = 30;
  private rng = mathRng; // [ONLINE] 전투·드랍 난수는 서버에서 굴린다.
  readonly buffs = new Map<LearnableSkillId, ActiveBuff>();
  readonly potionEffects = new Map<PotionKind, { perSec: number; t: number }>();
  private scheduled: Scheduled[] = [];
  private maxSpawnDist = 1;
  private equipKey = '';

  private playerWorld!: PlayerWorld;
  private monsterWorld!: MonsterWorld;
  private pickupHandlers!: PickupHandlers;

  constructor() {
    super('World');
  }

  get character(): Character {
    return Game.char;
  }

  get isTown(): boolean {
    return this.area.kind === 'town';
  }

  init(data: { area?: AreaId; entry?: Entry }): void {
    this.areaId = data.area ?? (this.character.lastArea as AreaId) ?? 'act1Town';
    if (!AREAS[this.areaId]) this.areaId = 'act1Town';
    this.area = AREAS[this.areaId];
    this.entry = data.entry ?? 'start';
    // 장면을 다시 시작하면 필드 값이 남아 있으므로 초기화
    this.monsters = [];
    this.spawner = null;
    this.fog = [];
    this.interactables.length = 0;
    this.subbosses = [];
    this.boss = null;
    this.lightProps = [];
    this.scheduled = [];
    this.hitstopT = 0;
    this.elapsed = 0;
    this.paused = false;
    this.transitioning = false;
    this.equipKey = '';
  }

  create(): void {
    const c = this.character;
    if (this.area.kind === 'town') this.buildTown(this.area);
    else this.buildField(this.area);

    this.ground = new GroundRenderer(this, this.map);
    this.props = new PropRenderer(this, this.map.props, this.map.decor);
    for (const p of this.map.props) {
      if (p.kind === 'campfire') this.lightProps.push({ sx: isoX(p.x, p.y), sy: isoY(p.x, p.y) - 20, r: 260 });
      if (p.kind === 'torch') this.lightProps.push({ sx: isoX(p.x, p.y), sy: isoY(p.x, p.y) - 60, r: 130 });
    }
    this.effects = new Effects(this);
    this.hazards = new Hazards(this);
    this.lighting = new Lighting(this);
    this.flow = new FlowField(this.map, 32);
    this.aimGfx = this.add.graphics().setDepth(LAYER.decal + 20);
    this.groundItems = new GroundItems(this, this.rng);

    const start = this.entryPosition();
    this.stats = deriveStats(c);
    this.player = new Player(this, start, start);
    this.player.maxHp = this.stats.maxHp;
    this.player.maxMana = this.stats.maxMana;
    // 지역을 옮겨도 체력·마나 유지 (죽었으면 가득)
    const keep = this.registry.get('vitals') as { hp: number; mana: number } | undefined;
    this.player.hp = this.entry === 'death' || this.entry === 'start' || !keep ? this.stats.maxHp : Math.min(keep.hp, this.stats.maxHp);
    this.player.mana = this.entry === 'death' || this.entry === 'start' || !keep ? this.stats.maxMana : Math.min(keep.mana, this.stats.maxMana);

    this.buildInteractables();

    if (this.area.kind === 'field') {
      const area = this.area;
      this.spawner = new Spawner(this.map.monsterSpawnPoints, this.map, this.rng, area.spawn.packWeights, area.spawn.maxMonsters);
      const gate = this.map.landmarks.gate;
      this.maxSpawnDist = Math.max(1, ...this.map.monsterSpawnPoints.map((p) => Math.hypot(p.x - gate.x, p.y - gate.y)));
      for (const req of this.spawner.initialRequests()) this.spawnPack(req.pointIndex, req.monsterId, req.positions);
      for (const sb of area.subbosses) {
        const slot: SubbossSlot = { id: sb.id, pos: this.map.landmarks[sb.landmark], level: sb.level, monster: null, respawnAt: null };
        this.subbosses.push(slot);
        this.spawnSubboss(slot);
      }
      for (let i = 0; i < FOG.count; i++) {
        const img = this.add.image(0, 0, TEX.fog).setDepth(LAYER.fog).setAlpha(FOG.alpha).setScale(randRange(this.rng, 2.5, 4.5));
        const ang = randRange(this.rng, 0, Math.PI * 2);
        this.fog.push({ img, x: start.x + randRange(this.rng, -12, 12), y: start.y + randRange(this.rng, -12, 12), vx: Math.cos(ang) * FOG.driftSpeed, vy: Math.sin(ang) * FOG.driftSpeed });
      }
    }

    this.setupWorlds();

    const cam = this.cameras.main;
    cam.setZoom(CAMERA.zoom);
    const p = this.player.screenPos();
    cam.setScroll(p.sx - cam.width / 2, p.sy - 40 - cam.height / 2);
    cam.fadeIn(700, 0, 0, 0);

    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.onResize, this);
      this.registry.set('vitals', { hp: this.player.hp, mana: this.player.mana });
    });

    // 진입 처리: 마을이면 웨이포인트 활성화 + 자동 저장
    c.lastArea = this.areaId;
    if (this.isTown) this.activateWaypoint(`wp_${this.areaId}`, false);
    if (this.entry === 'portal' && !this.isTown) c.fieldPortal = null;
    void Game.persist();

    if (!this.scene.isActive('UI')) this.scene.launch('UI');
    this.game.events.emit('area-ready', this);
  }

  private onResize(size: Phaser.Structs.Size): void {
    this.cameras.main.setSize(size.width, size.height);
    this.lighting.resize(size.width, size.height);
  }

  // ───────────── 지역 만들기 ─────────────

  private buildTown(area: TownAreaData): void {
    const blocked = area.npcs.filter((n) => n.id !== 'gate' && n.id !== 'waypoint').map((n) => ({ x: n.x, y: n.y }));
    this.map = generateTownMap(area.width, area.height, area.spawn, blocked, new SeededRng(area.act * 101));
  }

  private buildField(area: FieldAreaData): void {
    this.map = generateFieldMap(
      {
        ...area.map,
        startLandmark: 'gate',
        spawnPointCount: area.spawn.pointCount,
        minSpawnDistanceFromStart: SPAWN.minDistanceFromPlayer,
        landmarkClearance: SPAWN.landmarkClearance,
      },
      new SeededRng(area.map.seed),
    );
  }

  private townOrigin(): Vec2 {
    return this.map.landmarks.origin ?? { x: 0, y: 0 };
  }

  private entryPosition(): Vec2 {
    const c = this.character;
    if (this.area.kind === 'town') {
      const o = this.townOrigin();
      const find = (id: NpcData['id']) => this.area.kind === 'town' && this.area.npcs.find((n) => n.id === id);
      if (this.entry === 'gate') {
        const g = find('gate');
        if (g) return { x: o.x + g.x - 1.2, y: o.y + g.y - 1.2 };
      }
      if (this.entry === 'waypoint') {
        const w = find('waypoint');
        if (w) return { x: o.x + w.x - 1, y: o.y + w.y };
      }
      return this.map.playerStart;
    }
    const lm = this.map.landmarks;
    if (this.entry === 'portal' && c.fieldPortal && c.fieldPortal.area === this.areaId && isWalkable(this.map, c.fieldPortal.x, c.fieldPortal.y)) {
      return { x: c.fieldPortal.x, y: c.fieldPortal.y };
    }
    if (this.entry === 'waypoint' && lm.waypoint) return { x: lm.waypoint.x + 1.5, y: lm.waypoint.y + 1.5 };
    // 입구 문에서 숲 안쪽으로 몇 걸음 들어간 곳
    const d = normalize(lm.waypoint.x - lm.gate.x, lm.waypoint.y - lm.gate.y);
    for (let k = 3; k >= 0; k -= 0.5) {
      const p = { x: lm.gate.x + d.x * k, y: lm.gate.y + d.y * k };
      if (isWalkable(this.map, p.x, p.y)) return p;
    }
    return { x: lm.gate.x, y: lm.gate.y };
  }

  private addInteractable(kind: Interactable['kind'], id: string, name: string, x: number, y: number, texture: string, opts: { tint?: number; flat?: boolean; originY?: number } = {}): Interactable {
    const sx = isoX(x, y);
    const sy = isoY(x, y);
    const sprite = this.add.image(sx, sy, texture).setOrigin(0.5, opts.originY ?? 0.92).setDepth(opts.flat ? LAYER.decal + 5 : sy);
    if (opts.tint) sprite.setTint(opts.tint);
    const label = this.add
      .text(sx, sy - (opts.flat ? 30 : sprite.displayHeight * (opts.originY ?? 0.92)) - 8, name, {
        fontFamily: 'serif',
        fontSize: '17px',
        color: '#f0dca8',
        backgroundColor: 'rgba(10,6,4,0.78)',
        padding: { x: 8, y: 3 },
      })
      .setOrigin(0.5, 1)
      .setDepth(LAYER.label);
    const it: Interactable = { id, kind, x, y, label, sprite };
    this.interactables.push(it);
    return it;
  }

  private buildInteractables(): void {
    const c = this.character;
    if (this.area.kind === 'town') {
      const o = this.townOrigin();
      for (const n of this.area.npcs) {
        const x = o.x + n.x;
        const y = o.y + n.y;
        if (n.id === 'stash') this.addInteractable('stash', n.id, n.name, x, y, TEX.chest, { originY: 0.8 });
        else if (n.id === 'waypoint') this.addInteractable('waypoint', n.id, n.name, x, y, TEX.waypoint, { flat: true, originY: 0.5 });
        else if (n.id === 'gate') this.addInteractable('gate', n.id, n.name, x, y, TEX.gateArch);
        else {
          this.addInteractable(n.id, n.id, n.name, x, y, TEX.npc, { tint: NPC_TINT[n.id] });
          if (n.id === 'smith') this.add.image(isoX(x + 0.9, y), isoY(x + 0.9, y), TEX.anvil).setOrigin(0.5, 0.8).setDepth(isoY(x + 0.9, y));
        }
      }
      if (c.fieldPortal) {
        const s = this.map.playerStart;
        this.addInteractable('portal', 'portal', '숲으로 가는 포탈', s.x + 2.2, s.y - 0.5, TEX.portal).sprite.setBlendMode(Phaser.BlendModes.ADD);
      }
      return;
    }
    const lm = this.map.landmarks;
    this.addInteractable('gate', 'gate', '야영지로 돌아가기', lm.gate.x + 0.5, lm.gate.y + 0.5, TEX.gateArch);
    this.addInteractable('waypoint', 'waypoint', '웨이포인트', lm.waypoint.x, lm.waypoint.y, TEX.waypoint, { flat: true, originY: 0.5 });
    this.addInteractable('altar', 'altar', '보스 제단', lm.altar.x, lm.altar.y - 2, TEX.altar, { originY: 0.8 });
    this.addInteractable('exit', 'exit', '봉인된 길', lm.exit.x, lm.exit.y, TEX.gateArch).sprite.setTint(0x806060);
    this.updateAltarLabel();
  }

  private updateAltarLabel(): void {
    if (this.area.kind !== 'field') return;
    const altar = this.interactables.find((i) => i.kind === 'altar');
    const exit = this.interactables.find((i) => i.kind === 'exit');
    const prog = actProgress(this.character, this.area.act);
    const kills = prog.subbossKills.length;
    if (altar) {
      const ready = kills >= this.area.subbosses.length;
      altar.label.setText(ready ? '보스 제단 (활성)' : `보스 제단 (${kills}/${this.area.subbosses.length})`).setColor(ready ? '#ff8060' : '#a09080');
    }
    if (exit) {
      exit.label.setText(prog.bossKilled ? '다음 액트로 가는 길' : '봉인된 길');
      if (prog.bossKilled) exit.sprite.clearTint();
    }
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

  refreshStats(): void {
    this.stats = deriveStats(this.character, this.currentBuffs());
    const p = this.player;
    p.maxHp = this.stats.maxHp;
    p.maxMana = this.stats.maxMana;
    p.hp = Math.min(p.hp, p.maxHp);
    p.mana = Math.min(p.mana, p.maxMana);
    // 장비가 바뀌면 강화 빛 효과 갱신
    const eq = this.character.equipment;
    const armorEnh = Math.max(0, ...(['armor', 'helm', 'gloves', 'boots', 'belt', 'offhand'] as const).map((k) => eq[k]?.enhance ?? 0));
    const key = `${eq.weapon?.uid ?? ''}:${eq.weapon?.enhance ?? 0}:${armorEnh}`;
    if (key !== this.equipKey) {
      this.equipKey = key;
      this.player.setEnhanceVisuals(eq.weapon?.enhance ?? 0, armorEnh);
    }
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
      this.toast('마나가 부족합니다', '#6f8cff');
    }
    return false;
  }

  toast(msg: string, color: string): void {
    this.game.events.emit('toast', msg, color);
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
      skill: (id) => (this.isTown ? null : this.skill(id)),
      spendMana: (a) => this.spendMana(a),
      onMeleeStrike: (spec, i, facing, focus) => this.onMeleeStrike(spec, i, facing, focus),
      onChannelTick: (id) => this.onChannelTick(id),
      onInstant: (id) => this.onInstant(id),
      onLeapLand: (id, x, y) => this.onLeapLand(id, x, y),
      onLine: (id, dir) => this.onLine(id, dir),
      onArriveAt: (tag) => {
        if (tag && typeof tag === 'object' && 'label' in tag && 'kind' in tag && 'sprite' in tag) this.useInteractable(tag as Interactable);
        else if (this.groundItems.has(tag as GroundEntry)) this.groundItems.pickUp(tag as GroundEntry, this.pickupHandlers);
      },
    };
    this.monsterWorld = {
      grid: this.map,
      flow: this.flow,
      rng: this.rng,
      player: this.player,
      onMonsterAttack: (m) => this.onMonsterAttack(m),
      onRangedAttack: (m) => this.onRangedAttack(m),
      onSummon: (m) => this.summonMinions(m, m.data.summon?.id ?? 'skeleton', m.data.summon?.count ?? 2, m.data.summon?.max ?? 5),
      onPattern: (m, id) => this.onPattern(m, id),
      alertPack: (m) => {
        for (const o of this.monsters) {
          if (o !== m && o.alive && o.pointIndex === m.pointIndex && Math.hypot(o.x - m.x, o.y - m.y) < 9) o.alert();
        }
      },
    };
    const c = this.character;
    this.pickupHandlers = {
      onGold: (amount) => {
        c.gold += amount;
        sfx.gold();
      },
      onItem: (item) => {
        if (!addToInventory(c, item)) {
          sfx.denied();
          this.toast('가방이 가득 찼습니다', '#c0a080');
          return false;
        }
        sfx.pickup();
        this.toast(`${item.name} 획득`, GRADES[item.grade].color);
        this.game.events.emit('changed');
        void Game.persist();
        return true;
      },
      onStone: (count) => {
        c.stones += count;
        sfx.pickup();
        this.toast(`${ENHANCE_STONE.name} 획득`, ENHANCE_STONE.color);
        void Game.persist();
      },
      onPotion: (kind) => {
        if (c.belt[kind] >= INVENTORY.beltMax) {
          sfx.denied();
          this.toast('벨트가 가득 찼습니다', '#c0a080');
          return false;
        }
        c.belt[kind]++;
        sfx.pickup();
        return true;
      },
      onProtect: (count) => {
        c.protectScrolls += count;
        sfx.pickup();
        this.toast('보호 주문서 획득', '#9ad0ff');
        void Game.persist();
      },
      onEssence: (id, name) => {
        c.essences[id] = (c.essences[id] ?? 0) + 1;
        sfx.stone();
        this.toast(`${name} 획득`, '#40ff80');
        void Game.persist();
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

  /** 마을 입구에서 멀수록 몹 레벨이 높다 */
  private zoneLevel(pos: Vec2): number {
    if (this.area.kind !== 'field') return 1;
    const g = this.map.landmarks.gate;
    const t = Math.min(1, Math.hypot(pos.x - g.x, pos.y - g.y) / this.maxSpawnDist);
    const L = this.area.monsterLevel;
    return Math.round(L.min + (L.max - L.min) * t);
  }

  private spawnPack(pointIndex: number, id: MonsterId, positions: Vec2[]): void {
    const level = this.zoneLevel(this.spawner!.pointPos(pointIndex));
    for (const pos of positions) this.getMonster().spawn(MONSTERS[id], pos.x, pos.y, pointIndex, level);
  }

  private spawnSubboss(slot: SubbossSlot): void {
    const m = this.getMonster();
    m.spawn(MONSTERS[slot.id], slot.pos.x, slot.pos.y, -1, slot.level);
    m.tag = slot.id;
    slot.monster = m;
    slot.respawnAt = null;
    // 호위 몹
    const minion = BOSS_PATTERNS.summon.minions[slot.id];
    if (minion) {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const p = { x: slot.pos.x + Math.cos(a) * 2.5, y: slot.pos.y + Math.sin(a) * 2.5 };
        if (isWalkable(this.map, p.x, p.y)) this.getMonster().spawn(MONSTERS[minion], p.x, p.y, -1, Math.max(1, slot.level - 1));
      }
    }
  }

  private summonMinions(m: Monster, id: MonsterId, count: number, max: number): void {
    const alive = this.monsters.filter((o) => o.alive && o.summoner === m).length;
    const n = Math.min(count, max - alive);
    const { sx, sy } = m.screenPos();
    this.effects.shockwave(sx, sy, 1.5, 0x8040ff, 0.4);
    for (let i = 0; i < n; i++) {
      const a = randRange(this.rng, 0, Math.PI * 2);
      const p = { x: m.x + Math.cos(a) * 1.5, y: m.y + Math.sin(a) * 1.5 };
      if (!isWalkable(this.map, p.x, p.y)) continue;
      const s = this.getMonster();
      s.spawn(MONSTERS[id], p.x, p.y, -1, Math.max(1, m.level - 1));
      s.summoner = m;
      s.alert();
      this.effects.dustBurst(isoX(p.x, p.y), isoY(p.x, p.y), 6);
    }
  }

  // ───────────── 전투 ─────────────

  private playerAttack(skillMul: number): AttackInput {
    const s = this.stats;
    return {
      weaponMin: s.weaponMin,
      weaponMax: s.weaponMax,
      enhanceMul: 1, // 강화 배율은 stats.weaponMin/Max에 이미 반영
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
      this.effects.slash(sx, sy - 28, angle, spec.reach * 0.9, lv >= 20 ? 0xff9070 : 0xffc890, 0.22);
      this.effects.shockwave(isoX(tx, ty), isoY(tx, ty), Math.max(1.4, v.p.splashRadius), lv >= 20 ? 0xff5040 : 0xffb070);
      this.effects.decal(TEX.crack, isoX(tx, ty), isoY(tx, ty), 4, lv >= 20 ? 1.2 : 0.8, 0.9);
      this.effects.dustBurst(isoX(tx, ty), isoY(tx, ty), 10);
      const s = FEEL.shake.heavy;
      this.cameras.main.shake(s.duration, s.intensity);
      if (tgt) this.applyHit(tgt, v.p.damage, 'heavy', normalize(tgt.x - p.x, tgt.y - p.y), v.p.stun);
      else sfx.heavyHit();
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
    this.effects.slash(sx, sy - 28, angle + (hitIndex % 2 ? 0.25 : 0), spec.reach, spec.id === 'doubleStrike' ? 0xffe0b0 : 0xffffff, 0.14);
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
        this.toast(`전투 함성: 피해 +${Math.round(v.p.dmgPct)}%`, '#ff8060');
        break;
      case 'frenzy':
        this.buffs.set(id, { t: v.p.duration, values: { atkSpdPct: v.p.atkSpd, moveSpdPct: v.p.moveSpd, crushingPct: v.p.crushing } });
        this.effects.shockwave(sx, sy, 2, 0xff2020, 0.45);
        this.effects.sparkBurst(sx, sy - 40, 20);
        this.toast('광폭화!', '#ff5040');
        break;
      case 'terror':
        this.effects.shockwave(sx, sy, v.p.radius, 0x8040ff, 0.6);
        for (const i of targetsInRadius(p, this.monsters, v.p.radius)) this.monsters[i].fear(v.p.duration);
        break;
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
    this.effects.decal(TEX.bloodDecal(Math.floor(Math.random() * 4)), sx, sy, FEEL.bloodLife, 1.2 * m.data.scale);
    this.effects.bloodBurst(sx, sy - 20, 16);

    // 뮤턴트: 잠시 후 폭발
    const burst = m.data.deathBurst;
    if (burst) {
      const x = m.x;
      const y = m.y;
      const dmgMin = m.damageMin * burst.damageMul;
      const dmgMax = m.damageMax * burst.damageMul;
      this.hazards.telegraph([{ x, y, r: burst.radius }], burst.delay, () => {
        this.effects.shockwave(isoX(x, y), isoY(x, y), burst.radius, 0x70e050, 0.4);
        this.effects.bloodBurst(isoX(x, y), isoY(x, y) - 20, 20);
        sfx.heavyHit();
        if (this.playerInside(x, y, burst.radius)) this.damagePlayer(randRange(this.rng, dmgMin, dmgMax), m.data.element, m.level);
      }, 0x70e050);
    }

    // 경험치 // [ONLINE] 경험치 지급은 서버가 확정 (파티 분배 포함)
    const exp = Math.max(1, Math.round(m.expValue * expPenaltyMul(c.level, m.level)));
    const levels = addExp(c, exp);
    if (levels > 0) this.onLevelUp(levels);

    // 준보스·보스 진행
    if (m.tag && this.area.kind === 'field') {
      const prog = actProgress(c, this.area.act);
      const slot = this.subbosses.find((s) => s.monster === m);
      if (slot) {
        slot.monster = null;
        slot.respawnAt = this.elapsed + randRange(this.rng, this.area.subbossRespawn.min, this.area.subbossRespawn.max);
        if (!prog.subbossKills.includes(slot.id)) prog.subbossKills.push(slot.id);
        this.toast(`${m.data.name} 처치! (${prog.subbossKills.length}/${this.area.subbosses.length})`, '#ffb060');
        if (prog.subbossKills.length >= this.area.subbosses.length) this.toast('보스 제단이 깨어났다', '#ff6040');
        this.updateAltarLabel();
        void Game.persist();
      }
      if (m === this.boss) this.onBossKilled(m);
    }

    // [ONLINE] 드랍 판정은 서버가 하고 결과만 내려준다.
    const drops = rollMonsterDrops(
      { monsterLevel: m.level, playerLevel: c.level, rank: m.rank, magicFindPct: this.stats.magicFindPct, goldFindPct: this.stats.goldFindPct },
      this.rng,
    );
    if (m.rank === 'boss' && this.area.kind === 'field') drops.push({ kind: 'essence', id: this.area.essence.id, name: this.area.essence.name });
    if (!drops.length) return;
    this.groundItems.spawnDrops(drops, m.x, m.y);
    if (drops.some((d) => d.kind === 'stone' || d.kind === 'essence')) sfx.stone();
    if (drops.some((d) => d.kind === 'item' || d.kind === 'potion')) sfx.itemDrop();
  }

  private onBossKilled(m: Monster): void {
    if (this.area.kind !== 'field') return;
    const prog = actProgress(this.character, this.area.act);
    prog.bossKilled = true;
    prog.bossKills++;
    this.boss = null;
    this.cameras.main.flash(600, 255, 220, 180);
    this.toast(`${m.data.name} 처치!`, '#ffd890');
    this.toast('다음 액트로 가는 길이 열렸다', '#ffd890');
    this.updateAltarLabel();
    void Game.persist();
  }

  private onLevelUp(levels: number): void {
    this.refreshStats();
    const p = this.player;
    p.hp = p.maxHp;
    p.mana = p.maxMana;
    const { sx, sy } = p.screenPos();
    this.effects.beam(sx, sy, 0xffd890);
    sfx.levelUp();
    this.toast(`레벨 업! Lv ${this.character.level}${levels > 1 ? ` (+${levels})` : ''}`, '#ffd890');
    this.game.events.emit('changed');
    void Game.persist();
  }

  private playerInside(x: number, y: number, r: number): boolean {
    const p = this.player;
    return p.alive && !p.isAirborne && (p.x - x) ** 2 + (p.y - y) ** 2 <= (r + p.radius) ** 2;
  }

  /** 플레이어 피해 (원소 저항 적용) */
  private damagePlayer(raw: number, element: Element, attackerLevel: number, showNumber = true): void {
    const p = this.player;
    if (!p.alive || p.isAirborne) return;
    let dmg: number;
    if (element === 'physical') {
      dmg = computeSimpleDamage(raw, raw, attackerLevel, this.stats.defense, this.rng);
    } else {
      const r = this.stats.resist;
      const res = element === 'fire' ? r.fire : element === 'cold' ? r.cold : element === 'light' ? r.light : r.poison;
      dmg = Math.max(showNumber ? 1 : 0, raw * (1 - Math.min(75, res) / 100));
    }
    const died = p.takeDamage(dmg);
    if (showNumber) {
      const { sx, sy } = p.screenPos();
      this.effects.damageNumber(sx, sy - 80, Math.round(dmg), 'playerHurt');
      this.effects.bloodBurst(sx, sy - 40, 5);
      sfx.playerHurt();
      const s = FEEL.shake.playerHurt;
      this.cameras.main.shake(s.duration, s.intensity);
    }
    if (died) this.onPlayerDeath();
  }

  private onPlayerDeath(): void {
    this.buffs.clear();
    this.potionEffects.clear();
    this.toast('쓰러졌습니다… 야영지에서 깨어납니다', '#ff4040');
    this.time.delayedCall(PLAYER_BASE.respawnDelay * 1000, () => this.goTo(this.isTown ? this.areaId : (this.area as FieldAreaData).town, 'death'));
  }

  private onMonsterAttack(m: Monster): void {
    if (this.player.isAirborne) return;
    this.damagePlayer(randRange(this.rng, m.damageMin, m.damageMax), m.data.element === 'physical' ? 'physical' : 'physical', m.level);
  }

  private onRangedAttack(m: Monster): void {
    const d = m.data;
    const p = this.player;
    if (d.pool && this.rng.next() < d.pool.chance) {
      const pool = d.pool;
      const x = p.x;
      const y = p.y;
      const dps = ((m.damageMin + m.damageMax) / 2) * pool.dpsMul;
      this.hazards.telegraph([{ x, y, r: pool.radius }], pool.warn, () => this.hazards.addPool(x, y, pool.radius, pool.duration, dps, d.element), 0x70e050);
      return;
    }
    if (!d.ranged) return;
    const dir = normalize(p.x - m.x, p.y - m.y);
    this.hazards.shoot(m.x + dir.x * 0.5, m.y + dir.y * 0.5, dir, d.ranged.projectile, d.ranged.speed, randRange(this.rng, m.damageMin, m.damageMax), d.element);
    sfx.swing();
  }

  // ───────────── 준보스·보스 패턴 ─────────────

  private patternDamage(m: Monster, mul: number): number {
    return randRange(this.rng, m.damageMin, m.damageMax) * mul;
  }

  private onPattern(m: Monster, id: BossPatternId): { duration: number; motion?: PatternMotion } {
    const p = this.player;
    const P = BOSS_PATTERNS;
    const el = m.data.element;
    const boom = (x: number, y: number, r: number, color: number) => {
      this.effects.shockwave(isoX(x, y), isoY(x, y), r, color, 0.4);
      this.effects.dustBurst(isoX(x, y), isoY(x, y), 10);
      this.effects.decal(TEX.crack, isoX(x, y), isoY(x, y), 3, r * 0.5, 0.8);
      const s = FEEL.shake.heavy;
      this.cameras.main.shake(s.duration, s.intensity);
      sfx.heavyHit();
    };
    switch (id) {
      case 'slam': {
        const c = P.slam;
        const x = m.x;
        const y = m.y;
        this.hazards.telegraph([{ x, y, r: c.radius }], c.warn, () => {
          boom(x, y, c.radius, 0xff6030);
          if (this.playerInside(x, y, c.radius)) this.damagePlayer(this.patternDamage(m, c.damageMul), 'physical', m.level);
        });
        return { duration: c.warn + 0.3 };
      }
      case 'charge': {
        const c = P.charge;
        const dir = normalize(p.x - m.x, p.y - m.y);
        let len = 0;
        while (len < c.length && isWalkable(this.map, m.x + dir.x * (len + 1), m.y + dir.y * (len + 1))) len += 0.5;
        const circles = [];
        for (let d = 0; d <= len; d += 1) circles.push({ x: m.x + dir.x * d, y: m.y + dir.y * d, r: c.width / 2 + 0.2 });
        const fx = m.x;
        const fy = m.y;
        const dur = Math.max(0.1, len / c.speed);
        this.hazards.telegraph(circles, c.warn, () => {
          sfx.shout();
          // 돌진 경로 위에 있으면 피해 (돌진이 끝날 때 판정)
          this.scheduled.push({
            t: dur * 0.6,
            run: () => {
              const t = Math.max(0, Math.min(len, (p.x - fx) * dir.x + (p.y - fy) * dir.y));
              const cx = fx + dir.x * t;
              const cy = fy + dir.y * t;
              if (this.playerInside(cx, cy, c.width / 2 + 0.3)) this.damagePlayer(this.patternDamage(m, c.damageMul), 'physical', m.level);
            },
          });
        });
        return { duration: c.warn + dur + 0.3, motion: { fx, fy, tx: fx + dir.x * len, ty: fy + dir.y * len, delay: c.warn, dur, t: 0, arc: false } };
      }
      case 'leapAt': {
        const c = P.leapAt;
        const tx = p.x;
        const ty = p.y;
        this.hazards.telegraph([{ x: tx, y: ty, r: c.radius }], c.warn, () => {
          boom(tx, ty, c.radius, 0xffa040);
          if (this.playerInside(tx, ty, c.radius)) this.damagePlayer(this.patternDamage(m, c.damageMul), 'physical', m.level);
        });
        return { duration: c.warn + 0.4, motion: { fx: m.x, fy: m.y, tx, ty, delay: c.warn - 0.45, dur: 0.45, t: 0, arc: true } };
      }
      case 'summon': {
        const c = P.summon;
        const minion = c.minions[m.data.id] ?? 'skeleton';
        this.hazards.telegraph([{ x: m.x, y: m.y, r: 2 }], c.warn, () => {
          sfx.shout();
          this.summonMinions(m, minion, c.count, 8);
        }, 0x8040ff);
        return { duration: c.warn + 0.2 };
      }
      case 'pools': {
        const c = P.pools;
        const circles = [{ x: p.x, y: p.y, r: c.radius }];
        for (let i = 1; i < c.count; i++) {
          const a = randRange(this.rng, 0, Math.PI * 2);
          const d = randRange(this.rng, 1, c.spread);
          circles.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, r: c.radius });
        }
        const dps = ((m.damageMin + m.damageMax) / 2) * c.dpsMul;
        this.hazards.telegraph(circles, c.warn, () => {
          for (const ci of circles) this.hazards.addPool(ci.x, ci.y, ci.r, c.duration, dps, 'poison');
        }, 0x70e050);
        return { duration: c.warn * 0.6 };
      }
      case 'volley': {
        const c = P.volley;
        this.scheduled.push({
          t: 0.45,
          run: () => {
            const base = Math.atan2(p.y - m.y, p.x - m.x);
            const spread = (c.spreadDeg * Math.PI) / 180;
            for (let i = 0; i < c.count; i++) {
              const a = base - spread / 2 + (spread * i) / (c.count - 1);
              this.hazards.shoot(m.x, m.y, { x: Math.cos(a), y: Math.sin(a) }, c.projectile, c.speed, this.patternDamage(m, 0.8), el);
            }
            sfx.swing();
          },
        });
        return { duration: 0.8 };
      }
      case 'ring': {
        const c = P.ring;
        this.hazards.telegraph([{ x: m.x, y: m.y, r: 1.2 }], 0.6, () => {
          for (let i = 0; i < c.count; i++) {
            const a = (i / c.count) * Math.PI * 2;
            this.hazards.shoot(m.x, m.y, { x: Math.cos(a), y: Math.sin(a) }, c.projectile, c.speed, this.patternDamage(m, 0.8), el);
          }
          sfx.shout();
        }, 0xa050ff);
        return { duration: 1 };
      }
      case 'rootLine': {
        const c = P.rootLine;
        const dir = normalize(p.x - m.x, p.y - m.y);
        for (let k = 0; k < c.count; k++) {
          const x = m.x + dir.x * (1.5 + k * c.spacing);
          const y = m.y + dir.y * (1.5 + k * c.spacing);
          if (!isWalkable(this.map, x, y)) break;
          this.hazards.telegraph([{ x, y, r: c.radius }], c.warn + k * c.step, () => {
            boom(x, y, c.radius, 0x90ff40);
            if (this.playerInside(x, y, c.radius)) this.damagePlayer(this.patternDamage(m, c.damageMul), 'physical', m.level);
          }, 0x90ff40);
        }
        return { duration: c.warn + c.count * c.step + 0.2 };
      }
    }
    return { duration: 0.5 };
  }

  // ───────────── 물약·주문서 ─────────────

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

  /** 마을 귀환 주문서: 그 자리에 포탈을 열고 마을로 */
  useTownScroll(): void {
    const c = this.character;
    if (this.area.kind !== 'field') {
      this.toast('마을에서는 쓸 수 없습니다', '#a09080');
      return;
    }
    if (c.belt.town <= 0) {
      sfx.denied();
      this.toast('마을 귀환 주문서가 없습니다 (잡화점)', '#a09080');
      return;
    }
    if (!this.player.alive) return;
    c.belt.town--;
    c.fieldPortal = { area: this.areaId, x: this.player.x, y: this.player.y };
    const { sx, sy } = this.player.screenPos();
    this.add.image(sx, sy, TEX.portal).setOrigin(0.5, 0.9).setBlendMode(Phaser.BlendModes.ADD).setDepth(sy + 1);
    sfx.portal();
    this.goTo(this.area.town, 'portal');
  }

  // ───────────── 상호작용 (NPC·시설) ─────────────

  tryTapLabel(screenX: number, screenY: number): boolean {
    const wp = this.cameras.main.getWorldPoint(screenX, screenY);
    const pad = 10;
    for (const it of this.interactables) {
      const b = it.label.getBounds();
      if (wp.x >= b.x - pad && wp.x <= b.right + pad && wp.y >= b.y - pad && wp.y <= b.bottom + pad) {
        this.approachInteractable(it);
        return true;
      }
    }
    const e = this.groundItems.labelAt(wp.x, wp.y);
    if (!e) return false;
    const pos = this.groundItems.positionOf(e);
    if (Math.hypot(pos.x - this.player.x, pos.y - this.player.y) <= DROPS.itemPickupRange) this.groundItems.pickUp(e, this.pickupHandlers);
    else this.player.setWalkTo(pos.x, pos.y, e);
    return true;
  }

  private approachInteractable(it: Interactable): void {
    const p = this.player;
    if (Math.hypot(it.x - p.x, it.y - p.y) <= TOWN.useRange + 0.6) {
      this.useInteractable(it);
      return;
    }
    // 시설 바로 앞까지 걸어간다
    const dir = normalize(p.x - it.x, p.y - it.y);
    let tx = it.x + dir.x * 1.2;
    let ty = it.y + dir.y * 1.2;
    if (!isWalkable(this.map, tx, ty)) {
      tx = it.x + 1.2;
      ty = it.y + 1.2;
    }
    p.setWalkTo(tx, ty, it);
  }

  private useInteractable(it: Interactable): void {
    const c = this.character;
    switch (it.kind) {
      case 'gate':
        if (this.area.kind === 'town') this.goTo(this.area.field, 'gate');
        else this.goTo(this.area.town, 'gate');
        return;
      case 'portal':
        if (c.fieldPortal) this.goTo(c.fieldPortal.area as AreaId, 'portal');
        return;
      case 'waypoint':
        this.activateWaypoint(this.isTown ? `wp_${this.areaId}` : `wp_${this.areaId}`, true);
        this.game.events.emit('open-panel', 'waypoint');
        return;
      case 'altar':
        this.useAltar();
        return;
      case 'exit': {
        const prog = this.area.kind === 'field' ? actProgress(c, this.area.act) : null;
        if (prog?.bossKilled) this.toast('2액트는 Phase 6에서 열립니다', '#ffd890');
        else this.toast('봉인되어 있다. 숲의 타락자를 처치해야 한다', '#a09080');
        return;
      }
      default:
        this.game.events.emit('open-panel', it.kind);
    }
  }

  private activateWaypoint(id: string, announce: boolean): void {
    const c = this.character;
    if (c.waypoints.includes(id)) return;
    c.waypoints.push(id);
    if (announce || !id.endsWith('Town')) {
      sfx.portal();
      this.toast('웨이포인트 활성화', '#80c0ff');
    }
    void Game.persist();
  }

  /** 웨이포인트로 이동 */
  travelTo(wpId: string): void {
    const wp = WAYPOINTS.find((w) => w.id === wpId);
    if (!wp || !this.character.waypoints.includes(wpId)) return;
    if (wp.area === this.areaId && this.isTown) return;
    sfx.portal();
    this.goTo(wp.area, 'waypoint');
  }

  private useAltar(): void {
    if (this.area.kind !== 'field') return;
    const prog = actProgress(this.character, this.area.act);
    if (this.boss?.alive) {
      this.toast('보스가 이미 깨어나 있다', '#ff6040');
      return;
    }
    if (prog.subbossKills.length < this.area.subbosses.length) {
      const left = this.area.subbosses.filter((s) => !prog.subbossKills.includes(s.id)).map((s) => MONSTERS[s.id].name);
      this.toast(`제단이 잠들어 있다. 남은 준보스: ${left.join(', ')}`, '#a09080');
      return;
    }
    // 소환: 재소환하려면 준보스를 다시 처치해야 한다
    prog.subbossKills = [];
    this.updateAltarLabel();
    void Game.persist();
    const lm = this.map.landmarks.altar;
    const bossData = this.area.boss;
    sfx.shout();
    this.toast(`${MONSTERS[bossData.id].name}이(가) 깨어난다…`, '#ff4030');
    this.cameras.main.shake(1200, 0.004);
    this.hazards.telegraph([{ x: lm.x, y: lm.y + 1, r: 3 }], 1.6, () => {
      const m = this.getMonster();
      m.spawn(MONSTERS[bossData.id], lm.x, lm.y + 1, -1, bossData.level);
      m.tag = bossData.id;
      m.alert();
      this.boss = m;
      this.effects.shockwave(isoX(lm.x, lm.y + 1), isoY(lm.x, lm.y + 1), 4, 0xff3010, 0.6);
      sfx.bossRoar();
    }, 0xff3010);
  }

  // ───────────── 지역 이동 ─────────────

  goTo(area: AreaId, entry: Entry): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.paused = true;
    this.cameras.main.fadeOut(400, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      if (entry === 'death') this.registry.remove('vitals');
      this.scene.restart({ area, entry });
    });
  }

  /** 가방에서 버린 아이템을 발밑에 떨어뜨린다 */
  dropOnGround(item: Item): void {
    this.groundItems.spawnDrops([{ kind: 'item', item }], this.player.x, this.player.y);
  }

  // ───────────── 미니맵·UI용 정보 ─────────────

  markers(): MapMarker[] {
    const out: MapMarker[] = [];
    for (const it of this.interactables) {
      const kind = it.kind === 'altar' ? (this.altarReady() ? 'altarActive' : 'altar') : it.kind === 'exit' ? 'exit' : it.kind === 'waypoint' ? 'waypoint' : it.kind === 'gate' ? 'gate' : it.kind === 'portal' ? 'portal' : 'npc';
      out.push({ x: it.x, y: it.y, kind });
    }
    for (const s of this.subbosses) out.push({ x: s.pos.x, y: s.pos.y, kind: s.monster?.alive ? 'subboss' : 'subbossDead' });
    if (this.boss?.alive) out.push({ x: this.boss.x, y: this.boss.y, kind: 'boss' });
    out.push({ x: this.player.x, y: this.player.y, kind: 'player' });
    return out;
  }

  private altarReady(): boolean {
    if (this.area.kind !== 'field') return false;
    return actProgress(this.character, this.area.act).subbossKills.length >= this.area.subbosses.length;
  }

  /** 화면 위 큰 체력바에 보여줄 준보스·보스 */
  engagedBoss(): Monster | null {
    let best: Monster | null = null;
    let bd = 15;
    for (const m of this.monsters) {
      if (!m.alive || !m.isBossLike) continue;
      const d = Math.hypot(m.x - this.player.x, m.y - this.player.y);
      if (d < bd) {
        bd = d;
        best = m;
      }
    }
    return best;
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
    for (let i = 0; i < count; i++) if (addToInventory(this.character, generateItem(lv, grade, this.rng))) given++;
    this.toast(`${GRADES[grade].name} 아이템 ${given}개 받음`, GRADES[grade].color);
    this.game.events.emit('changed');
    void Game.persist();
  }

  debugFill(): void {
    const c = this.character;
    c.belt.hp = c.belt.mp = INVENTORY.beltMax;
    c.belt.town = Math.max(c.belt.town, 5);
    c.stones += 20;
    c.protectScrolls += 3;
    c.gold += 20000;
    this.player.hp = this.player.maxHp;
    this.player.mana = this.player.maxMana;
    void Game.persist();
  }

  /** 테스트: 준보스 처치 완료 상태로 */
  debugUnlockAltar(): void {
    if (this.area.kind !== 'field') {
      this.toast('필드에서 눌러 주세요', '#a09080');
      return;
    }
    actProgress(this.character, this.area.act).subbossKills = this.area.subbosses.map((s) => s.id);
    this.updateAltarLabel();
    this.toast('보스 제단 활성화 (테스트)', '#ff8060');
  }

  // ───────────── 매 프레임 ─────────────

  update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    const input = this.input2;
    const { sx: psx, sy: psy } = this.player.screenPos();
    if (this.paused) {
      input.attackPressed = false;
      input.skillPressed.fill(false);
      input.skillReleased.fill(false);
      this.renderLights(0, psx, psy);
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

    if (!this.isTown) this.updateMonsters(dt, simDt);

    this.hazards.update(simDt, this.map, { x: this.player.x, y: this.player.y, radius: this.player.radius, alive: this.player.alive, invulnerable: this.player.isAirborne }, (dmg, el) => this.onHazardHit(dmg, el), this.lighting);
    this.groundItems.update(dt, this.player.x, this.player.y, this.player.alive, this.lighting, this.pickupHandlers, this.elapsed);
    this.effects.update(dt);
    this.updateFog(dt);
    this.updateCamera(dt);
    this.drawAim();
    this.checkProximity();

    const sp = this.player.weaponSparkle();
    if (sp && Math.random() < dt * 6) this.effects.sparkBurst(sp.sx, sp.sy, 1);

    // 늑대 울음 (1액트 분위기)
    if (!this.isTown) {
      this.howlT -= dt;
      if (this.howlT <= 0) {
        this.howlT = randRange(this.rng, 35, 70);
        sfx.howl();
      }
    }
    const { sx, sy } = this.player.screenPos();
    this.renderLights(dt, sx, sy);
  }

  private renderLights(dt: number, sx: number, sy: number): void {
    if (this.player.isChanneling) this.lighting.addLight(sx, sy - 20, LIGHTING.effectGlowRadius, 0.5);
    for (const l of this.lightProps) this.lighting.addLight(l.sx, l.sy, l.r * (0.95 + Math.sin(this.elapsed * 9 + l.sx) * 0.05), 1);
    for (const it of this.interactables) {
      if (it.kind === 'portal' || it.kind === 'waypoint') this.lighting.addLight(isoX(it.x, it.y), isoY(it.x, it.y) - 20, 150, 0.8);
      if (it.kind === 'altar' && this.altarReady()) this.lighting.addLight(isoX(it.x, it.y), isoY(it.x, it.y) - 30, 200, 0.8);
    }
    this.lighting.render(dt, sx, sy - 30, this.isTown ? TOWN.darkness : LIGHTING.darkness);
  }

  private updateMonsters(dt: number, simDt: number): void {
    // 멀리 있는 몹은 쉬게 한다 (성능)
    this.sleepCheckT -= dt;
    if (this.sleepCheckT <= 0) {
      this.sleepCheckT = 0.5;
      const p = this.player;
      const sd2 = SPAWN.sleepDistance ** 2;
      for (const m of this.monsters) {
        if (!m.alive) continue;
        m.setAsleep((m.x - p.x) ** 2 + (m.y - p.y) ** 2 > sd2);
      }
    }
    for (const m of this.monsters) if (!m.asleep) m.update(simDt, this.monsterWorld);
    if (simDt > 0) this.separateBodies();

    this.spawnCheckT -= dt;
    if (this.spawnCheckT <= 0 && this.spawner) {
      this.spawnCheckT = 1;
      const counts = new Array(this.spawner.pointCount).fill(0);
      let total = 0;
      for (const m of this.monsters) {
        if (m.alive) {
          total++;
          if (m.pointIndex >= 0) counts[m.pointIndex]++;
        }
      }
      for (const req of this.spawner.update(this.elapsed, this.player, (i) => counts[i], total)) this.spawnPack(req.pointIndex, req.monsterId, req.positions);
      // 준보스 리젠 (3~5분)
      for (const s of this.subbosses) {
        if (s.monster || s.respawnAt === null || this.elapsed < s.respawnAt) continue;
        if (Math.hypot(s.pos.x - this.player.x, s.pos.y - this.player.y) < SPAWN.minDistanceFromPlayer) continue;
        this.spawnSubboss(s);
      }
    }
  }

  private onHazardHit(dmg: number, el: Element): void {
    if (dmg >= 1) {
      this.damagePlayer(dmg, el, this.character.level);
      return;
    }
    // 장판 지속 피해: 모아서 표시
    this.dotAcc += dmg;
    this.damagePlayer(dmg, el, 1, false);
    this.dotT -= 1 / 60;
    if (this.dotAcc >= 1 && this.dotT <= 0) {
      const { sx, sy } = this.player.screenPos();
      this.effects.damageNumber(sx, sy - 80, Math.round(this.dotAcc), 'playerHurt');
      this.dotAcc = 0;
      this.dotT = 0.4;
    }
  }

  /** 웨이포인트에 가까이 가면 자동 활성화 */
  private checkProximity(): void {
    if (this.isTown) return;
    const wp = this.interactables.find((i) => i.kind === 'waypoint');
    if (wp && Math.hypot(wp.x - this.player.x, wp.y - this.player.y) < 3) this.activateWaypoint(`wp_${this.areaId}`, true);
  }

  private tickBuffsAndRegen(dt: number): void {
    for (const [id, b] of this.buffs) {
      b.t -= dt;
      if (b.t <= 0) this.buffs.delete(id);
    }
    const p = this.player;
    if (!p.alive) return;
    const mul = this.isTown ? TOWN.regenMul : 1;
    p.hp = Math.min(p.maxHp, p.hp + this.stats.hpRegen * mul * dt);
    p.mana = Math.min(p.maxMana, p.mana + this.stats.manaRegen * mul * dt);
    for (const [kind, e] of this.potionEffects) {
      const step = Math.min(dt, e.t);
      e.t -= dt;
      if (kind === 'hp') p.hp = Math.min(p.maxHp, p.hp + e.perSec * step);
      else p.mana = Math.min(p.maxMana, p.mana + e.perSec * step);
      if (e.t <= 0) this.potionEffects.delete(kind);
    }
  }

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
      const color = p.mana >= v.mana ? 0xffc070 : 0x6080ff;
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
    const rw = r * ISO_UNIT;
    g.lineStyle(3, color, 0.9).strokeEllipse(sx, sy, rw * 2, rw);
    g.fillStyle(color, 0.15).fillEllipse(sx, sy, rw * 2, rw);
  }

  private separateBodies(): void {
    const ms = this.monsters;
    const p = this.player;
    const passThrough = p.isChanneling || p.isAirborne;
    for (let i = 0; i < ms.length; i++) {
      const a = ms[i];
      if (!a.alive || a.asleep) continue;
      for (let j = i + 1; j < ms.length; j++) {
        const b = ms[j];
        if (b.alive && !b.asleep) a.separate(b);
      }
      if (p.alive && !passThrough) {
        const dx = a.x - p.x;
        const dy = a.y - p.y;
        const min = a.radius + p.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 < min * min && d2 > 1e-8) {
          const d = Math.sqrt(d2);
          const push = min - d;
          const heavy = a.data.knockbackResist >= 0.8;
          a.x += (dx / d) * push * (heavy ? 0.1 : 0.8);
          a.y += (dy / d) * push * (heavy ? 0.1 : 0.8);
          p.x -= (dx / d) * push * (heavy ? 0.9 : 0.2);
          p.y -= (dy / d) * push * (heavy ? 0.9 : 0.2);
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
    const vw = cam.width / cam.zoom;
    const vh = cam.height / cam.zoom;
    const view = new Phaser.Geom.Rectangle(cam.scrollX + (cam.width - vw) / 2, cam.scrollY + (cam.height - vh) / 2, vw, vh);
    this.ground.cull(view);
    this.props.cull(view);
    this.props.fadeOccluders(sx, sy - 30);
  }
}
