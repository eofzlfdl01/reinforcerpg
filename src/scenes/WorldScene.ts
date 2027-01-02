// 월드 장면: 마을 또는 필드 하나를 그린다. 지역을 옮기면 이 장면을 다시 시작한다.
// 계산(피해, 드랍, 경험치, 스탯, 스킬 수치, 강화)은 src/core/ 에, 수치는 src/data/ 에 있다.

import Phaser from 'phaser';
import { BLENDER_PREFIX, weaponTierOf } from '../data/art';
import { RIFT } from '../data/spawn';
import { classWeapon, onQuestKill, questState, questTarget } from '../core/quests';
import { addRiftKeys, bossRiftKeys, lordRiftKey, riftKeyCount, riftKeyNeeded, riftKeyReady, riftWaiting, useRiftKey } from '../core/riftKey';
import { altarAwake, altarBossDown, altarCount, guardDown, killGuard } from '../core/altar';
import { riftGift } from '../core/riftGift';
import { lordVisitDue, openHard, switchDifficulty } from '../core/lordVisit';
import { HARD_TOWN, VISIT_SPOT } from '../data/lordVisit';
import { LordVisit } from './lordVisit';
import { GateCall } from '../render/gateCall';
import { Scar } from '../render/scar';
import { RIFT_KEY } from '../data/riftKey';
import { GUIDE_CHECK_SEC } from '../data/guide';
import { claimGuide, nextGuide } from '../core/guide';
import { COACHED, RIFT_CALL } from '../data/guide';
import { giftHtml, showGuidePopup, todoHtml } from '../ui/Tutorial';
import { fullSetLevel } from '../core/enhance';
import { GOLD_STONE, NINE_PREVIEW_SEC, PROTECT_SCROLL } from '../data/enhance';
import { QUESTS, QUEST_LOOT } from '../data/quests';
import { MinionManager, type Minion } from '../entities/Minions';
import { Spirit } from '../entities/Spirit';
import { ECHO, FUSE, RAGE_END, SPIRIT } from '../data/awakenings';
import { awakeningOf, fusePartner, lastSkills } from '../core/awaken';
import { awakenStart, graceTouch, mergeBurst, mergeGather, rageBurst, rageGather, soulDrain, spiritBurst, spiritSplit, spiritSweep } from '../render/awakenFx';
import { mobSheetKey } from '../data/mobArt';
import { PETS, type PetId } from '../data/pets';
import { petBlocked, petTakes } from '../core/petPick';
import { MINIONS, type MinionKind } from '../data/minions';
import { armorLookOf } from '../data/armorLooks';
import { GROUND_ART, heroHelmOf, heroLooksOf } from '../data/art';
import { dropSkins, queueHeroAtlases, queuePortraitParts, readLabels } from '../render/heroLoad';
import { bossFxOf } from '../data/bossFx';
import { queueBossFx } from '../render/bossFx';
import { queueBossSheets } from '../render/bossLoad';
import { fieldMobs, queueMobSheets } from '../render/mobLoad';
import { BossSkills } from './bossSkills';
import { playRiftEntry } from './riftEntry';
import { FOOTSTEP_BY_THEME, FOOTSTEP_INTERVAL } from '../data/audio';
import { music } from '../audio/music';
import { sfx } from '../audio/sfx';
import { ACT_COUNT, AREAS, FIELD_ZONES, PODIUM, WAYPOINTS, type AreaId, type FieldAreaData, type NpcData, type TownAreaData } from '../data/areas';
import { ACT_LEVELS, ACT_MUL, DIFFICULTY, FIELD_DENSITY } from '../data/difficulty';
import { ELITE, ELITE_AFFIXES } from '../data/elites';
import { RIFT_THEMES } from '../data/riftThemes';
import { THEMES, type ThemeData } from '../data/themes';
import { ACT_GATE_MOVE, ACT_GATE_SCALE, PROP_FOOT, TOWN_GATE, CAMERA, FOG, LIGHTING, PODIUM_VIEW, TOWN } from '../data/display';
import { COMBAT, CHEAT_DEATH } from '../data/combat';
import { DROPS } from '../data/drops';
import { FEEL } from '../data/feel';
import { ENHANCE_STONE, GRADES, type ItemGrade } from '../data/items';
import { HARD_SHARED } from '../data/hardSkills';
import { BOSS_PATTERNS, boltOf, MONSTERS, type BossPatternId, type Element, type MonsterData, type MonsterId, DEATH_BURST_JITTER } from '../data/monsters';
import { DEATH_PENALTY, PLAYER_BASE } from '../data/player';
import { AUTO_POTION, POTIONS, POTION_COOLDOWN, type PotionKind } from '../data/potions';
import { BASIC_ATTACK, SKILLS, classSkills, SKILL_BALANCE, SKILL_MAX_LEVEL, isPacedSkill, isToggleSkill, hasOwnButton, type LearnableSkillId } from '../data/skills';
import { BUFF_LOOK, ECHO_LOOK, FROST_IMAGES, FROST_SHEETS, FX_SHEETS, GRASP_LOOK, SHOT_LOOK, SMALL_BURST, WARD_LOOK, type ShotLook } from '../data/skillFx';
import { WARN, warnOf } from '../data/warnFx';
import { GroundLayer } from '../render/groundLayer';
import { SKILL_TRAIT, type Trait, TRAITS } from '../data/elements';
import { addBurn, addCold, addShock, tickTraits } from '../core/elements';
import { josa } from '../core/josa';
import { SkillFx } from '../render/skillFx';
import { BladeTrail } from '../render/bladeTrail';
import { BLADE_SWINGS, TRAIL_LOOK, type SwingAnim, type TrailId } from '../data/bladeTrail';
import { CASTER_CLASSES, CLASSES, isPaced, PACE, RANGED_BASIC } from '../data/classes';
import { SPAWN } from '../data/spawn';
import { actProgress, tickActTime, addExp, addToInventory, expPenaltyMul, levelUp, wpKey, type Character } from '../core/character';
import { isWalkable, shove } from '../core/collision';
import { computeDamage, computeSimpleDamage, type AttackInput } from '../core/combat';
import { againDrops, rollMonsterDrops, type DropContext, type DropResult } from '../core/drops';
import { chestDrops, pickHiddenSpots, thiefDrip, thiefDrops } from '../core/fieldEvents';
import { CHEST, THIEF, thiefData } from '../data/fieldEvents';
import { ensureThiefTexture } from '../render/goldThief';
import { FlowField } from '../core/flowfield';
import { dropLevel, wearLevel } from '../core/gearLevel';
import { generateItem, type Item } from '../core/items';
import { generateFieldMap, generateTownMap, type FieldMap } from '../core/mapgen';
import { chance, mathRng, randInt, randRange, SeededRng } from '../core/rng';
import { applySynergy, skillCooldown, skillValues, stormGap, synergyPct, type SkillValues } from '../core/skillcalc';
import { quakeSpots } from '../core/quake';
import { PackCount, Spawner, type PointSnapshot, type SpawnRequest } from '../core/spawner';
import { riftArea, rollRift, type RiftRoll } from '../core/riftRoll';
import { riftItemsToKeep, riftVitals, riftOnStart, type RiftRun } from '../core/riftRun';
import { packGear, usedTest, type RankRow } from '../core/rank';
import { townArtOf, townBlocks } from '../core/town';
import { GATE_FIRE, PODIUM_SCALE, RIFT_GATE, RIFT_POSE, TOWN_ART } from '../data/townArt';
import { LivePool, townFire, type Live } from '../render/live';
import { hitStuff } from '../data/hitLook';
import { STATUES } from '../data/rank';
import { Rank } from '../game/rank';
import { PodiumHero } from '../render/podiumHero';
import { showFloorPrize, showGift } from '../ui/floorPrize';
import { bossBonus, intruderBonus, stoneRate } from '../core/riftBonus';
import { clearFloor, floorMul, floorsIn, isLordFloor, pickedFloor, rollCount } from '../core/riftFloor';
import { bossOf } from '../core/bossKit';
import { fmtRiftRecord, fmtRiftTime, isSwallowed, recordRift, riftBossData, riftMod, riftSheet, riftWeek, rollIntruder, rollRiftBosses, type RiftBoss } from '../core/riftWeek';
import { RIFT_FLOOR } from '../data/riftFloor';
import { RIFT_BOSS, RIFT_INTRUDER, type RiftMod } from '../data/riftWeek';
import { placeFires, weeklyArea, weeklyBoss, weeklyBossData, weeklyWin, type WeeklyBoss } from '../core/weeklyBoss';
import { ARENA_FIRES, WEEKLY_BOSS } from '../data/weeklyBoss';
import { pickSpawnPoints, pickSpotInClock, reachableFrom, type Avoid, type Clock } from '../core/placement';
import { deriveStats, skillLevelOf, spellPower, type Buffs, type DerivedStats } from '../core/stats';
import { targetsInArc, targetsInRadius, type Targetable } from '../core/targeting';
import { normalize, type Vec2 } from '../core/vec';
import { GroundItems, type GroundEntry, type GroundSnapshot, type PickupHandlers } from '../entities/GroundItems';
import { Hazards } from '../entities/Hazards';
import { Monster, type MonsterWorld, type PatternMotion, type SpawnMods } from '../entities/Monster';
import { Pet } from '../entities/Pet';
import { Player, type MeleeSpec, type PlayerWorld } from '../entities/Player';
import { PlayerAttacks, type HitSpec } from '../entities/PlayerAttacks';
import { Game } from '../game/state';
import { Settings, vibrate } from '../game/settings';
import { createInputState, type InputState } from '../input/inputState';
import { Effects } from '../render/effects';
import { GroundRenderer } from '../render/ground';
import { ISO_UNIT, isoX, isoY, screenDirToWorld } from '../render/iso';
import { LAYER } from '../render/layers';
import { Lighting } from '../render/lighting';
import type { MapMarker } from '../render/minimap';
import { PropRenderer } from '../render/props';
import { TEX, tilesKey } from '../render/textures';
import { itemIcon, itemIconUrl, weaponCanvas } from '../render/icons';

/**
 * 마을 귀환 주문서로 잠깐 다녀올 때 필드 상태 (유저 결정): 포탈로 돌아오면 잡은 몹·준보스 위치 그대로,
 * 입구·웨이포인트로 새로 들어오면 새 필드. 메모리에만 둔다 (게임을 껐다 켜면 새 필드).
 */
/** 필드에서 쓰러졌을 때 바닥에 있던 것 (같은 필드에서 다시 일어나므로 그대로 둠) */
let DEATH_ITEMS: { area: AreaId; items: GroundSnapshot[] } | null = null;
let FIELD_SNAPSHOT: { area: AreaId; difficulty: string; points: PointSnapshot[]; subbosses: { pos: Vec2; dead: boolean; level: number; hpPct: number }[]; boss: { pos: Vec2; hpPct: number } | null; items: GroundSnapshot[]; chests: { pos: Vec2; cursed: boolean }[]; thief: Vec2 | null } | null = null;

/** 원거리 몹 피해 배율 (스킬 쓰는 동안 맞고 죽는 문제, 유저 피드백) */
const RANGED_MONSTER_DAMAGE = 0.8;

type FeelKind = 'basic' | 'heavy' | 'whirl';
export type Entry = 'start' | 'gate' | 'waypoint' | 'portal' | 'death';

/** 시간이 정해진 강화 (각성기) */
interface ActiveBuff {
  t: number;
  values: Partial<Buffs>;
  /** 주는 최종 피해 +% */
  finalPct?: number;
}

interface Scheduled {
  t: number;
  run: () => void;
}

export interface Interactable {
  id: string;
  kind: NpcData['id'] | 'altar' | 'exit' | 'chest' | 'statue';
  x: number;
  y: number;
  label: Phaser.GameObjects.Text;
  sprite: Phaser.GameObjects.Image;
  /** 이름표 말고도 눌러지는 자리 (단상 위 사람, 균열 문) */
  hit?: Phaser.Geom.Rectangle;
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
  private attacks!: PlayerAttacks;
  player!: Player;
  private monsters: Monster[] = [];
  /** 강령술사 소환수 */
  private minions!: MinionManager;
  private spawner: Spawner | null = null;
  private groundItems!: GroundItems;
  private pet: Pet | null = null;
  /** 가방 때문에 펫이 못 줍는다고 이 구역에서 이미 알린 것 */
  private petTold = new Set<string>();
  private petTellT = 0;
  private petAsked: PetId | null = null;
  private fog: { img: Phaser.GameObjects.Image; x: number; y: number; vx: number; vy: number }[] = [];
  /** 스킬을 겨눈 자리 (바닥 그림) */
  private aimLayer!: GroundLayer;
  private aimMarks: Phaser.GameObjects.Image[] = [];
  readonly interactables: Interactable[] = [];
  private subbosses: SubbossSlot[] = [];
  private boss: Monster | null = null;
  private lightProps: { sx: number; sy: number; r: number }[] = [];
  private glowPools: { sx: number; sy: number }[] = [];
  /** 저주: 받는 피해 증가 */
  private curseT = 0;
  /** 이번 프레임에 흡수한 양 (상한 적용 전) */
  private leechHp = 0;
  /** 타격 시 회복이 이어지는 남은 시간 (초) */
  private hitRecoverT = 0;
  /** 어둠 사냥: 둘레가 어두워진 정도 (0~1) */
  private dimK = 0;
  /** 냉기에 맞으면 잠깐 느려짐 */
  chillT = 0;
  /** 물거품에 갇혀 걷지 못하는 남은 시간 */
  private holdT = 0;
  chillPct = 0;
  private cursePct = 0;

  private hitstopT = 0;
  private elapsed = 0;
  private spawnCheckT = 0;
  /** 균열: 남은 무리 수 (알림용), 군주를 불렀는지, 잡았는지 */
  /** 이어할 균열 (없으면 null) */
  private riftResume: RiftRun | null = null;
  private riftSaveT = 0;
  private riftLeft = -1;
  private riftBossCalled = false;
  private riftBossDone = false;
  /** 마지막에 쓰러진 몹들의 자리 (새것이 앞): 여기서 빛이 빠져나와 보스를 깨운다 */
  private riftDead: Vec2[] = [];
  /** 이번 균열의 보스들 (subbosses 와 같은 순서) */
  private riftBosses: RiftBoss[] = [];
  /** 이번(또는 바로 앞) 균열의 땅·맵·몹 */
  private riftRoll: RiftRoll | null = null;
  private riftWeekNo = 0;
  /** 몇 층 (층이 없는 일반 균열·필드는 0) */
  private riftFloor = 0;
  /** 걸린 시간 (초). null = 재지 않음 */
  private riftSec: number | null = null;
  /** 주간 보스 결투장: 이번 보스와 들어온 주. test = 테스트 도구로 부른 보스 (이겨도 보상 없음) */
  private weekly: (WeeklyBoss & { week: number; test: boolean }) | null = null;
  /** 앞 장면을 그린 진짜 시각 (균열 시간은 게임이 느려져도 진짜 시간으로) */
  private realAt = 0;
  private realDt = 0;
  private sleepCheckT = 0;
  private bladeTrail!: BladeTrail;
  private leapSwung = false;
  private noManaT = 0;
  private dotAcc = 0;
  private dotT = 0;
  private transitioning = false;
  private howlT = 30;
  private rng = mathRng; // [ONLINE] 전투·드랍 난수는 서버에서 굴린다.
  readonly buffs = new Map<LearnableSkillId, ActiveBuff>();
  readonly potionEffects = new Map<PotionKind, { perSec: number; t: number }>();
  /** 물약 재사용 대기 남은 시간 (초) */
  readonly potionCooldown: Record<PotionKind, number> = { hp: 0, mp: 0 };
  private scheduled: Scheduled[] = [];
  private maxSpawnDist = 1;
  private equipKey = '';

  /** 사람꼴 보스 기술 */
  private bossSkills!: BossSkills;
  /** 이번 균열에 난입 보스가 아직 남아 있음 / 지금 나온 난입 보스 */
  private intruder = false;
  private intruderMob: Monster | null = null;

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

  /** 주간 보스 결투장인가 */
  get isArena(): boolean {
    return this.area.kind === 'field' && !!this.area.arena;
  }

  /** 장의 사냥터 (균열·결투장이 아님): 장 진행·균열 열쇠 조건·의뢰·사냥터 사건은 여기서만 */
  private get inAct(): boolean {
    return this.area.kind === 'field' && !this.area.rift && !this.area.arena;
  }

  /** 보스를 이미 잡은 장: 장비·골드·강화석이 적게 나온다 (data/difficulty.ts FIELD_AGAIN) */
  private get beaten(): boolean {
    return this.inAct && actProgress(this.character, this.area.act).bossKilled;
  }

  /** 땅·나무·안개 색: 균열은 이번에 뽑힌 것 */
  private get look(): ThemeData {
    const rift = this.area.kind === 'field' ? this.area.rift?.theme : undefined;
    return rift ? RIFT_THEMES[rift].look : THEMES[this.area.theme];
  }

  init(data: { area?: AreaId; entry?: Entry }): void {
    this.areaId = data.area ?? (this.character.lastArea as AreaId) ?? 'act1Town';
    if (!AREAS[this.areaId]) this.areaId = 'act1Town';
    this.area = AREAS[this.areaId];
    this.entry = data.entry ?? 'start';
    // 하던 균열 이어하기 (앱이 꺼졌다 켜졌을 때만). 닫힌 균열이면 마을로
    this.riftResume = null;
    if (this.area.kind === 'field' && this.area.rift && this.entry === 'start') {
      const how = riftOnStart(this.character.riftRun, this.character.difficulty);
      if (how === 'resume') this.riftResume = this.character.riftRun!;
      else if (how === 'closed') {
        this.areaId = this.area.town;
        this.area = AREAS[this.areaId];
      }
    }
    // (안 지우면 같은 판에서 두 번째 균열부터 군주가 안 나왔음)
    this.riftLeft = -1;
    this.riftBossCalled = false;
    this.riftBossDone = false;
    this.riftDead = [];
    this.riftSaveT = 0;
    this.riftBosses = [];
    this.riftSec = null;
    this.riftFloor = 0;
    this.intruder = false;
    this.intruderMob = null;
    if (this.area.kind === 'field' && this.area.rift) {
      const run = this.riftResume;
      // 층 (어려움만). 균열 문에서 고른 층으로
      const floor = (this.riftFloor = floorsIn(this.character.difficulty) ? run ? run.floor ?? 1 : pickedFloor(this.character) : 0);
      const lord = isLordFloor(floor);
      // 땅·맵·몹 뽑기 (유저 결정: 매판 전부 무작위). 군주 층은 땅만 정해져 있음
      this.riftRoll = run?.roll ?? rollRift(this.rng, this.riftRoll, lord ? RIFT_FLOOR.lordTheme : undefined);
      this.area = riftArea(this.area, this.riftRoll);
      if (floor) this.area = { ...this.area, name: `${this.area.name} ${floor}층` };
      this.intruder = run ? !!run.intruder : !lord && rollIntruder(this.rng);
      // [ONLINE] 몇째 주인지는 서버 시간으로
      this.riftWeekNo = run?.week ?? riftWeek(Date.now());
      this.riftBosses = run ? run.bosses?.map((b) => ({ ...b })) ?? [{ id: 'riftLord', hp: run.lordDead ? 0 : run.lordHp ?? 1 }] : lord ? [{ id: RIFT_FLOOR.lord, hp: 1 }] : rollRiftBosses(this.rng, this.riftMod!.twins ? 2 : 1);
      this.riftSec = run ? run.sec ?? null : 0;
    }
    // 일반 균열을 처음 깨고 마을에 오면 균열의 군주가 나타난다 (어려움이 열리는 장면)
    this.visit = null;
    this.scar = null;
    this.townDark = 0;
    this.visitAs = this.area.kind !== 'town' ? null : this.registry.get('visitTest') ? 'test' : lordVisitDue(this.character) ? 'real' : null;
    this.registry.remove('visitTest');
    this.weekly = null;
    if (this.area.kind === 'field' && this.area.arena) {
      const test = this.registry.get('weeklyTest') as MonsterId | undefined;
      this.registry.remove('weeklyTest');
      const week = riftWeek(Date.now()); // [ONLINE] 몇째 주인지는 서버 시간으로
      this.weekly = { ...weeklyBoss(week, test), week, test: !!test };
      this.area = weeklyArea(this.area, this.weekly);
    }
    // 장면을 다시 시작하면 필드 값이 남아 있으므로 초기화
    this.monsters = [];
    this.spawner = null;
    this.pet = null;
    this.petTold.clear();
    this.petAsked = null;
    this.fog = [];
    this.interactables.length = 0;
    this.gateFires = [];
    this.gateFirePool = null;
    this.thief = this.thiefSack = this.cursedFight = null;
    this.townNpcs = [];
    this.subbosses = [];
    this.dimK = 0;
    this.boss = null;
    this.lightProps = [];
    this.podium = [];
    this.riftSwirl = null;
    this.gateCall = null;
    this.glowPools = [];
    this.curseT = 0;
    this.scheduled = [];
    this.aura = null;
    this.noticed = new Set();
    this.dashHit.clear();
    this.hitstopT = 0;
    this.hitstopReadyAt = 0;
    this.crushThumpAt = 0;
    this.elapsed = 0;
    this.punchAt = -1; // 지난 구역의 시각이 남으면 한동안 안 흔들림
    this.nudge = { t: 9, x: 0, y: 0, nowX: 0, nowY: 0, at: -9 };
    this.shock = { t: 9, time: 1, x: 0, y: 0, nowX: 0, nowY: 0, at: -9 };
    this.paused = false;
    this.previewingNine = false;
    this.transitioning = false;
    this.equipKey = '';
  }

  // ───────────── 마을에 나타난 균열의 군주 (scenes/lordVisit.ts) ─────────────

  /** 장면이 나오는 동안만 있다. 그동안 조작과 버튼·안내가 모두 멈춘다 */
  visit: LordVisit | null = null;
  /** 이번에 마을에 들어오면 나올 장면 (test = 테스트 도구로 다시 보기: 아무것도 저장하지 않음) */
  private visitAs: 'real' | 'test' | null = null;
  /** 군주가 대검을 꽂은 자리 (어려움 마을) */
  private scar: Scar | null = null;
  /** 마을이 어려움 마을처럼 어두운 정도 */
  private townDark = 0;

  private makeVisit(): LordVisit {
    const self = this;
    const c = this.character;
    const test = this.visitAs === 'test';
    const o = this.townOrigin();
    const at = { x: o.x + VISIT_SPOT.scar.x, y: o.y + VISIT_SPOT.scar.y };
    this.player.facing = normalize(at.x - this.player.x, at.y - this.player.y);
    return new LordVisit({
      scene: this,
      fx: this.bossSkills.fx,
      effects: this.effects,
      at,
      hero: { x: this.player.x, y: this.player.y },
      gift: (this.registry.get('riftGiftItem') as Item | undefined) ?? null,
      weaponIcon: itemIconUrl(classWeapon(30, 'unique', this.rng, c.className)),
      shake: (big) => this.punch(big ? FEEL.shake.heavy : FEEL.shake.mySkill),
      light: (sx, sy, r, life) => this.skillFx.light(sx, sy, r, life),
      step: (m, dt) => m.update(dt, this.monsterWorld),
      open: () => {
        if (test || c.lordCame) return;
        openHard(c);
        void Game.persist();
      },
      done: (start) => {
        self.scar = self.visit!.scar;
        self.townDark = 1;
        self.visit = null;
        if (!start || !switchDifficulty(c, 'hard')) return;
        void Game.persist();
        self.goTo('act1Town', 'start');
      },
    });
  }

  /** 테스트: 군주가 마을에 오는 장면을 다시 본다 */
  debugLordVisit(): void {
    if (!this.isTown) {
      this.toast('마을에서 눌러 주세요', '#a09080');
      return;
    }
    this.registry.set('visitTest', true);
    this.goTo(this.areaId, 'start');
  }

  /** 지금 캐릭터 직업의 사람 모델 필드 그림 (이미 있으면 건너뜀) */
  preload(): void {
    queueHeroAtlases(this, this.character.className, false);
    // 가방 초상화: 부위마다 갈아입을 수 있으니 네 벌 다
    queuePortraitParts(this, this.character.className);
    if (Settings.pet !== 'none') this.queuePet(Settings.pet);
    const A = this.area;
    // 마을 물건: 이 마을 것만
    if (A.kind === 'town') {
      for (const k of townArtOf(A)) {
        const key = BLENDER_PREFIX + k;
        const url = `${import.meta.env.BASE_URL}art/town/${k}`;
        if (!this.textures.exists(key)) this.load.image(key, `${url}.png?v=${__ASSET_V__}`);
        if (TOWN_ART[k]?.glow && !this.textures.exists(key + '_glow')) this.load.spritesheet(key + '_glow', `${url}_glow.webp?v=${__ASSET_V__}`, { frameWidth: 460, frameHeight: 220 });
      }
    }
    if (this.isArena && !this.textures.exists(BLENDER_PREFIX + ARENA_FIRES.art)) this.load.image(BLENDER_PREFIX + ARENA_FIRES.art, `${import.meta.env.BASE_URL}art/town/${ARENA_FIRES.art}.png?v=${__ASSET_V__}`);
    // 필드 몹: 이 사냥터에 나오는 것만
    const riftIds = [...this.riftBosses.map((b) => b.id), ...(this.intruder ? [RIFT_INTRUDER.id] : [])];
    const bosses = A.kind !== 'field' ? [] : this.weekly ? [this.weekly.id] : A.rift ? riftIds : [...A.subbosses.map((s) => s.id), ...(A.boss ? [A.boss.id] : [])];
    queueMobSheets(this, A.kind === 'field' ? fieldMobs(A.spawn, bosses, this.inAct) : [], this.character.className === 'necromancer');
    this.loadAwakening();
    // 보스·준보스: 이번에 싸울 것만
    queueBossSheets(this, this.visitAs ? ['riftLord'] : this.riftBosses.length ? bosses.map(riftSheet) : bosses);
    // 그 보스들이 쓰는 기술 그림만 (훔친 기술까지)
    queueBossFx(this, this.visitAs ? ['tear'] : bosses.flatMap((id) => bossFxOf(id, this.weekly?.steal ?? (A.kind === 'field' && A.rift ? this.riftBosses.find((b) => b.id === id)?.steal : undefined), !this.weekly && this.character.difficulty === 'hard')));
  }

  create(): void {
    const c = this.character;
    if (this.area.kind === 'town') this.buildTown(this.area);
    else this.buildField(this.area);
    // 보스 패턴 첫 사용 때 한 번 멈칫하던 것 (유저: 1장 보스 부르니 화면이 멈춤) → 필드에 들어오면 효과를 화면 밖에서 미리 한 번 만들어 둠
    if (this.area.kind === 'field') this.time.delayedCall(300, () => this.warmUpEffects());

    const theme = this.look;
    this.ground = new GroundRenderer(this, this.map, tilesKey(this.area.theme, this.area.kind === 'field' ? this.area.rift?.theme : undefined));
    this.props = new PropRenderer(this, this.map.props, this.map.decor, this.area.theme, theme);
    if (theme.poolLit) for (const d of this.map.decor) if (d.kind === 'pool') this.glowPools.push({ sx: isoX(d.x, d.y), sy: isoY(d.x, d.y) });
    for (const p of this.map.props) {
      if (p.kind === 'campfire') this.lightProps.push({ sx: isoX(p.x, p.y), sy: isoY(p.x, p.y) - 20, r: 260 });
      if (p.kind === 'torch') this.lightProps.push({ sx: isoX(p.x, p.y), sy: isoY(p.x, p.y) - 60, r: 130 });
      const own = p.art ? TOWN_ART[p.art]?.light : undefined;
      if (own) this.lightProps.push({ sx: isoX(p.x, p.y), sy: isoY(p.x, p.y) - own.up, r: own.r });
    }
    this.effects = new Effects(this);
    this.skillFx = new SkillFx(this, this.effects);
    this.bladeTrail = new BladeTrail(this);
    this.hazards = new Hazards(this);
    this.bossSkills = this.makeBossSkills();
    this.events.once('shutdown', () => this.bossSkills.clear());
    this.attacks = new PlayerAttacks(this, {
      burst: (x, y, r, element, powder) => {
        const sx = isoX(x, y);
        const sy = isoY(x, y);
        const look = r < SMALL_BURST.under ? Math.min(r, SMALL_BURST.look) : r;
        if (element === 'cold') {
          // 냉기 화살: 얼음만 솟고 조용히 (연달아 쏘는 기술이라 흔들림·큰 소리 없음)
          this.skillFx.iceBurst(sx, sy, look);
          return;
        }
        this.skillFx.boom(sx, sy, look, { powder });
        this.punch(FEEL.shake.mySkill);
        sfx.heavyHit();
      },
      trap: (x, y, r) => {
        const sx = isoX(x, y);
        const sy = isoY(x, y);
        this.skillFx.trapSnap(sx, sy);
        this.skillFx.boom(sx, sy, r, { powder: true });
        this.punch(FEEL.shake.mySkill);
        sfx.heavyHit();
      },
      spark: (x, y) => this.skillFx.wisp(isoX(x, y), isoY(x, y) - 14, isoY(x, y) + 1),
    }, this.skillFx);
    this.lighting = new Lighting(this);
    this.flow = new FlowField(this.map, 32);
    this.aimLayer = new GroundLayer(this, LAYER.decal + 20);
    this.aimMarks = [];
    this.groundItems = new GroundItems(this, this.rng);

    const start = this.entryPosition();
    this.stats = deriveStats(c);
    this.trimPotions();
    readLabels(this, c.className);
    this.player = new Player(this, start, start, c.className);
    this.minions = new MinionManager(this);
    this.spirit = null;
    this.merged = null;
    this.time.delayedCall(400, () => this.restoreMinions());
    this.player.maxHp = this.stats.maxHp;
    this.player.maxMana = this.stats.maxMana;
    // 지역을 옮겨도 체력·마나 유지 (죽었으면 가득)
    const keep = this.registry.get('vitals') as { hp: number; mana: number } | undefined;
    this.player.hp = this.entry === 'death' || this.entry === 'start' || !keep ? this.stats.maxHp : Math.min(keep.hp, this.stats.maxHp);
    this.player.mana = this.entry === 'death' || this.entry === 'start' || !keep ? this.stats.maxMana : Math.min(keep.mana, this.stats.maxMana);
    // 주간 보스는 언제나 가득 찬 채로 시작
    if (this.weekly) Object.assign(this.player, { hp: this.stats.maxHp, mana: this.stats.maxMana, facing: { x: Math.SQRT1_2, y: -Math.SQRT1_2 } });
    // 하던 균열은 떠날 때 체력·마나 그대로 (유저: 껐다 켜면 마나가 가득 차서 악용할 수 있음)
    if (this.riftResume) Object.assign(this.player, riftVitals(this.riftResume, this.stats.maxHp, this.stats.maxMana));

    this.buildInteractables();

    if (this.area.kind === 'field') {
      const area = this.area;
      // 포탈로 돌아온 경우: 떠날 때 상태 그대로
      const snap = this.entry === 'portal' && FIELD_SNAPSHOT && FIELD_SNAPSHOT.area === this.areaId && FIELD_SNAPSHOT.difficulty === c.difficulty ? FIELD_SNAPSHOT : null;
      if (!snap && !area.arena) FIELD_SNAPSHOT = null; // 결투장에 다녀와도 마을 포탈 너머 사냥터는 그대로
      const run = this.riftResume;
      // 입장할 때마다 새 배치: 준보스는 3·6·9시 구역에 하나씩, 몹 무리 지점도 새로 (지형은 그대로)
      const lm = this.map.landmarks;
      const reach = reachableFrom(this.map, lm.gate);
      const S = SPAWN.subboss;
      const avoid: Avoid[] = [
        { pos: lm.gate, dist: S.fromGate },
        { pos: start, dist: S.fromEntry },
        ...(lm.waypoint ? [{ pos: lm.waypoint, dist: S.fromWaypoint }] : []),
        ...(lm.altar ? [{ pos: lm.altar, dist: S.fromAltar }] : []),
        ...(lm.exit ? [{ pos: lm.exit, dist: S.fromAltar }] : []),
      ];
      const clocks: Clock[] = [3, 6, 9];
      for (let i = clocks.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng.next() * (i + 1));
        [clocks[i], clocks[j]] = [clocks[j], clocks[i]];
      }
      const sbPos: Vec2[] = [];
      const bossList = area.rift ? this.riftBosses.map((b) => ({ id: b.id, landmark: 'c' })) : area.subbosses;
      bossList.forEach((sb, i) => {
        if (snap?.subbosses[i]) {
          sbPos.push(snap.subbosses[i].pos);
          return;
        }
        let pos = sb.landmark ? lm[sb.landmark] : null;
        if (!pos) {
          pos = pickSpotInClock(this.map, clocks[i % 3], this.rng, reach, [...avoid, ...sbPos.map((p) => ({ pos: p, dist: S.apart }))], S.minCenterFrac);
          pos ??= lm[['lairA', 'lairB', 'lairC'][i % 3]] ?? lm.waypoint;
        }
        sbPos.push(pos);
      });
      if (snap) this.map.monsterSpawnPoints = snap.points.map((p) => p.pos);
      else if (run) this.map.monsterSpawnPoints = run.points.map((p) => p.pos);
      else if (!area.rift) {
        this.map.monsterSpawnPoints = pickSpawnPoints(this.map, area.spawn.pointCount, this.rng, reach, start, SPAWN.minDistanceFromPlayer, [
          { pos: lm.gate, dist: SPAWN.landmarkClearance },
          ...['waypoint', 'waypoint2', 'waypoint3'].filter((k) => lm[k]).map((k) => ({ pos: lm[k], dist: SPAWN.landmarkClearance })),
          ...(lm.altar ? [{ pos: lm.altar, dist: SPAWN.landmarkClearance }] : []),
          ...(lm.exit ? [{ pos: lm.exit, dist: SPAWN.landmarkClearance }] : []),
        ]);
      }
      // 무리 크기: 일반 난이도 앞쪽 장은 덜 빽빽하게 (data/difficulty.ts FIELD_DENSITY)
      const density = area.rift ? this.riftMod?.packMul ?? 1 : FIELD_DENSITY[c.difficulty][Math.min(ACT_COUNT, area.act) - 1] ?? 1;
      this.spawner = new Spawner(this.map.monsterSpawnPoints, this.map, this.rng, area.spawn.packWeights, (area.spawn.packMul ?? 1) * density, area.spawn.respawnMul ?? 1);
      this.spawner.escort = area.spawn.escort ?? null;
      const gate = this.map.landmarks.gate;
      this.maxSpawnDist = Math.max(1, ...this.map.monsterSpawnPoints.map((p) => Math.hypot(p.x - gate.x, p.y - gate.y)));
      this.spawnCheckT = 0; // 첫 프레임에 근처 무리 생성
      if (snap ?? run) this.spawner.restore((snap ?? run)!.points);
      for (const [i, sb] of bossList.entries()) {
        // 준보스: 자기 구역 몹 레벨 + 1
        const slot: SubbossSlot = { id: sb.id, pos: sbPos[i], level: snap?.subbosses[i]?.level ?? (area.rift ? this.levelRange().max : this.zoneLevel(sbPos[i])) + 1, monster: null, respawnAt: null };
        this.subbosses.push(slot);
        if (snap?.subbosses[i]?.dead || run?.lordDead || (this.inAct && guardDown(c, area.act, sb.id))) {
          slot.respawnAt = Number.POSITIVE_INFINITY;
          if (area.rift) this.riftBossDone = true;
        } else if (area.rift) slot.respawnAt = Number.POSITIVE_INFINITY; // 균열의 군주는 몹을 다 잡으면 나타난다 (유저 결정)
        else this.spawnSubboss(slot, snap?.subbosses[i]?.hpPct);
      }
      // 바닥에 두고 간 아이템도 그대로 (유저: 보스 아이템을 못 줍고 마을로 가면 곤란)
      const fell = this.entry === 'death' && DEATH_ITEMS?.area === this.areaId ? DEATH_ITEMS : null;
      DEATH_ITEMS = null;
      if (snap ?? run ?? fell) this.groundItems.restore((snap ?? run ?? fell)!.items);
      if (this.inAct) this.setupFieldEvents(reach, start, snap);
      if (this.weekly) this.time.delayedCall(WEEKLY_BOSS.delay * 1000, () => this.wakeWeekly());
      if (area.rift && this.riftBossDone) {
        this.time.delayedCall(300, () => this.openRiftExit(start)); // 보스를 잡은 뒤 껐다 켠 균열
        this.time.delayedCall(RIFT_INTRUDER.delay * 1000, () => this.callIntruder());
      }
      // 제단에서 깨운 장 보스도 떠날 때 자리·체력 그대로
      if (snap?.boss && area.boss) this.spawnBoss(area.boss.id, snap.boss.pos, snap.boss.hpPct);
      for (let i = 0; i < (Settings.quality === 'low' ? 0 : FOG.count); i++) {
        const img = this.add.image(0, 0, TEX.fog).setDepth(LAYER.fog).setAlpha(theme.fogAlpha).setTint(theme.fogColor).setScale(randRange(this.rng, 2.5, 4.5));
        const ang = randRange(this.rng, 0, Math.PI * 2);
        this.fog.push({ img, x: start.x + randRange(this.rng, -12, 12), y: start.y + randRange(this.rng, -12, 12), vx: Math.cos(ang) * FOG.driftSpeed, vy: Math.sin(ang) * FOG.driftSpeed });
      }
    }

    this.setupWorlds();
    if (this.visitAs) this.visit = this.makeVisit();
    else if (this.isTown && c.difficulty === 'hard') {
      const o = this.townOrigin();
      const at = { x: o.x + VISIT_SPOT.scar.x, y: o.y + VISIT_SPOT.scar.y };
      this.scar = new Scar(this, isoX(at.x, at.y), isoY(at.x, at.y));
      this.townDark = 1;
    }

    const cam = this.cameras.main;
    cam.setZoom(this.area.kind === 'town' ? CAMERA.townZoom : CAMERA.zoom);
    // 설정에서 화면 흔들림을 끄면 흔들지 않는다
    const origShake = cam.shake.bind(cam);
    cam.shake = ((d: number, i?: number | Phaser.Math.Vector2, f?: boolean) => (Settings.shake ? origShake(d, i, f) : cam)) as typeof cam.shake;
    const p = this.visit?.focus() ?? this.player.screenPos();
    cam.setScroll(p.sx - cam.width / 2, p.sy - 40 - cam.height / 2);
    cam.fadeIn(700, 0, 0, 0);

    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.onResize, this);
      this.registry.set('vitals', { hp: this.player.hp, mana: this.player.mana });
      dropSkins(this, 'podium');
    });

    // 진입 처리: 마을이면 웨이포인트 활성화 + 자동 저장
    // 결투장에서 앱이 꺼지면 마을에서 다시 시작
    c.lastArea = this.area.kind === 'field' && this.area.arena ? this.area.town : this.areaId;
    const inRift = this.area.kind === 'field' && !!this.area.rift;
    if (!inRift) c.riftRun = null;
    Game.beforeSave = inRift ? () => this.captureRift() : null;
    // 홈으로 나가거나 화면을 끄면 바로 저장하는 일은 main.ts 가 함 (이 기기 + 서버)
    this.events.once('shutdown', () => {
      if (inRift) Game.beforeSave = null;
    });
    if (this.isTown) this.activateWaypoint(`wp_${this.areaId}`, false);
    if (this.area.kind === 'field' && this.area.rift) {
      this.toast(this.riftResume ? '하던 균열을 이어서 한다' : '균열: 몹이 몰려온다!', '#d080ff');
      // 군주 층은 언제나 군주 혼자라서 '보스 두 마리' 주의 안내는 안 함
      if (!this.lordFloor || !this.riftMod!.twins) this.toast(`이번 주: ${this.riftMod!.name} — ${this.riftMod!.desc}`, '#e0b0ff');
      if (this.lordFloor && !this.riftBossDone) this.toast('균열의 군주가 이 층을 지킨다', '#ff9070');
    }
    // 의뢰 안내: 필드에 들어오면 한 줄 (일반만)
    if (this.inAct && questState(c, this.area.act) === 'active') {
      const t = questTarget(this.area.act);
      if (t) this.time.delayedCall(2500, () => this.toast(`의뢰: ${MONSTERS[t].name} 처치 (3구역)`, '#d8c090'));
    }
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
    this.map = generateTownMap(area.width, area.height, area.spawn, townBlocks(area), area.decos, new SeededRng(area.act * 101), area);
  }

  private buildField(area: FieldAreaData): void {
    this.map = generateFieldMap(
      {
        ...area.map,
        startLandmark: 'gate',
        poolChance: THEMES[area.theme].poolChance,
        spawnPointCount: area.spawn.pointCount,
        minSpawnDistanceFromStart: SPAWN.minDistanceFromPlayer,
        landmarkClearance: SPAWN.landmarkClearance,
      },
      new SeededRng(area.map.seed),
    );
    if (area.arena) placeFires(this.map);
  }

  // ───────────── 명예의 단상: 균열 순위 1·2·3등 (data/rank.ts, save/rank.ts) ─────────────

  private podium: { it: Interactable; hero: PodiumHero | null; row: RankRow | null; last: boolean }[] = [];
  private riftSwirl: Phaser.GameObjects.Image | null = null;
  /** 아직 못 깬 균열로 부르는 빛 */
  private gateCall: GateCall | null = null;

  private buildPodium(): void {
    const o = this.townOrigin();
    this.podium = PODIUM.map((s, i) => {
      const art = `podium_${i + 1}`;
      const it = this.addInteractable('statue', `podium${i}`, `${i + 1}등`, o.x + s.x, o.y + s.y, BLENDER_PREFIX + art, { originY: TOWN_ART[art].originY });
      it.sprite.setScale(0.5 * PODIUM_SCALE);
      it.label.setFontSize(14).setPadding(6, 1).setColor(STATUES.label[i]);
      return { it, hero: null, row: null, last: false };
    });
    const mine = this.podium;
    const alive = () => this.podium === mine && mine[0].it.sprite.active;
    const show = (rows: RankRow[], last: boolean) =>
      mine.forEach((p, i) => {
        const r = rows[i] ?? null;
        const { it } = p;
        const x = isoX(it.x, it.y);
        const y = isoY(it.x, it.y);
        const foot = y - STATUES.base[i];
        const tall = r ? STATUES.height[i] : 0;
        p.hero?.destroy();
        p.hero = r && new PodiumHero(this, r, x, foot, tall, y + 0.1, i * 0.9);
        p.row = r;
        p.last = last;
        it.label.setText(r ? `${last ? '지난주 ' : ''}${i + 1}등 ${r.name}` : `${i + 1}등`).setY(foot - (r ? tall + 6 : 22));
        it.hit = new Phaser.Geom.Rectangle(x - 40, foot - tall, 80, tall + STATUES.base[i] + 15);
      });
    show([], false);
    // 로그인 전·인터넷 없음: 빈 받침
    const load = () =>
      Rank.statues()
        .then((s) => {
          if (!alive()) return;
          // 부위별 모습에 쓰는 이름표를 먼저 받고 세움
          for (const r of s.rows) queuePortraitParts(this, r.cls, heroLooksOf(r.gear));
          if (!this.load.list.size) return show(s.rows, s.last);
          this.load.once('complete', () => alive() && show(s.rows, s.last));
          this.load.start();
        })
        .catch(() => {});
    // 못 올린 기록이 있으면 여기서 다시
    void Rank.submit().then((place) => {
      if (alive()) void load();
      if (place) this.rankToast(place);
    });
  }

  /** 단상의 사람은 숨쉬고, 균열 문 안은 소용돌이친다 */
  private updateTownArt(): void {
    for (const p of this.podium) p.hero?.update(this.elapsed);
    this.riftSwirl?.setAngle((this.elapsed * RIFT_GATE.spin) % 360);
  }

  private rankToast(place: number): void {
    if (this.sys.isActive()) this.toast(`이번 주 균열 순위 ${place}등!`, '#ffd870');
  }

  /** 마을 NPC: 숨쉬듯 흔들리고, 마을 가운데를 보다가 플레이어가 가까이 오면 플레이어를 본다 (유저 요청) */
  private townNpcs: { sprite: Phaser.GameObjects.Image; x: number; y: number; scale: number; phase: number }[] = [];

  private updateTownNpcs(): void {
    if (!this.townNpcs.length || this.area.kind !== 'town') return;
    const o = this.townOrigin();
    const center = { x: o.x + this.area.width / 2, y: o.y + this.area.height / 2 };
    const p = this.player;
    for (const n of this.townNpcs) {
      const near = Math.hypot(p.x - n.x, p.y - n.y) < 4;
      const look = near ? p : center;
      // 그림은 화면 오른쪽을 본다 → 볼 곳이 왼쪽이면 뒤집기
      n.sprite.setFlipX(isoX(look.x, look.y) < isoX(n.x, n.y) - 4);
      const t = this.elapsed * 1.8 + n.phase;
      n.sprite.setScale(n.scale * (1 + Math.sin(t * 0.5) * 0.008), n.scale * (1 + Math.sin(t) * 0.018));
    }
  }

  /** 화면 맨 위(이름·레벨 줄)에 걸린 이름표는 제자리에서 옅어짐 (유저: 아래로 밀어 내렸더니 균열 문 글자가 화면을 따라다님) */
  private fadeTopLabels(): void {
    const cam = this.cameras.main;
    const top = cam.worldView.y + TOWN.labelTop / cam.zoom;
    for (const it of this.interactables) {
      const l = it.label;
      if (this.visit) {
        l.setAlpha(0);
        this.questMark?.setAlpha(0);
        continue;
      }
      if (it.kind === 'gate') continue; // 들보 간판: 문과 같이 비침 (fadeGates)
      l.setAlpha(Phaser.Math.Clamp(1 - (top - (l.y - l.displayHeight * l.originY)) / l.displayHeight, 0, 1));
      if (it.kind === 'general') this.questMark?.setAlpha(l.alpha);
    }
  }

  private townOrigin(): Vec2 {
    return this.map.landmarks.origin ?? { x: 0, y: 0 };
  }

  private entryPosition(): Vec2 {
    const c = this.character;
    if (this.area.kind === 'town') {
      const o = this.townOrigin();
      if (this.visitAs) return { x: o.x + VISIT_SPOT.hero.x, y: o.y + VISIT_SPOT.hero.y };
      const find = (id: NpcData['id']) => this.area.kind === 'town' && this.area.npcs.find((n) => n.id === id);
      // 결투장에서 돌아오면 균열 문 앞 (바로 다시 도전하게)
      const rift = this.registry.get('fromArena') ? find('riftAltar') : null;
      if (rift) for (let k = 1.5; k < 5; k += 0.5) if (isWalkable(this.map, o.x + rift.x + k, o.y + rift.y + k)) return { x: o.x + rift.x + k, y: o.y + rift.y + k };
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
    const run = this.riftResume;
    if (run && isWalkable(this.map, run.x, run.y)) return { x: run.x, y: run.y };
    const lm = this.map.landmarks;
    if (this.weekly) return { x: lm.altar.x - WEEKLY_BOSS.start, y: lm.altar.y + WEEKLY_BOSS.start };
    if (this.entry === 'portal' && c.fieldPortal && c.fieldPortal.area === this.areaId && isWalkable(this.map, c.fieldPortal.x, c.fieldPortal.y)) {
      return { x: c.fieldPortal.x, y: c.fieldPortal.y };
    }
    const wpLm = (this.registry.get('wpLandmark') as string | undefined) ?? 'waypoint';
    const wpAt = lm[wpLm] ?? lm.waypoint;
    if ((this.entry === 'waypoint' || (this.entry === 'death' && wpAt !== lm.gate)) && wpAt) return { x: wpAt.x + 1.5, y: wpAt.y + 1.5 };
    // 입구 문에서 숲 안쪽으로 몇 걸음 들어간 곳
    const d = normalize(lm.waypoint.x - lm.gate.x, lm.waypoint.y - lm.gate.y);
    for (let k = 3; k >= 0; k -= 0.5) {
      const p = { x: lm.gate.x + d.x * k, y: lm.gate.y + d.y * k };
      if (isWalkable(this.map, p.x, p.y)) return p;
    }
    return { x: lm.gate.x, y: lm.gate.y };
  }

  private addInteractable(kind: Interactable['kind'], id: string, name: string, x: number, y: number, texture: string, opts: { tint?: number; flat?: boolean; originY?: number; scale?: number } = {}): Interactable {
    const sx = isoX(x, y);
    const sy = isoY(x, y);
    const sprite = this.add.image(sx, sy, texture).setOrigin(0.5, opts.originY ?? 0.92).setScale(opts.scale ?? 1).setDepth(opts.flat ? LAYER.decal + 5 : sy);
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

  /** 입구 문 화로에서 타는 불 */
  private gateFires: { live: Live; gate: Interactable }[] = [];
  private gateFirePool: LivePool | null = null;

  /** 마을 ↔ 들판 입구: 2배로 찍은 그림. 이름표는 들보에 간판처럼 (문 뒤에 선 캐릭터를 안 가림) */
  private addGate(id: string, name: string, x: number, y: number): void {
    const it = this.addInteractable('gate', id, name, x, y, BLENDER_PREFIX + 'gate_arch', { originY: TOWN_GATE.originY });
    it.sprite.setScale(TOWN_GATE.scale);
    it.label.setOrigin(0.5, 0.5).setY(it.sprite.y - TOWN_GATE.labelY);
    this.gateFirePool ??= new LivePool(this);
    for (const s of [-1, 1]) {
      const sx = it.sprite.x + s * TOWN_GATE.fireX;
      this.lightProps.push({ sx, sy: it.sprite.y - TOWN_GATE.fireY, r: TOWN_GATE.light });
      this.gateFires.push({ live: townFire(this.gateFirePool, GATE_FIRE, sx, it.sprite.y - TOWN_GATE.bowlY, it.sprite.y), gate: it });
    }
  }

  /** 큰 문 뒤로 가면 문이 비쳐 보임 */
  private fadeGates(dt: number): void {
    const { sx, sy } = this.player.screenPos();
    for (const it of this.interactables) {
      if (it.kind !== 'gate' && it.kind !== 'exit') continue;
      const s = it.sprite;
      const hidden = sy < s.y && sy > s.y - s.displayHeight * 0.8 && Math.abs(sx - s.x) < s.displayWidth * 0.5;
      const want = hidden ? TOWN_GATE.fadeAlpha : 1;
      s.setAlpha(s.alpha + (want - s.alpha) * Math.min(1, dt * 10));
      if (it.kind === 'gate') it.label.setAlpha(s.alpha);
    }
    for (const f of this.gateFires) f.live.update(this.elapsed, dt, f.gate.sprite.alpha);
  }

  // ───────────── 필드 깜짝 사건 (숨은 상자·보물 도둑, data/fieldEvents.ts) ─────────────

  private thief: Monster | null = null;
  private thiefSack: Phaser.GameObjects.Image | null = null;
  private thiefSeen = false;
  private thiefDripHp = 1;
  private glintT = 0;
  /** 저주받은 상자를 연 뒤 남은 몹 (다 잡으면 보상) */
  private cursedFight: { pos: Vec2; mobs: Set<Monster> } | null = null;

  private setupFieldEvents(reach: Uint8Array, start: Vec2, snap: { chests: { pos: Vec2; cursed: boolean }[]; thief: Vec2 | null } | null): void {
    const lm = this.map.landmarks;
    const at = (dist: number): Avoid[] => [start, ...['gate', 'waypoint', 'waypoint2', 'waypoint3', 'altar', 'exit'].map((k) => lm[k]).filter(Boolean)].map((pos) => ({ pos, dist }));
    const cursedP = CHEST.cursedChance[Math.min(CHEST.cursedChance.length, this.area.act) - 1];
    const chests = snap?.chests ?? pickHiddenSpots(this.map, randInt(this.rng, CHEST.count.min, CHEST.count.max), this.rng, reach, at(CHEST.avoid), CHEST.apart).map((pos) => ({ pos, cursed: this.rng.next() < cursedP }));
    for (const c of chests) this.addChest(c.pos, c.cursed);
    const spot = snap ? snap.thief : this.rng.next() < THIEF.chance ? pickSpawnPoints(this.map, 1, this.rng, reach, start, THIEF.avoid, at(CHEST.avoid))[0] ?? null : null;
    if (spot) this.spawnThief(spot);
  }

  private addChest(pos: Vec2, cursed: boolean): void {
    const it = this.addInteractable('chest', cursed ? 'chestCursed' : 'chest', cursed ? '저주받은 상자' : '낡은 상자', pos.x, pos.y, BLENDER_PREFIX + 'treasure_closed', { originY: PROP_FOOT.chest, scale: 0.5, tint: cursed ? CHEST.cursedTint : undefined });
    it.label.setVisible(false);
    if (cursed) it.label.setColor('#d8a8ff');
  }

  private spawnThief(pos: Vec2): void {
    ensureThiefTexture(this);
    const m = this.getMonster();
    m.spawn(thiefData(MONSTERS.imp), pos.x, pos.y, -1, this.zoneLevel(pos), this.diffMods());
    this.thief = m;
    this.thiefSeen = false;
    this.thiefDripHp = 1;
    this.thiefSack = this.add.image(0, 0, TEX.sack).setOrigin(0.5, 1).setVisible(false);
  }

  private eventDropCtx(level: number): DropContext {
    const D = DIFFICULTY[this.character.difficulty];
    const s = this.stats;
    return { monsterLevel: level, playerLevel: this.character.level, rift: this.area.kind === 'field' && !!this.area.rift, magicFindPct: s.magicFindPct, goldFindPct: s.goldFindPct, playerClass: this.character.className, playerSkills: Object.keys(this.character.skills), goldMul: D.goldMul, rareMul: D.rareMul, uniqueMul: D.uniqueMul };
  }

  private eventLoot(rolled: DropResult[], pos: Vec2): void {
    const drops = this.beaten ? againDrops(rolled, this.rng) : rolled;
    this.groundItems.spawnDrops(drops, pos.x, pos.y);
    sfx.gold();
    if (drops.some((d) => d.kind === 'stone')) sfx.stone();
    if (drops.some((d) => d.kind === 'item')) sfx.itemDrop();
    if (drops.some((d) => d.kind === 'item' && d.item.grade === 'unique')) sfx.rareDrop(true);
  }

  /** [ONLINE] 상자는 서버가 한 번만 열리게 하고 보상을 정해야 한다 */
  private openChest(it: Interactable): void {
    const cursed = it.id === 'chestCursed';
    if (cursed && this.cursedFight) return this.toast('먼저 저주에서 풀려난 몹을 모두 잡아야 한다', '#d8a8ff');
    this.interactables.splice(this.interactables.indexOf(it), 1);
    it.label.destroy();
    it.sprite.setTexture(BLENDER_PREFIX + 'treasure_open').setOrigin(0.5, PROP_FOOT.chest).setTint(cursed ? CHEST.cursedTint : CHEST.openedTint);
    const sx = isoX(it.x, it.y);
    const sy = isoY(it.x, it.y);
    const pos = { x: it.x, y: it.y };
    this.effects.dustBurst(sx, sy, 10);
    sfx.pickup();
    if (!cursed) {
      this.effects.sparkBurst(sx, sy - 20, 14);
      this.eventLoot(chestDrops(this.eventDropCtx(this.zoneLevel(pos)), false, this.rng), pos);
      return;
    }
    // 저주: 근접 몹이 사방에서 튀어나온다
    this.toast('저주가 풀려났다! 모두 물리치면 상자가 열린다', '#d8a8ff');
    this.effects.shockwave(sx, sy, 4, CHEST.cursedTint, 0.5);
    this.cameras.main.shake(300, 0.003);
    sfx.howl();
    const ids = Object.keys((this.area as FieldAreaData).spawn.packWeights).filter((id) => !MONSTERS[id].ranged && !MONSTERS[id].deathBurst && !MONSTERS[id].summon && MONSTERS[id].archetype !== 'tank');
    const id = ids[Math.floor(this.rng.next() * ids.length)];
    const n = randInt(this.rng, CHEST.cursed.mobs.min, CHEST.cursed.mobs.max);
    const mobs = new Set<Monster>();
    for (let i = 0; i < n; i++) {
      let p: Vec2 = pos;
      for (let t = 0; t < 12; t++) {
        const a = ((i + this.rng.next() * 0.6 + t * 0.4) / n) * Math.PI * 2;
        const d = randRange(this.rng, CHEST.cursed.dist.min, CHEST.cursed.dist.max);
        const q = { x: pos.x + Math.cos(a) * d, y: pos.y + Math.sin(a) * d };
        if (!isWalkable(this.map, q.x, q.y)) continue;
        p = q;
        break;
      }
      const m = this.getMonster();
      m.spawn(MONSTERS[id], p.x, p.y, -1, this.zoneLevel(pos), this.diffMods());
      m.alert();
      mobs.add(m);
      this.effects.dustBurst(isoX(p.x, p.y), isoY(p.x, p.y), 5);
    }
    this.cursedFight = { pos, mobs };
  }

  /** 몹이 죽었을 때: 저주받은 상자의 몹이면 세고, 도둑이면 도둑 보상 (true = 보통 드랍은 안 함) */
  private fieldEventKill(m: Monster): boolean {
    const f = this.cursedFight;
    if (f?.mobs.delete(m) && !f.mobs.size) {
      this.cursedFight = null;
      this.toast('저주가 풀렸다! 상자가 열렸다', '#ffd890');
      this.effects.beam(isoX(f.pos.x, f.pos.y), isoY(f.pos.x, f.pos.y), 0xffd890);
      this.eventLoot(chestDrops(this.eventDropCtx(this.zoneLevel(f.pos)), true, this.rng), f.pos);
    }
    if (m !== this.thief) return false;
    this.clearThief();
    this.toast('보물 도둑을 잡았다!', '#ffd890');
    this.eventLoot(thiefDrops(this.eventDropCtx(m.level), this.rng), m);
    return true;
  }

  private clearThief(): void {
    this.thief = null;
    this.thiefSack?.destroy();
    this.thiefSack = null;
  }

  private updateFieldEvents(dt: number): void {
    const p = this.player;
    // 상자: 가까이 가면 가끔 반짝이고, 더 가까이 가면 이름표가 보임 (미니맵에는 없음)
    this.glintT -= dt;
    const glint = this.glintT <= 0;
    if (glint) this.glintT = CHEST.glintEvery;
    for (const it of this.interactables) {
      if (it.kind !== 'chest') continue;
      const d = Math.hypot(it.x - p.x, it.y - p.y);
      it.label.setVisible(d < CHEST.labelRange);
      if (d >= CHEST.glintRange) continue;
      const sx = isoX(it.x, it.y);
      const sy = isoY(it.x, it.y) - 18;
      this.lighting.addLight(sx, sy, 46, 0.5);
      if (!glint) continue;
      const s = this.add.image(sx + randRange(this.rng, -10, 10), sy - 8, TEX.light).setDepth(LAYER.glowOverDark).setBlendMode(Phaser.BlendModes.ADD).setTint(it.id === 'chestCursed' ? CHEST.cursedTint : 0xffe0a0).setScale(0.05).setAlpha(0.9);
      this.tweens.add({ targets: s, scale: 0.3, alpha: 0, y: s.y - 14, duration: 650, onComplete: () => s.destroy() });
    }
    const m = this.thief;
    if (!m) return;
    const sx = isoX(m.x, m.y);
    const sy = isoY(m.x, m.y);
    if (Math.hypot(m.x - p.x, m.y - p.y) < 14) this.lighting.addLight(sx, sy - 20, 80, 0.7);
    if (this.thiefSack) {
      const left = m.isFacingLeft;
      this.thiefSack.setVisible(true).setPosition(sx + (left ? 11 : -11), sy - 12 + Math.sin(this.elapsed * 12) * (m.fleeT > 0 ? 1.5 : 0)).setDepth(sy - 0.5);
    }
    if (m.fleeT > 0 && !this.thiefSeen) {
      this.thiefSeen = true;
      this.toast('보물 도둑이다! 달아나기 전에 잡아라!', '#ffd070');
      sfx.growl(false);
    }
    // 맞을 때마다 동전을 흘림
    if (m.hp / m.maxHp <= this.thiefDripHp - THIEF.dripEvery) {
      this.thiefDripHp -= THIEF.dripEvery;
      const drip = thiefDrip(this.eventDropCtx(m.level), this.rng);
      this.groundItems.spawnDrops(this.beaten ? againDrops(drip, this.rng) : drip, m.x, m.y);
    }
    // 시간이 지나거나 화면 밖으로 멀어지면 놓침
    if (this.thiefSeen && (m.fleeT > THIEF.escapeSec || m.asleep)) {
      this.effects.shockwave(sx, sy, 1.4, 0xffd070, 0.4);
      sfx.teleport();
      m.release();
      this.clearThief();
      this.toast('보물 도둑이 달아났다…', '#a09080');
    }
  }

  private buildInteractables(): void {
    const c = this.character;
    if (this.area.kind === 'town') {
      const o = this.townOrigin();
      this.buildPodium();
      for (const n of this.area.npcs) {
        const x = o.x + n.x;
        const y = o.y + n.y;
        if (n.id === 'stash') this.addInteractable('stash', n.id, n.name, x, y, BLENDER_PREFIX + 'chest', { originY: PROP_FOOT.chest, scale: 0.5 });
        else if (n.id === 'riftAltar') {
          const it = this.addInteractable('riftAltar', n.id, n.name, x, y, BLENDER_PREFIX + 'rift_gate', { originY: TOWN_ART.rift_gate.originY });
          const G = RIFT_GATE;
          it.sprite.setScale(0.5 * G.scale);
          it.label.setColor('#d8a0ff').setY(isoY(x, y) - 158 * G.scale);
          it.hit = new Phaser.Geom.Rectangle(isoX(x, y) - 65 * G.scale, isoY(x, y) - 150 * G.scale, 130 * G.scale, 165 * G.scale);
          // 문 구멍 모양(세로로 긴 타원)으로 늘인 통 안에서 둥근 소용돌이가 돈다
          this.riftSwirl = this.add.image(0, 0, BLENDER_PREFIX + 'rift_swirl');
          if (riftWaiting(this.character)) this.gateCall = new GateCall(this, isoX(x, y), isoY(x, y));
          this.add.container(isoX(x, y), isoY(x, y) - G.up * G.scale, [this.riftSwirl]).setScale(G.scaleX * G.scale, G.scaleY * G.scale).setDepth(isoY(x, y) - 0.1);
        }
        else if (n.id === 'waypoint') this.addInteractable('waypoint', n.id, n.name, x, y, BLENDER_PREFIX + 'waypoint', { flat: true, originY: 0.5, scale: 0.5 });
        else if (n.id === 'gate') this.addGate(n.id, n.name, x, y);
        else {
          // Blender로 찍은 마을별 NPC 그림 (2배 해상도), 없으면 기본 NPC에 색
          const bl = BLENDER_PREFIX + `npc_${this.area.act}_${n.id}`;
          const own = this.textures.exists(bl);
          const it = this.addInteractable(n.id, n.id, n.name, x, y, own ? bl : TEX.npc, own ? {} : { tint: n.tint ?? NPC_TINT[n.id] });
          it.sprite.setScale((n.scale ?? 1) * (own ? 0.5 : 1));
          // 이름표를 줄어든 그림 머리 위로
          it.label.setY(isoY(x, y) - it.sprite.displayHeight * 0.92 - 8);
          if (own) this.townNpcs.push({ sprite: it.sprite, x, y, scale: it.sprite.scaleX, phase: this.townNpcs.length * 1.7 });
          if (n.id === 'general') this.addQuestMark(it.label);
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
    const townName = AREAS[this.area.town].name;
    if (this.area.rift || this.area.arena) {
      this.addInteractable('gate', 'gate', `${this.area.rift ? '균열에서 ' : ''}나가기 (${townName})`, lm.gate.x + 0.5, lm.gate.y + 0.5, TEX.portal).sprite.setTint(0xc060ff).setBlendMode(Phaser.BlendModes.ADD);
      return;
    }
    this.addGate('gate', josa(`${townName}(으)로`), lm.gate.x + 0.5, lm.gate.y + 0.5);
    this.addInteractable('waypoint', 'waypoint', '웨이포인트 (2구역)', lm.waypoint.x, lm.waypoint.y, BLENDER_PREFIX + 'waypoint', { flat: true, originY: 0.5, scale: 0.5 });
    if (lm.waypoint2) this.addInteractable('waypoint', 'waypoint2', '웨이포인트 (3구역)', lm.waypoint2.x, lm.waypoint2.y, BLENDER_PREFIX + 'waypoint', { flat: true, originY: 0.5, scale: 0.5 });
    if (lm.waypoint3) this.addInteractable('waypoint', 'waypoint3', '웨이포인트 (보스 제단)', lm.waypoint3.x, lm.waypoint3.y, BLENDER_PREFIX + 'waypoint', { flat: true, originY: 0.5, scale: 0.5 });
    this.addInteractable('altar', 'altar', '보스 제단', lm.altar.x, lm.altar.y - 2, BLENDER_PREFIX + 'altar', { originY: PROP_FOOT.altar, scale: 0.5 });
    // 마지막 장은 다음 장이 없으니 문도 없음 (유저)
    if (this.area.kind !== 'field' || !this.area.next) return this.updateAltarLabel();
    // 다음 장 문 (유저: 너무 멀고 초라함 → 큰 지옥문, 너무 붙어 있음 → 제단 오른쪽 약 11칸). 보스를 잡으면 열린다
    const g = lm.exit;
    this.addInteractable('exit', 'exit', '봉인된 지옥문', g.x, g.y, BLENDER_PREFIX + 'act_gate_closed', { originY: PROP_FOOT.actGate, scale: ACT_GATE_SCALE });
    this.placeGate(g);
    this.updateAltarLabel();
  }

  /** 지옥문을 옮길 자리: 기준점의 화면 오른쪽부터 차례로, 걸을 수 있고 다른 시설과 떨어진 곳 */
  private gateSpot(at: Vec2): Vec2 {
    const free = (x: number, y: number) =>
      [[0, 0], [1.4, -1.4], [-1.4, 1.4], [1, 1]].every(([a, b]) => isWalkable(this.map, x + a, y + b)) &&
      this.interactables.every((i) => i.kind === 'exit' || Math.hypot(i.x - x, i.y - y) >= ACT_GATE_MOVE.apart);
    for (let d = 4; d <= 14; d += 1) {
      // 바로 아래쪽(2)은 맨 나중에: 큰 문이 쓰러진 보스와 전리품을 가린다
      for (const k of [0, -1, 1, -2, -3, 3, 4, 2]) {
        const a = -Math.PI / 4 + (k * Math.PI) / 4;
        const x = at.x + Math.cos(a) * d;
        const y = at.y + Math.sin(a) * d;
        if (free(x, y)) return { x, y };
      }
    }
    return this.map.landmarks.exit;
  }

  /** 지옥문 그림·이름표 자리. 문이 커서 이름표는 위가 아니라 계단 아래에 (화면 밖으로 안 나가게) */
  private placeGate(at: Vec2): void {
    const it = this.interactables.find((i) => i.kind === 'exit');
    if (!it) return;
    it.x = at.x;
    it.y = at.y;
    const sx = isoX(at.x, at.y);
    const sy = isoY(at.x, at.y);
    it.sprite.setPosition(sx, sy).setDepth(sy);
    it.label.setPosition(sx, sy + 80 * ACT_GATE_SCALE + 26);
  }

  /** 보스를 처음 잡았을 때: 지옥문이 열린다. 문에서 아주 먼 곳에서 잡았으면 그 옆으로 옮겨 온다 */
  private openGate(at: Vec2): void {
    const it = this.interactables.find((i) => i.kind === 'exit');
    if (!it) return;
    if (Math.hypot(it.x - at.x, it.y - at.y) > ACT_GATE_MOVE.ifFarther) this.placeGate(this.gateSpot(at));
    this.updateAltarLabel();
    const sx = isoX(it.x, it.y);
    const sy = isoY(it.x, it.y);
    this.effects.beam(sx, sy, 0xff4020);
    this.effects.shockwave(sx, sy, 4, 0xff3010, 0.7);
    this.effects.dustBurst(sx, sy, 24);
    this.effects.elementBurst(sx, sy - 142 * ACT_GATE_SCALE, 'fire', 14);
  }

  private updateAltarLabel(): void {
    if (this.area.kind !== 'field') return;
    const altar = this.interactables.find((i) => i.kind === 'altar');
    const exit = this.interactables.find((i) => i.kind === 'exit');
    const prog = actProgress(this.character, this.area.act);
    if (altar) {
      const n = altarCount(this.character, this.area.act);
      const on = this.altarReady();
      altar.label.setText(on ? '보스 제단' : `잠든 보스 제단 (${n.have}/${n.need})`).setColor(on ? '#ff8060' : '#a09080');
    }
    if (exit) {
      exit.label.setText(prog.bossKilled ? (this.area.next ? josa(`${AREAS[this.area.next].name}(으)로`) : '모든 액트를 정복했다') : '봉인된 지옥문 (보스를 잡으면 열림)').setColor(prog.bossKilled ? '#ffb060' : '#a09080');
      exit.sprite.setTexture(BLENDER_PREFIX + (prog.bossKilled ? 'act_gate_open' : 'act_gate_closed'));
    }
  }

  // ───────────── 능력치·스킬 ─────────────

  private currentBuffs(): Buffs {
    const b: Buffs = { dmgPct: 0, atkSpdPct: 0, moveSpdPct: 0, crushingPct: 0 };
    for (const ab of this.buffs.values()) {
      b.dmgPct += ab.values.dmgPct ?? 0;
      b.atkSpdPct += ab.values.atkSpdPct ?? 0;
      b.atkSpdOver = (b.atkSpdOver ?? 0) + (ab.values.atkSpdOver ?? 0);
      b.moveSpdPct += ab.values.moveSpdPct ?? 0;
      b.crushingPct += ab.values.crushingPct ?? 0;
    }
    return b;
  }

  /** 소지량 허리띠로 채우고 다른 허리띠로 바꿔 나가면 넘치는 물약은 두고 간다 (마을에서 갈아끼워 보는 동안은 그대로) */
  private trimPotions(): void {
    if (this.area.kind === 'town') return;
    const b = this.character.belt;
    b.hp = Math.min(b.hp, this.stats.potionMax);
    b.mp = Math.min(b.mp, this.stats.potionMax);
  }

  refreshStats(): void {
    this.stats = deriveStats(this.character, this.currentBuffs());
    this.trimPotions();
    const p = this.player;
    p.maxHp = this.stats.maxHp;
    p.maxMana = this.stats.maxMana;
    p.hp = Math.min(p.hp, p.maxHp);
    p.mana = Math.min(p.mana, p.maxMana);
    this.trimMinions();
    // 장비가 바뀌면 강화 빛 효과 갱신
    const eq = this.character.equipment;
    const armorEnh = (['armor', 'helm', 'pants', 'gloves', 'boots', 'offhand'] as const).map((k) => eq[k]?.enhance ?? 0).join(',');
    const armorIds = (['helm', 'armor', 'gloves', 'pants', 'boots'] as const).map((k) => `${eq[k]?.uid ?? '-'}:${eq[k]?.look ?? 0}`).join(',');
    const key = `${eq.weapon?.uid ?? ''}:${eq.weapon?.enhance ?? 0}:${armorEnh}:${eq.offhand?.uid ?? ''}:${eq.offhand?.enhance ?? 0}:${armorIds}`;
    if (key !== this.equipKey) {
      this.equipKey = key;
      // 손에 든 무기·방패 그림
      let wKey: string | null = null;
      {
        const baseId = eq.weapon?.baseId ?? CLASSES[this.character.className].defaultWeapon;
        const look = eq.weapon?.look ?? 0;
        wKey = `wpn_${baseId}_${look}`;
        if (!this.textures.exists(wKey)) this.textures.addCanvas(wKey, weaponCanvas(baseId, look));
      }
      let sKey: string | null = null;
      if (eq.offhand) {
        sKey = `shd_${eq.offhand.baseId}_${eq.offhand.grade}_${eq.offhand.look ?? 0}`;
        if (!this.textures.exists(sKey)) this.textures.addCanvas(sKey, itemIcon(eq.offhand));
      }
      const twoH = eq.weapon ? !!eq.weapon.twoHanded : CASTER_CLASSES.includes(this.character.className);
      this.player.setGear(wKey, twoH, sKey);
      // 사람 모델 그림: 무기 단계 (아이템 기본 단계 1~5)
      this.player.setHeroWeapon(eq.weapon ? weaponTierOf(eq.weapon.baseId) : 0);
      this.player.setHeroOffhand(eq.offhand ? weaponTierOf(eq.offhand.baseId) : 0);
      // 방어구 모습: 갑옷·바지·장갑·신발이 저마다 (단계 1·2 / 3·4 / 5, 안 입으면 맨몸) + 투구 모습
      this.player.setHeroArmor(heroLooksOf(eq), heroHelmOf(eq.helm?.baseId));
      // 입은 방어구 단계 → 몸 그림
      // 입은 방어구 디자인 → 몸 그림 (무작위 디자인, 세트는 세트 디자인)
      this.player.setArmorLook({ helm: armorLookOf(eq.helm, 'helm'), armor: armorLookOf(eq.armor, 'armor'), gloves: armorLookOf(eq.gloves, 'gloves'), boots: armorLookOf(eq.boots, 'boots') });
      // 부위별 강화 빛 (바지 = 다리, 신발 = 발. 허리띠는 장신구라 빛 없음)
      this.player.setEnhanceVisuals(
        eq.weapon?.enhance ?? 0,
        {
          helm: eq.helm?.enhance ?? 0,
          armor: eq.armor?.enhance ?? 0, // 허리띠 강화는 몸통을 빛나게 하지 않음 (유저)
          gloves: eq.gloves?.enhance ?? 0,
          boots: eq.boots?.enhance ?? 0,
          pants: eq.pants?.enhance ?? 0,
        },
        eq.offhand?.enhance ?? 0,
        // 여섯 부위 중 가장 낮은 단계 → 발밑 기운 (+8 보라 · +9 붉은 · +10 황금)
        fullSetLevel(Object.values(eq)),
      );
    }
  }

  skillLevel(id: LearnableSkillId): number {
    return skillLevelOf(this.character, this.stats, id);
  }

  skill(id: LearnableSkillId): SkillValues | null {
    const lv = this.skillLevel(id);
    if (lv <= 0) return null;
    const v = applySynergy(skillValues(id, lv, this.stats.skillMods, this.character.skills[id]), synergyPct(id, this.character.skills));
    // 불멸의 광기: 회전베기는 마나 없이, 피의 칼날은 체력 없이
    if ((id === 'whirlwind' || id === 'bloodBlade') && this.buffs.has('awBerserker')) {
      v.mana = 0;
      if (v.p.hpCostPct) v.p.hpCostPct = 0;
    }
    return v;
  }

  /** 재사용 대기 (스킬 → 남은 초) */
  private cooldowns = new Map<LearnableSkillId, number>();

  cooldownLeft(id: LearnableSkillId): number {
    if (id === 'shieldThrow') return this.attacks.shieldOut; // 시간이 아니라 방패가 손에 돌아와야
    return this.cooldowns.get(id) ?? 0;
  }

  /** 지금 장비로 실제 쿨타임 (공격 속도·세트까지) */
  cooldownTotal(id: LearnableSkillId): number {
    if (id === 'shieldThrow') return 1;
    return skillCooldown(id, this.stats);
  }

  private startCooldown(id: LearnableSkillId): void {
    const cd = this.cooldownTotal(id);
    if (cd > 0) this.cooldowns.set(id, cd);
  }

  private tickCooldowns(dt: number): void {
    for (const [id, t] of this.cooldowns) {
      if (t - dt <= 0) this.cooldowns.delete(id);
      else this.cooldowns.set(id, t - dt);
    }
  }

  private spendMana(amount: number): boolean {
    // 세트 한 방: 스킬 마나 소모 감소
    amount *= 1 - this.stats.manaCostCutPct / 100;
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

  /** 체력을 쓰는 스킬. 이만큼 남아 있지 않으면 못 쓴다 (스스로 죽지는 않음) */
  private spendHp(pct: number): boolean {
    const p = this.player;
    const cost = (p.maxHp * pct) / 100;
    if (p.hp > cost) {
      p.hp -= cost;
      return true;
    }
    if (this.noManaT <= 0) {
      this.noManaT = 1.5;
      sfx.denied();
      this.toast('체력이 부족합니다', '#ff6050');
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
        return self.holdT > 0 ? 0 : self.stats.moveSpeed * (self.chillT > 0 ? 1 - self.chillPct / 100 : 1);
      },
      get attacksPerSec() {
        return self.stats.attacksPerSec;
      },
      get baseAttacksPerSec() {
        const cls = self.character.className;
        return isPaced(cls) ? PACE.base : CLASSES[cls].attacksPerSec;
      },
      get basicKind() {
        return CLASSES[self.character.className].basic;
      },
      onShoot: (id, dir, focus) => {
        if (id !== 'basicAttack') this.startCooldown(id);
        this.onShoot(id, dir, focus);
      },
      onAimCast: (id, dest, from) => {
        this.startCooldown(id);
        this.onAimCast(id, dest, from);
      },
      onDashStart: (id) => this.startCooldown(id),
      onDashStep: (id, x, y) => this.onDashStep(id, x, y),
      skill: (id) => (this.isTown ? null : this.skill(id)),
      spendMana: (a) => this.spendMana(a),
      spendHp: (pct) => this.spendHp(pct),
      cooldownLeft: (id) => this.cooldownLeft(id),
      onMeleeStrike: (spec, i, facing, focus) => this.onMeleeStrike(spec, i, facing, focus),
      onChannelTick: (id) => this.onChannelTick(id),
      onInstant: (id) => {
        this.startCooldown(id);
        this.onInstant(id);
      },
      onLeapLand: (id, x, y) => this.onLeapLand(id, x, y),
      onLine: (id, dir) => {
        this.startCooldown(id);
        this.onLine(id, dir);
      },
      onArriveAt: (tag) => {
        if (tag && typeof tag === 'object' && 'label' in tag && 'kind' in tag && 'sprite' in tag) this.useInteractable(tag as Interactable);
        else if (this.groundItems.has(tag as GroundEntry)) this.groundItems.pickUp(tag as GroundEntry, this.pickupHandlers);
      },
    };
    this.monsterWorld = {
      noLeash: !this.isTown && !this.inAct,
      grid: this.map,
      flow: this.flow,
      rng: this.rng,
      player: this.player,
      onMonsterAttack: (m) => this.onMonsterAttack(m),
      onRangedAttack: (m) => this.onRangedAttack(m),
      onBossNormal: (m, n, dir) => this.bossSkills.normal(m, n, dir),
      onSummon: (m) => this.summonMinions(m, m.data.summon?.id ?? 'skeleton', m.data.summon?.count ?? 2, m.data.summon?.max ?? 5),
      onPattern: (m, id) => this.onPattern(m, id),
      onCrash: (m) => {
        for (const [dx, dy, n] of [[-46, -4, 9], [0, 10, 14], [48, 0, 9]]) this.effects.dustBurst(isoX(m.x, m.y) + dx, isoY(m.x, m.y) + dy, n);
        this.punch(FEEL.shake.heavy);
        sfx.heavyHit();
      },
      onEnrage: (m) => {
        const { sx, sy } = m.screenPos();
        this.effects.shockwave(sx, sy, 3.5, 0xff3020, 0.6);
        this.cameras.main.shake(250, 0.006);
        sfx.bossRoar();
        this.toast(`${m.data.name} 격노!`, '#ff5040');
      },
      onHeal: (m) => {
        let any = false;
        for (const o of this.monsters) {
          if (!o.alive || o === m || o.hp >= o.maxHp || Math.hypot(o.x - m.x, o.y - m.y) > m.data.heal!.radius) continue;
          o.hp = Math.min(o.maxHp, o.hp + o.maxHp * m.data.heal!.pct);
          const p = o.screenPos();
          this.effects.shockwave(p.sx, p.sy, 0.8, 0x60ff80, 0.4);
          any = true;
        }
        if (any) {
          const p = m.screenPos();
          this.effects.shockwave(p.sx, p.sy, m.data.heal!.radius * 0.6, 0x60ff80, 0.5);
        }
      },
      onStage: (m, shout) => {
        // 보스 체력 단계: 움직임·패턴이 바뀐다
        const { sx, sy } = m.screenPos();
        this.effects.shockwave(sx, sy, 4, 0xff3020, 0.7);
        this.cameras.main.shake(300, 0.007);
        sfx.bossRoar();
        if (shout) this.toast(shout, '#ff7050');
      },
      onTrail: (m) => {
        // 지옥견: 지나간 자리에 잠깐 타는 불
        const dps = ((m.damageMin + m.damageMax) / 2) * 0.35;
        this.hazards.addPool(m.x, m.y, 0.6, 1.6, dps, 'fire');
      },
      onRiftStep: (m, from) => {
        for (const q of [from, m]) this.effects.hitBurst(isoX(q.x, q.y), isoY(q.x, q.y) - 18, 'shadow', 6);
      },
      alertPack: (m) => {
        sfx.growl(m.isBossLike);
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
        if (c.belt[kind] >= this.stats.potionMax) {
          sfx.denied();
          this.toast('벨트가 가득 찼습니다', '#c0a080');
          return false;
        }
        c.belt[kind]++;
        sfx.pickup();
        return true;
      },
      onProtect: (count) => {
        // [ONLINE] 획득은 서버가 확정
        c.protectScrolls += count;
        sfx.rareDrop(true);
        this.toast(`${PROTECT_SCROLL.name} 획득! 강화할 때 깨지는 것을 막아 준다`, PROTECT_SCROLL.color);
        void Game.persist();
      },
      onGoldStone: (count) => {
        // [ONLINE] 획득은 서버가 확정
        c.goldStones = (c.goldStones ?? 0) + count;
        sfx.rareDrop(true);
        this.toast(`${GOLD_STONE.name} 획득! 강화할 때 떨어지는 것을 막아 준다`, GOLD_STONE.color);
        void Game.persist();
      },
      onEssence: (id, name) => {
        if ((c.essences[id] ?? 0) >= 1) {
          sfx.denied();
          this.toast(josa(`${name}은(는) 하나만 가질 수 있다`), '#a09080');
          return false;
        }
        c.essences[id] = 1;
        sfx.stone();
        this.toast(`${name} 획득`, '#40ff80');
        void Game.persist();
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

  /** 마을 입구에서 멀수록 몹 레벨이 높다 */
  /** 이 지역·난이도의 몹 레벨 범위 */
  private levelRange(): { min: number; max: number } {
    const d = this.character.difficulty;
    if (this.area.kind === 'field' && !this.inAct) {
      const L = DIFFICULTY[d].riftLevel;
      return { min: L, max: L };
    }
    return ACT_LEVELS[d][Math.min(ACT_COUNT, this.area.act) - 1];
  }

  /** 이번 균열의 특별 조건 (균열이 아니면 null) */
  private get riftMod(): RiftMod | null {
    return this.area.kind === 'field' && this.area.rift ? riftMod(this.riftWeekNo) : null;
  }

  /** 균열의 군주가 지키는 층 (core/riftFloor.ts) */
  private get lordFloor(): boolean {
    return isLordFloor(this.riftFloor);
  }

  /** 화면 위 균열 시간 (균열이 아니거나 재지 않는 판이면 null) */
  riftClock(): string | null {
    return this.riftSec === null ? null : fmtRiftTime(this.riftSec);
  }

  /** 난이도 배율 (boss = 준보스·보스·균열의 군주) */
  private diffMods(boss = false): SpawnMods {
    const d = DIFFICULTY[this.character.difficulty];
    const a = ACT_MUL[this.character.difficulty][Math.min(ACT_COUNT, this.area.act) - 1] ?? 1;
    const w = boss ? null : this.riftMod;
    const t = boss || this.area.kind !== 'field' ? null : this.area.rift?.mul; // 어느 균열이든 힘이 같게
    const f = floorMul(this.riftFloor);
    return {
      hpMul: d.hpMul * a * (boss ? d.bossHpMul : 1) * (w?.hpMul ?? 1) * (t?.hp ?? 1) * f.hp,
      damageMul: d.damageMul * a * (boss ? d.bossDamageMul : 1) * (w?.damageMul ?? 1) * (t?.damage ?? 1) * f.damage,
      speedMul: w?.speedMul ?? 1,
      expMul: this.inAct ? d.fieldExpMul : 1,
    };
  }

  /** 몇 번째 구역인가 (0부터): 입구에서 대각선으로 얼마나 올라왔는지를 준보스 길목과 비교 */
  private zoneOf(pos: Vec2): number {
    const lm = this.map.landmarks;
    const bounds = FIELD_ZONES.bounds.map((id) => lm[id]).filter(Boolean);
    if (!bounds.length) return -1;
    let z = 0;
    for (const b of bounds) if (pos.x + pos.y < b.x + b.y) z++;
    return z;
  }

  /** 구역별 몹 레벨 (유저 결정: 1→2→3구역으로 갈수록 강해진다) */
  private zoneLevel(pos: Vec2): number {
    if (this.area.kind !== 'field') return 1;
    const L = this.levelRange();
    const z = this.zoneOf(pos);
    if (z < 0) {
      // 구역이 없는 맵 (균열): 입구에서 먼 정도
      const g = this.map.landmarks.gate;
      const t = Math.min(1, Math.hypot(pos.x - g.x, pos.y - g.y) / this.maxSpawnDist);
      return Math.round(L.min + (L.max - L.min) * t);
    }
    return Math.round(L.min + ((L.max - L.min) * z) / (FIELD_ZONES.count - 1));
  }

  private spawnPack(pointIndex: number, id: MonsterId, positions: Vec2[], mix?: SpawnRequest['mix']): void {
    const members = [...positions.map((pos) => ({ pos, id })), ...(mix?.positions.map((pos) => ({ pos, id: mix.monsterId })) ?? [])];
    const level = this.zoneLevel(this.spawner!.pointPos(pointIndex));
    const base = this.diffMods();
    // 정예 무리: 대장 1 + 졸개, 무작위 접두어
    if (this.area.act >= ELITE.minAct && this.rng.next() < ELITE.chance * (this.riftMod?.eliteMul ?? 1)) {
      const n = randInt(this.rng, ELITE.affixCount.min, ELITE.affixCount.max);
      const affixes = [...ELITE_AFFIXES].sort(() => this.rng.next() - 0.5).slice(0, n);
      const name = `${affixes.map((a) => a.name).join(' ')} ${MONSTERS[id].name}`;
      const speedMul = affixes.reduce((v, a) => v * (a.speedMul ?? 1), base.speedMul ?? 1);
      const hpAff = affixes.reduce((v, a) => v * (a.hpMul ?? 1), 1);
      const element = affixes.find((a) => a.element)?.element;
      const kb = affixes.find((a) => a.knockbackResist)?.knockbackResist;
      members.forEach(({ pos, id: mid }, i) => {
        const leader = i === 0;
        const r = leader ? ELITE.leader : ELITE.minion;
        this.getMonster().spawn(MONSTERS[mid], pos.x, pos.y, pointIndex, level, {
          hpMul: (base.hpMul ?? 1) * r.hpMul * hpAff,
          damageMul: (base.damageMul ?? 1) * r.damageMul,
          speedMul,
          element,
          knockbackResist: kb,
          scaleMul: leader ? ELITE.leader.scale : 1,
          elite: { leader, affixes, name },
        });
      });
      return;
    }
    for (const { pos, id: mid } of members) this.getMonster().spawn(MONSTERS[mid], pos.x, pos.y, pointIndex, level, base);
  }

  /** hpPct = 남은 체력 비율 (포탈로 돌아왔을 때, 유저 결정: 떠날 때 자리·체력 그대로) */
  private spawnSubboss(slot: SubbossSlot, hpPct = 1, escort = true): void {
    const m = this.getMonster();
    const rb = this.riftBosses[this.subbosses.indexOf(slot)];
    m.spawn(rb ? riftBossData(rb, this.riftBosses.length > 1 ? this.riftMod?.twins : undefined, this.character.difficulty === 'hard') : bossOf(slot.id, this.character.difficulty), slot.pos.x, slot.pos.y, -1, slot.level, {
      ...this.diffMods(true), ...(rb && isSwallowed(rb.id) ? { scaleMul: RIFT_BOSS.size } : {}),
    });
    m.tag = slot.id;
    m.hp = Math.max(1, m.maxHp * hpPct);
    slot.monster = m;
    slot.respawnAt = null;
    if (hpPct >= 1 && escort) this.callEscort(slot); // 싸우던 준보스는 호위 몹을 다시 부르지 않음
  }

  /** 준보스의 호위 몹 셋 */
  private callEscort(slot: SubbossSlot): void {
    const minion = BOSS_PATTERNS.summon.minions[slot.id];
    if (minion) {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const p = { x: slot.pos.x + Math.cos(a) * 2.5, y: slot.pos.y + Math.sin(a) * 2.5 };
        if (isWalkable(this.map, p.x, p.y)) this.getMonster().spawn(MONSTERS[minion], p.x, p.y, -1, Math.max(1, slot.level - 1), this.diffMods());
      }
    }
  }

  /** 장 보스 (제단). 포탈로 돌아오면 남은 체력으로 */
  private spawnBoss(id: MonsterId, pos: Vec2, hpPct = 1): void {
    const m = this.getMonster();
    const mods = this.diffMods(true);
    const own = this.character.difficulty === 'hard' ? MONSTERS[id].hardMul : undefined;
    if (own) Object.assign(mods, { hpMul: mods.hpMul! * own.hp, damageMul: mods.damageMul! * own.damage });
    m.spawn(bossOf(id, this.character.difficulty), pos.x, pos.y, -1, this.levelRange().max + 2, mods);
    m.tag = id;
    m.hp = Math.max(1, m.maxHp * hpPct);
    m.alert();
    this.boss = m;
  }

  // ───────────── 주간 보스 (core/weeklyBoss.ts) ─────────────

  /** 결투장으로 (몇 번이든). test = 테스트 도구로 고른 보스 */
  enterWeekly(test?: MonsterId): void {
    if (this.transitioning) return;
    if (test) this.registry.set('weeklyTest', test);
    sfx.portal();
    this.goTo('weekly', 'gate');
  }

  /** 결투장 가운데에서 보스가 깨어난다 (장 보스 제단과 같은 장면) */
  private wakeWeekly(): void {
    const b = this.weekly;
    if (!b || this.boss || this.transitioning) return;
    if (this.paused) {
      this.time.delayedCall(500, () => this.wakeWeekly());
      return;
    }
    const at = this.map.landmarks.altar;
    sfx.monsterCast();
    this.toast(josa(`${MONSTERS[b.id].name}이(가) 깨어난다…`), '#ff4030');
    this.cameras.main.shake(1200, 0.004);
    this.hazards.telegraph([{ x: at.x, y: at.y, r: 3 }], WEEKLY_BOSS.wake, () => {
      const m = this.getMonster();
      m.spawn(weeklyBossData(b), at.x, at.y, -1, this.levelRange().max + 1, this.diffMods(true));
      m.tag = b.id;
      m.look(this.player.x - at.x, this.player.y - at.y);
      m.daze(WEEKLY_BOSS.stare);
      this.boss = m;
      this.effects.shockwave(isoX(at.x, at.y), isoY(at.x, at.y), 4, 0xff3010, 0.6);
      sfx.bossRoar();
      this.toast(`${MONSTERS[b.id].name}: ${RIFT_BOSS.steal[b.steal]} 기술을 훔쳤다!`, '#ff9070');
    }, warnOf(MONSTERS[b.id].element));
  }

  /** 이김: 이번 주 보상이 남아 있으면 고르는 창이 뜬다. 전리품·경험치는 없음 // [ONLINE] 승리 확정은 서버가 */
  private onWeeklyWin(m: Monster): void {
    this.boss = null;
    const pick = !this.weekly!.test && weeklyWin(this.character, this.weekly!.week);
    void Game.persist();
    this.cameras.main.flash(600, 255, 220, 180);
    vibrate([80, 60, 160]);
    sfx.bossDeath();
    this.game.events.emit('big-title', '주간 보스', `${m.data.name} 처치!`);
    const at = { x: m.x, y: m.y };
    const show = () => {
      if (this.transitioning || !this.player.alive) return;
      if (this.paused) this.time.delayedCall(500, show);
      else this.game.events.emit('open-panel', 'weekly');
    };
    this.time.delayedCall((m.fallSec + WEEKLY_BOSS.rewardDelay) * 1000, () => {
      this.openRiftExit(at);
      if (pick) show();
    });
  }

  /** 결투장에서 나가기. 싸우는 중에 잘못 눌렀을 수 있으니 한 번 물어봄 */
  leaveArena(): void {
    if (this.area.kind !== 'field') return;
    const town = this.area.town;
    if (!this.boss?.alive) return this.goTo(town, 'gate');
    showGuidePopup(this, '그만 싸우고 나갈까요?', ['언제든 다시 도전할 수 있어요.'], { ok: '나가기', later: '계속 싸우기', onOk: () => this.goTo(town, 'gate') });
  }

  /** burst = 쓰러진 자리가 터지는 졸개 (어려움의 보스) */
  private summonMinions(m: Monster, id: MonsterId, count: number, max: number, burst?: MonsterData['deathBurst']): void {
    const alive = this.monsters.filter((o) => o.alive && o.summoner === m).length;
    const n = Math.min(count, max - alive);
    const { sx, sy } = m.screenPos();
    this.effects.shockwave(sx, sy, 1.5, 0x8040ff, 0.4);
    for (let i = 0; i < n; i++) {
      const a = randRange(this.rng, 0, Math.PI * 2);
      const p = { x: m.x + Math.cos(a) * 1.5, y: m.y + Math.sin(a) * 1.5 };
      if (!isWalkable(this.map, p.x, p.y)) continue;
      const s = this.getMonster();
      s.spawn(burst ? { ...MONSTERS[id], deathBurst: burst } : MONSTERS[id], p.x, p.y, -1, Math.max(1, m.level - 1), this.diffMods());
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
      armorPen: s.armorPen,
      physical: true,
      crushingChance: s.crushing,
    };
  }

  /** 마법 공격: 무기(지팡이) 피해 × 스킬 % × 지능·마법 옵션. 강타도 터짐 (유저 12-29: 장갑 강화가 마법사·강령술사에게도 쓸모 있게) */
  private spellAttack(pct: number, skill?: string): AttackInput {
    const s = this.stats;
    const sp = spellPower(s, skill);
    return {
      weaponMin: s.weaponMin,
      weaponMax: s.weaponMax,
      enhanceMul: 1,
      flatBonus: sp.flat,
      statBonusPct: sp.statPct,
      optionPct: sp.optionPct,
      skillMul: pct / 100,
      armorPen: s.armorPen,
      physical: false,
      crushingChance: s.crushing,
    };
  }

  /** 강타가 났으면 true */
  private applyHit(m: Monster, skillMul: number, kind: FeelKind, kbDir: Vec2, stun = 0): boolean {
    if (!m.alive) return false;
    const res = computeDamage(this.playerAttack(skillMul), { defense: m.defense }, this.rng);
    this.dealDamage(m, res.amount, res.crushing, kind, kbDir, stun);
    return res.crushing;
  }

  /** 피해를 주고 손맛(넉백·경직·숫자·피·소리)을 낸다 */
  /** 이번 프레임에 남은 타격 효과 수 (여러 발이 한꺼번에 맞을 때 버벅임 방지) */
  private fxBudget = FEEL.hitFx.perFrame;
  /** 화면 멈춤을 다시 쓸 수 있는 때 (this.elapsed) */
  private hitstopReadyAt = 0;
  /** 스킬 강타 진동·소리를 다시 낼 수 있는 때 */
  private crushThumpAt = 0;

  /** 세트 한 방(죽음 버티기) 다시 쓸 수 있는 시각 (ms) */
  private cheatDeathReadyAt = 0;

  /** 실제로 들어간 피해를 돌려준다 */
  private dealDamage(m: Monster, amount: number, crushing: boolean, kind: FeelKind, kbDir: Vec2, stun = 0, element?: Element, light = false): number {
    if (m.gone) return 0; // 땅속·하늘에 있는 보스
    // 무기 +8·+9 완성 옵션: 최종 피해
    if (this.stats.finalDmgPct) amount = Math.round(amount * (1 + this.stats.finalDmgPct / 100));
    // 불멸의 광기
    const rage = this.buffs.get('awBerserker')?.finalPct;
    if (rage) amount = Math.round(amount * (1 + rage / 100));
    // 목걸이: 정예 우두머리·준보스·보스에게 더 아프게 (소환수도)
    if (this.stats.bossDmgPct && this.isStrong(m)) amount = Math.round(amount * (1 + this.stats.bossDmgPct / 100));
    // 공포의 외침: 달아나는 적은 피해를 더 받는다
    if (m.isFeared) {
      const t = this.skill('terror');
      if (t) amount = Math.round(amount * (1 + t.p.dmgTakenPct / 100));
    }
    if (m.curse.t > 0) {
      if (m.curse.dmgTakenPct) amount = Math.round(amount * (1 + m.curse.dmgTakenPct / 100));
      if (m.curse.siphonPct) this.leechHp += (amount * m.curse.siphonPct) / 100;
    }
    const res = { amount, crushing };
    // 보스는 공격 속도가 올라도 멈칫하는 시간이 더 늘지 않는다 (유저: 보스가 너무 멈칫하면 안 됨)
    const stagger = Math.max(stun, kind === 'heavy' ? 0.2 : 0) * (m.isBossLike ? Math.min(1, PACE.base / this.stats.attacksPerSec) : 1);
    const killed = m.takeHit(res.amount, kbDir, FEEL.knockback[kind], stagger);
    // 맞은 몹은 제자리에서 움찔, 근접 강타·처치는 화면이 때린 쪽으로 툭
    // 회전베기는 날이 도는 쪽으로 쓸린다 (밀려나는 자리는 그대로)
    const fxDir = kind === 'whirl' ? this.sweepDir(kbDir) : kbDir;
    if (!killed) m.flinch(fxDir, (res.crushing ? FEEL.flinch.crit : kind === 'heavy' ? FEEL.flinch.heavy : 1) * (kind === 'whirl' ? FEEL.whirl.flinch : 1), light);
    if (!light && kind !== 'whirl' && (res.crushing || killed)) this.nudgeCamera(fxDir, killed);
    // 스킬 투사체·바닥 피해는 화면 멈춤 연출을 하지 않는다 (여러 발이면 버벅임)
    // 회전베기도 안 멈추고, 한 번 멈추면 잠깐 쉰다 (강타·처치가 이어지면 계속 멈춰서 끊겨 보였음)
    if (!light && kind !== 'whirl' && this.elapsed >= this.hitstopReadyAt) {
      this.hitstopT = Math.max(FEEL.hitstop[kind], killed ? FEEL.hitstop.kill : 0, res.crushing ? FEEL.hitstop.crush : 0) * (m.isBossLike && !killed ? FEEL.hitstopBossMul : 1);
      this.hitstopReadyAt = this.elapsed + this.hitstopT + FEEL.hitstopGap;
    }
    // 타격 시 회복 (장신구): 때리는 동안 이어진다. 통 같은 물건은 때려도 회복 안 됨
    if (!m.data.prop) this.hitRecoverT = COMBAT.hitRecoverSec;
    // 세트 한 방: 강타가 터지면 최대 체력 % 회복 (모아뒀다가 tickLeech 에서 상한까지)
    if (res.crushing && this.stats.healOnCrushPct > 0) this.leechHp += (this.player.maxHp * this.stats.healOnCrushPct) / 100;
    // 효과는 한 프레임에 몇 마리까지만 (피해·흡수는 모두 그대로)
    if (this.fxBudget <= 0) {
      if (killed) this.onKill(m);
      return amount;
    }
    this.fxBudget -= kind === 'whirl' ? FEEL.hitFx.whirlCost : 1;
    const { sx, sy } = m.screenPos();
    const top = sy - m.bodyHeight() * 0.7;
    const B = FEEL.blood;
    this.effects.damageNumber(sx, top - 10, res.amount, res.crushing ? (kind === 'whirl' ? 'whirlCrit' : 'crushing') : kind === 'heavy' || kind === 'whirl' ? kind : 'normal');
    if (element && element !== 'physical') this.effects.elementBurst(sx, top + 10, element, light ? 4 : 8);
    // 타격감: 때린 쪽으로 튐, 강타는 조금 더
    else {
      const stuff = hitStuff(m.data.id);
      this.effects.hitBurst(sx, top + 10, stuff, kind === 'whirl' ? (res.crushing ? B.whirlCrit : B.whirl) : res.crushing ? B.crit : B[kind], fxDir);
      if (Math.random() < FEEL.crowd.decal[this.crowd ? 1 : 0]) this.effects.stain(sx, sy, stuff, 0.42, fxDir);
    }
    this.effects.sparkBurst(sx, top + 10, kind === 'heavy' ? 10 : 4);
    // 마법은 여러 마리를 자주 때리므로 강타 진동·소리는 잠깐씩 쉰다
    const thump = res.crushing && (!light || this.elapsed >= this.crushThumpAt);
    if (thump) {
      vibrate(15);
      this.crushThumpAt = this.elapsed + FEEL.crushThumpGap;
    }
    // 회전베기 소리는 한 바퀴에 한 번 (onChannelTick)
    if (kind !== 'whirl') {
      if (kind === 'heavy') sfx.heavyHit();
      else sfx.hit();
      if (thump) sfx.heavyHit();
    }
    if (killed) this.onKill(m);
    return amount;
  }

  /** 회전베기 날이 지나가는 방향 (화면에서 시계 반대로 돈다) + 바깥 방향 */
  private sweepDir(out: Vec2): Vec2 {
    const s = FEEL.whirl.side;
    return normalize(out.x + out.y * s, out.y - out.x * s);
  }

  /** 지금 휘두름이 여러 마리를 맞혔나 (FEEL.crowd: 피·소리를 묵직하게) */
  private crowd = false;
  /** 화면 툭: 지난 시간, 밀 거리, 지금 밀려 있는 만큼, 마지막으로 민 때 */
  private nudge = { t: 9, x: 0, y: 0, nowX: 0, nowY: 0, at: -9 };
  private nudgeCamera(dir: Vec2, killed: boolean): void {
    const N = FEEL.nudge;
    const n = this.nudge;
    if (!Settings.shake || this.elapsed - n.at < N.gap) return;
    const x = isoX(dir.x, dir.y);
    const y = isoY(dir.x, dir.y);
    const k = (N.px * (killed ? N.kill : 1)) / (Math.hypot(x, y) || 1);
    Object.assign(n, { t: 0, x: x * k, y: y * k, at: this.elapsed });
  }

  /** 화면 출렁 (FEEL.thump): 지난 시간, 잦아드는 시간, 처음 크기, 지금 밀려 있는 만큼, 마지막으로 친 때 */
  private shock = { t: 9, time: 1, x: 0, y: 0, nowX: 0, nowY: 0, at: -9 };
  /** dir 이 없으면 땅이 쿵 (아래로 먼저), 있으면 그 쪽으로. 더 센 출렁임이 남아 있으면 그대로 둔다 */
  private thump(s: { px: number; time: number }, dir?: Vec2): void {
    const q = this.shock;
    if (!Settings.shake || Math.hypot(q.x, q.y) * Math.max(0, 1 - q.t / q.time) ** 2 > s.px) return;
    const x = dir ? isoX(dir.x, dir.y) : (Math.random() < 0.5 ? -1 : 1) * 0.3;
    const y = dir ? isoY(dir.x, dir.y) : -1;
    const k = s.px / (Math.hypot(x, y) || 1);
    Object.assign(q, { t: 0, time: s.time, x: x * k, y: y * k, at: this.elapsed });
  }

  /** 내 공격의 화면 흔들림. 너무 자주 흔들리지 않게 쉬는 시간을 두고, 더 센 것은 바로 (유저: 강타·강력한 스킬은 조금씩, 멀미는 안 나게) */
  private punchAt = -1;
  private punchPow = 0;
  private punch(s: { duration: number; intensity: number }): void {
    if ((this.elapsed - this.punchAt) * 1000 < FEEL.shake.myGapMs && s.intensity <= this.punchPow) return;
    this.punchAt = this.elapsed;
    this.punchPow = s.intensity;
    this.cameras.main.shake(s.duration, s.intensity, true);
  }

  private hitArea(x: number, y: number, radius: number, skillMul: number, kind: FeelKind, stun = 0, bossMul = 1): void {
    for (const i of targetsInRadius({ x, y }, this.monsters, radius)) {
      const m = this.monsters[i];
      this.applyHit(m, skillMul * (this.isStrong(m) ? bossMul : 1), kind, normalize(m.x - x, m.y - y), stun);
    }
  }

  /** 무기가 실제로 지나간 길을 따라 얇은 바람 자국 (그림: render/bladeTrail.ts) */
  private swingTrail(anim: SwingAnim, look: TrailId): void {
    const cls = this.player.cls;
    if (cls === 'berserker' || cls === 'paladin') this.bladeTrail.swing(this.player.bladeBase(), BLADE_SWINGS[cls][anim], TRAIL_LOOK[look]);
  }

  private onMeleeStrike(spec: MeleeSpec, hitIndex: number, facing: Vec2, focus: Targetable | null): void {
    const p = this.player;
    const { sx, sy } = p.screenPos();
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
      const top = v.level >= SKILL_MAX_LEVEL;
      this.swingTrail('smash', top ? 'smash20' : 'smash');
      this.effects.shockwave(isoX(tx, ty), isoY(tx, ty), Math.max(1.4, v.p.splashRadius), top ? 0xff5040 : 0xffb070);
      this.effects.dent(isoX(tx, ty), isoY(tx, ty), top ? 1.7 : 1.15, 4);
      this.effects.dustBurst(isoX(tx, ty), isoY(tx, ty), 10);
      this.thump(FEEL.thump.smash);
      if (tgt) this.applyHit(tgt, v.p.damage * (this.isStrong(tgt) ? (v.p.bossMul ?? 1) : 1), 'heavy', normalize(tgt.x - p.x, tgt.y - p.y), v.p.stun);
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

    const ds = spec.id === 'basicAttack' ? null : (this.skill(spec.id)?.p ?? null);
    const mul = ds ? ds.damage : BASIC_ATTACK.damageMul * this.stats.basicMul;
    // 스킬 자국이 찍힐 자리: 노리는 적, 없으면 바로 앞
    const near = focus && focus.alive && Math.hypot(focus.x - p.x, focus.y - p.y) < spec.reach + 0.6 ? focus : { x: p.x + facing.x * spec.reach * 0.7, y: p.y + facing.y * spec.reach * 0.7 };
    const hx = isoX(near.x, near.y);
    const hy = isoY(near.x, near.y);
    if (spec.id === 'doubleStrike') {
      // 이중타격: 두 번에 걸쳐 새빨간 X
      const side = hitIndex % 2 ? -1 : 1;
      this.skillFx.cut(hx, hy - 34, side * 0.72, 176, 0xff2c1c, 0.3, side < 0);
      this.swingTrail('attack', 'double');
      this.skillFx.light(hx, hy - 30, 90, 0.2);
    } else if (spec.id === 'shieldBash') {
      // 방패치기: 방패 모양 힘이 앞으로 밀려나감
      const d = Math.hypot(hx - sx, hy - sy) || 1;
      this.skillFx.shieldRam(sx + ((hx - sx) / d) * 26, sy - 34 + ((hy - sy) / d) * 14, ((hx - sx) / d) * 46, ((hy - sy) / d) * 28, 0.3);
      this.effects.shockwave(hx, hy, 1.1, 0xa0c0ff, 0.28);
      this.skillFx.ringPuffs(hx, hy, 0.9, 0xc8d0e0, 6, 0.4);
    } else if (spec.id === 'justiceStrike') {
      // 정의의 일격: 맞은 적 위로 빛기둥이 꽂힘
      this.swingTrail('attack', 'justice');
      this.skillFx.pillar(hx, hy, 0xffd860, 74, 0.5);
      this.skillFx.sigil(hx, hy, 'fx_sigil_holy', 1.15, 0xffdc70, 0.65, 1.2);
      this.effects.sparkBurst(hx, hy - 24, 10);
    } else this.swingTrail('attack', p.cls === 'paladin' ? 'mace' : 'basic');
    if (spec.id === 'basicAttack' && p.cls === 'berserker' && 'alive' in near) this.skillFx.cut(hx, hy - 34, (hx < sx ? -1 : 1) * (0.35 + Math.random() * 0.4), FEEL.basicCut.len, FEEL.whirl.cutColor, FEEL.basicCut.life, hx < sx, FEEL.whirl.cutCore);
    const kind: FeelKind = spec.id === 'shieldBash' || spec.id === 'justiceStrike' ? 'heavy' : 'basic';
    const hit = targetsInArc(p, facing, this.monsters, spec.reach, spec.arcDeg);
    this.crowd = hit.length >= FEEL.crowd.from;
    for (const i of hit) {
      const m = this.monsters[i];
      this.applyHit(m, mul * (ds?.bossMul && this.isStrong(m) ? ds.bossMul : 1), kind, normalize(m.x - p.x, m.y - p.y), ds?.stun ?? 0);
    }
    if (spec.id === 'doubleStrike' && hit.length) this.thump(FEEL.thump.double, facing);
    if (this.crowd) sfx.crowdHit();
    this.crowd = false;
  }

  private onChannelTick(id: LearnableSkillId): void {
    const v = this.skill(id);
    if (!v) return;
    const p = this.player;
    const { sx, sy } = p.screenPos();
    sfx.whirlTick();
    // 도끼날을 따라 도는 바람 자국 + 발밑 가장자리에서 이는 먼지 (유저: 하얀 반달이 어색함)
    this.bladeTrail.setSpin(TRAIL_LOOK[v.level >= SKILL_MAX_LEVEL ? 'whirl20' : 'whirl'], v.p.radius);
    const a = Math.random() * Math.PI * 2;
    const R = v.p.radius * ISO_UNIT * 0.85;
    this.effects.dustBurst(sx + Math.cos(a) * R, sy + Math.sin(a) * R * 0.5, 3);
    const hit = targetsInRadius(p, this.monsters, v.p.radius);
    this.crowd = hit.length >= FEEL.crowd.from;
    let crit = false;
    for (const i of hit) {
      const m = this.monsters[i];
      if (this.applyHit(m, v.p.damage * (this.isStrong(m) ? v.p.bossMul ?? 1 : 1), 'whirl', normalize(m.x - p.x, m.y - p.y))) crit = true;
    }
    if (hit.length) {
      sfx.whirlHit(crit || this.crowd);
      const T = FEEL.thump;
      p.spinBite();
      this.bladeTrail.spinHit();
      // 가까운 몹부터 몇 마리에 날이 지나간 방향으로 베인 자국
      const W = FEEL.whirl;
      const near = hit.map((i) => this.monsters[i]).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
      if (this.elapsed - this.shock.at >= T.whirl.gap) this.thump(this.crowd ? T.whirlCrowd : T.whirl, this.sweepDir(normalize(near[0].x - p.x, near[0].y - p.y)));
      for (const m of near.slice(0, Settings.quality === 'low' ? W.cutsLow : W.cuts)) {
        const d = this.sweepDir(normalize(m.x - p.x, m.y - p.y));
        const at = m.screenPos();
        this.skillFx.cut(at.sx, at.sy - m.bodyHeight() * 0.5, Math.atan2(isoY(d.x, d.y), isoX(d.x, d.y)) + (Math.random() - 0.5) * 0.5, W.cutLen * (0.85 + Math.random() * 0.3), W.cutColor, W.cutLife, Math.random() < 0.5, W.cutCore);
      }
    }
    this.crowd = false;
  }

  /** 준보스·보스·정예 대장 */
  private isStrong(m: Monster): boolean {
    return m.isBossLike || !!m.elite?.leader;
  }

  private onInstant(id: LearnableSkillId): void {
    const v = this.skill(id);
    if (!v) return;
    const p = this.player;
    const { sx, sy } = p.screenPos();
    if (isToggleSkill(id)) {
      if (this.aura === id) sfx.buffOff();
      else sfx.buffOn();
    } else if (SKILLS[id].cls === 'mage' || SKILLS[id].cls === 'archer' || SKILLS[id].cls === 'necromancer') sfx.cast(SKILLS[id].element ?? 'dark');
    else sfx.shout();
    switch (id) {
      case 'thornsAura':
      case 'holyFireAura':
      case 'blessingAura':
        if (this.aura === id) {
          this.setAura(null);
          this.toast(`${SKILLS[id].name} 꺼짐`, '#a09080');
        } else {
          this.setAura(id);
          this.skillFx.sigil(sx, sy, 'fx_sigil_holy', 1.1, BUFF_LOOK[id].color, 0.7, 0.8, 0.5);
          this.toast(`${SKILLS[id].name} 켜짐 (초당 마나 ${this.auraManaPerSec(v.mana).toFixed(1)})`, '#ffe080');
        }
        break;
      case 'raiseSkeleton':
        this.summon('skeleton', v);
        break;
      case 'skeletonMage':
        this.summon('skeletonMage', v);
        break;
      case 'boneGolem':
        this.summon('boneGolem', v);
        break;
      case 'divineWrath':
      case 'thunderStorm':
      case 'boneStorm':
        this.castStorm(id, v);
        break;
      case 'judgmentHammer':
        this.skillFx.sigil(sx, sy, 'fx_sigil_holy', 1.1, 0xffd870, 0.6, 1.5, 0.5);
        this.attacks.spawnHammers(p.x, p.y, Math.round(v.p.count), v.p.duration, v.p.radius, { magMin: v.p.magMin, magMax: v.p.magMax, element: 'light', knock: 'basic', bossMul: v.p.bossMul, skill: 'judgmentHammer' });
        break;
      case 'terror':
        // 공포의 외침: 비명이 세 겹으로 퍼지고 해골 환영이 떠오름
        for (let k = 0; k < 3; k++) this.scheduled.push({ t: k * 0.11, run: () => this.effects.shockwave(sx, sy, v.p.radius * (0.55 + k * 0.225), 0x9050ff, 0.5) });
        this.skillFx.sigil(sx, sy, 'fx_sigil_curse', Math.min(3, v.p.radius * 0.7), 0x9a58ff, 0.9, -1.2);
        this.skillFx.apparition('fx_mark_fear', sx, sy - 70, 0xc8a0ff, 2.6, 0.9);
        this.skillFx.ringPuffs(sx, sy, v.p.radius, 0x7048b0, 12, 0.6);
        this.skillFx.light(sx, sy - 30, 220, 0.6);
        for (const i of targetsInRadius(p, this.monsters, v.p.radius)) this.monsters[i].fear(v.p.duration);
        break;
      case 'warRoar': {
        // 전쟁의 포효: 땅이 갈라지며 먼지 벽이 밀려나감
        for (let k = 0; k < 3; k++) this.scheduled.push({ t: k * 0.07, run: () => this.effects.shockwave(sx, sy, v.p.radius * (1 - k * 0.22), k ? 0xffd080 : 0xff8030, 0.45) });
        this.effects.dent(sx, sy, 1 + v.p.radius * 0.32, 3);
        this.skillFx.ringPuffs(sx, sy, v.p.radius, 0xc8a070, 18, 0.55);
        this.skillFx.echo(p.bodyLayers(), 0xffa040, 0.4, 0.8);
        this.skillFx.light(sx, sy - 30, 240, 0.45);
        this.effects.dustBurst(sx, sy, 16);
        this.thump(FEEL.thump.roar);
        this.hitArea(p.x, p.y, v.p.radius, v.p.damage, 'heavy', v.p.stun, v.p.bossMul ?? 1);
        break;
      }
    }
    this.refreshStats();
  }

  // ───────────── 수호기사·마법사·궁수 스킬 ─────────────

  /** 켜둔 오라 (수호기사, 하나만) */
  private aura: LearnableSkillId | null = null;
  private auraTickT = 0;
  private skillFx!: SkillFx;
  private rushT = 0;
  private dashHit = new Set<Monster>();
  private lastDashT = -9;

  /** 스킬 피해: 무기 피해(배율) + 마법 피해(스킬 자체 피해) */
  private applySkillHit(m: Monster, spec: HitSpec, from: Vec2): void {
    if (!m.alive) return;
    const s = this.stats;
    let amount = 0;
    // 강타는 한 방에 한 번만 굴린다: 무기와 마법이 섞인 스킬은 둘이 같이 터짐. 마법·소환수도 똑같이
    const crushing = s.crushing > 0 && chance(this.rng, s.crushing);
    const crushingChance = crushing ? 1 : 0;
    if (spec.weaponMul) {
      const atk = { ...this.playerAttack(spec.weaponMul), crushingChance };
      amount += computeDamage(atk, { defense: m.defense }, this.rng).amount;
    }
    if (spec.magMax && spec.flat) {
      // 고정 피해 (시체 폭발): 지능·마법 옵션만, 방어 무시
      amount += randRange(this.rng, spec.magMin ?? 0, spec.magMax) * (1 + (s.magStatPct + s.magOptionPct) / 100) * (crushing ? COMBAT.crushingDamageMul : 1);
    } else if (spec.magMax) {
      // 마법: 무기 피해의 magMin~magMax %, 몹 방어 일부 (유저 결정: 마법도 무기가 중요)
      amount += computeDamage({ ...this.spellAttack(randRange(this.rng, spec.magMin ?? 0, spec.magMax), spec.skill), crushingChance }, { defense: m.defense * (1 - (spec.defIgnorePct ?? 0) / 100) }, this.rng).amount;
    }
    if (spec.bossMul && this.isStrong(m)) amount *= spec.bossMul;
    // 원소 융합: 냉기를 두른 것은 얼지 않는 준보스·보스에게 그만큼 더
    if (spec.fuse?.trait === 'freeze' && m.isBossLike) amount *= FUSE.coldBossMul;
    const el = spec.fuse && Math.random() < 0.5 ? spec.fuse.element : spec.element;
    const dealt = this.dealDamage(m, Math.max(1, Math.round(amount)), crushing, spec.knock ?? 'basic', normalize(m.x - from.x, m.y - from.y), spec.stun ?? 0, el, true);
    if (spec.slowPct && m.alive) m.slow(spec.slowPct, spec.slowDur ?? 2);
    if (spec.trait && dealt > 0 && !m.data.prop) this.applyTrait(m, spec.trait, dealt, spec.traitHits);
    if (spec.fuse && dealt > 0 && !m.data.prop) this.applyTrait(m, spec.fuse.trait, dealt, spec.traitHits);
  }

  // ───────────── 속성 특성: 화상·얼리기·방전 (숫자 data/elements.ts) ─────────────

  private applyTrait(m: Monster, trait: Trait, dealt: number, n = 1): void {
    if (trait === 'burn') {
      if (m.alive) addBurn(m.traits, dealt);
    } else if (trait === 'freeze') {
      if (!m.alive || m.isBossLike || !addCold(m.traits, n)) return;
      m.freeze(TRAITS.freeze.sec);
      const { sx, sy } = m.screenPos();
      this.skillFx.iceBurst(sx, sy, 0.5);
    } else {
      const amount = addShock(m.traits, dealt, n);
      if (amount > 0) this.discharge(m, amount);
    }
  }

  /** 방전: 맞은 적과 가까운 적 몇 마리에게 같은 피해 (마지막 한 대에 죽었어도 옆으로는 튄다) */
  private discharge(m: Monster, amount: number): void {
    const S = TRAITS.shock;
    const { x, y } = m;
    const h = Math.min(60, m.bodyHeight() * 0.5);
    const near = this.monsters
      .filter((o) => o !== m && o.alive && !o.asleep && !o.gone && !o.data.prop && Math.hypot(o.x - x, o.y - y) < S.radius + o.radius)
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
      .slice(0, S.jumps);
    this.scheduled.push({
      t: 0.05,
      run: () => {
        const sx = isoX(x, y);
        const sy = isoY(x, y);
        this.effects.shockwave(sx, sy, 0.9, 0xa8d4ff, 0.22);
        this.effects.elementBurst(sx, sy - h, 'light', 8);
        sfx.cast('light');
        this.traitDamage(m, amount, 'shock', S.stun);
        for (const o of near) {
          if (!o.alive) continue;
          const at = o.screenPos();
          this.effects.lightning(sx, sy - h, at.sx, at.sy - Math.min(60, o.bodyHeight() * 0.5), 0xa8d4ff);
          this.traitDamage(o, amount, 'shock', S.stun);
        }
      },
    });
  }

  /** 특성 피해: 이미 다 계산된 피해라 배율·흡수·특성을 다시 붙이지 않는다 */
  private traitDamage(m: Monster, amount: number, kind: 'burn' | 'shock', stun = 0): void {
    if (!m.alive || m.gone) return;
    const n = Math.max(1, Math.round(amount));
    const killed = m.takeHit(n, { x: 0, y: 0 }, 0, m.isBossLike ? 0 : stun);
    if (this.fxBudget > 0) {
      this.fxBudget -= 0.5;
      const { sx, sy } = m.screenPos();
      this.effects.damageNumber(sx, sy - m.bodyHeight() * 0.7 - 10, n, kind);
    }
    if (killed) this.onKill(m);
  }

  /** 화상 피해와 불씨 */
  private tickMobTraits(dt: number): void {
    if (dt <= 0) return;
    const L = TRAITS.look;
    let shown = 0;
    for (const m of this.monsters) {
      if (!m.alive || m.asleep) continue;
      const burn = tickTraits(m.traits, dt);
      if (m.traits.burnT > 0 && !m.gone && shown++ < L.burnMobs && Math.random() < dt * L.burnPerSec) {
        const { sx, sy } = m.screenPos();
        const h = m.bodyHeight();
        this.skillFx.wisp(sx + (Math.random() - 0.5) * h * 0.42, sy - h * (0.12 + Math.random() * 0.6), sy + 1);
      }
      if (burn > 0) this.traitDamage(m, burn, 'burn');
    }
  }

  /** echo = 메아리 화살이면 피해 배율 (0 = 내가 쏜 것) */
  private onShoot(id: LearnableSkillId | 'basicAttack', dir: Vec2, focus: Targetable | null, echo = 0): void {
    if (this.isTown) return;
    const p = this.player;
    const c = this.character;
    const again = echo ? 0 : this.echoMul;
    if (again) {
      this.scheduled.push({
        t: ECHO.delay,
        run: () => {
          if (!p.alive) return;
          // 한 걸음 옆의 분신이 뒤따라 쏜다
          const side = this.echoSide = -this.echoSide;
          const E = ECHO_LOOK;
          this.skillFx.echo(p.bodyLayers(), E.body, E.life, E.alpha, true, side * E.side, side * 5);
          this.onShoot(id, dir, focus, again);
        },
      });
    }
    const mul = echo || 1;
    const lookOf = (L: ShotLook): ShotLook => (echo ? { ...L, tint: ECHO_LOOK.arrow, fill: true, add: true, behind: undefined, drip: undefined, light: 40, trail: { color: ECHO_LOOK.arrow, width: 7, len: 90, a: 0.55 } } : L);
    const ox = p.x + dir.x * 0.5;
    const oy = p.y + dir.y * 0.5;
    if (id === 'basicAttack') {
      if (CLASSES[c.className].basic === 'magicMissile') {
        const b = RANGED_BASIC.magicMissile;
        this.attacks.shoot({
          x: ox, y: oy, dir, speed: b.speed, range: b.range, radius: b.radius, pierce: 0,
          look: SHOT_LOOK.magicMissile,
          spec: { magMin: (b.magMin + b.perLevel * c.level) * this.stats.basicMul, magMax: (b.magMax + b.perLevel * c.level) * this.stats.basicMul, element: b.element },
        });
        sfx.cast('light');
      } else {
        const b = RANGED_BASIC.arrow;
        this.attacks.shoot({
          x: ox, y: oy, dir, speed: b.speed, range: b.range, radius: b.radius, pierce: 0,
          look: lookOf(SHOT_LOOK.arrow), spec: { weaponMul: b.damageMul * this.stats.basicMul * mul },
        });
        if (!echo) sfx.swing();
      }
      return;
    }
    const def = SKILLS[id];
    const v = this.skill(id);
    if (!v) return;
    const P = v.p;
    if (id === 'shieldThrow') return this.throwShield(v, dir, focus);
    if (id === 'bloodBlade') return this.throwBlood(v, dir);
    if (def.kind === 'chain') {
      this.castChain(id, v, dir, focus);
      return;
    }
    const count = Math.max(1, Math.round(P.count ?? 1));
    const spread = (((P.spreadDeg ?? (count > 1 ? 14 : 0)) + (P.spreadPerArrow ?? 0) * Math.max(0, count - 3)) * Math.PI) / 180;
    // 멀티샷: 한 번에 쏜 화살들이 같은 몹에 겹치면 두 번째부터 약하게
    const volley = P.repeatMul !== undefined ? { hit: new Set<Monster>(), repeatMul: P.repeatMul } : undefined;
    const base = Math.atan2(dir.y, dir.x);
    const isArrow = def.cls === 'archer';
    const el = def.element;
    const spec: HitSpec = {
      weaponMul: P.damage && P.damage * mul, magMin: P.magMin && P.magMin * mul, magMax: P.magMax && P.magMax * mul, element: el, bossMul: P.bossMul,
      slowPct: P.slowPct, slowDur: P.slowDur, trait: SKILL_TRAIT[id], traitHits: isPacedSkill(id) ? PACE.traitHits : 1,
      // 냉기 폭발은 밀어내지 않고 느리게만 (밀치는 건 불·폭발 쪽 특징)
      knock: P.explodeRadius && el !== 'cold' ? 'heavy' : 'basic',
    };
    if (spec.knock === 'heavy' && isPacedSkill(id)) spec.stun = PACE.heavyStun;
    for (let k = 0; k < count; k++) {
      let a = count > 1 ? base - spread / 2 + (spread * k) / (count - 1) : base;
      if (id === 'chargedBolt') a = base + (this.rng.next() - 0.5) * spread;
      const d = { x: Math.cos(a), y: Math.sin(a) };
      this.attacks.shoot({
        x: ox, y: oy, dir: d, speed: P.speed ?? 14, range: P.range ?? 11, radius: isArrow ? 0.3 : 0.35,
        pierce: Math.round(P.pierce ?? 0), explode: P.explodeRadius ?? 0,
        look: lookOf(SHOT_LOOK[id] ?? SHOT_LOOK.arrow), spec, volley,
      });
    }
    if (echo) return;
    // 정조준: 노린 적에게 조준 고리가 조여듦
    if (id === 'aimedShot' && focus?.alive) this.skillFx.lockOn(isoX(focus.x, focus.y), isoY(focus.x, focus.y) - 34, 0xc8ff80);
    if (isArrow) {
      sfx.bow();
      if (el) sfx.cast(el);
    } else sfx.cast(el ?? 'light');
  }

  /** 피의 칼날: 도끼를 휘두르는 순간 핏빛 칼날이 날아간다. 맞은 적마다 체력이 조금씩 돌아옴 */
  private throwBlood(v: SkillValues, dir: Vec2): void {
    const P = v.p;
    const p = this.player;
    sfx.swing();
    this.scheduled.push({
      t: 0.1,
      run: () => {
        if (!p.alive) return;
        this.swingTrail('attack', 'double');
        sfx.whirlTick();
        sfx.gore();
        this.effects.hitBurst(isoX(p.x, p.y), isoY(p.x, p.y) - 34, 'blood', 5, dir);
        let back = P.hpBackMax;
        this.attacks.shoot({
          x: p.x + dir.x * 0.6, y: p.y + dir.y * 0.6, dir, speed: P.speed, range: P.range, radius: P.width, pierce: Math.round(P.pierce),
          look: { ...SHOT_LOOK.bloodBlade, scale: SHOT_LOOK.bloodBlade.scale * (P.width / 0.8) },
          spec: { weaponMul: P.damage, bossMul: P.bossMul },
          onHit: () => {
            const h = Math.min(back, P.hpBackPct);
            back -= h;
            if (h > 0 && p.alive) this.heal((p.maxHp * h) / 100);
          },
        });
      },
    });
  }

  /** 돌아오는 방패: 튕기는 규칙은 core/bounce.ts */
  private throwShield(v: SkillValues, dir: Vec2, focus: Targetable | null): void {
    const P = v.p;
    const p = this.player;
    sfx.swing();
    p.shieldAway = true;
    this.attacks.throwShield({
      from: { x: p.x + dir.x * 0.4, y: p.y + dir.y * 0.4 }, dir, target: focus?.alive ? (focus as Monster) : null, range: P.range, speed: P.speed * Math.max(1, this.stats.attacksPerSec / PACE.base), // 쿨타임 대신 날아가는 빠르기가 공격 속도만큼
      hits: Math.round(P.hits), perMob: Math.round(P.soloHits), jump: P.jump,
      spec: { weaponMul: P.damage, stun: P.stun, bossMul: P.bossMul },
      home: () => (p.alive ? p : null),
      onBack: () => {
        p.shieldAway = false;
      },
    });
  }

  /** 체인 라이트닝: 적과 적 사이를 튄다 */
  private castChain(id: LearnableSkillId, v: SkillValues, dir: Vec2, focus: Targetable | null): void {
    const P = v.p;
    const p = this.player;
    const spec: HitSpec = { magMin: P.magMin, magMax: P.magMax, element: SKILLS[id].element, bossMul: P.bossMul, trait: SKILL_TRAIT[id], traitHits: isPacedSkill(id) ? PACE.traitHits : 1 };
    let target: Monster | null = focus && focus.alive ? (focus as Monster) : null;
    if (!target) {
      const idx = targetsInArc(p, dir, this.monsters, P.range, 70);
      let best = Infinity;
      for (const i of idx) {
        const d = Math.hypot(this.monsters[i].x - p.x, this.monsters[i].y - p.y);
        if (d < best) {
          best = d;
          target = this.monsters[i];
        }
      }
    }
    sfx.cast('light');
    let fx = isoX(p.x, p.y);
    let fy = isoY(p.x, p.y) - 40;
    if (!target) {
      this.effects.lightning(fx, fy, isoX(p.x + dir.x * P.range, p.y + dir.y * P.range), isoY(p.x + dir.x * P.range, p.y + dir.y * P.range), 0xb090ff);
      return;
    }
    const first = target;
    const hit = new Set<Monster>();
    let n = Math.round(P.bounces) + 1;
    let hop = 0;
    let from: Vec2 = p;
    while (target && n-- > 0) {
      const { sx, sy } = target.screenPos();
      this.effects.lightning(fx, fy, sx, sy - 30, 0xb090ff);
      hit.add(target);
      const grow = 1 + ((P.bounceGrow ?? 0) * hop++) / 100;
      this.applySkillHit(target, grow === 1 ? spec : { ...spec, magMin: (spec.magMin ?? 0) * grow, magMax: (spec.magMax ?? 0) * grow }, from);
      fx = sx;
      fy = sy - 30;
      from = { x: target.x, y: target.y };
      let next: Monster | null = null;
      let best = P.jump;
      for (const m of this.monsters) {
        if (!m.alive || m.asleep || hit.has(m)) continue;
        const d = Math.hypot(m.x - from.x, m.y - from.y);
        if (d < best) {
          best = d;
          next = m;
        }
      }
      target = next;
    }
    // 더 튕길 적이 없으면 처음 맞은 적에게 되돌아가 몇 번 더 (보스 혼자 있어도 감전이 쌓이게)
    const A = TRAITS.chainAgain;
    const again: HitSpec = { ...spec, magMin: (spec.magMin ?? 0) * A.mul, magMax: (spec.magMax ?? 0) * A.mul, knock: 'whirl' }; // 거의 안 밀고 소리도 겹치지 않게
    for (let k = 1; k <= Math.min(A.times, n); k++) {
      this.scheduled.push({
        t: k * A.delay,
        run: () => {
          if (!first.alive || first.gone) return;
          const { sx, sy } = first.screenPos();
          // 혼자면 둘레를 돌아 다시 꽂히고, 여럿이면 마지막 적에게서 돌아온다
          const alone = hit.size === 1;
          this.effects.lightning(alone ? sx + (k % 2 ? 70 : -70) : fx, alone ? sy - 90 : fy, sx, sy - 30, 0xb090ff);
          this.applySkillHit(first, again, from);
        },
      });
    }
  }

  // ───────────── 각성기 (data/awakenings.ts) ─────────────

  /** 배운 각성기 (없으면 null) */
  get awakening(): LearnableSkillId | null {
    const id = awakeningOf(this.character.className);
    return this.skillLevel(id) > 0 ? id : null;
  }

  /** 각성기 그림은 배운 직업만 불러온다 (폰 메모리). now = 지금 막 배움 */
  loadAwakening(now = false): void {
    const id = this.character.skills[awakeningOf(this.character.className)] ? awakeningOf(this.character.className) : null;
    const V = `?v=${__ASSET_V__}`;
    const base = `${import.meta.env.BASE_URL}art/`;
    const drop = (k: string) => this.textures.exists(k) && this.textures.remove(k);
    const spirit = mobSheetKey(SPIRIT.art);
    if (id === 'awMage') {
      for (const [k, src] of Object.entries(FROST_SHEETS)) if (!this.textures.exists(k)) this.load.spritesheet(k, `${base}fx/${k}.webp${V}`, { frameWidth: FX_SHEETS[src].w, frameHeight: FX_SHEETS[src].h });
      for (const k of FROST_IMAGES) if (!this.textures.exists(k)) this.load.image(k, `${base}fx/${k}.png${V}`);
    } else [...Object.keys(FROST_SHEETS), ...FROST_IMAGES].forEach(drop);
    if (id === 'awNecro') {
      if (!this.textures.exists(spirit)) this.load.atlas(spirit, `${base}mobs/${spirit}.webp${V}`, `${base}mobs/${spirit}.json${V}`);
    } else drop(spirit);
    if (now) this.load.start();
  }

  /** 각성 버튼 */
  useAwakening(): void {
    const id = this.awakening;
    const p = this.player;
    const v = id ? this.skill(id) : null;
    if (!id || !v || !p.alive || this.isTown || this.transitioning || this.cooldownLeft(id) > 0) {
      sfx.denied();
      return;
    }
    if (id === 'awNecro' && (!this.minions.list.some((m) => m.alive) || !Spirit.ready(this))) {
      sfx.denied();
      this.toast('합칠 소환수가 없다', '#a09080');
      return;
    }
    if (!this.spendMana(v.mana)) return;
    this.startCooldown(id);
    this.buffs.set(id, { t: v.p.duration, values: { atkSpdOver: v.p.atkSpd ?? 0, moveSpdPct: v.p.moveSpd ?? 0 }, finalPct: v.p.awDmgPct });
    const { sx, sy } = p.screenPos();
    this.skillFx.orbs = lastSkills('mage').filter((x) => this.skillLevel(x) > 0).map((x) => SKILLS[x].element!);
    awakenStart(this.skillFx, id, sx, sy, () => p.bodyLayers());
    sfx.buffOn();
    if (id === 'awBerserker') {
      sfx.shout();
      sfx.bossRoar();
      this.thump(FEEL.thump.roar);
    } else sfx.cast(id === 'awMage' ? 'fire' : id === 'awPaladin' ? 'light' : 'dark');
    if (id === 'awPaladin') this.graceT = 0.35;
    if (id === 'awNecro') this.mergeSummons(v);
    this.refreshStats();
  }

  /** 불멸의 광기가 끝나기 직전: 심장이 빨라지며 둘레의 피가 몸으로 빨려 든다. left = 남은 시간 */
  private tickRage(left: number, dt: number): void {
    const R = RAGE_END;
    const passed = (t: number) => left <= t && left + dt > t;
    if (passed(R.gather)) rageGather(this.skillFx, () => this.player.screenPos(), R.gather);
    for (const t of R.beats) if (passed(t)) {
      sfx.forgeBeat();
      const { sx, sy } = this.player.screenPos();
      this.skillFx.heartbeat(0xff3010, 0.8, 0.12, sx, sy);
    }
  }

  /** 불멸의 광기 끝: 죽지 않는 것이 풀리는 바로 그 순간 체력이 한꺼번에 찬다 */
  private endRage(): void {
    const p = this.player;
    if (!p.alive) return;
    const before = p.hp;
    this.heal((p.maxHp * (this.skill('awBerserker')?.p.endHealPct ?? 0)) / 100);
    const { sx, sy } = p.screenPos();
    rageBurst(this.skillFx, sx, sy);
    if (p.hp - before >= 1) this.effects.damageNumber(sx, sy - 92, Math.round(p.hp - before), 'heal');
    sfx.buffOn();
    this.thump(FEEL.thump.roar);
  }

  private graceT = 0;
  private echoSide = 1;

  /** 메아리 화살의 피해 배율 (켜져 있지 않으면 0) */
  private get echoMul(): number {
    return this.buffs.has('awArcher') ? (this.skill('awArcher')?.p.echoPct ?? 0) / 100 : 0;
  }

  private fuseTurn = 0;
  /** 원소 융합: 지금 쓰는 마지막 스킬에 붙을 다른 속성과 피해 배율 */
  private fusion(id: LearnableSkillId): { fuse: NonNullable<HitSpec['fuse']>; mul: number } | null {
    const v = this.buffs.has('awMage') ? this.skill('awMage') : null;
    const to = v && fusePartner(id, (x) => this.skillLevel(x), this.fuseTurn++);
    if (!v || !to) return null;
    const fuse = { element: SKILLS[to].element!, trait: SKILL_TRAIT[to]! };
    const { sx, sy } = this.player.screenPos();
    this.skillFx.fuseCast(sx, sy - 64, SKILLS[id].element!, fuse.element);
    return { fuse, mul: 1 + v.p.fusePct / 100 };
  }

  /** 합쳐진 소환수들 (끝나면 이대로 돌아온다), 검령, 검령의 칼질 한 번 피해 (무기의 %) */
  private merged: { kind: MinionKind; hp: number }[] | null = null;
  private spirit: Spirit | null = null;
  private spiritHit = { min: 0, max: 0 };

  /** 소환수를 모두 하나로: 1초에 주던 피해를 더해 검령의 피해로 */
  private mergeSummons(v: SkillValues): void {
    const list = this.minions.list.filter((m) => m.alive);
    const p = this.player;
    const S = SPIRIT;
    let min = 0;
    let max = 0;
    let x = 0;
    let y = 0;
    for (const m of list) {
      min += m.dmgMin / MINIONS[m.kind].interval;
      max += m.dmgMax / MINIONS[m.kind].interval;
      x += m.x / list.length;
      y += m.y / list.length;
    }
    // 휩쓸기 몇 번 + 혼불 한 번이 한 바퀴
    const unit = ((S.burst.every * S.sweep.sec + S.burst.sec) / (S.burst.every + S.burst.mul)) * (v.p.mergePct / 100);
    this.spiritHit = { min: min * unit, max: max * unit };
    this.merged = list.map((m) => ({ kind: m.kind, hp: m.hp / m.maxHp }));
    // 내게서 너무 먼 곳에서는 합쳐지지 않게
    const d = Math.hypot(x - p.x, y - p.y);
    if (d > 3 || !isWalkable(this.map, x, y)) {
      const k = d > 0.1 && d <= 3 ? 0 : Math.min(1, 1.5 / Math.max(d, 0.1));
      x = p.x + (x - p.x) * k;
      y = p.y + (y - p.y) * k;
      if (!isWalkable(this.map, x, y)) ({ x, y } = p);
    }
    const cx = isoX(x, y);
    const cy = isoY(x, y);
    for (const m of list) soulDrain(this.skillFx, isoX(m.x, m.y), isoY(m.x, m.y), cx, cy, S.merge);
    this.minions.dismissAll();
    mergeGather(this.skillFx, cx, cy, S.merge);
    this.scheduled.push({
      t: S.merge,
      run: () => {
        if (!this.merged || !this.buffs.has('awNecro')) return;
        this.spirit = new Spirit(this, x, y);
        mergeBurst(this.skillFx, cx, cy);
        this.thump(FEEL.thump.roar);
        sfx.bossRoar();
        sfx.gore();
      },
    });
  }

  /** 도로 여럿으로 */
  private splitSummons(): void {
    const list = this.merged ?? [];
    const at = this.spirit ?? this.player;
    this.merged = null;
    this.spirit?.end();
    this.spirit = null;
    const skillOf: Record<MinionKind, LearnableSkillId> = { skeleton: 'raiseSkeleton', skeletonMage: 'skeletonMage', boneGolem: 'boneGolem' };
    const to: { sx: number; sy: number }[] = [];
    list.forEach((m, i) => {
      const v = this.skill(skillOf[m.kind]);
      if (!v) return;
      const a = (i / list.length) * Math.PI * 2;
      let x = at.x + Math.cos(a) * 1.5;
      let y = at.y + Math.sin(a) * 1.5;
      if (!isWalkable(this.map, x, y)) ({ x, y } = at);
      const mi = this.minions.spawn(m.kind, x, y, this.minionStats(m.kind, v));
      mi.hp = Math.max(1, mi.maxHp * m.hp);
      to.push({ sx: isoX(x, y), sy: isoY(x, y) });
    });
    spiritSplit(this.skillFx, isoX(at.x, at.y), isoY(at.x, at.y), to);
  }

  private updateAwakening(dt: number): void {
    const p = this.player;
    if (this.merged && !this.buffs.has('awNecro')) this.splitSummons();
    if (this.spirit) {
      const S = SPIRIT;
      const h = this.spiritHit;
      // 노린 적(보스가 있으면 보스)은 온전히, 둘레는 덜
      const strike = (from: Vec2, r: number, at: Vec2, mul: number, element: 'physical' | 'poison') => {
        const near = (m: Monster) => (m.isBossLike ? -99 : Math.hypot(m.x - at.x, m.y - at.y));
        targetsInRadius(from, this.monsters, r)
          .map((i) => this.monsters[i])
          .sort((a, b) => near(a) - near(b))
          .forEach((m, i) => {
            const k = mul * (i ? S.splash : 1);
            this.applySkillHit(m, { magMin: h.min * k, magMax: h.max * k, element, knock: 'heavy' }, from);
          });
      };
      this.lighting.addLight(isoX(this.spirit.x, this.spirit.y), isoY(this.spirit.x, this.spirit.y) - 40, 260, 0.9);
      this.spirit.update(dt, this.map, p, this.monsters, {
        sweep: (x, y, face, at) => {
          spiritSweep(this.skillFx, x, y, face, S.sweep.radius);
          sfx.whirlTick();
          sfx.swing();
          strike({ x, y }, S.sweep.radius, at, 1, 'physical');
        },
        burst: (fx, fy, x, y) => spiritBurst(this.skillFx, fx, fy, x, y, S.burst.radius, 0.16, () => {
          sfx.cast('dark');
          sfx.heavyHit();
          this.punch(FEEL.shake.mySkill);
          strike({ x, y }, S.burst.radius, { x, y }, S.burst.mul, 'poison');
        }),
      });
    }
    const g = this.buffs.has('awPaladin') ? this.skill('awPaladin') : null;
    if (g && p.alive && dt > 0) {
      p.hp = Math.min(p.maxHp, p.hp + (p.maxHp * g.p.healPct * dt) / 100);
      this.graceT -= dt;
      if (this.graceT <= 0) {
        this.graceT += 1 / g.p.tickRate;
        targetsInRadius(p, this.monsters, g.p.radius).forEach((i, k) => {
          const m = this.monsters[i];
          if (k < (Settings.quality === 'low' ? 5 : 10)) graceTouch(this.skillFx, isoX(m.x, m.y), isoY(m.x, m.y), Math.min(130, m.bodyHeight()));
          this.applySkillHit(m, { magMin: g.p.magMin, magMax: g.p.magMax, skill: 'awPaladin', knock: 'whirl', element: 'light' }, p);
        });
      }
    }
  }

  // ───────────── 강령술사 소환수 ─────────────

  private minionStats(kind: MinionKind, v: SkillValues) {
    const d = MINIONS[kind];
    const L = this.character.level;
    return {
      hp: Math.round(v.p.hp + d.hpPerCharLevel * L),
      // 소환수 피해 = 내 무기 피해의 % (유저 결정: 소환수도 무기 따라 강해짐)
      dmgMin: v.p.dmgMin,
      dmgMax: v.p.dmgMax,
      slowPct: v.p.slowPct,
      aggro: v.p.taunt,
    };
  }

  /** 소환: 한 번에 해골 2·마법사 2·골렘 1. 최대 수를 넘으면 오래된 것부터 바꾼다 */
  private summon(kind: MinionKind, v: SkillValues): void {
    if (this.merged) {
      this.toast('소환수가 합쳐져 있다', '#a09080');
      this.player.mana = Math.min(this.player.maxMana, this.player.mana + v.mana);
      return;
    }
    const max = Math.max(1, Math.round(v.p.count ?? 1));
    const n = kind === 'boneGolem' ? 1 : 2;
    const p = this.player;
    for (let k = 0; k < n; k++) {
      if (this.minions.count(kind) >= max) this.minions.removeOldest(kind);
      const a = this.rng.next() * Math.PI * 2;
      const x = p.x + Math.cos(a) * 1.3;
      const y = p.y + Math.sin(a) * 1.3;
      const mi = this.minions.spawn(kind, x, y, this.minionStats(kind, v));
      const sx = isoX(mi.x, mi.y);
      const sy = isoY(mi.x, mi.y);
      this.effects.shockwave(sx, sy, kind === 'boneGolem' ? 1.6 : 0.9, 0x60ffa0, 0.4);
      this.effects.dustBurst(sx, sy, 8);
      this.effects.elementBurst(sx, sy - 20, 'poison', 6);
    }
  }

  /** 최대 수가 줄면(개수 옵션 장비를 벗음) 넘는 소환수는 돌려보낸다 */
  private trimMinions(): void {
    if (!this.minions) return;
    const skillOf: Record<MinionKind, LearnableSkillId> = { skeleton: 'raiseSkeleton', skeletonMage: 'skeletonMage', boneGolem: 'boneGolem' };
    for (const k of Object.keys(MINIONS) as MinionKind[]) {
      const have = this.minions.count(k);
      if (!have) continue;
      const max = Math.max(1, Math.round(this.skill(skillOf[k])?.p.count ?? 1));
      for (let i = max; i < have; i++) this.minions.removeOldest(k);
    }
  }

  /** 지역을 옮기면 데리고 있던 소환수를 다시 불러온다 */
  private restoreMinions(): void {
    const keep = (this.registry.get('minionCounts') ?? {}) as Partial<Record<MinionKind, number>>;
    const skillOf: Record<MinionKind, LearnableSkillId> = { skeleton: 'raiseSkeleton', skeletonMage: 'skeletonMage', boneGolem: 'boneGolem' };
    for (const k of Object.keys(keep) as MinionKind[]) {
      const v = this.skill(skillOf[k]);
      if (!v) continue;
      for (let i = 0; i < (keep[k] ?? 0); i++) {
        const a = this.rng.next() * Math.PI * 2;
        this.minions.spawn(k, this.player.x + Math.cos(a) * 1.4, this.player.y + Math.sin(a) * 1.4, this.minionStats(k, v));
      }
    }
    this.registry.set('minionCounts', {});
  }

  private updateMinions(dt: number): void {
    if (!this.minions) return;
    this.minions.update(dt, this.map, this.player, this.monsters, {
      hit: (m, spec, from) => this.applySkillHit(m, spec, from),
      bolt: (fx, fy, tx, ty, spec) => {
        const dir = normalize(tx - fx, ty - fy);
        this.attacks.shoot({ x: fx, y: fy, dir, speed: 12, range: 8, radius: 0.3, pierce: 0, explode: 0, look: SHOT_LOOK.minionBolt, spec });
      },
      died: (mi) => {
        const sx = isoX(mi.x, mi.y);
        const sy = isoY(mi.x, mi.y);
        this.effects.dustBurst(sx, sy, 10);
        this.effects.sparkBurst(sx, sy - 20, 8);
        sfx.block();
      },
    }, () => this.rng.next());
    // 근접 몹은 가까운 소환수를 대신 노린다 (원거리 몹·준보스·보스는 계속 나를 노림)
    const list: (Minion | Spirit)[] = this.spirit ? [...this.minions.list, this.spirit] : this.minions.list;
    const p = this.player;
    for (const m of this.monsters) {
      if (!m.alive) continue;
      if (!list.length || m.data.ranged || m.isBossLike) {
        m.target = null;
        continue;
      }
      const dp = Math.hypot(m.x - p.x, m.y - p.y);
      let best: Minion | Spirit | null = null;
      let bd = Infinity;
      for (const mi of list) {
        if (!mi.alive) continue;
        const dd = Math.hypot(m.x - mi.x, m.y - mi.y);
        if (dd < mi.aggro && dd < dp && dd < bd) {
          bd = dd;
          best = mi;
        }
      }
      m.target = best;
    }
  }

  /** 낙뢰 (천벌·번개 폭풍): 주변 적에게 무작위로 */
  private castStorm(id: LearnableSkillId, v: SkillValues): void {
    const P = v.p;
    const p = this.player;
    if (id === 'divineWrath') {
      const spec: HitSpec = { magMin: P.magMin, magMax: P.magMax, element: 'light', knock: 'heavy', bossMul: P.bossMul, skill: 'divineWrath' };
      for (let k = 0; k < Math.round(P.count); k++) {
        this.scheduled.push({
          t: k * P.interval,
          run: () => {
            const { sx, sy } = p.screenPos();
            // 하늘에서 빛기둥이 적마다 꽂히고, 모자라면 빈자리에도
            this.effects.shockwave(sx, sy, P.radius, 0xfff0a0, 0.45);
            if (k === 0) this.skillFx.sigil(sx, sy, 'fx_sigil_holy', P.radius, 0xffd870, 0.75 + P.count * P.interval, 0.9);
            const want = Settings.quality === 'low' ? 3 : 6;
            const at = targetsInRadius(p, this.monsters, P.radius).slice(0, want).map((i) => ({ x: this.monsters[i].x, y: this.monsters[i].y }));
            for (let q = at.length; q < want; q++) {
              const a = ((q + k * 0.5) / want) * Math.PI * 2;
              at.push({ x: p.x + Math.cos(a) * P.radius * 0.72, y: p.y + Math.sin(a) * P.radius * 0.72 });
            }
            for (const o of at) this.skillFx.pillar(isoX(o.x, o.y), isoY(o.x, o.y), 0xffd050, 58, 0.42);
            this.effects.sparkBurst(sx, sy - 20, 10);
            this.skillFx.light(sx, sy - 30, 230, 0.4);
            this.punch(FEEL.shake.myBig);
            sfx.heavyHit();
            for (const i of targetsInRadius(p, this.monsters, P.radius)) this.applySkillHit(this.monsters[i], spec, p);
          },
        });
      }
      return;
    }
    if (id === 'boneStorm') {
      const n = Math.round(P.count);
      const gap = stormGap(n, P.interval, this.cooldownTotal(id));
      this.attacks.spawnWhirl(() => p, P.radius, n, gap, { magMin: P.magMin, magMax: P.magMax, element: 'physical', knock: 'whirl', bossMul: P.bossMul, trait: SKILL_TRAIT[id] });
      return;
    }
    const F = this.fusion(id);
    const el = F?.fuse.element;
    const color = el === 'fire' ? 0xff8a40 : el === 'cold' ? 0x9fe4ff : 0xa0c8ff;
    const spec: HitSpec = { magMin: P.magMin * (F?.mul ?? 1), magMax: P.magMax * (F?.mul ?? 1), element: 'light', bossMul: P.bossMul, trait: SKILL_TRAIT[id], fuse: F?.fuse };
    // 한 몹에게 떨어지는 수 상한 (보스 하나에 전부 몰리지 않게)
    const cap = Math.max(1, Math.ceil(Math.round(P.count) * SKILL_BALANCE.limits.stormTargetShare));
    const got = new Map<Monster, number>();
    const gap = stormGap(P.count, P.interval, this.cooldownTotal(id));
    for (let k = 0; k < Math.round(P.count); k++) {
      this.scheduled.push({
        t: k * gap,
        run: () => {
          const near = this.monsters.filter((m) => m.alive && !m.asleep && Math.hypot(m.x - p.x, m.y - p.y) < P.radius && (got.get(m) ?? 0) < cap);
          let x: number;
          let y: number;
          if (near.length) {
            const m = near[Math.floor(this.rng.next() * near.length)];
            x = m.x;
            y = m.y;
          } else {
            const a = this.rng.next() * Math.PI * 2;
            const d = this.rng.next() * P.radius;
            x = p.x + Math.cos(a) * d;
            y = p.y + Math.sin(a) * d;
          }
          this.effects.strike(isoX(x, y), isoY(x, y), color);
          if (el === 'fire') {
            this.skillFx.boom(isoX(x, y), isoY(x, y), 0.8);
            this.skillFx.flamePop(isoX(x, y), isoY(x, y), 0.95, 0.7);
          } else if (el === 'cold') this.skillFx.iceBurst(isoX(x, y), isoY(x, y), 0.95);
          this.lighting.addLight(isoX(x, y), isoY(x, y) - 40, 160, 1);
          sfx.cast('light');
          for (const i of targetsInRadius({ x, y }, this.monsters, 0.9)) {
            const m = this.monsters[i];
            if ((got.get(m) ?? 0) >= cap) continue;
            got.set(m, (got.get(m) ?? 0) + 1);
            this.applySkillHit(m, spec, { x, y });
          }
        },
      });
    }
  }

  /** 위치 지정 스킬 */
  private onAimCast(id: LearnableSkillId, dest: Vec2, from: Vec2, extraMeteor = false): void {
    const v = this.skill(id);
    if (!v) return;
    const P = v.p;
    const sx = isoX(dest.x, dest.y);
    const sy = isoY(dest.x, dest.y);
    switch (id) {
      case 'meteor': {
        // 운석 추가 옵션: 옆에 더 떨어진다
        for (let k = 1; !extraMeteor && k < Math.round(P.count ?? 1); k++) {
          const a = this.rng.next() * Math.PI * 2;
          const d2 = P.radius * (0.9 + this.rng.next() * 0.6);
          const extra = { x: dest.x + Math.cos(a) * d2, y: dest.y + Math.sin(a) * d2 };
          this.scheduled.push({ t: 0.25 * k, run: () => this.onAimCast(id, extra, from, true) });
        }
        const F = this.fusion(id);
        const el = F?.fuse.element;
        this.skillFx.meteor(sx, sy, P.delay, 1 + (P.radius - 2) * 0.16, el);
        sfx.cast(el === 'cold' ? 'cold' : 'fire');
        // 바닥 안내는 적의 공격에만 (유저: 캐릭터 것은 없는 게 낫다). 떨어지는 바위가 보이니 충분
        this.scheduled.push({ t: P.delay, run: () => {
          if (el) this.skillFx.fuseImpact(dest.x, dest.y, P.radius, el);
          else this.skillFx.boom(sx, sy, P.radius);
          this.punch(FEEL.shake.myBig);
          sfx.heavyHit();
          sfx.bossRoar();
          if (el) sfx.cast(el);
          const mm = (extraMeteor ? SKILL_BALANCE.extraMeteorMul : 1) * (F?.mul ?? 1);
          const spec: HitSpec = { magMin: P.magMin * mm, magMax: P.magMax * mm, element: 'fire', knock: 'heavy', bossMul: P.bossMul, trait: SKILL_TRAIT.meteor, fuse: F?.fuse };
          for (const i of targetsInRadius(dest, this.monsters, P.radius)) this.applySkillHit(this.monsters[i], spec, dest);
          // 불타는 땅
          this.attacks.zone({ x: dest.x, y: dest.y, r: P.radius * 0.8, t: P.burnDuration, tick: 2, kind: 'burn', spec: { magMin: P.magMin * mm * (P.burnMul ?? 0.08), magMax: P.magMax * mm * (P.burnMul ?? 0.08), element: 'fire', bossMul: P.bossMul, trait: SKILL_TRAIT.meteor, fuse: F?.fuse } });
        } });
        break;
      }
      case 'blizzard': {
        const F = this.fusion(id);
        const k = F?.mul ?? 1;
        sfx.cast('cold');
        if (F) sfx.cast(F.fuse.element);
        this.attacks.zone({ x: dest.x, y: dest.y, r: P.radius, t: P.duration, tick: P.tickRate, kind: 'blizzard', spec: { magMin: P.magMin * k, magMax: P.magMax * k, element: 'cold', slowPct: P.slowPct, slowDur: 1, bossMul: P.bossMul, trait: SKILL_TRAIT.blizzard, fuse: F?.fuse } });
        break;
      }
      case 'arrowRain':
        sfx.swing();
        this.attacks.zone({ x: dest.x, y: dest.y, r: P.radius, t: P.duration, tick: P.tickRate, kind: 'arrows', echo: this.echoMul > 0, spec: { weaponMul: P.damage * (1 + this.echoMul), bossMul: P.bossMul } });
        break;
      case 'fireWall': {
        sfx.cast('fire');
        const d = normalize(dest.x - from.x, dest.y - from.y);
        const half = P.length / 2;
        this.attacks.zone({
          x: dest.x - d.y * half, y: dest.y + d.x * half, x2: dest.x + d.y * half, y2: dest.y - d.x * half, r: 0.7,
          t: P.duration, tick: P.tickRate, kind: 'fire', spec: { magMin: P.magMin, magMax: P.magMax, element: 'fire', bossMul: P.bossMul, trait: SKILL_TRAIT.fireWall },
        });
        break;
      }
      case 'trap':
        sfx.pickup();
        this.attacks.placeTrap(dest.x, dest.y, P.trigger, P.radius, { weaponMul: P.damage, knock: 'heavy' }, Math.round(P.max));
        break;
      case 'deathGrasp': {
        sfx.cast('dark');
        this.skillFx.grasp(sx, sy, P.radius, P.hold + GRASP_LOOK.pull);
        this.scheduled.push({
          t: GRASP_LOOK.grab,
          run: () => {
            sfx.gore();
            this.thump(FEEL.thump.double);
            const spec: HitSpec = { magMin: P.magMin, magMax: P.magMax, knock: 'whirl', bossMul: P.bossMul };
            for (const i of targetsInRadius(dest, this.monsters, P.radius)) {
              const m = this.monsters[i];
              this.applySkillHit(m, spec, dest);
              // 안 끌려오는 준보스·보스는 느려지기만
              if (m.isBossLike) m.slow(P.slowPct, P.hold + 1);
              else {
                m.drag(dest.x, dest.y, GRASP_LOOK.pull);
                m.freeze(P.hold + GRASP_LOOK.pull);
              }
            }
          },
        });
        break;
      }
      case 'weaken':
      case 'lifeSiphon': {
        const col = id === 'weaken' ? 0x9a50ff : 0xff4048;
        this.effects.shockwave(sx, sy, P.radius, col, 0.55);
        this.skillFx.sigil(sx, sy, 'fx_sigil_curse', P.radius, col, 1, -0.9);
        this.skillFx.ringPuffs(sx, sy, P.radius * 0.7, id === 'weaken' ? 0x6a3aa0 : 0x902830, 8, 0.6);
        sfx.cast('dark');
        for (const i of targetsInRadius(dest, this.monsters, P.radius)) {
          this.monsters[i].applyCurse(id === 'weaken' ? { dmgTakenPct: P.dmgTakenPct, weakPct: P.weakPct } : { siphonPct: P.siphonPct }, P.duration);
          this.monsters[i].alert();
        }
        break;
      }
      case 'corpseExplosion': {
        const corpses = this.monsters
          .filter((m) => m.hasCorpse && Math.hypot(m.x - dest.x, m.y - dest.y) < P.corpseRadius)
          .sort((a, b) => Math.hypot(a.x - dest.x, a.y - dest.y) - Math.hypot(b.x - dest.x, b.y - dest.y))
          .slice(0, Math.round(P.maxCorpses));
        if (!corpses.length) {
          this.toast('근처에 시체가 없다', '#a09080');
          this.player.mana = Math.min(this.player.maxMana, this.player.mana + v.mana);
          break;
        }
        corpses.forEach((cp, k) => {
          const at = { x: cp.x, y: cp.y };
          // 층이 깊어 늘어난 체력은 빼고 (안 그러면 이 기술만 층마다 저절로 세짐)
          const dmg = (cp.maxHp / floorMul(this.riftFloor).hp * P.hpPct) / 100;
          cp.consumeCorpse();
          this.scheduled.push({
            t: k * 0.12,
            run: () => {
              const ex = isoX(at.x, at.y);
              const ey = isoY(at.x, at.y);
              this.skillFx.boom(ex, ey, P.blastRadius);
              this.effects.hitBurst(ex, ey - 10, 'bone', 14);
              this.effects.stain(ex, ey, 'ichor', 0.8);
              this.lighting.addLight(ex, ey - 20, 180, 1);
              this.punch(FEEL.shake.mySkill);
              sfx.heavyHit();
              sfx.gore();
              const spec: HitSpec = { magMin: dmg * 0.85, magMax: dmg * 1.15, flat: true, element: 'fire', knock: 'heavy', bossMul: P.bossMul };
              for (const i of targetsInRadius(at, this.monsters, P.blastRadius)) this.applySkillHit(this.monsters[i], spec, at);
            },
          });
        });
        break;
      }
      case 'teleport':
        sfx.teleport();
{
          // 떠난 자리엔 보랏빛 잔상, 도착한 자리엔 마법진. 사이를 번개가 잇는다
          const fx = isoX(from.x, from.y);
          const fy = isoY(from.x, from.y);
          this.skillFx.echo(this.player.bodyLayers(), 0xa070ff, 0.5, 0.95);
          for (const [x, y] of [[fx, fy], [sx, sy]]) {
            this.skillFx.sigil(x, y, 'fx_sigil_arcane', 1.35, 0xa878ff, 0.7, 2.4);
            this.skillFx.pillar(x, y, 0x9a68ff, 62, 0.36, 230);
            this.skillFx.ringPuffs(x, y, 1, 0x9a80d8, 6, 0.4);
          }
          this.skillFx.streak(fx, fy - 34, sx, sy - 34, 0xa880ff, 26, 0.26);
          this.effects.lightning(fx, fy - 34, sx, sy - 34, 0xb090ff);
          this.effects.elementBurst(sx, sy - 30, 'light', 12);
        }
        break;
    }
  }

  /** 방패 돌진: 부딪힌 적마다 한 번씩 */
  private onDashStep(id: LearnableSkillId, x: number, y: number): void {
    if (this.elapsed - this.lastDashT > 0.25) this.dashHit.clear();
    this.lastDashT = this.elapsed;
    if (Math.random() < 0.4) this.effects.dustBurst(isoX(x, y), isoY(x, y), 2);
    if (id === 'roll' && Math.random() < 0.5) this.skillFx.puff(isoX(x, y), isoY(x, y) - 6, 0xb0a890, 0.4, 0.35, 0, -8, 0.4);
    if (id !== 'shieldCharge') return;
    const v = this.skill(id);
    if (!v) return;
    for (const i of targetsInRadius({ x, y }, this.monsters, v.p.radius)) {
      const m = this.monsters[i];
      if (this.dashHit.has(m)) continue;
      this.dashHit.add(m);
      this.applySkillHit(m, { weaponMul: v.p.damage, stun: v.p.stun, knock: 'heavy', bossMul: v.p.bossMul }, { x, y });
    }
  }

  /** 불멸의 광기: 켜져 있는 동안 체력은 무엇으로도 차지 않는다 (유저 12-31). 끝나는 순간 한꺼번에 (endRage) */
  get raging(): boolean {
    return this.buffs.has('awBerserker');
  }

  /** 체력을 채우는 것은 모두 여기로 (물약·흡혈·처치·자연 회복) */
  private heal(amount: number): void {
    const p = this.player;
    if (!this.raging) p.hp = Math.min(p.maxHp, p.hp + amount);
  }

  private tickLeech(dt: number): void {
    const p = this.player;
    if (this.leechHp > 0 && p.alive) this.heal(Math.min(this.leechHp, (p.maxHp * COMBAT.leechCapPctPerSec * dt) / 100));
    this.leechHp = 0;
    if (this.hitRecoverT <= 0) return;
    this.hitRecoverT -= dt;
    if (!p.alive) return;
    this.heal((p.maxHp * this.stats.hitLifePct * dt) / 100);
    p.mana = Math.min(p.maxMana, p.mana + (p.maxMana * this.stats.hitManaPct * dt) / 100);
  }

  /** 오라 버튼에서 켜고 끄기 (스킬 칸을 쓰지 않음) */
  toggleAura(id: LearnableSkillId): void {
    if (!this.player.alive || this.skillLevel(id) <= 0) {
      sfx.denied();
      return;
    }
    this.onInstant(id);
  }

  /** 오라 초당 마나 = 스킬 마나 + 최대 마나의 일정 % */
  auraManaPerSec(skillMana: number): number {
    return skillMana + (this.player.maxMana * SKILL_BALANCE.auraPctOfMax) / 100;
  }

  /** 오라: 마나를 초당 쓰면서 효과 */
  private tickAura(dt: number): void {
    if (!this.aura || dt <= 0) return;
    const v = this.skill(this.aura);
    const p = this.player;
    if (!v || !p.alive || this.isTown) {
      if (!v || !p.alive) this.setAura(null);
      return;
    }
    if (!this.spendMana(this.auraManaPerSec(v.mana) * dt)) {
      this.toast('마나가 모자라 오라가 꺼졌다', '#6f8cff');
      this.setAura(null);
      return;
    }
    // 모습은 updateSkillLooks (data/skillFx.ts BUFF_LOOK)
    if (this.aura === 'blessingAura') p.hp = Math.min(p.maxHp, p.hp + (p.maxHp * v.p.healPct * dt) / 100);
    if (this.aura === 'holyFireAura') {
      this.auraTickT -= dt;
      if (this.auraTickT <= 0) {
        this.auraTickT = 1;
        // 큰 원 대신 맞은 몹에 불꽃 (유저: 바닥 원이 구림)
        targetsInRadius(p, this.monsters, v.p.radius).forEach((i, k) => {
          const m = this.monsters[i];
          if (k < (Settings.quality === 'low' ? 4 : 8)) this.skillFx.holyFlame(isoX(m.x, m.y), isoY(m.x, m.y) + 2, isoY(m.x, m.y) + 0.5, m.isBossLike ? 1.3 : 0.95, 0.7);
          this.applySkillHit(m, { magMin: v.p.magMin, magMax: v.p.magMax, skill: 'holyFireAura', defIgnorePct: v.p.defIgnorePct, bossMul: v.p.bossMul, element: 'fire', knock: 'whirl' }, p);
        });
      }
    }
  }

  private guideT = 2;
  /** 이번 접속에서 팝업으로 알려 준 안내 */
  private guideShown: string | null = null;
  private guideInit = false;

  /** 첫 걸음 안내: 해낸 할 일이 있으면 보상 + 팝업, 처음 보는 할 일은 알려 줌 (1초마다) */
  private tickGuide(): void {
    // 5장 보스를 잡고 처음 온 마을: 균열이 열렸다고 한 번 알려 준다 (보스 앞에서 뜨면 떨어진 것을 줍는 데 방해)
    if (this.isTown && !this.character.riftCalled && riftWaiting(this.character)) {
      this.character.riftCalled = true;
      if (nextGuide(this.character)?.id === 'rift') this.guideShown = 'rift';
      sfx.portal?.();
      void Game.persist();
      showGuidePopup(this, RIFT_CALL.title, RIFT_CALL.lines);
      return;
    }
    // 접속 후 처음: 이미 해낸 안내는 한꺼번에 받고 팝업 한 장 (진행한 캐릭터가 팝업을 연달아 보지 않게)
    if (!this.guideInit) {
      this.guideInit = true;
      const got: string[] = [];
      const sum = { gold: 0, stones: 0 };
      for (let x = claimGuide(this.character); x; x = claimGuide(this.character)) {
        got.push(x.text);
        sum.gold += x.reward.gold ?? 0;
        sum.stones += x.reward.stones ?? 0;
      }
      if (got.length > 1) {
        void Game.persist();
        const n0 = nextGuide(this.character);
        showGuidePopup(this, `✓ 안내 ${got.length}개 완료`, ['이미 해낸 안내 보상을 한꺼번에 드려요.', giftHtml(sum), ...(n0 ? [todoHtml(n0.text)] : [])]);
        this.guideShown = n0?.id ?? null;
        return;
      }
      if (got.length === 1) (this.character.guide ??= []).pop(); // 하나면 아래에서 평소처럼 완료 팝업
      if (got.length === 1) { this.character.gold -= sum.gold; this.character.stones -= sum.stones; }
    }
    const g = claimGuide(this.character);
    const n = nextGuide(this.character);
    if (g) {
      // 해냈다 → 보상 + 다음 할 일 (팝업 한 장에)
      sfx.portal?.();
      void Game.persist();
      showGuidePopup(this, '✓ 잘했어요!', [giftHtml(g.reward), n ? todoHtml(n.text) : '모든 안내를 마쳤어요!']);
      this.guideShown = n?.id ?? null;
    } else if (n && this.guideShown !== n.id) {
      // 처음 보는 할 일 → 알려 주기
      // 마을에서 누를 곳을 짚어 주는 동안은 글 팝업 없이
      if (!COACHED.includes(n.id) || this.character.coachOff || !this.isTown) showGuidePopup(this, '다음 할 일', [n.id === 'rift' && riftWaiting(this.character) ? RIFT_CALL.todo : n.text, giftHtml(n.reward, '해내면')]);
      this.guideShown = n.id;
    }
  }
  /** 대장간 +10 미리 보기 (유저: 반짝임을 한 번 체험): 몇 초 동안 모든 장비가 +10 처럼 빛남, 진짜 강화는 아님 */
  previewingNine = false;
  previewNine(): void {
    this.previewingNine = true;
    // 유저: 강화만 빛나지 말고 마지막 장비 모습으로 → 5단계 무기·보조, 마지막 갑옷·투구
    const p = this.player;
    p.setHeroWeapon(5);
    if (this.character.equipment.offhand) p.setHeroOffhand(5);
    p.setHeroArmor({ armor: 3, gloves: 3, pants: 3, boots: 3 }, 3);
    p.setEnhanceVisuals(10, { helm: 10, armor: 10, gloves: 10, boots: 10, pants: 10 }, 10, 10);
    this.time.delayedCall(NINE_PREVIEW_SEC * 1000, () => {
      this.equipKey = '';
      this.refreshStats();
      // 안내 완료는 다 보고 나서 (팝업이 빛을 가리지 않게)
      this.previewingNine = false;
      this.character.sawNine = true;
    });
  }

  private setAura(id: LearnableSkillId | null): void {
    this.aura = id;
    this.auraTickT = 0;
  }

  /** 켜둔 스킬이 몸에 보이는 모습, 저주·공포 표시, 돌진 잔상 */
  private updateSkillLooks(dt: number): void {
    const p = this.player;
    const { sx, sy } = p.screenPos();
    const ids: string[] = p.alive ? [...this.buffs.keys()] : [];
    if (p.alive && this.aura) ids.push(this.aura);
    const hf = this.aura === 'holyFireAura' ? this.skill('holyFireAura') : null;
    const gr = this.buffs.has('awPaladin') ? this.skill('awPaladin') : null;
    this.skillFx.syncBuffs(ids, dt, sx, sy, isoY(p.x, p.y), { ...(hf && { holyFireAura: hf.p.radius }), ...(gr && { awPaladin: gr.p.radius }) }, () => p.bodyLayers());
    this.skillFx.syncMarks(this.monsters);
    const rush = p.rushing;
    this.rushT -= dt;
    if (rush && this.rushT <= 0) {
      this.rushT = 0.045;
      const tint = rush === 'shieldCharge' ? 0xffc850 : rush === 'roll' ? 0x90b880 : rush === 'leapSlam' ? 0xff6a30 : 0xc0a890;
      this.skillFx.echo(p.bodyLayers(), tint, rush === 'shieldCharge' ? 0.34 : 0.24, rush === 'roll' ? 0.55 : 0.5, rush !== 'roll');
      if (rush === 'shieldCharge') this.skillFx.light(sx, sy - 24, 120, 0.12);
    }
    this.skillFx.update(dt, this.lighting);
    // 도약: 내려오며 휘두르는 순간에 자국 한 번
    const lk = this.player.leapK;
    if (lk < 0) this.leapSwung = false;
    else if (lk > 0.76 && !this.leapSwung) {
      this.leapSwung = true;
      this.swingTrail('leap', 'leap');
    }
    this.bladeTrail.update(dt, this.player.bladeBase());
  }

  /** 스킬 초기화 뒤: 각성과 켜둔 오라를 끈다 */
  clearSkillEffects(): void {
    this.buffs.clear();
    this.setAura(null);
    this.refreshStats();
  }

  get activeAura(): LearnableSkillId | null {
    return this.aura;
  }

  private onLeapLand(id: LearnableSkillId, x: number, y: number): void {
    const v = this.skill(id);
    if (!v) return;
    const sx = isoX(x, y);
    const sy = isoY(x, y);
    this.effects.dustBurst(sx, sy, id === 'leapSlam' ? 16 : 8);
    this.effects.shockwave(sx, sy, v.p.radius, id === 'leapSlam' ? 0xffb070 : 0xa09080);
    this.skillFx.ringPuffs(sx, sy, v.p.radius, id === 'leapSlam' ? 0xc89870 : 0xa09884, id === 'leapSlam' ? 14 : 9, 0.5);
    if (id !== 'leapSlam') this.effects.dent(sx, sy, 0.65 + v.p.radius * 0.18, 2.5);
    sfx.heavyHit();
    if (id === 'leapSlam') {
      this.effects.dent(sx, sy, v.p.radius * 0.8, 4);
      this.thump(FEEL.thump.leap);
      this.hitArea(x, y, v.p.radius, v.p.damage, 'heavy', 0.3, v.p.bossMul ?? 1);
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
    const spots = quakeSpots(this.player, dir, v.p);
    const A = SKILL_BALANCE.aftershock;
    sfx.heavyHit();
    for (let wave = 0; wave <= Math.round(v.p.aftershock); wave++) {
      const mul = wave ? A.mul : 1;
      spots.forEach(({ x, y, r }, k) => {
        this.scheduled.push({
          t: wave * (A.delay + spots.length * v.p.interval) + k * v.p.interval,
          run: () => {
            const sx = isoX(x, y);
            const sy = isoY(x, y);
            this.effects.shockwave(sx, sy, r, v.level >= SKILL_MAX_LEVEL ? 0xff4020 : 0xffa050, 0.3);
            this.effects.dustBurst(sx, sy, 6);
            this.effects.rockSpikes(sx, sy, r, wave ? 0.6 : 1);
            if (!wave) this.effects.dent(sx, sy, r * 0.85, 3);
            if (k === 0) this.thump(wave ? FEEL.thump.aftershock : FEEL.thump.quake);
            sfx.heavyHit();
            this.hitArea(x, y, r, v.p.damage * mul, 'basic', wave ? 0 : 0.1, v.p.bossMul ?? 1);
          },
        });
      });
    }
  }

  private giveExp(base: number, level: number): void {
    const c = this.character;
    const levels = addExp(c, Math.max(1, Math.round(base * expPenaltyMul(c.level, level) * (1 + this.stats.expPct / 100))));
    if (levels > 0) this.onLevelUp(levels);
  }

  private onKill(m: Monster): void {
    if (m.data.prop) {
      this.bossSkills.propBroken(m);
      return;
    }
    sfx.monsterDeath();
    const c = this.character;
    c.kills++;
    if (this.riftBosses.length && !this.riftBossCalled) this.riftDead = [{ x: m.x, y: m.y }, ...this.riftDead].slice(0, 28);
    // 반지 전용: 처치 시 회복
    if (this.player.alive) {
      if (this.stats.manaOnKill) this.player.mana = Math.min(this.player.maxMana, this.player.mana + this.stats.manaOnKill);
      if (this.stats.lifeOnKill) this.heal(this.stats.lifeOnKill);
    }
    // 편의 옵션: 처치 시 골드 // [ONLINE] 골드 지급은 서버가 확정
    if (this.stats.goldOnKill && !this.weekly) c.gold += Math.round(this.stats.goldOnKill);
    const { sx, sy } = m.screenPos();
    const stuff = hitStuff(m.data.id);
    const big = m.isBossLike ? 2 : 1;
    this.effects.stain(sx, sy, stuff, big > 1 ? 1.1 : 0.75);
    this.effects.hitBurst(sx, sy - 26, stuff, FEEL.blood.kill * big);
    this.effects.dustBurst(sx, sy, 2 * big);
    sfx.gore();

    // 뮤턴트: 잠시 후 폭발
    const burst = m.elite?.affixes.find((a) => a.deathBurst)?.deathBurst ?? m.data.deathBurst;
    if (burst) {
      const x = m.x;
      const y = m.y;
      const dmgMin = m.damageMin * burst.damageMul;
      const dmgMax = m.damageMax * burst.damageMul;
      this.hazards.telegraph([{ x, y, r: burst.radius }], burst.delay + randRange(this.rng, DEATH_BURST_JITTER.min, DEATH_BURST_JITTER.max), () => {
        this.effects.shockwave(isoX(x, y), isoY(x, y), burst.radius, 0x70e050, 0.4);
        this.effects.hitBurst(isoX(x, y), isoY(x, y) - 20, stuff, 14);
        sfx.heavyHit();
        if (this.playerInside(x, y, burst.radius)) this.damagePlayer(randRange(this.rng, dmgMin, dmgMax), m.element, m.level);
      }, m.element === 'fire' || m.element === 'cold' ? m.element : 'poison');
    }

    // 결투장: 경험치·골드·아이템 없음 (보스가 부르는 졸개를 끝없이 잡지 못하게)
    if (this.weekly) {
      if (m === this.boss) this.onWeeklyWin(m);
      return;
    }

    const eventKill = this.fieldEventKill(m);
    // 경험치 // [ONLINE] 경험치 지급은 서버가 확정 (파티 분배 포함)
    // 균열은 몹이 경험치를 주지 않고 클리어할 때만 (유저 결정 12-31: 레벨은 필드, 장비는 균열)
    if (this.inAct) this.giveExp(m.expValue, m.level);

    // 처음 잡는 보스는 다 준다: 잡은 표시를 하기 전에 봐 둠
    const again = this.beaten;
    // 준보스·보스 진행
    if (m.tag && this.area.kind === 'field' && !this.area.rift) {
      const slot = this.subbosses.find((s) => s.monster === m);
      if (slot) {
        slot.monster = null;
        slot.respawnAt = this.elapsed + randRange(this.rng, this.area.subbossRespawn.min, this.area.subbossRespawn.max);
        killGuard(c, this.area.act, slot.id);
        // 의뢰 대상이면: 마을 잡화상에게 돌아가면 보상
        if (onQuestKill(c, this.area.act, slot.id)) this.time.delayedCall(1500, () => this.questDonePopup({ x: m.x, y: m.y }));
        const n = altarCount(c, this.area.act);
        this.toast(`${m.data.name} 처치! (${n.have}/${n.need})`, '#ffb060');
        if (n.have >= n.need) this.toast('보스 제단이 깨어났다', '#ff6040');
        this.updateAltarLabel();
        void Game.persist();
      }
      if (m === this.boss) this.onBossKilled(m);
    }

    if (eventKill) return; // 보물 도둑: 보상은 위에서

    // 균열 층이 깊을수록 많이 (노말·레어는 그대로, 강화석은 조금만)
    const more = floorMul(this.riftFloor).reward;
    // [ONLINE] 드랍 판정은 서버가 하고 결과만 내려준다.
    const rolled = rollMonsterDrops(
      {
        monsterLevel: m.level,
        playerLevel: c.level,
        rank: m.rank,
        magicFindPct: this.stats.magicFindPct,
        playerClass: c.className,
        playerSkills: Object.keys(c.skills),
        goldFindPct: this.stats.goldFindPct,
        goldMul: DIFFICULTY[c.difficulty].goldMul * more,
        rareMul: DIFFICULTY[c.difficulty].rareMul,
        uniqueMul: DIFFICULTY[c.difficulty].uniqueMul * (this.area.kind === 'field' && this.area.rift ? DIFFICULTY[c.difficulty].riftUniqueMul : 1) * more,
        setMul: more,
        itemRateMul: (this.area.kind === 'field' && this.area.rift ? this.area.rift.itemRateMul : 1) * (m.elite ? (m.elite.leader ? ELITE.leader.itemRateMul : ELITE.minion.itemRateMul) : 1),
        stoneRateMul: stoneRate(c.difficulty, this.area.kind === 'field' ? this.area.rift : undefined, this.riftFloor),
        potionMul: this.area.kind === 'field' && this.area.rift ? 0 : c.difficulty === 'hard' ? DROPS.potionHardMul : 1,
        guaranteedRare: !!m.elite?.leader,
        rift: this.area.kind === 'field' && !!this.area.rift,
        plainGearMul: this.area.kind === 'field' && this.area.rift ? DIFFICULTY[c.difficulty].riftPlainGearMul : 1,
      },
      this.rng,
    );
    const drops = again ? againDrops(rolled, this.rng, m.rank === 'boss') : rolled;
    // (보스의 정수는 균열 열쇠 조건으로 바뀌어 더 이상 떨어지지 않음 — 유저 결정 C)
    // 난입 보스 (공간을 가르고 나온 균열의 군주): 덤 보상 // [ONLINE] 보상 지급은 서버가 확정
    const intruded = m === this.intruderMob;
    if (intruded) {
      this.intruderMob = null;
      this.intruder = false;
      this.lordBonus(drops, m.level);
      this.cameras.main.flash(600, 200, 150, 255);
      sfx.bossDeath();
      this.game.events.emit('big-title', '하늘이 다시 닫힌다', '균열의 군주를 쓰러뜨렸다!');
    }
    // 균열 보스: 모두 잡으면 최고 보상
    if (!intruded && m.tag && this.area.kind === 'field' && this.area.rift) {
      const i = this.subbosses.findIndex((s) => s.monster === m);
      if (i >= 0) {
        this.subbosses[i].monster = null;
        this.riftBosses[i].hp = 0;
      }
      this.riftBossDone = this.riftBosses.every((b) => b.hp <= 0);
      if (!this.riftBossDone) this.toast(`${m.data.name} 처치! 한 마리 남았다`, '#e0a0ff');
    }
    if (!intruded && m.tag && this.riftBossDone) {
      const B = bossBonus(c.difficulty, this.riftFloor, c.level, m.level);
      for (let i = rollCount(this.rng, B.uniques); i > 0; i--) drops.push({ kind: 'item', item: generateItem(dropLevel(m.level, c.level, true), 'unique', this.rng, undefined, c.className) });
      for (let i = rollCount(this.rng, B.sets); i > 0; i--) drops.push({ kind: 'item', item: generateItem(dropLevel(m.level, c.level, true), 'set', this.rng) });
      for (let i = rollCount(this.rng, B.goldStones); i > 0; i--) drops.push({ kind: 'goldStone', count: 1 });
      for (let i = rollCount(this.rng, B.stones); i > 0; i--) drops.push({ kind: 'stone', count: 1 });
      // 군주 층은 난입이 없는 대신 난입 덤이 같은 확률로 (보호 주문서가 다른 층과 똑같이 귀하게)
      if (this.lordFloor && rollIntruder(this.rng)) this.lordBonus(drops, m.level);
      // 균열 클리어 골드 (유저 결정) // [ONLINE] 보상 지급은 서버가 확정
      const gold = Math.round(RIFT.clearGold[c.difficulty] * more);
      drops.push({ kind: 'gold', amount: gold });
      this.toast(`균열의 주인을 쓰러뜨렸다! 보상 골드 ${gold.toLocaleString()}`, '#e0a0ff');
      this.giveExp(DIFFICULTY[c.difficulty].riftClearExp, DIFFICULTY[c.difficulty].riftLevel); // [ONLINE] 서버가 확정
      // 일반 균열을 처음 깬 선물: 전리품과 함께 떨어진다 // [ONLINE] 서버가 확정
      const gift = riftGift(c, m.level, this.rng);
      if (gift) {
        drops.push({ kind: 'item', item: gift });
        this.registry.set('riftGiftItem', gift); // 마을에 돌아가면 클리어 창에 다시 보여 준다
        this.time.delayedCall(3400, () => showGift(gift)); // 큰 글자가 지나간 뒤
      }
      this.recordRiftTime();
      this.time.delayedCall(RIFT.exitDelay * 1000, () => this.openRiftExit({ x: m.x, y: m.y }));
      this.time.delayedCall(RIFT_INTRUDER.delay * 1000, () => this.callIntruder());
      // 군주가 가끔 다음 균열 열쇠를 떨어뜨림 (유저 결정: 균열을 이어서 돌 수 있게)
      if (lordRiftKey(c, this.rng)) this.time.delayedCall(1200, () => this.toast(`균열의 주인이 열쇠를 남겼다 (${riftKeyCount(c)}/${RIFT_KEY.maxKeys})`, '#e0a0ff'));
    }
    // 골드는 줍지 않아도 바로 들어온다 (유저 결정: 경험치처럼)
    const goldSum = drops.reduce((a, d) => a + (d.kind === 'gold' ? d.amount : 0), 0);
    if (goldSum > 0) {
      this.pickupHandlers.onGold(goldSum);
      this.effects.damageNumber(isoX(m.x, m.y) + 26, isoY(m.x, m.y) - 6, goldSum, 'gold');
      for (let i = drops.length - 1; i >= 0; i--) if (drops[i].kind === 'gold') drops.splice(i, 1);
    }
    if (!drops.length) return;
    // 무너지는 보스: 큰 덩어리가 땅에 떨어지는 순간 전리품이 튀어나온다 (빛기둥이 무너지는 장면을 가리지 않게)
    const at = { x: m.x, y: m.y };
    if (m.lootSec) this.time.delayedCall(m.lootSec * 1000, () => !this.transitioning && this.dropLoot(drops, at));
    else this.dropLoot(drops, at);
  }

  /** 난입한 균열의 군주가 주는 덤. 깊은 층일수록 많이 // [ONLINE] 보상 지급은 서버가 확정 */
  private lordBonus(drops: DropResult[], level: number): void {
    const B = intruderBonus(this.character.difficulty, this.riftFloor, this.character.level, level);
    for (let i = rollCount(this.rng, B.uniques); i > 0; i--) drops.push({ kind: 'item', item: generateItem(dropLevel(level, this.character.level, true), 'unique', this.rng, undefined, this.character.className) });
    for (let i = rollCount(this.rng, B.stones); i > 0; i--) drops.push({ kind: 'stone', count: 1 });
    for (let i = rollCount(this.rng, B.protect); i > 0; i--) drops.push({ kind: 'protect', count: 1 });
  }

  /** 전리품을 땅에 놓고, 좋은 것이면 빛기둥과 종소리 */
  private dropLoot(drops: DropResult[], at: Vec2): void {
    const sx = isoX(at.x, at.y);
    const sy = isoY(at.x, at.y);
    this.groundItems.spawnDrops(drops, at.x, at.y);
    if (drops.some((d) => d.kind === 'stone' || d.kind === 'essence')) sfx.stone();
    if (drops.some((d) => d.kind === 'item' || d.kind === 'potion')) sfx.itemDrop();
    // 좋은 아이템: 빛기둥 + 종소리
    const best = drops.reduce((b, d) => (d.kind === 'item' ? Math.max(b, { normal: 0, rare: 1, set: 2, unique: 3 }[d.item.grade]) : b), 0);
    const guard = drops.some((d) => d.kind === 'protect') ? PROTECT_SCROLL : drops.some((d) => d.kind === 'goldStone') ? GOLD_STONE : null;
    if (best >= 2 || guard) {
      this.effects.beam(sx, sy, guard ? parseInt(guard.color.slice(1), 16) : best === 3 ? 0xffb040 : 0x40ff70);
      sfx.rareDrop(true);
    }
  }

  /** 의뢰 완료 알림 (유저: 글씨가 잘 안 보임 → 팝업, 확인을 누르면 포탈로 바로 마을에). 다른 창이 열려 있으면 닫힐 때까지 기다림. at = 준보스가 쓰러진 자리 */
  private questDonePopup(at: Vec2): void {
    if (this.transitioning) return;
    if (this.paused || !this.player.alive) {
      this.time.delayedCall(600, () => this.questDonePopup(at));
      return;
    }
    sfx.gold();
    const gear = this.groundItems.gearNear(at.x, at.y, QUEST_LOOT.near);
    showGuidePopup(
      this,
      '✓ 의뢰 완료',
      [`<b>${QUESTS[this.area.act].title}</b>`, '마을 <b>잡화점</b>으로 가서 보상을 받으세요.', '<span class="up">보상: 내 직업 유니크 무기</span>', '<span class="dim small">확인을 누르면 포탈로 바로 마을에 가요 (주문서는 안 써요). 포탈로 이 자리에 다시 올 수 있고, 바닥 아이템도 그대로 남아요.</span>', ...(gear ? [`<span style="color:#ffd070">아직 안 주운 장비가 ${gear}개 있어요!</span>`] : [])],
      { ok: '확인 (마을로)', later: gear ? '아이템 먼저 줍기' : '나중에', onOk: () => this.openTownPortal(), onLater: gear ? () => this.waitLoot(at, () => this.questDonePopup(at)) : undefined },
    );
  }

  /** "아이템 먼저 줍기": 다 주우면 팝업을 다시 띄움. 안 줍고 멀리 가면 그만둠 */
  private waitLoot(at: Vec2, then: () => void): void {
    this.time.delayedCall(500, () => {
      if (this.transitioning || Math.hypot(this.player.x - at.x, this.player.y - at.y) > QUEST_LOOT.leave) return;
      if (this.groundItems.gearNear(at.x, at.y, QUEST_LOOT.near) > 0) this.waitLoot(at, then);
      else then();
    });
  }

  private onBossKilled(m: Monster): void {
    const A = this.area;
    if (A.kind !== 'field') return;
    const first = altarBossDown(this.character, A.act);
    this.boss = null;
    this.cameras.main.flash(600, 255, 220, 180);
    vibrate([80, 60, 160]);
    sfx.bossDeath();
    this.toast(`${m.data.name} 처치!`, '#ffd890');
    if (first) {
      const at = { x: m.x, y: m.y };
      // 쓰러지는 장면이 끝난 뒤에 문이 열린다
      this.time.delayedCall(m.fallSec * 1000 + 300, () => {
        if (this.transitioning) return;
        if (A.next) this.toast('지옥문이 열렸다', '#ffd890');
        this.openGate(at);
      });
      if (!A.next) this.time.delayedCall(m.fallSec * 1000 + 1200, () => this.toast('5장 마을의 균열 문이 열렸다!', '#e0a0ff'));
    }
    // 어려움 필드 보스는 균열 열쇠를 준다 // [ONLINE] 서버가 확정
    const keys = bossRiftKeys(this.character, A.act);
    if (keys) {
      const got = addRiftKeys(this.character, keys);
      const n = `${riftKeyCount(this.character)}/${RIFT_KEY.maxKeys}`;
      this.time.delayedCall(900, () => this.toast(got ? `균열 열쇠 ${got}개를 얻었다 (${n})` : `균열 열쇠가 가득 찼다 (${n})`, '#e0a0ff'));
    }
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
    vibrate([40, 40, 40]);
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
      if (showNumber && this.stats.block > 0 && this.rng.next() < this.stats.block) {
        const { sx, sy } = p.screenPos();
        this.effects.shockwave(sx, sy - 10, 0.8, 0xa0c0ff, 0.2);
        this.effects.sparkBurst(sx + 14, sy - 40, 6);
        sfx.block();
        return;
      }
      dmg = computeSimpleDamage(raw, raw, attackerLevel, this.stats.defense, this.rng);
    } else {
      const r = this.stats.resist;
      const res = element === 'fire' ? r.fire : element === 'cold' ? r.cold : element === 'light' ? r.light : r.poison;
      const eff = res - DIFFICULTY[this.character.difficulty].resistPenalty;
      dmg = Math.max(showNumber ? 1 : 0, raw * (1 - Math.min(75, eff) / 100));
    }
    if (this.curseT > 0) dmg *= 1 + this.cursePct / 100;
    // 목걸이 전용: 받는 피해 감소
    if (this.stats.dmgReducePct) dmg *= 1 - this.stats.dmgReducePct / 100;
    // 회전베기 변형 옵션: 도는 동안 받는 피해 감소
    if (this.player.channelSkill === 'whirlwind') {
      const g = this.skill('whirlwind')?.p.guardPct ?? 0;
      if (g) dmg *= 1 - g / 100;
    }
    // 응징의 오라: 받는 모든 피해 감소
    if (this.aura === 'thornsAura') {
      const t = this.skill('thornsAura');
      if (t) dmg *= 1 - t.p.damageReducePct / 100;
    }
    // 투구·갑옷·바지 강화와 풀세트: 받는 최종 피해 감소
    if (this.stats.finalTakenPct) dmg *= 1 - this.stats.finalTakenPct / 100;
    // 냉기 피해는 잠깐 느리게 (4장 특색)
    if (element === 'cold' && dmg > 0) this.chillPlayer(25, 1.2);
    // 불멸의 광기: 죽지 않는다
    if (this.buffs.has('awBerserker')) dmg = Math.min(dmg, Math.max(0, p.hp - 1));
    // 세트 한 방: 죽을 피해를 한 번 버팀 (체력 1 남김, 재사용 대기)
    if (this.stats.cheatDeath && dmg >= p.hp && this.time.now >= this.cheatDeathReadyAt) {
      dmg = Math.max(0, p.hp - 1);
      this.cheatDeathReadyAt = this.time.now + CHEAT_DEATH.cooldownSec * 1000;
      this.toast('망자의 수의가 죽음을 막았다', '#c8c0e0');
      const { sx, sy } = p.screenPos();
      this.effects.shockwave(sx, sy - 10, 1.2, 0xb0a8d8, 0.35);
    }
    const died = p.takeDamage(dmg);
    // 체력 1에서 버티는 동안 '0' 이 계속 뜨지 않게
    if (showNumber && !(this.raging && dmg < 1)) {
      const { sx, sy } = p.screenPos();
      this.effects.damageNumber(sx, sy - 80, Math.round(dmg), 'playerHurt');
      this.effects.hitBurst(sx, sy - 40, 'blood', FEEL.blood.player);
      sfx.playerHurt();
      vibrate(dmg > p.maxHp * 0.15 ? 60 : 25);
      const s = FEEL.shake.playerHurt;
      if (dmg >= p.maxHp * s.minHpPct) this.cameras.main.shake(s.duration, s.intensity);
    }
    if (died) this.onPlayerDeath();
  }

  chillPlayer(pct: number, dur: number): void {
    if (pct >= this.chillPct || this.chillT <= 0) this.chillPct = pct;
    this.chillT = Math.max(this.chillT, dur);
  }

  private onPlayerDeath(): void {
    this.pet?.putBack(this.groundItems); // 쓰러진 뒤 가방에 들어가면 바닥 것과 두 개가 된다
    this.buffs.clear();
    this.potionEffects.clear();
    this.potionCooldown.hp = this.potionCooldown.mp = 0;
    sfx.playerDeath();
    // [ONLINE] 사망 패널티는 서버가 확정
    const c = this.character;
    // 난입 보스에게 지면 골드를 잃지 않음 (유저 결정: 져도 손해 없음). 몇 번이든 도전하는 주간 보스도
    const lost = this.intruderMob?.alive || this.weekly ? 0 : Math.floor(c.gold * DEATH_PENALTY.goldPct / 100);
    c.gold -= lost;
    // 균열에서 죽으면 균열이 닫힌다 (앱을 껐다 켜도 이어지지 않게 바로 저장)
    if (this.areaId === 'rift') c.riftRun = null;
    void Game.persist();
    const rift = this.area.kind === 'field' && !!this.area.rift;
    this.toast(`쓰러졌습니다…${lost ? josa(` 골드 ${lost}을(를) 잃었다`) : ''}${rift ? (lost ? ' · ' : ' ') + '균열이 닫혔다' : ''}`, '#ff4040');
    // 필드에서는 지나온 가장 가까운 웨이포인트에서 다시 (유저 결정 12-31). 잡몹은 새로 나오고, 잡은 준보스는 그대로, 떨어진 아이템도 그대로
    if (this.inAct) {
      this.registry.set('wpLandmark', this.revivePoint());
      DEATH_ITEMS = { area: this.areaId, items: this.groundItems.snapshot() };
    }
    this.time.delayedCall(PLAYER_BASE.respawnDelay * 1000, () => this.goTo(this.isTown || this.inAct ? this.areaId : (this.area as FieldAreaData).town, 'death'));
  }

  /** 쓰러진 곳보다 입구 쪽에 있는, 켜 둔 웨이포인트 중 가장 가까운 것 (없으면 입구) */
  private revivePoint(): string {
    const lm = this.map.landmarks;
    const far = (p: Vec2) => lm.gate.x + lm.gate.y - p.x - p.y;
    const me = far(this.player) + 3;
    const on = ['waypoint3', 'waypoint2', 'waypoint'].filter((id) => lm[id] && far(lm[id]) <= me && this.character.waypoints.includes(wpKey(this.character, this.fieldWpKey(id))));
    return on[0] ?? 'gate';
  }

  /** 응징의 오라 반사: 내 방어력 × % (준보스·보스는 bossMul, 원거리는 rangedMul) */
  private reflectThorns(m: Monster, ranged: boolean): void {
    if (this.aura !== 'thornsAura' || !m.alive || !this.player.alive) return;
    const v = this.skill('thornsAura');
    if (!v) return;
    const amt = Math.max(1, Math.round(((this.stats.defense * v.p.defReflectPct) / 100) * (m.isBossLike ? v.p.bossMul : 1) * (ranged ? v.p.rangedMul ?? 0.6 : 1)));
    // 빛이 날아가 닿을 때 피해
    this.scheduled.push({ t: WARD_LOOK.fly, run: () => { if (m.alive) this.dealDamage(m, amt, false, 'basic', normalize(m.x - this.player.x, m.y - this.player.y), 0, undefined, true); } });
    const { sx, sy } = m.screenPos();
    const me = this.player.screenPos();
    this.skillFx.retaliate(me.sx, me.sy, isoY(this.player.x, this.player.y), sx, sy - m.bodyHeight() * 0.5);
  }

  private onMonsterAttack(m: Monster): void {
    const weak = 1 - m.curse.weakPct / 100;
    const mt = m.target as Minion | Spirit | null;
    if (mt && mt.alive) {
      sfx.monsterAttack(m.isBossLike);
      if (mt instanceof Spirit) return; // 검령은 쓰러지지 않는다
      this.minions.damage(mt, randRange(this.rng, m.damageMin, m.damageMax) * weak);
      return;
    }
    if (this.player.isAirborne) return;
    sfx.monsterAttack(m.isBossLike);
    const raw = randRange(this.rng, m.damageMin, m.damageMax) * weak;
    this.damagePlayer(raw, m.element === 'physical' ? 'physical' : m.element, m.level);
    // 거머리: 준 피해만큼 자기 체력 회복
    if (m.data.lifeLeechPct && m.alive) m.hp = Math.min(m.maxHp, m.hp + (raw * m.data.lifeLeechPct) / 100);
    this.reflectThorns(m, false);
    // 정예 접두어: 흡혈, 저주
    if (m.elite) {
      for (const a of m.elite.affixes) {
        if (a.lifeOnHit) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * a.lifeOnHit);
        if (a.curse) {
          this.curseT = a.curse.duration;
          this.cursePct = a.curse.pct;
        }
      }
    }
  }

  private onRangedAttack(m: Monster): void {
    const d = m.data;
    const p = this.player;
    if (d.pool && this.rng.next() < d.pool.chance) {
      const pool = d.pool;
      const x = p.x;
      const y = p.y;
      const dps = ((m.damageMin + m.damageMax) / 2) * pool.dpsMul;
      this.hazards.telegraph([{ x, y, r: pool.radius }], pool.warn, () => this.hazards.addPool(x, y, pool.radius, pool.duration, dps, m.element), warnOf(m.element));
      return;
    }
    if (!d.ranged) return;
    const dir = normalize(p.x - m.x, p.y - m.y);
    const n = d.ranged.multi ?? 1;
    const base = Math.atan2(dir.y, dir.x);
    // 한 번에 쏜 여러 발 중에는 하나만 맞음 (유저 12-30: 가까이서 3발을 다 맞고 즉사)
    const once = n > 1 ? { hit: false } : undefined;
    for (let k = 0; k < n; k++) {
      const a = base + (n > 1 ? (k - (n - 1) / 2) * 0.22 : 0);
      const dd = { x: Math.cos(a), y: Math.sin(a) };
      this.hazards.shoot(m.x + dd.x * 0.5, m.y + dd.y * 0.5, dd, d.ranged.projectile, d.ranged.speed * 0.9, randRange(this.rng, m.damageMin, m.damageMax) * (n > 1 ? 0.7 : 1) * RANGED_MONSTER_DAMAGE, m.element, m, once);
    }
    // 몹 원거리: 화살은 활 소리, 마법탄은 원소 소리
    const pj = d.ranged.projectile;
    if (pj === 'arrow') sfx.bow();
    else sfx.cast(pj === 'fireBolt' ? 'fire' : pj === 'iceBolt' ? 'cold' : pj === 'poisonBolt' ? 'poison' : 'dark');
  }

  // ───────────── 준보스·보스 패턴 ─────────────

  private patternDamage(m: Monster, mul: number): number {
    return randRange(this.rng, m.damageMin, m.damageMax) * mul;
  }

  /** 처음 쓸 때 무거운 효과(충격파·먼지·금 간 바닥·경고 장판)를 화면 밖에서 한 번 만들어 둔다 */
  private warmUpEffects(): void {
    const x = -99999;
    this.effects.shockwave(x, x, 1, 0xffffff, 0.05);
    this.effects.dustBurst(x, x, 1);
    this.effects.dent(x, x, 0.1, 0.05);
    this.effects.elementBurst(x, x, 'fire', 1);
    this.effects.elementBurst(x, x, 'poison', 1);
    this.hazards.telegraph([{ x: -9999, y: -9999, r: 0.1 }], 0.05, () => {});
    this.skillFx.boom(x, x, 1);
    this.skillFx.pillar(x, x, 0xffffff, 10);
    this.skillFx.sigil(x, x, 'fx_sigil_holy', 1, 0xffffff);
    this.skillFx.puff(x, x, 0xffffff, 1, 0.1);
  }

  private onPattern(m: Monster, id: BossPatternId): { duration: number; motion?: PatternMotion } {
    const p = this.player;
    const P = BOSS_PATTERNS;
    const hard = m.data.more ? HARD_SHARED : null; // 어려움 필드: 피하는 법이 하나씩 다르다
    const el = m.element;
    const own = this.bossSkills.start(m, id);
    if (own) return own;
    const boom = (x: number, y: number, r: number, color: number) => {
      this.effects.shockwave(isoX(x, y), isoY(x, y), r, color, 0.4);
      this.effects.dustBurst(isoX(x, y), isoY(x, y), 10);
      this.effects.dent(isoX(x, y), isoY(x, y), r * 0.85, 3);
      const s = FEEL.shake.heavy;
      this.cameras.main.shake(s.duration, s.intensity);
      sfx.heavyHit();
    };
    switch (id) {
      case 'slam': {
        const c = P.slam;
        const x = m.x;
        const y = m.y;
        m.castMove(id, 'a2', c.warn);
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
        const fx = m.x;
        const fy = m.y;
        const dur = Math.max(0.1, len / c.speed);
        m.castMove(id, 'a1', c.warn + dur * 0.6);
        this.hazards.telegraphLane([{ x: fx, y: fy, a: Math.atan2(dir.y, dir.x), len, half: c.width / 2 + 0.2 }], c.warn, () => {
          sfx.monsterCast();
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
        m.castMove(id, 'a2', c.warn);
        this.hazards.telegraph([{ x: tx, y: ty, r: c.radius }], c.warn, () => {
          boom(tx, ty, c.radius, 0xffa040);
          if (this.playerInside(tx, ty, c.radius)) this.damagePlayer(this.patternDamage(m, c.damageMul), 'physical', m.level);
        });
        return { duration: c.warn + 0.4, motion: { fx: m.x, fy: m.y, tx, ty, delay: c.warn - 0.45, dur: 0.45, t: 0, arc: true } };
      }
      case 'summon': {
        const c = P.summon;
        const minion = c.minions[m.data.id] ?? 'skeleton';
        m.castMove(id, 's1', c.warn);
        this.hazards.telegraph([{ x: m.x, y: m.y, r: 2 }], c.warn, () => {
          sfx.monsterCast();
          this.summonMinions(m, minion, c.count, 8, hard?.summon);
          if (hard) this.bossSkills.once('volatile', '부하가 쓰러진 자리가 터진다! 물러서라!', '#e0b0a0');
        }, 'rift');
        return { duration: c.warn + 0.2 };
      }
      case 'pools': {
        const c = P.pools;
        m.castMove(id, null, c.warn * 0.55);
        const circles = [{ x: p.x, y: p.y, r: c.radius }];
        for (let i = 1; i < c.count; i++) {
          const a = randRange(this.rng, 0, Math.PI * 2);
          const d = randRange(this.rng, 1, c.spread);
          circles.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, r: c.radius });
        }
        const dps = ((m.damageMin + m.damageMax) / 2) * c.dpsMul;
        const pool = el === 'fire' ? 'fire' : 'poison'; // 지옥의 준보스는 독이 아니라 불구덩이
        this.hazards.telegraph(circles, c.warn, () => {
          const once = hard ? { at: -1 } : undefined; // 모여들어 겹쳐도 한 웅덩이만큼만 아프다
          for (const ci of circles) this.hazards.addPool(ci.x, ci.y, ci.r, c.duration, dps, pool, once, hard ? { to: p, v: hard.pools.flow } : undefined);
        }, pool);
        return { duration: c.warn * 0.6 };
      }
      case 'volley': {
        const c = P.volley;
        m.castMove(id, null, 0.45);
        this.scheduled.push({
          t: 0.45,
          run: () => {
            const base = Math.atan2(p.y - m.y, p.x - m.x);
            const spread = (c.spreadDeg * Math.PI) / 180;
            for (let i = 0; i < c.count; i++) {
              const a = base - spread / 2 + (spread * i) / (c.count - 1);
              this.hazards.shoot(m.x, m.y, { x: Math.cos(a), y: Math.sin(a) }, boltOf(m.data.id, el) ?? c.projectile, c.speed, this.patternDamage(m, 0.8), el);
            }
            sfx.swing();
          },
        });
        return { duration: 0.8 };
      }
      case 'ring': {
        const c = P.ring;
        m.castMove(id, null, 0.6);
        this.hazards.telegraph([{ x: m.x, y: m.y, r: 1.2 }], 0.6, () => {
          for (let i = 0; i < c.count; i++) {
            const a = (i / c.count) * Math.PI * 2;
            this.hazards.shoot(m.x, m.y, { x: Math.cos(a), y: Math.sin(a) }, boltOf(m.data.id, el) ?? c.projectile, c.speed, this.patternDamage(m, 0.8), el);
          }
          sfx.monsterCast();
        }, warnOf(el));
        return { duration: 1 };
      }
      case 'pull': {
        const c = P.pull;
        m.castMove(id, null, c.warn);
        const dir = normalize(p.x - m.x, p.y - m.y);
        let len = 0;
        while (len < c.length && isWalkable(this.map, m.x + dir.x * (len + 1), m.y + dir.y * (len + 1))) len += 1;
        this.hazards.telegraphLane([{ x: m.x, y: m.y, a: Math.atan2(dir.y, dir.x), len, half: c.width / 2 + 0.15 }], c.warn, () => {
          sfx.swing();
          const t = Math.max(0, Math.min(c.length, (p.x - m.x) * dir.x + (p.y - m.y) * dir.y));
          const hit = this.playerInside(m.x + dir.x * t, m.y + dir.y * t, c.width / 2 + 0.3) && !p.isAirborne;
          if (hit) this.damagePlayer(this.patternDamage(m, c.damageMul), 'physical', m.level);
          if (m.alive) this.bossSkills.lash(m, dir, len, hit, 1.6);
        });
        return { duration: c.warn + 0.4 };
      }
      case 'burrow': {
        const c = P.burrow;
        const tx = p.x;
        const ty = p.y;
        m.hide(c.warn);
        m.castMove(id, null, c.warn * 0.8);
        this.effects.dustBurst(isoX(m.x, m.y), isoY(m.x, m.y), 16);
        this.hazards.telegraph([{ x: tx, y: ty, r: c.radius }], c.warn, () => {
          boom(tx, ty, c.radius, 0xc09060);
          if (m.data.id === 'forestHorror') for (let k = 0; k < 5; k++) this.bossSkills.rootUp(tx + Math.cos(k * 1.257 + 0.5) * c.radius * 0.8, ty + Math.sin(k * 1.257 + 0.5) * c.radius * 0.8, 0.85);
          if (this.playerInside(tx, ty, c.radius)) this.damagePlayer(this.patternDamage(m, c.damageMul), el === 'physical' ? 'physical' : el, m.level);
        }, m.data.id === 'forestHorror' ? 'root' : el === 'fire' ? 'sand' : warnOf(el));
        return { duration: c.warn + 0.4, motion: { fx: m.x, fy: m.y, tx, ty, delay: c.warn - 0.15, dur: 0.15, t: 0, arc: false } };
      }
      case 'blink': {
        const c = P.blink;
        m.castMove(id, null, c.warn + 0.25);
        let tx = m.x;
        let ty = m.y;
        for (let k = 0; k < 10; k++) {
          const a = randRange(this.rng, 0, Math.PI * 2);
          const x = p.x + Math.cos(a) * c.dist;
          const y = p.y + Math.sin(a) * c.dist;
          if (isWalkable(this.map, x, y)) {
            tx = x;
            ty = y;
            break;
          }
        }
        this.effects.shockwave(isoX(m.x, m.y), isoY(m.x, m.y), 1.2, 0xa060ff, 0.3);
        this.hazards.telegraph([{ x: tx, y: ty, r: 0.9 }], c.warn, () => {
          sfx.teleport();
          this.effects.shockwave(isoX(tx, ty), isoY(tx, ty), 1.4, 0xa060ff, 0.35);
          this.scheduled.push({
            t: 0.25,
            run: () => {
              const v = P.volley;
              const base = Math.atan2(p.y - ty, p.x - tx);
              const spread = (v.spreadDeg * Math.PI) / 180;
              for (let i = 0; i < v.count; i++) {
                const a = base - spread / 2 + (spread * i) / (v.count - 1);
                this.hazards.shoot(tx, ty, { x: Math.cos(a), y: Math.sin(a) }, el === 'cold' ? 'iceBolt' : el === 'fire' ? 'fireBolt' : 'darkBolt', v.speed, this.patternDamage(m, 0.7), el);
              }
            },
          });
        }, 'rift');
        return { duration: c.warn + 0.6, motion: { fx: m.x, fy: m.y, tx, ty, delay: c.warn - 0.05, dur: 0.05, t: 0, arc: false } };
      }
      case 'breath': {
        const c = P.breath;
        m.castMove(id, 's2', c.warn);
        const base = Math.atan2(p.y - m.y, p.x - m.x);
        const spread = (c.spreadDeg * Math.PI) / 180;
        const circles: { x: number; y: number; r: number }[] = [];
        for (let r = 0; r < 3; r++) {
          const a = base - spread / 2 + (spread * r) / 2;
          for (let d = 1.2; d <= c.length; d += 1.2) circles.push({ x: m.x + Math.cos(a) * d, y: m.y + Math.sin(a) * d, r: 0.55 + d * 0.12 });
        }
        // 보이는 모양은 부채꼴 하나 (맞는 자리는 위의 원들)
        this.hazards.telegraphCone(m.x, m.y, c.length + 1.1, base, spread / 2 + 0.2, c.warn, () => {
          sfx.cast(el === 'cold' ? 'cold' : 'fire');
          for (const ci of circles) this.effects.elementBurst(isoX(ci.x, ci.y), isoY(ci.x, ci.y) - 10, el === 'cold' || el === 'fire' ? el : 'poison', el === 'cold' ? 2 : 5);
          if (el === 'cold') this.bossSkills.fx.breath(m.x, m.y, base, spread / 2 + 0.2, c.length + 1, circles);
          if (circles.some((ci) => this.playerInside(ci.x, ci.y, ci.r))) {
            this.damagePlayer(this.patternDamage(m, c.damageMul), el === 'physical' ? 'cold' : el, m.level);
            if (el === 'cold') this.chillPlayer(c.slowPct, c.slowDur);
          }
        }, el === 'cold' || el === 'fire' ? el : 'poison');
        return { duration: c.warn + 0.4 };
      }
      case 'meteorRain': {
        const c = P.meteorRain;
        m.castMove(id, null, 0.6);
        const color = el === 'cold' ? 0x90c8ff : el === 'fire' ? 0xff6020 : 0xc0a070;
        const turn = randRange(this.rng, 0, Math.PI * 2);
        for (let k = 0; k < c.count; k++) {
          // 어려움: 둘레를 돌아가며 먼저 떨어지고 한가운데가 마지막 (이미 떨어진 자리로 옮겨 가기)
          const a = hard ? turn + (k / (c.count - 1)) * Math.PI * 2 : randRange(this.rng, 0, Math.PI * 2);
          const d = hard ? (k < c.count - 1 ? hard.meteorRain.around : 0) : k === 0 ? 0 : randRange(this.rng, 0.8, c.spread);
          const x = p.x + Math.cos(a) * d;
          const y = p.y + Math.sin(a) * d;
          if (el === 'fire') this.bossSkills.fx.meteor(x, y, c.warn + k * c.step, c.radius);
          this.hazards.telegraph([{ x, y, r: c.radius }], c.warn + k * c.step, () => {
            boom(x, y, c.radius, color);
            if (el === 'cold') this.bossSkills.iceBloom(x, y, c.radius);
            if (this.playerInside(x, y, c.radius)) this.damagePlayer(this.patternDamage(m, c.damageMul), el === 'physical' ? 'physical' : el, m.level);
          }, warnOf(el));
        }
        return { duration: 0.9 };
      }
      case 'eggs': {
        const c = P.eggs;
        m.castMove(id, null, c.warn);
        const into = (P.summon.minions as Record<string, MonsterId>)[`${m.data.id}_egg`] ?? P.summon.minions[m.data.id] ?? 'ghoul';
        const spots: Vec2[] = [];
        for (let k = 0; k < c.count; k++) {
          const a = (k / c.count) * Math.PI * 2 + randRange(this.rng, -0.4, 0.4);
          const x = m.x + Math.cos(a) * c.dist;
          const y = m.y + Math.sin(a) * c.dist;
          if (isWalkable(this.map, x, y)) spots.push({ x, y });
        }
        this.hazards.telegraph(spots.map((s) => ({ ...s, r: 0.8 })), c.warn, () => {
          sfx.gore();
          for (const s of spots) {
            const e = this.getMonster();
            e.spawn(MONSTERS.egg, s.x, s.y, -1, m.level, this.diffMods());
            e.summoner = m;
            e.hatchInto = into;
            if (hard && s === spots[0]) {
              // 하나는 다 부풀어 있다
              e.age = MONSTERS.egg.hatch!.after - hard.eggs.early;
              e.swell = 1.35;
            }
          }
        }, warnOf(el));
        this.toast(hard ? '부푼 알이 먼저 깨어난다!' : '알을 깨지 않으면 부화한다!', '#e0d0a0');
        return { duration: c.warn + 0.3 };
      }
      case 'rootLine': {
        const c = P.rootLine;
        const dir = normalize(p.x - m.x, p.y - m.y);
        m.castMove(id, 's1', c.warn); // 땅을 치면 앞으로 뿌리가 솟는다
        for (let k = 0; k < c.count; k++) {
          const x = m.x + dir.x * (1.5 + k * c.spacing);
          const y = m.y + dir.y * (1.5 + k * c.spacing);
          if (!isWalkable(this.map, x, y)) break;
          this.hazards.telegraph([{ x, y, r: c.radius }], c.warn + k * c.step, () => {
            boom(x, y, c.radius, el === 'cold' ? 0x90c8ff : 0x90ff40);
            if (el === 'cold') this.bossSkills.iceBloom(x, y, c.radius);
            else this.bossSkills.rootUp(x, y, c.radius);
            if (this.playerInside(x, y, c.radius)) this.damagePlayer(this.patternDamage(m, c.damageMul), 'physical', m.level);
          }, el === 'cold' ? 'cold' : 'root');
        }
        return { duration: c.warn + c.count * c.step + 0.2 };
      }
    }
    return { duration: 0.5 };
  }

  // ───────────── 물약·주문서 ─────────────

  usePotion(kind: PotionKind, auto = false): void {
    const c = this.character;
    if (!this.player.alive || c.belt[kind] <= 0) {
      if (!auto) sfx.denied();
      return;
    }
    if (kind === 'hp' && this.raging) {
      if (!auto) {
        sfx.denied();
        this.toast('광기가 끝나면 체력이 차오른다', '#c08070');
      }
      return;
    }
    if (this.potionCooldown[kind] > 0) {
      if (!auto) {
        sfx.denied();
        this.toast(`${POTIONS[kind].name} ${Math.ceil(this.potionCooldown[kind])}초 뒤에 마실 수 있다`, '#8090c0');
      }
      return;
    }
    this.potionCooldown[kind] = POTION_COOLDOWN[kind] * (1 - this.stats.potionCdCutPct / 100);
    c.belt[kind]--;
    const def = POTIONS[kind];
    const total = (((kind === 'hp' ? this.player.maxHp : this.player.maxMana) * def.pct) / 100 + def.restore + def.perLevel * c.level) * (1 + this.stats.potionBoostPct / 100);
    this.potionEffects.set(kind, { perSec: total / def.duration, t: def.duration });
    sfx.potion();
  }

  /** 자동 물약 (설정): 기준 아래로 떨어지고 같은 물약이 안 도는 중이면 하나 마신다 */
  private autoPotion(): void {
    const p = this.player;
    const c = this.character;
    if (!p.alive) return;
    if (p.hp / p.maxHp < AUTO_POTION.hpPct && c.belt.hp > 0 && !this.potionEffects.has('hp') && this.potionCooldown.hp <= 0) this.usePotion('hp', true);
    if (p.mana / p.maxMana < AUTO_POTION.mpPct && c.belt.mp > 0 && !this.potionEffects.has('mp') && this.potionCooldown.mp <= 0) this.usePotion('mp', true);
  }

  /** 마을 귀환 주문서: 그 자리에 포탈을 열고 마을로 */
  useTownScroll(): void {
    const c = this.character;
    if (this.area.kind !== 'field') {
      this.toast('마을에서는 쓸 수 없습니다', '#a09080');
      return;
    }
    // 유저: 균열은 입장하면 끝까지 (포탈로 못 나감)
    if (this.areaId === 'rift') {
      sfx.denied();
      this.toast('균열에서는 포탈을 열 수 없습니다 (입장하면 끝까지!)', '#a09080');
      return;
    }
    if (this.isArena) {
      sfx.denied();
      this.toast('여기서는 포탈을 열 수 없습니다. 입구로 나가세요', '#a09080');
      return;
    }
    if (c.belt.town <= 0) {
      sfx.denied();
      this.toast('마을 귀환 주문서가 없습니다 (잡화점)', '#a09080');
      return;
    }
    if (!this.player.alive) return;
    c.belt.town--;
    sfx.scroll();
    this.openTownPortal();
  }

  /** 그 자리에 포탈을 열고 마을로 (주문서·의뢰 완료) */
  private openTownPortal(): void {
    const c = this.character;
    if (this.area.kind !== 'field' || !this.player.alive || this.transitioning) return;
    c.fieldPortal = { area: this.areaId, x: this.player.x, y: this.player.y };
    this.saveFieldSnapshot();
    const { sx, sy } = this.player.screenPos();
    this.add.image(sx, sy, TEX.portal).setOrigin(0.5, 0.9).setBlendMode(Phaser.BlendModes.ADD).setDepth(sy + 1);
    sfx.portal();
    this.goTo(this.area.town, 'portal');
  }

  // ───────────── 펫 ─────────────

  private queuePet(id: PetId): void {
    const f = PETS[id].file;
    const url = `${import.meta.env.BASE_URL}art/pets/${f}`;
    if (!this.textures.exists(f)) this.load.atlas(f, `${url}.webp?v=${__ASSET_V__}`, `${url}.json?v=${__ASSET_V__}`);
  }

  /** 고른 펫을 데리고 다닌다. 설정에서 바꾸면 그림을 불러온 뒤 바뀐다 */
  private tickPet(dt: number): void {
    const id = Settings.pet;
    if ((this.pet?.id ?? 'none') !== id) {
      if (id === 'none' || this.textures.exists(PETS[id].file)) {
        this.pet?.destroy(this.groundItems);
        this.pet = id === 'none' ? null : new Pet(this, id);
      } else if (this.petAsked !== id) {
        this.petAsked = id; // 못 불러오면 이 구역에서는 다시 시도하지 않음
        this.queuePet(id);
        this.load.start();
      }
    }
    if (!this.pet) return;
    const free = this.character.inventory.filter((it) => !it).length;
    const rule = { gear: Settings.petPick, jewel: Settings.petPickJewel };
    this.pet.update(dt, this.player, this.groundItems, this.pickupHandlers, (item, carry) => petTakes(item, rule, free - carry));
    this.petTellT -= dt;
    if (this.petTellT > 0) return;
    this.petTellT = 1;
    const why = petBlocked(this.groundItems.seenItems(), rule, free);
    if (!why || this.petTold.has(why)) return;
    this.petTold.add(why);
    this.toast(why === 'full' ? '가방이 가득 차서 펫이 줍지 못해요' : '가방이 거의 찼어요. 펫이 유니크·세트만 주워요', '#c0a080');
  }

  // ───────────── 상호작용 (NPC·시설) ─────────────

  tryTapLabel(screenX: number, screenY: number): boolean {
    const run = this.labelTap(screenX, screenY);
    run?.();
    return !!run;
  }

  /** 그 자리에 있는 이름표·물건을 누르는 일. 없으면 null */
  labelTap(screenX: number, screenY: number): (() => void) | null {
    const wp = this.cameras.main.getWorldPoint(screenX, screenY);
    const pad = 10;
    for (const it of this.interactables) {
      const b = it.label.getBounds();
      const seen = it.kind === 'gate' || it.label.alpha > 0.3; // 화면 위에 걸려 안 보이는 이름표는 안 눌림
      if ((seen && wp.x >= b.x - pad && wp.x <= b.right + pad && wp.y >= b.y - pad && wp.y <= b.bottom + pad) || it.hit?.contains(wp.x, wp.y)) return () => this.approachInteractable(it);
    }
    const e = this.groundItems.labelAt(wp.x, wp.y);
    if (!e) return null;
    return () => {
      const pos = this.groundItems.positionOf(e);
      if (Math.hypot(pos.x - this.player.x, pos.y - this.player.y) <= DROPS.itemPickupRange) this.groundItems.pickUp(e, this.pickupHandlers);
      else this.player.setWalkTo(pos.x, pos.y, e);
    };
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

  /** 처음 안내: 마을 사람에게 걸어가기 */
  walkToNpc(kind: string): void {
    const it = this.interactables.find((i) => i.kind === kind);
    if (it) this.approachInteractable(it);
  }

  /** 처음 안내: 마을 사람 이름표 자리 (게임 화면 픽셀). 화면 밖이면 null */
  npcLabelRect(kind: string): { x: number; y: number; w: number; h: number } | null {
    const it = this.interactables.find((i) => i.kind === kind);
    if (!it) return null;
    const cam = this.cameras.main;
    const b = it.label.getBounds();
    const x = (b.x - cam.worldView.x) * cam.zoom;
    const y = (b.y - cam.worldView.y) * cam.zoom;
    const w = b.width * cam.zoom;
    const h = b.height * cam.zoom;
    return x < 0 || y < 0 || x + w > cam.width || y + h > cam.height ? null : { x, y, w, h };
  }

  /** 상인 몸 가운데 (게임 화면 픽셀): 선택창을 그 옆에 띄움 */
  npcPoint(kind: string): { x: number; y: number } | null {
    const it = this.interactables.find((i) => i.kind === kind);
    if (!it) return null;
    const cam = this.cameras.main;
    const b = it.sprite.getBounds();
    return { x: (b.centerX - cam.worldView.x) * cam.zoom, y: (b.centerY - cam.worldView.y) * cam.zoom };
  }

  /** 처음 안내: 버튼 칸에 넣을 수 있는(켜두기가 아닌) 첫 스킬 */
  coachSkill(ok: (id: LearnableSkillId) => boolean): LearnableSkillId | null {
    return classSkills(this.character.className).find((id) => !hasOwnButton(id) && ok(id)) ?? null;
  }

  private useInteractable(it: Interactable): void {
    const c = this.character;
    switch (it.kind) {
      case 'gate':
        if (this.area.kind === 'town') this.goTo(this.area.field, 'gate');
        else if (this.area.rift) this.leaveRift();
        else if (this.area.arena) this.leaveArena();
        else this.goTo(this.area.town, 'gate');
        return;
      case 'portal':
        if (c.fieldPortal) this.goTo(c.fieldPortal.area as AreaId, 'portal');
        return;
      case 'waypoint':
        this.waypointHere = this.fieldWpKey(it.id);
        this.activateWaypoint(this.waypointHere, true);
        this.game.events.emit('open-panel', 'waypoint');
        return;
      case 'altar':
        this.useAltar();
        return;
      case 'chest':
        this.openChest(it);
        return;
      case 'exit': {
        const prog = this.area.kind === 'field' ? actProgress(c, this.area.act) : null;
        if (prog?.bossKilled && this.area.kind === 'field' && this.area.next) this.goTo(this.area.next, 'start');
        else if (prog?.bossKilled) this.toast(c.hardUnlocked ? '모든 장을 정복했다. 균열이나 어려움 난이도에 도전하세요' : '모든 장을 정복했다. 5장 마을의 균열 문으로 들어가 보세요', '#ffd890');
        else this.toast('봉인되어 있다. 이 장의 보스를 처치해야 한다', '#a09080');
        return;
      }
      case 'riftAltar':
        this.game.events.emit('open-panel', 'rift');
        return;
      case 'statue': {
        const place = this.podium.findIndex((p) => p.it === it);
        const p = this.podium[place];
        if (p?.row) this.game.events.emit('open-panel', 'hero', '', { row: p.row, place, last: p.last });
        else this.game.events.emit('open-panel', 'rank');
        return;
      }
      default:
        if (it.kind === 'stash') this.game.events.emit('open-panel', 'stash');
        else this.game.events.emit('open-panel', 'talk', it.label.text, undefined, it.kind); // 상인: 선택창부터
    }
  }

  /** 지금 연 웨이포인트 (목록 id). 한 사냥터에 셋이라 지역만으로는 어디인지 모름 */
  waypointHere = '';

  /** 필드 웨이포인트 물체 id → 웨이포인트 목록 id (waypoint = 2구역, waypoint2 = 3구역, waypoint3 = 보스 제단) */
  private fieldWpKey(objId: string): string {
    const n = objId.replace('waypoint', '');
    return n ? `wp_${this.areaId}_${n}` : `wp_${this.areaId}`;
  }

  private activateWaypoint(rawId: string, announce: boolean): void {
    if (this.area.kind === 'field' && this.area.rift) return;
    const c = this.character;
    const id = wpKey(c, rawId);
    if (c.waypoints.includes(id)) return;
    c.waypoints.push(id);
    if (announce || !id.endsWith('Town')) {
      sfx.waypoint();
      this.toast('웨이포인트 활성화', '#80c0ff');
    }
    void Game.persist();
  }

  /** 웨이포인트로 이동 */
  travelTo(wpId: string): void {
    const wp = WAYPOINTS.find((w) => w.id === wpId);
    if (!wp || !this.character.waypoints.includes(wpKey(this.character, wpId))) return;
    if (wpId === this.waypointHere && wp.area === this.areaId) return;
    sfx.portal();
    this.registry.set('wpLandmark', wp.landmark ?? 'waypoint');
    this.goTo(wp.area, 'waypoint');
  }

  /** 균열 열기: 이미 깬 층이면 열쇠 1개를 쓰고 들어간다. 층은 균열 문에서 고른 층 (character.riftPick) */
  openRift(): boolean {
    const c = this.character;
    if (this.transitioning || !riftKeyReady(c)) return false;
    // 열쇠는 연출이 끝나고 들어가는 순간에 씀 (연출 중에 앱이 꺼져도 열쇠를 잃지 않게)
    const enter = () => {
      this.transitioning = false;
      if (!useRiftKey(c)) return this.goTo(this.areaId, 'gate');
      void Game.persist();
      this.goTo('rift', 'gate');
    };
    const swirl = this.riftSwirl;
    const hole = swirl?.parentContainer;
    if (!swirl || !hole) {
      enter();
      return true;
    }
    this.transitioning = true;
    this.paused = true;
    const ui = this.scene.get('UI').cameras.main;
    if (ui) this.tweens.add({ targets: ui, alpha: 0, duration: 250 }); // 다시 켜는 건 UIScene.onAreaReady
    const p = this.player;
    const { sx, sy } = p.screenPos();
    p.standFacing(hole.x, hole.y);
    playRiftEntry({ scene: this, gate: { x: hole.x, y: hole.y }, swirl, foot: { x: sx, y: sy }, body: p.bodyLayers(), pose: RIFT_POSE[this.character.className], hideBody: () => p.hide(), keyTex: riftKeyNeeded(c) ? GROUND_ART.essence!.key : undefined, done: enter });
    return true;
  }

  /** 보스를 다 잡은 자리 옆에 마을 포탈 (유저: 입구까지 걸어 나가기 번거로움) */
  private openRiftExit(at: Vec2): void {
    if (this.area.kind !== 'field') return;
    let pos = at;
    for (let t = 0; t < 32; t++) {
      const a = (t / 16) * Math.PI * 2;
      const r = t < 16 ? RIFT.exitDist : RIFT.exitDist / 2;
      const q = { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r };
      if (isWalkable(this.map, q.x, q.y)) {
        pos = q;
        break;
      }
    }
    this.addInteractable('gate', 'riftExit', `마을로 가는 포탈 (${AREAS[this.area.town].name})`, pos.x, pos.y, TEX.portal).sprite.setBlendMode(Phaser.BlendModes.ADD);
    this.effects.shockwave(isoX(pos.x, pos.y), isoY(pos.x, pos.y), 2.5, 0x60a0ff, 0.6);
    sfx.portal();
  }

  /** 균열에서 나가기: 되돌릴 수 없으니 두고 가는 것이 있으면 한 번 물어봄 */
  private leaveRift(): void {
    if (this.area.kind !== 'field') return;
    const town = this.area.town;
    this.pet?.handAll(this.groundItems, this.pickupHandlers);
    const left = this.groundItems.snapshot();
    const guard = left.some((g) => g.drop.kind === 'protect') ? PROTECT_SCROLL : left.some((g) => g.drop.kind === 'goldStone') ? GOLD_STONE : null;
    const good = left.filter((g) => g.drop.kind === 'item' && (g.drop.item.grade === 'unique' || g.drop.item.grade === 'set')).length;
    const ask = !this.riftBossDone ? '아직 보스를 잡지 않았어요. 지금 나가면 균열이 닫혀요.' : guard ? josa(`줍지 않은 <b class="up">${guard.name}</b>이(가) 있어요. 나가면 사라져요.`) : good ? `줍지 않은 <b class="up">유니크·세트가 ${good}개</b> 있어요. 나가면 사라져요.` : '';
    if (!ask) return this.goTo(town, 'gate');
    showGuidePopup(this, '균열에서 나갈까요?', [ask], { ok: '나가기', later: '더 있기', onOk: () => this.goTo(town, 'gate') });
  }

  /** 균열을 깬 기록 + 처음 깬 층 보상. 새 기록이면 크게 알림 // [ONLINE] 보상 지급은 서버가 확정 */
  private recordRiftTime(): void {
    const c = this.character;
    const floor = this.riftFloor;
    const prize = floor ? clearFloor(c, floor) : null;
    if (prize)
      this.time.delayedCall(3400, () => {
        sfx.rareDrop(true);
        showFloorPrize(floor, prize);
      }); // 큰 글자가 지나간 뒤
    if (this.riftSec === null) return void Game.persist();
    const t = { sec: this.riftSec, ...(floor ? { floor } : {}), bosses: this.riftBosses.map((b) => b.id), lv: c.level, gear: packGear(c.equipment), ...(usedTest(c) ? { test: true } : {}) };
    this.riftSec = null;
    const r = recordRift((c.riftRecords ??= {}), c.difficulty, t, this.riftWeekNo, riftWeek(Date.now()));
    const sub = prize ? '첫 클리어' : r.best ? (r.prev ? `새 기록! 전 기록 ${fmtRiftRecord(r.prev)}` : '첫 기록') : r.week ? '이번 주 새 기록!' : `최고 기록 ${fmtRiftRecord(r.prev!)}`;
    this.game.events.emit('big-title', sub, `균열 ${floor ? `${floor}층 ` : ''}클리어 ${fmtRiftTime(t.sec)}`);
    void Game.persist();
    void Rank.submit().then((place) => place && this.time.delayedCall(2500, () => this.rankToast(place))); // 큰 글자가 지나간 뒤
  }

  private useAltar(): void {
    if (this.area.kind !== 'field') return;
    if (this.boss?.alive) {
      this.toast('보스가 이미 깨어나 있다', '#ff6040');
      return;
    }
    if (!this.altarReady()) {
      const n = altarCount(this.character, this.area.act);
      this.toast(`준보스 셋을 잡으면 깨어난다 (${n.have}/${n.need})`, '#c0a890');
      return;
    }
    const lm = this.map.landmarks.altar;
    const bossData = this.area.boss;
    if (!bossData) return;
    sfx.monsterCast();
    this.toast(josa(`${MONSTERS[bossData.id].name}이(가) 깨어난다…`), '#ff4030');
    this.cameras.main.shake(1200, 0.004);
    this.hazards.telegraph([{ x: lm.x, y: lm.y + 1, r: 3 }], 1.6, () => {
      this.spawnBoss(bossData.id, { x: lm.x, y: lm.y + 1 });
      this.effects.shockwave(isoX(lm.x, lm.y + 1), isoY(lm.x, lm.y + 1), 4, 0xff3010, 0.6);
      sfx.bossRoar();
    }, warnOf(MONSTERS[bossData.id].element));
  }

  // ───────────── 지역 이동 ─────────────

  /** 무리 지점마다 상태 (전멸 / 남은 몹 / 아직 안 만남) */
  private packSnapshot(): PointSnapshot[] {
    if (!this.spawner) return [];
    const packs = new PackCount(this.spawner.pointCount);
    for (const m of this.monsters) if (m.alive && m.pointIndex >= 0) packs.add(m.pointIndex, m.data.id);
    return this.spawner.snapshot((i) => packs.kept(i));
  }

  /** 하던 균열을 캐릭터에 담는다 (저장 직전마다, core/riftRun.ts) */
  private captureRift(): void {
    if (this.area.kind !== 'field' || !this.area.rift || !this.spawner || !this.player.alive || this.transitioning) return;
    this.subbosses.forEach((s, i) => {
      if (s.monster?.alive) this.riftBosses[i].hp = s.monster.hp / s.monster.maxHp;
    });
    this.character.riftRun = {
      difficulty: this.character.difficulty,
      ...(this.riftFloor ? { floor: this.riftFloor } : {}),
      roll: this.riftRoll!,
      x: this.player.x,
      y: this.player.y,
      points: this.packSnapshot(),
      lordDead: this.riftBossDone,
      intruder: this.intruder || undefined,
      bosses: this.riftBosses.map((b) => ({ ...b })),
      week: this.riftWeekNo,
      sec: this.riftSec ?? undefined,
      hp: this.player.hp,
      mana: this.player.mana,
      items: riftItemsToKeep(this.groundItems.snapshot()),
    };
  }

  /** 포탈로 잠깐 떠날 때 필드 상태 저장 */
  private saveFieldSnapshot(): void {
    this.pet?.handAll(this.groundItems, this.pickupHandlers); // 바닥 목록을 적기 전에
    if (this.area.kind !== 'field' || !this.spawner) return;
    // 살아 있는 준보스·보스는 지금 자리·남은 체력까지 (벽 위로 뛰는 중이면 원래 자리)
    const at = (m: Monster, home: Vec2): Vec2 => (isWalkable(this.map, m.x, m.y) ? { x: m.x, y: m.y } : home);
    const rift = this.area.rift;
    const altar = this.map.landmarks.altar;
    FIELD_SNAPSHOT = {
      area: this.areaId,
      difficulty: this.character.difficulty,
      points: this.packSnapshot(),
      subbosses: this.subbosses.map((s) => ({
        pos: s.monster?.alive ? at(s.monster, s.pos) : s.pos,
        dead: rift ? this.riftBossDone : !s.monster?.alive,
        level: s.level,
        hpPct: s.monster?.alive ? s.monster.hp / s.monster.maxHp : 1,
      })),
      boss: this.boss?.alive ? { pos: at(this.boss, altar ?? this.boss), hpPct: this.boss.hp / this.boss.maxHp } : null,
      items: this.groundItems.snapshot(),
      // 저주를 풀다 만 상자는 다시 닫힌 채로 (싸우다 포탈로 빠져나가면 처음부터)
      chests: [...this.interactables.filter((i) => i.kind === 'chest').map((i) => ({ pos: { x: i.x, y: i.y }, cursed: i.id === 'chestCursed' })), ...(this.cursedFight ? [{ pos: this.cursedFight.pos, cursed: true }] : [])],
      thief: this.thief?.alive ? { x: this.thief.x, y: this.thief.y } : null,
    };
  }

  goTo(area: AreaId, entry: Entry): void {
    if (this.transitioning) return;
    if (entry !== 'death') this.pet?.handAll(this.groundItems, this.pickupHandlers);
    if (this.areaId === 'rift') this.character.riftRun = null; // 나가면 균열이 닫힘
    const keep: Partial<Record<MinionKind, number>> = {};
    if (entry !== 'death' && this.minions) for (const k of Object.keys(MINIONS) as MinionKind[]) keep[k] = this.minions.count(k) + (this.merged?.filter((m) => m.kind === k).length ?? 0);
    this.buffs.delete('awNecro'); // 합체는 풀리고, 옮긴 곳에서 도로 여럿으로
    this.registry.set('minionCounts', keep);
    this.registry.set('fromArena', this.isArena);
    this.transitioning = true;
    this.paused = true;
    this.cameras.main.fadeOut(400, 0, 0, 0);
    this.scene.get('UI').cameras.main?.fadeOut(400, 0, 0, 0); // 미니맵·구슬도 같이 (켜는 건 UIScene.onAreaReady)
    this.cameras.main.once('camerafadeoutcomplete', () => {
      if (entry === 'death') this.registry.remove('vitals');
      this.scene.restart({ area, entry });
    });
  }

  /** 가방에서 버린 아이템을 발밑에 떨어뜨린다 */
  dropOnGround(item: Item): void {
    this.groundItems.spawnDrops([{ kind: 'item', item }], this.player.x, this.player.y, true);
  }

  // ───────────── 미니맵·UI용 정보 ─────────────

  private noticed = new Set<SubbossSlot>();

  /**
   * 준보스 기척: 가까이(range) 오면 처음 한 번 으르렁 + 알림, 화면 밖에 있으면 그쪽 가장자리에 붉은 기운.
   * 돌려주는 방향은 화면 기준 (UI가 그린다)
   */
  subbossHint(): { dx: number; dy: number; k: number } | null {
    if (this.area.kind !== 'field' || this.area.rift || !this.player.alive) return null;
    const H = SPAWN.subbossHint;
    const p = this.player;
    let best: { s: SubbossSlot; d: number } | null = null;
    for (const s of this.subbosses) {
      if (!s.monster?.alive) continue;
      const d = Math.hypot(s.pos.x - p.x, s.pos.y - p.y);
      if (d < H.range && (!best || d < best.d)) best = { s, d };
    }
    if (!best) return null;
    if (!this.noticed.has(best.s)) {
      this.noticed.add(best.s);
      sfx.bossRoar();
      this.toast('어디선가 강한 기운이 느껴진다…', '#ff7050');
    }
    if (best.d < H.showFrom) return null;
    const sx = isoX(best.s.pos.x, best.s.pos.y) - isoX(p.x, p.y);
    const sy = isoY(best.s.pos.x, best.s.pos.y) - isoY(p.x, p.y);
    const len = Math.hypot(sx, sy) || 1;
    return { dx: sx / len, dy: sy / len, k: 1 - (best.d - H.showFrom) / (H.range - H.showFrom) };
  }

  markers(): MapMarker[] {
    const out: MapMarker[] = [];
    for (const it of this.interactables) {
      if (it.kind === 'chest' || it.kind === 'statue') continue; // 숨은 상자는 미니맵에 안 보임 (찾는 재미)
      const kind = it.kind === 'altar' ? (this.altarReady() ? 'altarActive' : 'altar') : it.kind === 'exit' ? 'exit' : it.kind === 'waypoint' ? 'waypoint' : it.kind === 'gate' ? 'gate' : it.kind === 'portal' ? 'portal' : 'npc';
      out.push({ x: it.x, y: it.y, kind });
    }
    // 살아있는 준보스는 미니맵에 안 보인다 (찾는 재미, 유저 결정). 잡은 자리만 표시
    if (this.area.kind === 'field' && this.area.rift) {
      // 균열: 남은 무리가 몇 안 되면 미니맵에 자리를 보여준다 (넓은 맵에서 마지막 몇 무리 찾느라 헤매지 않게)
      const left = this.spawner?.remaining((i) => this.monsters.find((m) => m.alive && m.pointIndex === i) ?? null) ?? [];
      if (left.length <= RIFT.showPacksAt) for (const q of left) out.push({ x: q.x, y: q.y, kind: 'pack' });
      for (const s of this.subbosses) if (s.monster?.alive) out.push({ x: s.monster.x, y: s.monster.y, kind: 'boss' });
    } else for (const s of this.subbosses) if (!s.monster?.alive) out.push({ x: s.pos.x, y: s.pos.y, kind: 'subbossDead' });
    if (this.boss?.alive) out.push({ x: this.boss.x, y: this.boss.y, kind: 'boss' });
    out.push({ x: this.player.x, y: this.player.y, kind: 'player' });
    return out;
  }

  private altarReady(): boolean {
    return this.inAct && altarAwake(this.character, this.area.act);
  }

  /** 화면 위 큰 체력바에 보여줄 준보스·보스 */
  engagedBoss(): Monster | null {
    let best: Monster | null = null;
    let bd = 15;
    for (const m of this.monsters) {
      if (!m.alive || (!m.isBossLike && !m.elite?.leader)) continue;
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
    this.character.tested = true;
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
    this.character.tested = true;
    for (let i = 0; i < count; i++) if (addToInventory(this.character, { ...generateItem(wearLevel(lv, lv), grade, this.rng), test: true })) given++;
    this.toast(`${GRADES[grade].name} 아이템 ${given}개 받음`, GRADES[grade].color);
    this.game.events.emit('changed');
    void Game.persist();
  }

  debugFill(): void {
    const c = this.character;
    c.tested = true;
    c.belt.hp = c.belt.mp = this.stats.potionMax;
    c.belt.town = Math.max(c.belt.town, 5);
    c.stones += 20;
    c.protectScrolls += 3;
    c.goldStones = (c.goldStones ?? 0) + 3;
    c.gold += 20000;
    this.player.hp = this.player.maxHp;
    this.player.mana = this.player.maxMana;
    void Game.persist();
  }

  /** 테스트: 현재 난이도의 모든 액트 보스 처치 + 웨이포인트 + 정수 5종 */
  debugClearActs(): void {
    const c = this.character;
    c.tested = true;
    for (let a = 1; a <= ACT_COUNT; a++) {
      const p = actProgress(c, a);
      p.bossKilled = true;
      p.bossKills = Math.max(1, p.bossKills);
    }
    for (const w of WAYPOINTS) if (!c.waypoints.includes(wpKey(c, w.id))) c.waypoints.push(wpKey(c, w.id));
    addRiftKeys(c, RIFT_KEY.maxKeys);
    if (c.difficulty === 'normal') c.hardUnlocked = true;
    this.updateAltarLabel();
    this.toast('모든 액트 보스 처치 + 웨이포인트 + 균열 열쇠 (테스트)', '#ffd890');
    void Game.persist();
  }

  /** 테스트: 준보스 처치 완료 상태로 */
  debugUnlockAltar(): void {
    if (this.area.kind !== 'field' || !this.inAct) {
      this.toast('필드에서 눌러 주세요', '#a09080');
      return;
    }
    this.character.tested = true;
    for (const s of this.area.subbosses) killGuard(this.character, this.area.act, s.id);
    this.updateAltarLabel();
    this.toast('보스 제단 활성화 (테스트)', '#ff8060');
  }

  // ───────────── 매 프레임 ─────────────

  update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    // 진짜 흐른 시간 (화면이 꺼져 있던 건 1초까지만)
    this.realDt = Math.min(1, (performance.now() - this.realAt) / 1000);
    this.realAt = performance.now();
    const input = this.input2;
    const { sx: psx, sy: psy } = this.player.screenPos();
    if (this.isTown || this.inAct) tickActTime(this.character, this.area.act, Math.min(delta, 1000) / 1000);
    if (this.paused) {
      input.attackPressed = false;
      input.skillPressed.fill(false);
      input.skillReleased.fill(false);
      this.renderLights(0, psx, psy);
      return;
    }
    this.elapsed += dt;
    // 첫 걸음 안내: 해낸 할 일이 있으면 보상 (1초마다)
    this.guideT -= dt;
    if (this.visit) {
      // 군주가 온 동안은 꼼짝 못 한다 (안내창도 나중에)
      input.moveStrength = 0;
      input.attackHeld = input.attackPressed = false;
      input.skillHeld.fill(false);
      input.skillPressed.fill(false);
    } else if (this.guideT <= 0) {
      this.guideT = GUIDE_CHECK_SEC;
      this.tickGuide();
    }
    this.noManaT -= dt;
    this.curseT -= dt;
    let simDt = dt;
    if (this.hitstopT > 0) {
      this.hitstopT -= dt;
      simDt = 0;
    }

    this.tickBuffsAndRegen(simDt);
    this.tickCooldowns(simDt);
    this.refreshStats();

    music.setBoss(!!this.boss?.alive || !!this.visit?.loud);
    this.flow.update(this.player);
    this.player.update(simDt, input, this.playerWorld);
    this.tickFootsteps(simDt);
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
    if (simDt > 0) this.bossSkills.update(simDt, this.monsters.some((m) => m.alive && m.data.id === 'riftLord'));

    this.visit?.update(dt, this.elapsed);
    this.scar?.update(this.elapsed, (x, y, r, k) => this.lighting.addLight(x, y, r, k));
    this.gateCall?.update(this.elapsed, (x, y, r, k) => this.lighting.addLight(x, y, r, k));
    this.attacks.update(simDt, this.monsters, this.map, (m, spec, from) => this.applySkillHit(m, spec, from), this.lighting);
    this.updateMinions(simDt);
    this.updateAwakening(simDt);
    this.tickAura(simDt);
    if (this.chillT > 0) this.chillT -= simDt;
    if (this.holdT > 0) this.holdT -= simDt;
    this.tickLeech(simDt);
    this.hazards.update(simDt, this.map, { x: this.player.x, y: this.player.y, radius: this.player.radius, alive: this.player.alive, invulnerable: this.player.isAirborne }, (dmg, el, src, pool) => this.onHazardHit(dmg, el, src, pool), this.lighting);
    this.groundItems.update(dt, this.player.x, this.player.y, this.player.alive, this.lighting, this.pickupHandlers, this.elapsed, this.monsters.filter((m) => m.alive));
    this.tickPet(dt);
    this.effects.update(dt);
    this.updateSkillLooks(dt);
    this.fadeGates(dt);
    if (Math.random() < dt * 10) {
      const pp = this.hazards.randomPoolPoint();
      if (pp) this.effects.elementBurst(isoX(pp.x, pp.y), isoY(pp.x, pp.y), pp.element === 'physical' ? 'poison' : pp.element, 1);
    }
    this.updateFog(dt);
    this.updateCamera(dt);
    this.drawAim();
    this.checkProximity();
    if (!this.isTown) this.updateFieldEvents(simDt);
    this.updateTownNpcs();
    if (this.isTown) this.fadeTopLabels();
    this.updateTownArt();

    // 늑대 울음 (1액트 분위기)
    if (!this.isTown) {
      this.howlT -= dt;
      if (this.howlT <= 0) {
        this.howlT = randRange(this.rng, 35, 70);
        if (this.area.theme === 'forest') sfx.howl();
        else sfx.ambient(this.area.theme);
      }
    }
    const { sx, sy } = this.player.screenPos();
    this.renderLights(dt, sx, sy);
  }

  private renderLights(dt: number, sx: number, sy: number): void {
    if (this.player.isChanneling) this.lighting.addLight(sx, sy - 20, LIGHTING.effectGlowRadius, 0.5);
    for (const l of this.lightProps) this.lighting.addLight(l.sx, l.sy, l.r * (0.95 + Math.sin(this.elapsed * 9 + l.sx) * 0.05), 1);
    for (const it of this.interactables) {
      if (it.kind === 'statue') this.lighting.addLight(isoX(it.x, it.y), isoY(it.x, it.y) - 80, 150, 1);
      if (it.kind === 'riftAltar') this.lighting.addLight(isoX(it.x, it.y), isoY(it.x, it.y) - 70, 165 + Math.sin(this.elapsed * 2.4) * 8, 1);
      if (it.kind === 'portal' || it.kind === 'waypoint') this.lighting.addLight(isoX(it.x, it.y), isoY(it.x, it.y) - 20, 150, 0.8);
      // 열린 지옥문: 붉은 빛이 일렁임 (닫힌 문은 어렴풋이)
      if (it.kind === 'exit') {
        const open = it.sprite.texture.key.endsWith('open');
        this.lighting.addLight(isoX(it.x, it.y), isoY(it.x, it.y) - 174 * ACT_GATE_SCALE, open ? 180 + Math.sin(this.elapsed * 3) * 10 : 125, open ? 1 : 0.55);
      }
      if (it.kind === 'altar' && this.altarReady()) this.lighting.addLight(isoX(it.x, it.y), isoY(it.x, it.y) - 30, 200, 0.8);
    }
    const cam = this.cameras.main;
    const cx = cam.scrollX + cam.width / 2;
    const cy = cam.scrollY + cam.height / 2;
    for (const gp of this.glowPools) {
      if (Math.abs(gp.sx - cx) < cam.width * 0.6 && Math.abs(gp.sy - cy) < cam.height * 0.6) this.lighting.addLight(gp.sx, gp.sy, 90, 0.55);
    }
    // 사람꼴 보스는 어둠 속에서도 몸짓이 보이게 은은한 빛 (공격을 보고 피해야 함)
    for (const m of this.monsters) {
      if (!m.alive || !m.animated || m.gone || m.noShadow) continue;
      const q = m.screenPos();
      const L = m.sheetData?.light;
      this.lighting.addLight(q.sx, q.sy - m.bodyHeight() * (L?.up ?? 0.45), L?.r ?? 170, 0.65);
    }
    if (this.curseT > 0) this.lighting.addLight(sx, sy - 30, 60, 0.3);
    // 어려움 마을은 조금 더 어둡고 보랏빛이 돈다. 군주가 칼을 꽂는 순간(1 넘게)은 불이 훅 꺼진다
    const hard = this.isTown ? this.visit?.dark ?? this.townDark : 0;
    const town = TOWN.darkness + (HARD_TOWN.darkness - TOWN.darkness) * Math.min(1, hard);
    const dark = this.isTown ? town : this.look.darkness;
    const dim = Math.max(this.dimK, Math.min(1, (hard - 1) * 2));
    this.lighting.render(dt, sx, sy - 30, dark + (LIGHTING.hunt.darkness - dark) * dim, 1 - (1 - LIGHTING.hunt.torch) * dim, hard > 0 ? HARD_TOWN.color : 0);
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
    this.fxBudget = FEEL.hitFx.perFrame;
    for (const m of this.monsters) if (!m.asleep) m.update(simDt, this.monsterWorld);
    this.tickMobTraits(simDt);
    for (const m of this.monsters) {
      if (!m.alive || !m.data.hatch || m.age < m.data.hatch.after) continue;
      const into = m.hatchInto ?? 'ghoul';
      const parent = m.summoner;
      const n = m.data.hatch.count;
      const hx = m.x;
      const hy = m.y;
      const lvl = m.level;
      const { sx, sy } = m.screenPos();
      if (m.data.prop) this.effects.dustBurst(sx, sy - 20, 10);
      else this.effects.hitBurst(sx, sy - 10, 'goo', 10);
      this.bossSkills.hatched(m);
      m.release();
      for (let k = 0; k < n; k++) {
        const s = this.getMonster();
        // 벽 옆에서 나오면 벽 속에 생길 수 있어서: 땅이 아니면 나온 자리 그대로
        const q = { x: hx + randRange(this.rng, -0.6, 0.6), y: hy + randRange(this.rng, -0.6, 0.6) };
        const at = isWalkable(this.map, q.x, q.y) ? q : { x: hx, y: hy };
        s.spawn(MONSTERS[into], at.x, at.y, -1, lvl, this.diffMods());
        s.summoner = parent;
        s.alert();
      }
    }
    if (simDt > 0) this.separateBodies();

    // 균열 시간 (매 프레임. 아래 0.5초마다 도는 곳에 두면 느리게 감)
    if (this.riftSec !== null && this.player.alive) this.riftSec += Math.max(dt, this.realDt);
    this.spawnCheckT -= dt;
    if (this.spawnCheckT <= 0 && this.spawner) {
      this.spawnCheckT = 0.5;
      const packs = new PackCount(this.spawner.pointCount);
      const near = new Array(this.spawner.pointCount).fill(false);
      const nr2 = SPAWN.activateRange ** 2;
      for (const m of this.monsters) {
        if (!m.alive || m.pointIndex < 0) continue;
        packs.add(m.pointIndex, m.data.id);
        if ((m.x - this.player.x) ** 2 + (m.y - this.player.y) ** 2 < nr2) near[m.pointIndex] = true;
      }
      const res = this.spawner.update(this.elapsed, this.player, (i) => packs.n[i], (i) => near[i], (i) => packs.kept(i));
      // 멀어진 무리는 치운다 (다시 가까이 오면 남은 수만큼 다시 생김)
      if (res.despawn.length) {
        const gone = new Set(res.despawn);
        for (const m of this.monsters) if (m.alive && gone.has(m.pointIndex)) m.release();
      }
      for (const req of res.spawn) {
        this.spawnPack(req.pointIndex, req.monsterId, req.positions, req.mix);
        if (req.escort) this.spawnPack(req.pointIndex, req.escort.monsterId, req.escort.positions);
      }
      if (this.area.kind === 'field' && this.area.rift) {
        this.updateRift();
        // 하던 균열을 가끔 저장 (앱이 갑자기 꺼져도 이어지게)
        if (this.elapsed - this.riftSaveT > RIFT.saveEvery) {
          this.riftSaveT = this.elapsed;
          void Game.persist();
        }
      }
      // 준보스 리젠 (필드는 없음: subbossRespawn이 사실상 무한)
      for (const s of this.subbosses) {
        if (s.monster || s.respawnAt === null || this.elapsed < s.respawnAt) continue;
        if (Math.hypot(s.pos.x - this.player.x, s.pos.y - this.player.y) < SPAWN.minDistanceFromPlayer) continue;
        this.spawnSubboss(s);
      }
    }
  }

  /** 잡화상 머리 위 의뢰 표시: ! = 의뢰 있음, 반짝이는 ! = 보상 받을 수 있음 */
  private questMark: Phaser.GameObjects.Text | null = null;

  private addQuestMark(label: Phaser.GameObjects.Text): void {
    this.questMark = this.add.text(label.x, label.y - 22, '!', { fontFamily: 'serif', fontSize: '30px', fontStyle: 'bold', color: '#e0b050', stroke: '#000', strokeThickness: 5 }).setOrigin(0.5, 1).setDepth(LAYER.label);
    this.refreshQuestMark();
  }

  /** 의뢰 상태가 바뀌면 (보상 받은 뒤 등) 다시 부른다 */
  refreshQuestMark(): void {
    const m = this.questMark;
    if (!m) return;
    const st = questState(this.character, this.area.act);
    m.setVisible(st === 'active' || st === 'ready');
    m.setColor(st === 'ready' ? '#ffd070' : '#a08050');
    this.tweens.killTweensOf(m);
    m.setScale(1);
    if (st === 'ready') this.tweens.add({ targets: m, scale: 1.25, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  /** 균열: 무리를 다 잡으면 이번 균열의 보스가 나타난다 */
  private updateRift(): void {
    if (!this.spawner || this.riftBossCalled || this.riftBossDone) return;
    const left = this.spawner.remaining().length;
    const total = this.spawner.pointCount;
    if (left !== this.riftLeft) {
      const was = this.riftLeft;
      this.riftLeft = left;
      if (was >= 0 && left > 0 && RIFT.notifyLeft.some((k) => (k < 1 ? left === Math.ceil(total * k) : left === k))) this.toast(`균열: 남은 무리 ${left}`, '#d080ff');
    }
    // 마지막 몇 무리: 근처의 몹이 먼저 찾아온다 (어디 있는지 몰라 헤매거나, 한 마리가 남아 보스가 안 나오지 않게)
    if (left <= RIFT.huntAt.packs) {
      for (const m of this.monsters) {
        if (!m.alive || m.pointIndex < 0) continue;
        m.fixPlace(this.map);
        if (!m.asleep && Math.hypot(m.x - this.player.x, m.y - this.player.y) < RIFT.huntAt.range) m.alert();
      }
    }
    if (left > 0) return;
    // 무리에서 나온 몹이 아직 살아 있으면 기다린다 (소환된 몹은 제외)
    if (this.monsters.some((m) => m.alive && m.pointIndex >= 0)) return;
    const slots = this.subbosses.filter((_, i) => this.riftBosses[i].hp > 0);
    if (!slots.length || !this.player.alive) return; // 쓰러져 있으면 일어난 뒤에
    this.riftBossCalled = true;
    if (this.lordFloor) return this.callLord(slots[0]);
    // 플레이어에게서 몇 칸, 걸을 수 있는 곳. 아래쪽은 단추와 물약이 가리니 화면 오른쪽 위부터 (둘이면 왼쪽 위에도)
    const p = this.player;
    for (const [k, slot] of slots.entries()) for (let t = 0; t < 24; t++) {
      const side = k % 2 ? -1 : 1;
      const turn = (t % 2 ? 1 : -1) * Math.ceil(t / 2) * (Math.PI / 12);
      const a = -Math.PI * 0.75 + side * (Math.PI * 0.38 + turn);
      const q = { x: p.x + Math.cos(a) * RIFT.bossDist, y: p.y + Math.sin(a) * RIFT.bossDist };
      if (isWalkable(this.map, q.x, q.y)) {
        slot.pos = q;
        break;
      }
    }
    this.toast('균열이 고요해졌다… 쓰러진 몹들의 빛이 모여든다', '#e0a0ff');
    slots.forEach((slot, k) => {
      const b = this.riftBosses[this.subbosses.indexOf(slot)];
      // 둘이 나오는 주에는 쓰러진 몹을 나눠 갖는다
      this.bossSkills.riseUp(slot.pos.x, slot.pos.y, this.riftDead.filter((_, i) => i % slots.length === k), () => {
        if (!this.player.alive || this.transitioning) {
          this.riftBossCalled = false;
          return null;
        }
        this.spawnSubboss(slot, b.hp, false); // 호위는 포효할 때
        if (!k) this.game.events.emit('big-title', RIFT_BOSS.title, slots.map((s) => MONSTERS[s.id].name).join(' · '));
        return slot.monster;
      }, () => {
        slot.monster?.alert();
        if (b.hp >= 1) this.callEscort(slot);
        if (b.steal && RIFT_BOSS.steal[b.steal]) this.toast(`균열의 군주가 힘을 나눠 주었다: ${RIFT_BOSS.steal[b.steal]}`, '#ff9070');
      });
    });
  }

  /** 균열의 군주 난입 (유저 결정): 보스를 다 잡은 뒤 가끔 공간을 가르고 걸어 나온다 */
  private callIntruder(waited = 0): void {
    if (!this.intruder || this.intruderMob || !this.player.alive || this.transitioning || this.area.kind !== 'field') return;
    if (this.paused) {
      this.time.delayedCall(800, () => this.callIntruder(waited));
      return;
    }
    // 져도 손해가 없게: 좋은 것을 다 주운 뒤에
    const loot = this.groundItems.snapshot().some((g) => g.drop.kind === 'goldStone' || g.drop.kind === 'protect' || (g.drop.kind === 'item' && (g.drop.item.grade === 'unique' || g.drop.item.grade === 'set')));
    if (loot && waited < RIFT_INTRUDER.lootWait) {
      this.time.delayedCall(1000, () => this.callIntruder(waited + 1));
      return;
    }
    const pos = this.tearSpot();
    this.toast('공간이 갈라진다…!', '#e0a0ff');
    this.bossSkills.tearSky(pos.x, pos.y, () => {
      const m = this.getMonster();
      m.spawn(riftBossData({ id: RIFT_INTRUDER.id, hp: 1 }, undefined, this.character.difficulty === 'hard'), pos.x, pos.y, -1, this.levelRange().max + 1, this.diffMods(true));
      m.tag = RIFT_INTRUDER.id;
      m.alert();
      this.intruderMob = m;
      this.game.events.emit('big-title', '공간을 가르고 나타났다', '균열의 군주');
      return m;
    });
  }

  /** 공간이 갈라질 자리: 플레이어 바로 앞, 되도록 화면 위쪽 */
  private tearSpot(): Vec2 {
    const p = this.player;
    for (let t = 0; t < 24; t++) {
      const a = -Math.PI * 0.75 + (t % 2 ? 1 : -1) * (t / 24) * Math.PI;
      const q = { x: p.x + Math.cos(a) * 2.6, y: p.y + Math.sin(a) * 2.6 };
      if (isWalkable(this.map, q.x, q.y)) return q;
    }
    return { x: p.x, y: p.y };
  }

  /** 군주 층의 보스 (유저 결정): 난입할 때처럼 공간을 가르고 걸어 나온다 */
  private callLord(slot: SubbossSlot): void {
    this.toast('균열이 고요해졌다… 공간이 갈라진다!', '#e0a0ff');
    this.time.delayedCall(RIFT.bossDelay * 1000, () => {
      if (!this.player.alive || this.transitioning) {
        this.riftBossCalled = false;
        return;
      }
      slot.pos = this.tearSpot();
      this.bossSkills.tearSky(slot.pos.x, slot.pos.y, () => {
        this.spawnSubboss(slot, this.riftBosses[this.subbosses.indexOf(slot)].hp);
        slot.monster!.alert();
        this.game.events.emit('big-title', `${this.riftFloor}층의 주인`, MONSTERS[slot.id].name);
        return slot.monster!;
      });
    });
  }

  /** 사람꼴 보스 기술이 쓰는 것들 (scenes/bossSkills.ts) */
  private makeBossSkills(): BossSkills {
    const self = this;
    return new BossSkills({
      scene: this,
      grid: this.map,
      rng: this.rng,
      effects: this.effects,
      hazards: this.hazards,
      get player() {
        return self.player;
      },
      spawn: (data, x, y, by) => {
        const e = this.getMonster();
        e.spawn(data, x, y, -1, by.level, this.diffMods(data.prop === 'shade'));
        e.summoner = by;
        return e;
      },
      inside: (x, y, r) => this.playerInside(x, y, r),
      hurt: (m, mul, el) => this.damagePlayer(this.patternDamage(m, mul) * (1 - m.curse.weakPct / 100), el, m.level),
      drain: (m, mul, el) => this.drip(((m.damageMin + m.damageMax) / 2) * mul * (1 - m.curse.weakPct / 100), el, m.level),
      chill: (pct, sec) => this.chillPlayer(pct, sec),
      hold: (sec) => {
        this.holdT = sec;
      },
      hush: (sec) => {
        for (const e of this.monsters) if (e.alive && Math.hypot(e.x - this.player.x, e.y - this.player.y) < 18) e.hush(sec);
      },
      busy: (m) => this.hazards.pending || this.monsters.some((e) => e.alive && !!e.data.prop && e.summoner === m),
      strike: (m, amount) => this.dealDamage(m, Math.round(amount), true, 'heavy', normalize(m.x - this.player.x, m.y - this.player.y), 0, 'poison', true),
      toast: (text, color) => this.toast(text, color),
      light: (sx, sy, r, life) => this.skillFx.light(sx, sy, r, life),
      dim: (k) => {
        this.dimK = k;
      },
      shake: (big) => {
        const s = big ? FEEL.shake.heavy : FEEL.shake.mySkill;
        this.cameras.main.shake(s.duration, s.intensity);
      },
    });
  }

  private onHazardHit(dmg: number, el: Element, src?: unknown, pool = false): void {
    // 웅덩이는 매 프레임 조금씩 (피해가 1을 넘어도 한 대 맞은 걸로 치지 않음: 프레임마다 피·소리·진동이 나와 더 버벅였음)
    if (!pool) {
      this.damagePlayer(dmg, el, this.character.level);
      // 응징의 오라: 원거리 공격도 조금 약하게 되돌림 (유저: 원거리 몹이 많으면 사냥이 안 됨)
      if (src instanceof Monster) this.reflectThorns(src, true);
      return;
    }
    this.drip(dmg, el, 1);
  }

  /** 프레임마다 조금씩 닳는 피해: 숫자는 모아서 표시 */
  private drip(dmg: number, el: Element, level: number): void {
    this.dotAcc += dmg;
    this.damagePlayer(dmg, el, level, false);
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
    for (const wp of this.interactables) {
      if (wp.kind !== 'waypoint' || Math.hypot(wp.x - this.player.x, wp.y - this.player.y) >= 3) continue;
      this.activateWaypoint(this.fieldWpKey(wp.id), true);
    }
  }

  private footT = 0;
  /** 발소리: 걷는 동안 일정 간격으로 (이동속도가 빠르면 촘촘히) */
  private tickFootsteps(dt: number): void {
    if (!this.player.alive || !this.player.isWalking) {
      this.footT = 0;
      return;
    }
    this.footT -= dt * Math.max(0.5, this.stats.moveSpeed / PLAYER_BASE.moveSpeed);
    if (this.footT > 0) return;
    this.footT = FOOTSTEP_INTERVAL;
    sfx.footstep(FOOTSTEP_BY_THEME[this.isTown ? 'town' : this.area.theme] ?? 'footStone');
  }

  private tickBuffsAndRegen(dt: number): void {
    for (const [id, b] of this.buffs) {
      b.t -= dt;
      if (id === 'awBerserker') this.tickRage(b.t, dt);
      if (b.t > 0) continue;
      this.buffs.delete(id);
      if (id === 'awBerserker') this.endRage();
    }
    const p = this.player;
    if (!p.alive) return;
    const mul = this.isTown ? TOWN.regenMul : 1;
    this.heal(this.stats.hpRegen * mul * dt);
    p.mana = Math.min(p.maxMana, p.mana + this.stats.manaRegen * mul * dt);
    for (const k of ['hp', 'mp'] as PotionKind[]) if (this.potionCooldown[k] > 0) this.potionCooldown[k] = Math.max(0, this.potionCooldown[k] - dt);
    if (Settings.autoPotion && !this.isTown) this.autoPotion();
    for (const [kind, e] of this.potionEffects) {
      // 마시던 체력 물약은 버려지지 않고 광기가 끝난 뒤에 이어진다
      if (kind === 'hp' && this.raging) continue;
      const step = Math.min(dt, e.t);
      e.t -= dt;
      if (kind === 'hp') this.heal(e.perSec * step);
      else p.mana = Math.min(p.maxMana, p.mana + e.perSec * step);
      if (e.t <= 0) this.potionEffects.delete(kind);
    }
  }

  private drawAim(): void {
    for (const m of this.aimMarks) this.aimLayer.release(m);
    this.aimMarks.length = 0;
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
        for (const q of quakeSpots(p, dir, v.p)) this.aimMark(q.x, q.y, q.r, color);
      } else {
        const d = v.p.range * aim.amount;
        this.aimMark(p.x + dir.x * d, p.y + dir.y * d, Math.max(0.6, v.p.radius), color);
      }
    }
  }

  private aimMark(x: number, y: number, r: number, color: number): void {
    this.aimMarks.push(GroundLayer.disc(this.aimLayer.take('fx_aim'), x, y, r, WARN.pad, this.time.now / 2600).setTint(color));
  }

  private separateBodies(): void {
    const ms = this.monsters;
    const p = this.player;
    const passThrough = p.isChanneling || p.isAirborne;
    for (let i = 0; i < ms.length; i++) {
      const a = ms[i];
      if (!a.alive || a.asleep || a.gone || a.passes) continue;
      for (let j = i + 1; j < ms.length; j++) {
        const b = ms[j];
        if (b.alive && !b.asleep) a.separate(b, this.map);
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
          const ma = push * (heavy ? 0.1 : 0.8);
          const mp = push * (heavy ? 0.9 : 0.2);
          shove(this.map, a, (dx / d) * ma, (dy / d) * ma);
          shove(this.map, p, (-dx / d) * mp, (-dy / d) * mp);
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

  /** 명예의 단상 앞에 서면 화면을 조금 올려 1등 머리까지 보이게 */
  private podiumLift(): number {
    if (this.area.kind !== 'town') return 0;
    const o = this.townOrigin();
    const d = Math.hypot(this.player.x - o.x - PODIUM[0].x, this.player.y - o.y - PODIUM[0].y);
    return PODIUM_VIEW.lift * Phaser.Math.Clamp((PODIUM_VIEW.far - d) / (PODIUM_VIEW.far - PODIUM_VIEW.near), 0, 1);
  }

  private updateCamera(dt: number): void {
    const cam = this.cameras.main;
    const { sx, sy } = this.visit?.focus() ?? this.player.screenPos();
    const tx = sx - cam.width / 2;
    const ty = sy - 40 - this.podiumLift() - cam.height / 2;
    const k = 1 - Math.pow(1 - CAMERA.followLerp, dt * 60);
    // 화면 툭 (FEEL.nudge): 따라가는 자리는 그대로 두고 밀린 만큼만 얹음
    const n = this.nudge;
    const s = this.shock;
    const baseX = cam.scrollX - n.nowX - s.nowX;
    const baseY = cam.scrollY - n.nowY - s.nowY;
    n.t += dt;
    const N = FEEL.nudge;
    const q = n.t < N.out ? n.t / N.out : Math.max(0, 1 - (n.t - N.out) / N.back) ** 2;
    n.nowX = n.x * q;
    n.nowY = n.y * q;
    // 화면 출렁 (FEEL.thump): 잦아드는 물결. 가로는 조금 빠르게 흔들려 한 줄로만 튀지 않게
    s.t += dt;
    const fade = Math.max(0, 1 - s.t / s.time) ** 2;
    const wave = Math.PI * 2 * FEEL.thump.hz * s.t;
    s.nowX = s.x * fade * Math.sin(wave * 1.2);
    s.nowY = s.y * fade * Math.sin(wave);
    cam.scrollX = baseX + (tx - baseX) * k + n.nowX + s.nowX;
    cam.scrollY = baseY + (ty - cam.followOffset.y - baseY) * k + n.nowY + s.nowY; // followOffset: 큰 보스가 등장할 때 잠깐 위로
    const vw = cam.width / cam.zoom;
    const vh = cam.height / cam.zoom;
    const view = new Phaser.Geom.Rectangle(cam.scrollX + (cam.width - vw) / 2, cam.scrollY + (cam.height - vh) / 2, vw, vh);
    this.ground.cull(view);
    this.props.cull(view);
    this.props.update(dt);
    this.props.fadeOccluders(sx, sy - 30);
  }
}
