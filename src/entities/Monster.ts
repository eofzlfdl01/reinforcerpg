// 몬스터: 상태(배회/추격/공격/귀환/공포/패턴/사망)와 그림.
// 유형별 행동: 근접·고속·탱커(붙어서 때림), 원거리·마법(거리 유지하며 투사체),
// 소환사(졸개 소환), 뮤턴트(죽으면 폭발), 준보스·보스(예고 후 패턴).
// [ONLINE] 파티 플레이에서는 몹 상태를 서버가 관리하고, 클라이언트는 받은 위치를 그리기만 한다.

import Phaser from 'phaser';
import { BLENDER_PREFIX } from '../data/art';
import { BOSS_FRAME, BOSS_SHEETS, BRACE, bossAnim, bossSheetKey, type BossAnim, type BossSheet } from '../data/bossArt';
import type { BossNormal } from '../data/bossSkills';
import { MOB_ANIM, MOB_SHEETS, mobSheetKey, type MobSheet } from '../data/mobArt';
import { FEEL } from '../data/feel';
import { BOSS_ENGAGE_SEC, BOSS_MOVE, type BossMovement, MONSTER_SCALING, monsterDefense, RANGED_RETREAT, BOSS_PATTERNS, type BossPatternId, type Element, type MonsterData, type MonsterId } from '../data/monsters';
import type { EliteAffix } from '../data/elites';
import { isWalkable, moveWithCollision, shove, type Grid } from '../core/collision';
import { fleeDir } from '../core/fieldEvents';
import { THIEF } from '../data/fieldEvents';
import { MOB_RETURN } from '../data/spawn';
import { newTraits, resetTraits } from '../core/elements';
import { TRAITS } from '../data/elements';
import type { FlowField } from '../core/flowfield';
import { randRange, type Rng } from '../core/rng';
import type { Targetable } from '../core/targeting';
import { dist, normalize, type Vec2 } from '../core/vec';
import { depthOf, isoX, isoY, worldDirToScreen } from '../render/iso';
import { LAYER } from '../render/layers';
import { TEX } from '../render/textures';

type MonsterState = 'idle' | 'chase' | 'windup' | 'recover' | 'return' | 'flee' | 'pattern' | 'dead';

export interface PatternMotion {
  fx: number;
  fy: number;
  tx: number;
  ty: number;
  delay: number;
  dur: number;
  t: number;
  /** 뛰어오르는 동작 (도약) */
  arc: boolean;
}

/** 난이도·정예로 바뀌는 수치 */
export interface SpawnMods {
  hpMul?: number;
  damageMul?: number;
  speedMul?: number;
  expMul?: number;
  scaleMul?: number;
  knockbackResist?: number;
  element?: Element;
  /** 정예 */
  elite?: { leader: boolean; affixes: EliteAffix[]; name: string };
}

export interface MonsterWorld {
  /** 균열: 집으로 돌아가지 않고 끝까지 쫓는다 (한 마리가 엉뚱한 곳에 남아 보스가 안 나오는 일 방지) */
  noLeash?: boolean;
  grid: Grid;
  flow: FlowField;
  rng: Rng;
  player: Vec2 & { radius: number; alive: boolean };
  /** 근접 공격이 닿았을 때 */
  onMonsterAttack(m: Monster): void;
  /** 원거리·마법 공격 발사 */
  onRangedAttack(m: Monster): void;
  /** 사람꼴 보스의 일반 공격: 준비가 끝난 순간 (모양대로 맞았는지는 장면이 판정) */
  onBossNormal(m: Monster, n: BossNormal, dir: Vec2): void;
  /** 소환 */
  onSummon(m: Monster): void;
  /** 준보스·보스 패턴 시작. 걸리는 시간과 (있다면) 이동을 돌려준다 */
  onPattern(m: Monster, id: BossPatternId): { duration: number; motion?: PatternMotion };
  /** 격노 (체력 50% 아래, 준보스·보스 한 번) */
  /** 무너지는 몸의 덩어리가 땅에 떨어짐 */
  onCrash(m: Monster): void;
  onEnrage(m: Monster): void;
  /** 치유사가 동료를 치료 */
  onHeal(m: Monster): void;
  alertPack(m: Monster): void;
  /** 체력 단계가 바뀜 (알림) */
  onStage(m: Monster, shout?: string): void;
  /** 지나간 자리에 불 (지옥견) */
  onTrail(m: Monster): void;
  /** 틈새로 사라졌다 나타남 (틈새 사냥개): 떠난 자리 */
  onRiftStep(m: Monster, from: Vec2): void;
}

export class Monster implements Targetable {
  data!: MonsterData;
  x = 0;
  y = 0;
  radius = 0.3;
  alive = false;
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
  /** 소환한 몬스터 (소환사·보스) */
  summoner: Monster | null = null;
  /** 준보스·보스 식별용 */
  tag = '';
  /** 잠자기 (멀리 있어서 업데이트 생략) */
  asleep = false;
  /** 집으로 돌아가기 시작한 뒤 지난 시간 (초) */
  private returnT = 0;
  speedMul = 1;
  /** 냉기 감속 (0~1) */
  private slowPct = 0;
  private slowT = 0;
  /** 속성 특성: 화상·얼음·감전 (core/elements.ts) */
  readonly traits = newTraits();
  element: Element = 'physical';
  knockbackResist = 0;
  elite: SpawnMods['elite'] | null = null;
  private scaleMul = 1;
  private nameLabel: Phaser.GameObjects.Text;

  private state: MonsterState = 'idle';
  private stateT = 0;
  private wander: Vec2 | null = null;
  private attackCd = 0;
  /** 원거리 몹: 남은 물러나기 시간 / 다시 물러나기까지 */
  private retreatLeft = 0;
  private retreatCd = 0;
  private summonT = 0;
  private healT = 0;
  private hiddenT = 0;
  /** 움직이는 보스가 땅속으로 들어갔다 나오는 중 (sink 를 여기서 움직임) */
  private digging = false;
  /** 준보스·보스: 마지막으로 맞은 뒤 남은 시간 (0보다 크면 집으로 안 돌아감) */
  private engagedT = 0;
  private patternMul = 1;
  enraged = false;
  /** 지금 움직임 방식·패턴 (체력 단계로 바뀜) */
  private moveMode: BossMovement = 'chase';
  private curPatterns: { id: BossPatternId; weight: number }[] = [];
  private stageIdx = 0;
  private blinkCd = 0;
  private burrowCd = 0;
  private orbitSign = 1;
  private comboLeft = 0;
  private trailT = 0;
  /** 생긴 뒤 지난 시간 (알 부화) */
  age = 0;
  /** 알: 부화하면 나올 몹 */
  hatchInto: MonsterId | null = null;
  /** 물건 몹의 그림 (dress) */
  private art: { scale: number; tall: number; grow: number; flip: boolean } | null = null;
  private patternT = 0;
  private motion: PatternMotion | null = null;
  private kbx = 0;
  private kby = 0;
  private flashT = 0;
  private flashCd = 0;
  /** 맞고 움찔 (그림만): 남은 시간, 다시 움찔하기까지, 화면에서 밀리는 쪽, 세기 */
  private flinchT = 0;
  private flinchCd = 0;
  private flinchX = 0;
  private flinchY = 0;
  private flinchP = 0;
  /** 젖혀지는 각도 (보스는 키에 맞춰 작게) */
  private flinchLean = 0;
  private stunT = 0;
  private anchorT = 0;
  private animT = Math.random() * 10;
  private corpseT = 0;
  /** 강령술사 소환수를 노릴 때 (없으면 플레이어) */
  target: (Vec2 & { radius: number; alive: boolean }) | null = null;
  /** 저주: 받는 피해 +% / 주는 피해 -% / 나를 때리면 플레이어 회복 % (남은 시간) */
  curse = { dmgTakenPct: 0, weakPct: 0, siphonPct: 0, t: 0 };
  private facingLeft = false;
  /** 뒷모습 (화면 위쪽을 봄) — 사람꼴 보스만 */
  private facingBack = false;
  /** 사람꼴 보스 그림 묶음 (data/bossArt.ts). 없으면 예전처럼 그림 한 장 */
  private sheet: BossSheet | null = null;
  /** 움직이는 필드 몹 그림 (data/mobArt.ts). 없으면 그림 한 장을 흔듦 */
  private mob: (MobSheet & { tall: number }) | null = null;
  /** 걸음 (0~1 한 바퀴), 때린 뒤 지난 시간, 지난 자리 */
  private stride = 0;
  private hitT = 9;
  private lastX = 0;
  private lastY = 0;
  private act: {
    name: BossAnim; t: number; dur: number; loop: boolean;
    /** 동작의 at(0~1)에서 sec초 버틴다 (dur 에 이 시간도 들어 있음) */
    hold?: { at: number; sec: number };
    /** 기술이 안 끝났어도 동작이 끝나면 숨 고르기로 */
    rest?: boolean;
  } | null = null;
  private normal: { n: BossNormal; dir: Vec2 } | null = null;
  private lastNormal: BossNormal | null = null;
  private lastPattern: BossPatternId | null = null;
  /** 사라져 있음 (땅속·하늘): 안 맞고 안 부딪힘 */
  gone = false;
  /** 어둠에 잠긴 정도: 1 = 안 보임, 0 = 다 드러남 (틈에서 걸어 나올 때) */
  veil = 0;
  /** 나를 가려도 비치지 않는다 (마을 장면) */
  solid = false;
  private veiled = false;
  /** 땅속으로 가라앉은 정도 0~1 / 하늘로 떠오른 높이 px (기술이 정함) */
  sink = 0;
  rise = 0;
  /** 부푼 배율 (나를 가둔 물거품, 배를 부풀리는 두꺼비) */
  swell = 1;
  /** 그림자 없음 (가짜 여왕을 알아보는 단서) */
  noShadow = false;
  /** 그림이 오른쪽을 보고 그려졌는지 (Blender 그림은 오른쪽) */
  private artFacesRight = false;
  private lift = 0;

  private body: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private aura: Phaser.GameObjects.Image;
  private hpBg: Phaser.GameObjects.Rectangle;
  private hpFill: Phaser.GameObjects.Rectangle;

  constructor(scene: Phaser.Scene) {
    this.shadow = scene.add.image(0, 0, TEX.shadow).setDepth(LAYER.shadow).setVisible(false);
    this.aura = scene.add.image(0, 0, TEX.aura).setDepth(LAYER.shadow + 1).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.body = scene.add.image(0, 0, TEX.shadow).setVisible(false);
    this.hpBg = scene.add.rectangle(0, 0, 40, 5, 0x000000, 0.8).setVisible(false);
    this.hpFill = scene.add.rectangle(0, 0, 38, 3, 0xb01818, 1).setOrigin(0, 0.5).setVisible(false);
    this.nameLabel = scene.add.text(0, 0, '', { fontFamily: 'serif', fontSize: '15px', color: '#7fb8ff', stroke: '#000', strokeThickness: 4 }).setOrigin(0.5, 1).setVisible(false);
  }

  get isFacingLeft(): boolean {
    return this.facingLeft;
  }

  get rank() {
    return this.data.rank;
  }

  /** 쓰러지는 데 걸리는 시간 (초) */
  get fallSec(): number {
    return this.sheet ? this.sheet.fall ?? 1.5 : MOB_ANIM.fall;
  }

  /** 전리품이 튀어나오는 때 (초): 무너지는 보스는 마지막 덩어리가 땅에 닿을 때, 나머지는 바로 */
  get lootSec(): number {
    return (this.sheet?.loot ?? Math.max(0, ...(this.sheet?.crash ?? []))) * this.fallSec;
  }

  get isBossLike(): boolean {
    return this.data.rank !== 'normal';
  }

  /** 기술 사이의 박자를 지키는 보스 (필드 보스·도살자, 균열에 나온 준보스). 필드의 준보스는 전처럼 */
  private get paced(): boolean {
    return !!this.data.normals || this.data.rank === 'boss';
  }

  /** 사람꼴 보스 동작 하나 (dur초 동안 한 번, loop 면 되풀이) */
  play(name: BossAnim, dur: number, loop = false): void {
    if (!this.sheet) return;
    const k = bossAnim(this.sheet, name);
    // 지친 자세가 없는 준보스: 하던 동작을 끝까지 하고 숨을 고른다
    if (name === 'tired' && k === 'idle' && this.act && !this.act.loop) {
      this.act.rest = true;
      return;
    }
    if (this.sheet.anims[k]) this.act = { name: k, t: 0, dur: Math.max(0.05, dur), loop };
  }

  /** 동작의 from~to 만 sec초에 (0~1) */
  part(name: BossAnim, from: number, to: number, sec: number): void {
    this.play(name, sec / (to - from));
    if (this.act) this.act.t = from * this.act.dur;
  }

  /** 준보스가 훔친 긴 기술 — 힘을 모으기: 무기를 든 자세로 버티다가 sec초에 딱 때린다. 정해 둔 동작이 없는 보스는 false */
  brace(id: BossPatternId, sec: number): boolean {
    const k = this.sheet?.skill?.[id];
    if (!k) return false;
    const { hit = 0.6, up = BRACE.up } = this.sheet!.anims[k]!;
    this.stay(k, BRACE.move, up, sec - Math.max(hit, up) * BRACE.move);
    return true;
  }

  /** 준보스가 훔친 긴 기술 — 땅에 박기: windup초에 때리고, 때린 자세로 sec초까지 버틴다 */
  plant(id: BossPatternId, windup: number, sec: number): boolean {
    const k = this.sheet?.skill?.[id];
    if (!k) return false;
    const { hit = 0.6, up = 0 } = this.sheet!.anims[k]!;
    const at = Math.max(hit + BRACE.after, up);
    this.stay(k, windup / hit, at, sec - (at * windup) / hit);
    return true;
  }

  private stay(k: BossAnim, move: number, at: number, sec: number): void {
    this.play(k, move + Math.max(0, sec));
    if (this.act) this.act.hold = { at, sec: Math.max(0, sec) };
  }

  /** 한 장면으로 멈춰 있기 (frac = 동작의 어디쯤, 0~1) */
  pose(name: BossAnim, frac: number): void {
    const k = this.sheet && bossAnim(this.sheet, name);
    if (k && this.act?.name === k && this.sheet!.anims[k]!.from !== undefined) return; // 되풀이하는 자세는 그대로 이어진다
    this.play(name, 1000);
    if (this.act) this.act.t = Math.min(0.99, frac) * 1000;
  }

  /** 기술을 부르는 동안의 자세: 되풀이할 수 있는 동작이면 sec초 내내, 아니면 짧게 한 번 */
  channel(name: BossAnim, sec: number, once: number): void {
    this.play(name, this.sheet?.anims[bossAnim(this.sheet, name)]?.from !== undefined ? sec : once);
  }

  /** 때리는 순간이 windup초 뒤에 오도록 동작을 시작 */
  strike(name: BossAnim, windup: number): void {
    if (this.sheet) this.play(name, windup / (this.sheet.anims[bossAnim(this.sheet, name)]?.hit ?? 0.6));
  }

  /** 여러 보스가 같이 쓰는 기술의 동작: 그 보스가 정해 둔 것(BossSheet.skill)이 먼저, 없으면 base (null 이면 startPattern 이 알아서) */
  castMove(id: BossPatternId, base: BossAnim | null, windup: number): void {
    const k = this.sheet?.skill?.[id] ?? base;
    if (k) this.strike(k, windup);
  }

  /** 기술 시간을 더 끈다 (sec초 뒤에 끝남) */
  hold(sec: number): void {
    if (this.state === 'pattern') this.stateT = sec;
  }

  /** 특별 기술을 쓰는 중인가 */
  get casting(): boolean {
    return this.state === 'pattern';
  }

  /** 다음 특별 기술까지 적어도 sec초 (오래 남는 기술과 겹치지 않게) */
  rest(sec: number): void {
    this.patternT = Math.max(this.patternT, sec);
    this.burrowCd = Math.max(this.burrowCd, sec);
  }

  /** sec초 동안 발이 묶인다 (제자리에서 때리기는 한다). 0 = 풀기 */
  anchor(sec: number): void {
    this.anchorT = sec;
  }

  /** sec초 동안 걷지도 새로 때리지도 않는다 (이미 시작한 공격은 마저 한다) */
  hush(sec: number): void {
    this.anchorT = Math.max(this.anchorT, sec);
    this.attackCd = Math.max(this.attackCd, sec);
  }

  /** 기술이 깨져 비틀거린다: 때리던 것도 멈추고 sec초 동안 무방비 */
  stagger(sec: number): void {
    if (!this.alive) return;
    if (this.state !== 'pattern') this.state = 'chase';
    this.normal = null;
    this.stunT = Math.max(this.stunT, sec);
    this.rest(sec + 0.5);
    this.play('tired', sec, true);
  }

  /** 보스 그림 묶음의 설정 (동작·빛) */
  get sheetData(): BossSheet | null {
    return this.sheet;
  }

  /** 움직이는 사람꼴 보스 그림을 쓰는 중 */
  get animated(): boolean {
    return !!this.sheet;
  }

  /** sec초 동안 가만히 (등장 연출) */
  daze(sec: number): void {
    this.state = 'recover';
    this.stateT = sec;
  }

  /** 월드 방향을 바라봄 */
  look(dx: number, dy: number): void {
    const sd = worldDirToScreen(dx, dy);
    const l = Math.hypot(sd.x, sd.y);
    if (l < 0.1) return;
    if (Math.abs(sd.x) > 0.1) this.facingLeft = sd.x < 0;
    if (Math.abs(sd.y) > l * 0.12) this.facingBack = sd.y < 0;
  }

  /** 화면 위 큰 체력바에 보여줄 이름 */
  get displayName(): string {
    return this.elite?.leader ? this.elite.name : this.data.name;
  }

  spawn(data: MonsterData, x: number, y: number, pointIndex: number, level: number, mods: SpawnMods = {}): void {
    this.data = data;
    const L = Math.max(0, level - 1);
    this.level = level;
    const dm = mods.damageMul ?? 1;
    this.defense = monsterDefense(data.defense, level, data.rank);
    this.damageMin = data.damage.min * (1 + MONSTER_SCALING.damage * L) * dm;
    this.damageMax = data.damage.max * (1 + MONSTER_SCALING.damage * L) * dm;
    this.speedMul = mods.speedMul ?? 1;
    this.scaleMul = mods.scaleMul ?? 1;
    this.element = mods.element ?? data.element;
    this.knockbackResist = mods.knockbackResist ?? data.knockbackResist;
    this.elite = mods.elite ?? null;
    this.expValue = Math.round(data.exp * (1 + MONSTER_SCALING.exp * L) * (mods.expMul ?? 1));
    this.x = this.homeX = x;
    this.y = this.homeY = y;
    this.radius = data.radius;
    this.hp = this.maxHp = Math.round(data.hp * (1 + MONSTER_SCALING.hp * L) * (mods.hpMul ?? 1));
    this.pointIndex = pointIndex;
    this.alive = true;
    this.inUse = true;
    this.asleep = false;
    this.summoner = null;
    this.tag = '';
    this.state = 'idle';
    this.stateT = Math.random() * 2;
    this.wander = null;
    this.attackCd = 0;
    this.summonT = data.summon ? data.summon.interval * 0.3 : 0;
    this.healT = data.heal ? data.heal.interval * 0.5 : 0;
    this.act = null;
    this.normal = this.lastNormal = null;
    this.lastPattern = null;
    this.gone = this.noShadow = this.facingBack = false;
    this.veil = 0;
    this.sink = this.rise = 0;
    this.swell = 1;
    this.hiddenT = 0;
    this.digging = false;
    this.engagedT = 0;
    this.leanNow = 0;
    this.stretchNow = 1;
    this.patternMul = 1;
    this.enraged = false;
    this.moveMode = data.movement ?? 'chase';
    this.curPatterns = data.patterns ? [...data.patterns] : [];
    this.stageIdx = 0;
    this.blinkCd = data.riftStep ? Math.random() * 3 : 2;
    this.burrowCd = 3;
    this.orbitSign = Math.random() < 0.5 ? 1 : -1;
    this.comboLeft = 0;
    this.trailT = 0;
    this.age = 0;
    this.hatchInto = null;
    this.art = null;
    this.fleeT = 0;
    this.fleeDirV = null;
    this.fleeTurnT = 0;
    this.patternT = (data.patternInterval ?? 3) * 0.6;
    this.motion = null;
    this.kbx = this.kby = this.dragT = 0;
    this.flashT = 0;
    this.flinchT = this.flinchCd = 0;
    this.stunT = 0;
    this.anchorT = 0;
    this.slowT = this.slowPct = 0;
    resetTraits(this.traits);
    this.lift = 0;
    const tex = this.body.scene.textures;
    this.artFacesRight = data.texture.startsWith(BLENDER_PREFIX) || tex.exists(BLENDER_PREFIX + data.texture);
    const sheetId = data.sheet ?? data.id;
    this.sheet = tex.exists(bossSheetKey(sheetId)) ? BOSS_SHEETS[sheetId] ?? null : null;
    // 그림을 못 불러왔으면 (끊긴 인터넷) 이 사냥터의 다른 몹 그림으로
    const look = !this.sheet && MOB_SHEETS[data.texture] && !tex.exists(mobSheetKey(data.texture)) ? Object.keys(MOB_SHEETS).find((t) => tex.exists(mobSheetKey(t))) ?? data.texture : data.texture;
    const mk = mobSheetKey(look);
    const ms = this.sheet ? undefined : MOB_SHEETS[look];
    this.mob = null;
    this.stride = Math.random();
    this.hitT = 9;
    this.lastX = this.x;
    this.lastY = this.y;
    this.body.setCrop();
    const box = this.sheet?.frame ?? BOSS_FRAME;
    if (this.sheet) this.body.setTexture(bossSheetKey(sheetId), 'idle_f_0').setOrigin(0.5, 1 - box.foot / box.h).setVisible(true).setAlpha(0).setRotation(0).setScale(this.sheet.scale * this.scaleMul);
    else if (ms && tex.exists(mk)) {
      const meta = (tex.get(mk).customData as { meta: { foot: number; tall: number } }).meta;
      this.mob = { ...ms, tall: meta.tall };
      this.artFacesRight = true;
      this.body.setTexture(mk, 'idle_0').setVisible(true).setAlpha(0).setRotation(0).setScale(data.scale * this.scaleMul);
      this.body.setOrigin(0.5, 1 - meta.foot / this.body.height);
    } else this.body.setTexture(data.texture).setOrigin(0.5, 0.95).setVisible(true).setAlpha(0).setRotation(0).setScale(data.scale * this.scaleMul);
    this.applyBaseTint();
    const shadowScale = Math.max(1, this.radius / 0.34);
    this.shadow.setVisible(true).setScale(shadowScale * 1.05, shadowScale);
    const auraOn = this.isBossLike || !!this.elite?.leader;
    this.aura.setVisible(auraOn).setTint(this.sheet?.hue ? this.sheet.hue.aura : data.rank === 'boss' ? 0xff3010 : this.elite ? 0x4080ff : 0xc03020).setScale(this.radius * 1.6 * this.scaleMul, this.radius * 1.6 * this.scaleMul);
    this.nameLabel.setText(this.elite?.leader ? this.elite.name : '').setVisible(false);
    this.hpBg.setVisible(false);
    this.hpFill.setVisible(false);
  }

  private applyBaseTint(): void {
    if (this.data.tint) this.body.setTint(this.data.tint);
    else this.body.clearTint();
  }

  /** 잠깐 거의 안 보이게 (땅속 잠행) */
  hide(t: number): void {
    this.hiddenT = t;
    this.digging = !!this.sheet;
  }

  takeHit(amount: number, kbDir: Vec2, kbSpeed: number, stun: number): boolean {
    if (!this.alive || this.gone) return false;
    this.hp -= amount;
    if (this.isBossLike) this.engagedT = BOSS_ENGAGE_SEC;
    if (this.flashCd <= 0) {
      this.flashT = FEEL.flashTime;
      this.flashCd = FEEL.flashCooldown;
    }
    const resist = this.knockbackResist;
    if (this.state !== 'pattern') {
      const k = kbSpeed * (1 - resist);
      this.kbx += kbDir.x * k;
      this.kby += kbDir.y * k;
      // 준보스·보스는 기절이 짧다
      this.stunT = Math.max(this.stunT, stun * (this.isBossLike ? 0.25 : 1));
    }
    // 강한 공격(기절)만 몹의 공격 준비를 끊는다. 회전베기·기본공격으로는 끊기지 않음
    if (this.state === 'windup' && stun >= 0.15 && !this.isBossLike) {
      this.state = 'recover';
      this.stateT = 0.25;
    }
    if (this.state === 'idle' || this.state === 'return') this.state = 'chase';
    if (this.hp <= 0) {
      // 타격감: 맞은 방향으로 튕겨 나가며 쓰러짐 (보스급·안 밀리는 몹은 제외)
      if (!this.isBossLike && resist < 0.8) {
        const D = FEEL.deathFling;
        const sp = Math.min(this.mob ? D.max : 99, Math.max(D.minSpeed, Math.hypot(this.kbx, this.kby) * D.mul) * (1 - resist));
        const l = Math.hypot(kbDir.x, kbDir.y) || 1;
        this.kbx = (kbDir.x / l) * sp;
        this.kby = (kbDir.y / l) * sp;
        // 때린 쪽을 보며 뒤로 넘어감
        const sx = worldDirToScreen(kbDir.x, kbDir.y).x;
        if (this.mob && Math.abs(sx) > 0.1) this.facingLeft = sx > 0;
      }
      this.die();
      return true;
    }
    return false;
  }

  /** 맞고 움찔: dir = 맞은 방향 (월드). 그림만 젖혀지고 자리는 그대로 */
  flinch(dir: Vec2, power: number, light: boolean): void {
    if (!this.alive || this.gone || this.data.prop || this.flinchCd > 0) return;
    const F = FEEL.flinch;
    const x = isoX(dir.x, dir.y);
    const y = isoY(dir.x, dir.y);
    const l = Math.hypot(x, y) || 1;
    this.flinchX = x / l;
    this.flinchY = y / l;
    this.flinchP = power * (light ? F.light.mul : 1) * (this.isBossLike ? F.boss.mul : 1) * (this.state === 'windup' || this.state === 'pattern' ? F.windup : 1);
    this.flinchLean = this.isBossLike ? Math.min(F.lean, F.boss.tipPx / (this.bodyHeight() * this.flinchP)) : F.lean;
    this.flinchT = F.time;
    this.flinchCd = this.isBossLike ? F.boss.gap : light ? F.light.gap : F.gap;
  }

  /** 지금 움찔한 만큼 (맞은 순간 1 → 부드럽게 0) */
  private flinchNow(): number {
    return this.flinchT > 0 ? (this.flinchT / FEEL.flinch.time) ** 2 * this.flinchP : 0;
  }

  /** 냉기: 잠시 느려진다 */
  slow(pct: number, dur: number): void {
    if (!this.alive) return;
    this.slowPct = Math.max(this.slowPct, pct / 100 * (this.isBossLike ? 0.5 : 1));
    this.slowT = Math.max(this.slowT, dur);
  }

  /** 얼어붙음·붙잡힘: 하던 공격도 끊기고 sec 초 동안 못 움직인다 */
  freeze(sec: number): void {
    if (!this.alive || this.isBossLike) return;
    this.stunT = Math.max(this.stunT, sec);
    if (this.state === 'windup') {
      this.state = 'recover';
      this.stateT = 0.25;
    }
  }

  /** 끌려감 (죽음의 손아귀): sec 초에 걸쳐 그 자리로. 무거운 몹은 조금 덜, 준보스·보스는 안 끌림 */
  private dragT = 0;
  private dragX = 0;
  private dragY = 0;
  drag(x: number, y: number, sec: number): void {
    if (!this.alive || this.isBossLike || this.gone || this.data.prop) return;
    const k = 1 - this.knockbackResist * 0.35;
    this.dragX = this.x + (x - this.x) * k;
    this.dragY = this.y + (y - this.y) * k;
    this.dragT = sec;
  }

  /** 특성에 물든 몸 색 (없으면 null). 언 게 먼저, 그다음 느려짐, 불탐 */
  private traitTint(slow: number): number | null {
    if (this.traits.frozenT > 0) return TRAITS.look.frozenTint;
    if (this.slowT > 0) return slow;
    return this.traits.burnT > 0 ? TRAITS.look.burnTint : null;
  }

  /** 도망만 다니는 몹: 플레이어를 알아챈 뒤 지난 시간 (0 = 아직 모름) */
  fleeT = 0;
  private fleeDirV: Vec2 | null = null;
  private fleeTurnT = 0;

  /** 공포에 걸려 달아나는 중 (받는 피해 증가) */
  get isFeared(): boolean {
    return this.alive && this.state === 'flee';
  }

  /** 공포: 플레이어에게서 달아난다 */
  fear(duration: number): void {
    if (!this.alive || this.isBossLike) return;
    this.state = 'flee';
    this.stateT = duration;
  }

  /** 자리가 깨졌거나 (숫자가 아님) 벽 속에 끼었으면 집으로 되돌린다. 뛰거나 땅속에 있는 동안은 그대로 */
  fixPlace(g: Grid): void {
    if (Number.isFinite(this.x) && Number.isFinite(this.y) && (this.motion || this.gone || isWalkable(g, this.x, this.y))) return;
    this.x = this.homeX;
    this.y = this.homeY;
    this.kbx = this.kby = 0;
  }

  alert(): void {
    if (this.alive && (this.state === 'idle' || this.state === 'return')) this.state = 'chase';
  }

  private die(): void {
    this.alive = false;
    this.state = 'dead';
    this.corpseT = this.isBossLike ? FEEL.corpseLife * 3 : FEEL.corpseLife;
    this.hp = 0;
    this.motion = null;
    this.hpBg.setVisible(false);
    this.hpFill.setVisible(false);
    this.aura.setVisible(false);
    this.nameLabel.setVisible(false);
    if (this.sheet) {
      // 사람꼴 보스: 돌리지 않고 쓰러지는 동작으로
      this.sink = this.rise = 0;
      this.gone = false;
      this.body.setCrop().clearTint().setAlpha(1);
      this.digging = false;
      this.play('death', this.fallSec);
      this.drawSheet(isoX(this.x, this.y), isoY(this.x, this.y), false);
      this.shadow.setVisible(false);
      return;
    }
    if (this.mob) {
      this.animT = 0;
      this.shadow.setVisible(false);
      this.body.clearTint().setAlpha(1).setRotation(0).setScale(this.data.scale * this.scaleMul);
      this.drawFall();
      return;
    }
    this.body
      .setTint(0x5c5854) // 그늘진 색 (붉게 물들이면 골렘·얼음 몹까지 핏덩이로 보임)
      .setRotation(this.facingLeft ? -1.35 : 1.35)
      .setDepth(LAYER.corpse)
      .setOrigin(0.5, 0.6);
    this.shadow.setVisible(false);
  }

  update(dt: number, w: MonsterWorld): void {
    if (!this.inUse) return;
    if (this.traits.frozenT <= 0 || !this.alive) this.animT += dt; // 얼면 그 자세로 굳음

    if (this.state === 'dead') {
      this.corpseT -= dt;
      if (this.sheet && this.act) {
        const { t, dur } = this.act;
        this.act.t += dt;
        for (const k of this.sheet.crash ?? []) if (t < k * dur && this.act.t >= k * dur) w.onCrash(this);
        this.drawSheet(isoX(this.x, this.y), isoY(this.x, this.y), false);
        if (this.act.t > this.act.dur) this.body.setDepth(LAYER.corpse).setTint(0xa89898);
      }
      if (this.mob) {
        if (Math.abs(this.kbx) + Math.abs(this.kby) > 0.05) {
          const k = Math.exp(-FEEL.deathFling.stop * dt);
          moveWithCollision(w.grid, this, this.kbx * dt, this.kby * dt, this.radius);
          this.kbx *= k;
          this.kby *= k;
        }
        this.drawFall();
      }
      if (this.corpseT < 1) this.body.setAlpha(Math.max(0, this.corpseT));
      if (this.corpseT <= 0) this.release();
      return;
    }

    this.age += dt;
    if (this.act) {
      this.act.t += dt;
      if (!this.act.loop && this.act.t >= this.act.dur && (this.act.rest || (this.state !== 'pattern' && this.state !== 'windup'))) this.act = null;
    }
    if (this.engagedT > 0) this.engagedT -= dt;
    if (this.digging) {
      this.hiddenT -= dt;
      this.sink = Math.max(0, Math.min(1, this.sink + (this.hiddenT > 0 ? dt / BOSS_MOVE.burrow.down : -dt / BOSS_MOVE.burrow.up)));
      if (this.hiddenT <= 0 && this.sink <= 0) this.digging = false;
    } else if (this.hiddenT > 0) {
      this.hiddenT -= dt;
      this.body.setAlpha(0.12);
    } else {
      const full = !this.solid && (this.sheet || this.data.prop) && this.covers(w.player) ? 0.5 : 1;
      const a = this.body.alpha;
      if (a !== full) this.body.setAlpha(a < full ? Math.min(full, a + dt * 2) : Math.max(full, a - dt * 3));
    }
    // 격노 (2페이즈)
    if (!this.enraged && this.data.rank !== 'normal' && this.data.patterns && this.hp < this.maxHp * BOSS_PATTERNS.enrage.hpPct) {
      this.enraged = true;
      this.speedMul *= BOSS_PATTERNS.enrage.speedMul;
      this.patternMul = BOSS_PATTERNS.enrage.patternMul;
      this.patternT = Math.min(this.patternT, 0.8);
      w.onEnrage(this);
    }
    // 체력 단계: 움직임·패턴이 바뀐다
    const stages = this.data.stages;
    if (stages && this.stageIdx < stages.length && this.hp < this.maxHp * stages[this.stageIdx].hpPct) {
      const st = stages[this.stageIdx++];
      if (st.movement) this.moveMode = st.movement;
      if (st.patterns) this.curPatterns = [...st.patterns];
      if (st.add) this.curPatterns.push(...st.add);
      this.patternT = Math.min(this.patternT, 0.6);
      w.onStage(this, st.shout);
    }
    this.blinkCd -= dt;
    this.burrowCd -= dt;
    this.anchorT -= dt;
    // 불 발자국
    if (this.data.fireTrail && this.state === 'chase') {
      this.trailT -= dt;
      if (this.trailT <= 0) {
        this.trailT = this.data.fireTrail;
        w.onTrail(this);
      }
    }
    if (this.data.heal) {
      this.healT -= dt;
      if (this.healT <= 0 && this.state !== 'idle') {
        this.healT = this.data.heal.interval;
        w.onHeal(this);
      }
    }
    this.flashT -= dt;
    this.flashCd -= dt;
    this.flinchT -= dt;
    this.flinchCd -= dt;
    this.attackCd -= dt;
    this.retreatCd -= dt;
    this.retreatLeft -= dt;
    this.stateT -= dt;
    this.summonT -= dt;
    if (this.curse.t > 0) {
      this.curse.t -= dt;
      if (this.curse.t <= 0) this.curse = { dmgTakenPct: 0, weakPct: 0, siphonPct: 0, t: 0 };
    }
    this.patternT -= dt;

    if (Math.abs(this.kbx) + Math.abs(this.kby) > 0.01) {
      moveWithCollision(w.grid, this, this.kbx * dt, this.kby * dt, this.radius);
      const f = Math.max(0, 1 - FEEL.knockbackFriction * dt);
      this.kbx *= f;
      this.kby *= f;
    }

    if (this.dragT > 0) {
      const k = Math.min(1, (dt / this.dragT) * 1.6); // 확 당겨졌다가 부드럽게 멈춤
      moveWithCollision(w.grid, this, (this.dragX - this.x) * k, (this.dragY - this.y) * k, this.radius);
      this.dragT -= dt;
    }

    let moveX = 0;
    let moveY = 0;
    if (this.slowT > 0) {
      this.slowT -= dt;
      if (this.slowT <= 0) this.slowPct = 0;
    }
    let speed = this.data.moveSpeed * this.speedMul * (1 - this.slowPct);
    const p = this.target && this.target.alive ? this.target : w.player;
    const dPlayer = dist(this, p);
    const d = this.data;
    const reach = d.normals ? Math.max(...d.normals.map((n) => n.range)) * 0.9 + p.radius : d.attackRange + p.radius + this.radius;

    if (this.state === 'pattern') {
      this.updatePattern(dt, w);
      this.render(false);
      return;
    }

    if (d.flees && this.fleeT > 0) this.fleeT += dt; // 맞아서 굳은 동안에도 시간은 감
    if (this.stunT > 0) {
      this.stunT -= dt;
    } else if (d.flees) {
      // 보물 도둑: 알아채면 뛰다가 가끔 숨을 고른다 (그때가 때릴 틈)
      if (this.fleeT <= 0 && (this.state !== 'idle' || dist(this, w.player) < THIEF.notice)) this.fleeT = 0.001;
      if (this.fleeT > 0 && this.fleeT % (THIEF.run + THIEF.rest) < THIEF.run) {
        this.fleeTurnT -= dt;
        if (this.fleeTurnT <= 0 || !this.fleeDirV) {
          this.fleeTurnT = 0.25;
          this.fleeDirV = fleeDir(w.grid, this, w.player, this.fleeDirV);
        }
        moveX = this.fleeDirV.x;
        moveY = this.fleeDirV.y;
      }
    } else {
      switch (this.state) {
        case 'idle': {
          if (p.alive && dPlayer < d.aggroRange) {
            this.state = 'chase';
            w.alertPack(this);
            break;
          }
          if (this.isBossLike) break; // 준보스·보스는 자리를 지킨다
          if (this.stateT <= 0) {
            this.stateT = randRange(w.rng, 2, 5);
            this.wander = w.rng.next() < 0.6 ? { x: this.homeX + randRange(w.rng, -3, 3), y: this.homeY + randRange(w.rng, -3, 3) } : null;
          }
          if (this.wander && dist(this, this.wander) > 0.3) {
            const n = normalize(this.wander.x - this.x, this.wander.y - this.y);
            moveX = n.x;
            moveY = n.y;
            speed *= d.wanderSpeedMul;
          }
          break;
        }
        case 'chase': {
          if (d.attackRange <= 0) break; // 알·석관·얼음 벽: 가만히
          if (!p.alive || (!w.noLeash && this.engagedT <= 0 && dist(this, { x: this.homeX, y: this.homeY }) > d.leashRange)) {
            this.state = 'return';
            this.returnT = 0;
            break;
          }
          // 준보스·보스 패턴
          if (this.curPatterns.length && this.patternT <= 0 && dPlayer < d.aggroRange + 4) {
            this.startPattern(w);
            break;
          }
          // 준보스·보스 움직임 방식
          if (this.isBossLike && this.moveMode !== 'chase') {
            const mv = this.moveMode;
            if (mv === 'blink' && dPlayer < BOSS_MOVE.blink.near && this.blinkCd <= 0) {
              this.blinkCd = BOSS_MOVE.blink.cooldown;
              this.startPattern(w, 'blink');
              break;
            }
            if (mv === 'burrow' && dPlayer > BOSS_MOVE.burrow.farDist && this.burrowCd <= 0) {
              this.burrowCd = BOSS_MOVE.burrow.cooldown;
              this.startPattern(w, 'burrow');
              break;
            }
            if (mv === 'stationary' || mv === 'blink' || mv === 'circle') {
              // 붙으면 때린다
              if (dPlayer <= reach && this.attackCd <= 0) {
                this.state = 'windup';
                this.stateT = d.attackWindup;
                if (d.normals) this.startNormal(d.normals, p, dPlayer);
                break;
              }
              if (mv === 'circle') {
                // 거리를 두고 맴돈다 (가까우면 바깥으로, 멀면 안쪽으로)
                const C = BOSS_MOVE.circle;
                const out = normalize(this.x - p.x, this.y - p.y);
                const tan = { x: -out.y * this.orbitSign, y: out.x * this.orbitSign };
                const radial = Math.max(-1, Math.min(1, (C.dist - dPlayer) * 0.6));
                const v = normalize(tan.x + out.x * radial, tan.y + out.y * radial);
                moveX = v.x;
                moveY = v.y;
                speed *= C.speedMul;
              } else if (mv === 'blink' && dPlayer < BOSS_MOVE.blink.keep) {
                // 순간이동형은 거리를 벌린다
                const n = normalize(this.x - p.x, this.y - p.y);
                moveX = n.x;
                moveY = n.y;
                speed *= 0.7;
              }
              break;
            }
          }
          // 소환사: 졸개 소환
          if (d.summon && this.summonT <= 0) {
            this.summonT = d.summon.interval;
            this.state = 'windup';
            this.stateT = d.attackWindup;
            this.pendingSummon = true;
            break;
          }
          if (d.ranged) {
            // 거리 유지: 너무 가까우면 물러나고, 멀면 다가간다
            if (dPlayer < d.ranged.preferDist - 1.5 && this.retreatLeft <= 0 && this.retreatCd <= 0) {
              this.retreatLeft = RANGED_RETREAT.time;
              this.retreatCd = RANGED_RETREAT.time + RANGED_RETREAT.cooldown;
            }
            if (this.retreatLeft > 0 && dPlayer < d.ranged.preferDist) {
              const n = normalize(this.x - p.x, this.y - p.y);
              moveX = n.x;
              moveY = n.y;
              speed *= 0.8;
            } else if (dPlayer > d.attackRange) {
              const v = this.chaseDir(w);
              moveX = v.x;
              moveY = v.y;
            }
            if (dPlayer <= d.attackRange && this.attackCd <= 0) {
              this.state = 'windup';
              this.stateT = d.attackWindup;
            }
            break;
          }
          // 틈새 사냥개: 조금 떨어져 있으면 틈새로 뛰어넘어 온다 (무리가 한꺼번에 넘어오지 않게 저마다 다른 때)
          const rs = d.riftStep;
          if (rs && dPlayer > rs.min && dPlayer < rs.max && this.blinkCd <= 0) {
            this.blinkCd = rs.cooldown * randRange(w.rng, 0.7, 1.3);
            const a = Math.atan2(this.y - p.y, this.x - p.x) + randRange(w.rng, -1.2, 1.2);
            const to = { x: p.x + Math.cos(a) * rs.land, y: p.y + Math.sin(a) * rs.land };
            if (isWalkable(w.grid, to.x, to.y)) {
              const from = { x: this.x, y: this.y };
              this.x = to.x;
              this.y = to.y;
              this.attackCd = Math.max(this.attackCd, 0.45); // 나타나자마자 물지는 않음
              w.onRiftStep(this, from);
              break;
            }
          }
          if (dPlayer <= reach) {
            if (this.attackCd <= 0) {
              this.state = 'windup';
              this.stateT = d.attackWindup;
              if (d.normals) this.startNormal(d.normals, p, dPlayer);
              break;
            }
            // 사람꼴 보스는 다음 공격을 기다리는 동안에도 다가옴 (멀뚱히 서 있지 않게)
            if (!d.normals || dPlayer <= d.attackRange + p.radius + this.radius) break;
            speed *= 0.6;
          }
          const v = this.chaseDir(w);
          moveX = v.x;
          moveY = v.y;
          break;
        }
        case 'windup': {
          // 준보스: 일반 공격 동작 (수치는 그대로, 그림만)
          if (this.sheet && !this.normal && !this.act) this.strike('a1', Math.max(0.1, this.stateT));
          if (this.stateT <= 0) {
            if (this.pendingSummon) {
              this.pendingSummon = false;
              w.onSummon(this);
            } else if (d.ranged) {
              if (p.alive) w.onRangedAttack(this);
            } else if (this.normal && !(this.target && this.target.alive)) {
              w.onBossNormal(this, this.normal.n, this.normal.dir);
            } else if (p.alive && dPlayer <= reach + 0.35) {
              w.onMonsterAttack(this);
            }
            this.attackCd = d.attackInterval / this.speedMul;
            this.hitT = 0;
            this.state = 'recover';
            this.stateT = this.normal ? this.normal.n.recover : 0.2;
            this.normal = null;
            // 두 번 베기: 곧바로 한 번 더
            if (d.doubleHit && !this.pendingSummon) {
              if (this.comboLeft <= 0) {
                this.comboLeft = 1;
                this.attackCd = 0.22;
              } else this.comboLeft = 0;
            }
            // 치고 빠지기
            if (d.hitAndRun) {
              this.state = 'flee';
              this.stateT = d.hitAndRun;
            }
          }
          break;
        }
        case 'flee': {
          if (this.stateT <= 0) {
            this.state = 'chase';
            break;
          }
          const n = normalize(this.x - p.x, this.y - p.y);
          moveX = n.x;
          moveY = n.y;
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
          // 돌아가는 길은 일직선이라 숲에 걸려 나무 뒤에 서 있을 수 있다 → 오래 걸리면: 플레이어가 가까우면 여기서 다시 싸우고, 화면 밖이면 제자리로
          this.returnT += dt;
          if (this.returnT > MOB_RETURN.stuckSec) {
            if (p.alive && dPlayer < d.aggroRange) {
              this.homeX = this.x;
              this.homeY = this.y;
              this.state = 'chase';
              break;
            }
            if (dPlayer > MOB_RETURN.offscreen) {
              this.x = this.homeX;
              this.y = this.homeY;
              break;
            }
          }
          const n = normalize(home.x - this.x, home.y - this.y);
          moveX = n.x;
          moveY = n.y;
          this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.2 * dt);
          break;
        }
      }
    }

    if ((this.sheet?.settle && this.act) || this.anchorT > 0) moveX = moveY = 0;
    if (moveX !== 0 || moveY !== 0) {
      moveWithCollision(w.grid, this, moveX * speed * dt, moveY * speed * dt, this.radius);
      const sd = worldDirToScreen(moveX, moveY);
      if (this.sheet) this.look(moveX, moveY);
      else if (Math.abs(sd.x) > 0.1) this.facingLeft = sd.x < 0;
    }
    if ((this.state === 'windup' && !this.normal) || (this.state === 'chase' && moveX === 0 && moveY === 0)) this.look(p.x - this.x, p.y - this.y);
    this.render(moveX !== 0 || moveY !== 0, dt);
  }

  private pendingSummon = false;

  /** 거리에 맞는 일반 공격 고르기 (같은 것만 계속 하지 않게) */
  private startNormal(list: BossNormal[], p: Vec2, d: number): void {
    const fit = list.filter((n) => d <= n.range + 0.5);
    const pool = fit.length ? fit : list;
    const n = pool.find((x) => x !== this.lastNormal) ?? pool[0];
    this.lastNormal = n;
    const dir = normalize(p.x - this.x, p.y - this.y);
    this.normal = { n, dir };
    this.stateT = n.windup;
    this.look(dir.x, dir.y);
    this.strike(n.anim, n.windup);
  }

  private chaseDir(w: MonsterWorld): Vec2 {
    if (this.target && this.target.alive) return normalize(this.target.x - this.x, this.target.y - this.y);
    const step = w.flow.distanceAt(this.x, this.y) > 1 ? w.flow.nextStep(this.x, this.y) : null;
    const tgt = step ?? w.player;
    return normalize(tgt.x - this.x, tgt.y - this.y);
  }

  private startPattern(w: MonsterWorld, forced?: BossPatternId): void {
    let list = this.curPatterns.length ? this.curPatterns : this.data.patterns!;
    // 보스: 같은 기술을 두 번 이어서 쓰지 않음
    if (this.paced && list.some((p) => p.id !== this.lastPattern)) list = list.filter((p) => p.id !== this.lastPattern);
    const total = list.reduce((s, p) => s + p.weight, 0);
    let r = w.rng.next() * total;
    let id = forced ?? list[0].id;
    if (!forced) {
      for (const p of list) {
        r -= p.weight;
        if (r < 0) {
          id = p.id;
          break;
        }
      }
    }
    this.lastPattern = id;
    this.normal = null;
    this.act = null;
    this.look(w.player.x - this.x, w.player.y - this.y);
    this.patternT = (this.data.patternInterval ?? 3) * this.patternMul;
    const res = w.onPattern(this, id);
    if (this.sheet && !this.act) this.play('s1', Math.min(1.2, res.duration)); // 다른 보스와 같이 쓰는 기술
    this.state = 'pattern';
    this.stateT = res.duration;
    this.motion = res.motion ?? null;
  }

  private updatePattern(dt: number, w: MonsterWorld): void {
    const m = this.motion;
    if (m) {
      m.t += dt;
      const t = Math.max(0, Math.min(1, (m.t - m.delay) / m.dur));
      if (m.t >= m.delay) {
        const nx = m.fx + (m.tx - m.fx) * t;
        const ny = m.fy + (m.ty - m.fy) * t;
        moveWithCollision(w.grid, this, nx - this.x, ny - this.y, this.radius);
        this.lift = m.arc ? Math.sin(t * Math.PI) * 60 : 0;
      }
      if (t >= 1) {
        this.motion = null;
        this.lift = 0;
      }
    }
    if (this.stateT <= 0) {
      this.state = 'chase';
      this.motion = null;
      this.lift = 0;
      if (!this.sheet?.settle || !this.act || this.act.loop || this.act.dur > 5) this.act = null;
      // 기술이 길어도 끝난 뒤에 쉬는 시간이 있게 (그동안 일반 공격)
      if (this.paced) this.patternT = Math.max(this.patternT, (this.data.patternInterval ?? 3) * this.patternMul * 0.8);
    }
  }

  /** 부딪혀 밀리지 않는 것 (얼음 벽, 떠다니는 물거품) */
  get passes(): boolean {
    return this.data.prop === 'wall' || this.data.prop === 'bubble' || this.data.prop === 'soul';
  }

  separate(other: Monster, g: Grid): void {
    if (this.gone || other.gone || this.passes || other.passes) return;
    const dx = other.x - this.x;
    const dy = other.y - this.y;
    const min = this.radius + other.radius;
    const d2 = dx * dx + dy * dy;
    if (d2 >= min * min || d2 < 1e-8) return;
    const d = Math.sqrt(d2);
    const push = (min - d) * 0.5;
    const nx = dx / d;
    const ny = dy / d;
    // 무거운 쪽은 덜 밀린다
    const wa = this.data.knockbackResist >= 0.8 ? 0.15 : 1;
    const wb = other.data.knockbackResist >= 0.8 ? 0.15 : 1;
    shove(g, this, -nx * push * wa, -ny * push * wa);
    shove(g, other, nx * push * wb, ny * push * wb);
  }

  /** 준보스·보스 몸짓 (부드럽게 따라감) */
  private leanNow = 0;
  private stretchNow = 1;

  /** 큰 보스가 앞에 서서 플레이어를 가리는가 (가릴 때만 비치게) */
  private covers(p: Vec2): boolean {
    const dy = isoY(this.x, this.y) - isoY(p.x, p.y);
    return this.rise === 0 && dy > 0 && dy < this.bodyHeight() * 0.8 && Math.abs(isoX(this.x, this.y) - isoX(p.x, p.y)) < (this.sheet?.half ?? 58);
  }

  /** 사람꼴 보스: 지금 상태에 맞는 장면 */
  private drawSheet(sx: number, sy: number, moving: boolean): void {
    const S = this.sheet!;
    const a = this.act;
    const name: BossAnim = a ? a.name : moving && S.anims.walk ? 'walk' : 'idle';
    const def = S.anims[name]!;
    let i: number;
    if (a && !a.loop && def.from !== undefined) {
      i = Math.floor(a.t * Math.max(def.fps ?? 12, def.n / a.dur));
      if (i >= def.n) i = def.from + ((i - def.from) % (def.n - def.from));
    } else if (a?.hold) {
      const { at, sec } = a.hold;
      const move = a.dur - sec;
      const held = a.t - at * move; // 버티기 시작한 뒤로
      i = Math.min(def.n - 1, Math.floor((held < 0 ? a.t / move : held < sec ? at : (a.t - sec) / move) * def.n));
      // 굳어 보이지 않게: 옆 장면과 번갈아 (든 자세는 앞 장면, 때린 자세는 뒤 장면)
      if (held > 0 && held < sec && Math.floor(held * BRACE.fps) % 2) i = Math.min(def.n - 1, i + (at < (def.hit ?? 0.6) ? -1 : 1));
    } else if (a && !a.loop) i = Math.min(def.n - 1, Math.floor((a.t / a.dur) * def.n));
    else {
      const t = (a ? a.t : this.animT) * (def.fps ?? 6) * (name === 'walk' ? Math.max(0.7, this.speedMul) : 1);
      // 지친 자세는 왔다 갔다 (숨 고르기)
      i = name === 'tired' && def.n === 3 ? [0, 1, 2, 1][Math.floor(t) % 4] : Math.floor(t) % def.n;
    }
    const dir = name === 'death' || S.oneSide || !this.facingBack ? 'f' : 'b';
    const s = S.scale * this.scaleMul * this.swell;
    this.body.setFrame(`${name}_${dir}_${i}`).setFlipX(this.facingLeft).setRotation(0).setScale(s);
    const skirt = S.skirt ?? 24;
    const down = this.sink * (S.tall + skirt + 6);
    this.body.setPosition(sx, sy - this.lift - this.rise + down * s).setDepth(depthOf(this.x, this.y));
    const box = S.frame ?? BOSS_FRAME;
    if (this.sink > 0) this.body.setCrop(0, 0, box.w, Math.max(1, box.h - box.foot + skirt * (1 - this.sink) - down));
    else if (this.body.isCropped) this.body.setCrop();
  }

  /** 쓰러지는 장면 → 누운 채로 */
  private drawFall(): void {
    const A = MOB_ANIM;
    const k = this.animT / A.fall;
    this.body
      .setFrame(`death_${Math.min(A.fallN - 1, Math.floor(k * A.fallN))}`)
      .setFlipX(this.facingLeft)
      .setPosition(isoX(this.x, this.y), isoY(this.x, this.y))
      .setDepth(k < 1 ? depthOf(this.x, this.y) : LAYER.corpse);
    if (k >= 1) this.body.setTint(A.corpseTint);
    else this.body.clearTint();
  }

  /** 필드 몹: 지금 상태에 맞는 장면 (걸음은 실제로 움직인 거리만큼) */
  private mobFrame(moving: boolean, dt: number): string {
    const A = MOB_ANIM;
    const d = Math.hypot(this.x - this.lastX, this.y - this.lastY);
    this.lastX = this.x;
    this.lastY = this.y;
    this.hitT += dt;
    if (this.state === 'windup') {
      const k = 1 - Math.max(0, this.stateT) / this.data.attackWindup;
      return `a1_${k > A.swingAt ? 2 : k > A.swingAt * 0.4 ? 1 : 0}`;
    }
    if (this.hitT < A.hitHold) return 'a1_3';
    if (this.hitT < A.hitTotal) return 'a1_4';
    const { cycle, loop } = this.mob!;
    if (!moving && !loop) return 'idle_0';
    this.stride = (this.stride + Math.max(loop ? dt / loop : 0, Math.min(d / cycle, (A.maxFps / A.walk) * dt))) % 1;
    return `walk_${Math.floor(this.stride * A.walk) % A.walk}`;
  }

  private render(moving: boolean, dt = 0): void {
    const sx = isoX(this.x, this.y);
    const sy = isoY(this.x, this.y);
    if (this.sheet) {
      this.drawSheet(sx, sy, moving);
      const q = this.sink > 0 ? 0 : this.flinchNow();
      if (q > 0) this.body.setPosition(this.body.x + this.flinchX * FEEL.flinch.px * q, this.body.y + this.flinchY * FEEL.flinch.px * q).setRotation(this.flinchX * this.flinchLean * q);
      this.shadow.setPosition(sx, sy).setVisible(!this.noShadow && this.sink < 0.5);
      this.aura.setVisible(!this.noShadow && this.isBossLike && !this.gone).setPosition(sx, sy).setAlpha(0.4 + Math.sin(this.animT * 3) * 0.15);
      const tint = this.traitTint(0x90c0ff);
      if (this.flashT > 0) this.body.setTint(FEEL.flashColor);
      else if (tint !== null) this.body.setTint(tint);
      else if (this.enraged) this.body.setTint(this.sheet.hue?.rage ?? 0xffb8a8);
      else this.body.clearTint();
      if (this.veil > 0) {
        const k = 1 - this.veil;
        this.veiled = true;
        this.body.setTint(Phaser.Display.Color.GetColor(30 + 225 * k, 12 + 243 * k, 50 + 205 * k)).setAlpha(Math.min(1, k * 1.8));
        this.shadow.setAlpha(k);
      } else if (this.veiled) {
        this.veiled = false;
        this.body.setAlpha(1);
        this.shadow.setAlpha(1);
      }
      this.renderHpBar(sx, sy);
      return;
    }
    const s = (this.art?.scale ?? this.data.scale) * this.scaleMul;
    this.shadow.setPosition(sx, sy);
    if (this.aura.visible) this.aura.setPosition(sx, sy).setAlpha(0.5 + Math.sin(this.animT * 3) * 0.2);
    let bob = 0;
    let scaleY = 1;
    let lean = 0;
    if (this.mob) {
      const f = this.mobFrame(moving, dt);
      this.body.setFrame(f);
      if (f === 'idle_0') scaleY = 1 + Math.sin(this.animT * MOB_ANIM.breath.speed) * MOB_ANIM.breath.amp;
    } else if (this.art) scaleY = this.art.grow; // 돌과 얼음은 숨 쉬지 않는다
    else if (this.state === 'windup' || this.state === 'pattern') {
      const t = this.state === 'windup' ? 1 - Math.max(0, this.stateT) / this.data.attackWindup : 0.6 + Math.sin(this.animT * 20) * 0.1;
      lean = (this.facingLeft ? 1 : -1) * 0.25 * t;
      scaleY = 1 + 0.08 * t;
    } else if (this.state === 'recover') {
      lean = (this.facingLeft ? -1 : 1) * 0.2;
    } else if (moving) {
      const f = this.data.archetype === 'fast' ? 16 : 9;
      bob = Math.abs(Math.sin(this.animT * f)) * 3;
      scaleY = 1 + Math.sin(this.animT * f * 2) * 0.03;
    } else {
      scaleY = 1 + Math.sin(this.animT * 2.5) * 0.02;
    }
    if (this.isBossLike) {
      // 덜덜 떨거나 한 번에 확 꺾이지 않게: 목표 기울기를 키에 맞춰 줄이고 천천히 따라간다 (FEEL.bossLean)
      const B = FEEL.bossLean;
      const max = B.tipPx / Math.max(60, this.body.height * s);
      if (this.state === 'pattern') lean = (this.facingLeft ? 1 : -1) * (0.7 + Math.sin(this.animT * 5) * 0.3) * 0.25;
      lean = (lean / 0.25) * max;
      const k = 1 - Math.exp(-B.follow * dt);
      this.leanNow += (lean - this.leanNow) * k;
      this.stretchNow += (scaleY - this.stretchNow) * k;
      lean = this.leanNow;
      scaleY = this.stretchNow;
    }
    const flip = this.art ? this.art.flip : this.artFacesRight ? this.facingLeft : !this.facingLeft;
    const F = FEEL.flinch;
    const q = this.flinchNow();
    this.body
      .setPosition(sx + this.flinchX * F.px * q, sy - bob - this.lift - this.rise + this.flinchY * F.px * q)
      .setDepth(depthOf(this.x, this.y))
      .setFlipX(flip)
      .setRotation(lean + this.flinchX * this.flinchLean * q)
      .setScale(s * (1 + F.squash * 0.6 * q), s * scaleY * (1 - F.squash * q));
    const tint = this.traitTint(0x80b8ff);
    if (this.flashT > 0) this.body.setTint(FEEL.flashColor);
    else if (tint !== null) this.body.setTint(tint);
    else if (this.enraged) this.body.setTint(0xff7060);
    else this.applyBaseTint();

    this.renderHpBar(sx, sy);
  }

  /** 일반 몹만 머리 위 체력바 (준보스·보스는 화면 위 큰 체력바) */
  private renderHpBar(sx: number, sy: number): void {
    if (this.elite?.leader) {
      this.nameLabel.setPosition(sx, sy - this.bodyHeight() - 14).setDepth(this.body.depth + 3).setVisible(true);
    }
    if (this.hp < this.maxHp && !this.isBossLike && !this.elite?.leader) {
      const top = sy - this.bodyHeight() - 8;
      const ratio = Math.max(0, this.hp / this.maxHp);
      this.hpBg.setPosition(sx, top).setDepth(this.body.depth + 1).setVisible(true);
      this.hpFill.setPosition(sx - 19, top).setSize(38 * ratio, 3).setDepth(this.body.depth + 2).setVisible(true);
    } else {
      this.hpBg.setVisible(false);
      this.hpFill.setVisible(false);
    }
  }

  /** 멀리 있어서 잠시 쉬게 할 때 그림 숨김/표시 */
  setAsleep(v: boolean): void {
    if (v && this.engagedT > 0 && this.hp > 0) return; // 싸우는 중인 준보스·보스는 재우지 않음 (재우면 체력이 다시 참)
    if (this.asleep === v || !this.alive) return;
    this.asleep = v;
    this.body.setVisible(!v);
    this.shadow.setVisible(!v);
    if (this.isBossLike || this.elite?.leader) this.aura.setVisible(!v);
    if (v) this.nameLabel.setVisible(false);
    if (v) {
      this.hpBg.setVisible(false);
      this.hpFill.setVisible(false);
      if (this.state !== 'idle') {
        this.state = 'idle';
        this.x = this.homeX;
        this.y = this.homeY;
        this.hp = this.maxHp;
      }
    }
  }

  /** 시체가 남아 있나 (시체 폭발용) */
  get hasCorpse(): boolean {
    return this.inUse && !this.alive && this.corpseT > 0.5;
  }

  /** 시체를 써버린다 (터뜨림) */
  consumeCorpse(): void {
    this.corpseT = 0;
    this.release();
  }

  /** 저주 걸기 (더 센 값으로 덮어씀) */
  applyCurse(c: { dmgTakenPct?: number; weakPct?: number; siphonPct?: number }, t: number): void {
    this.curse = {
      dmgTakenPct: Math.max(this.curse.dmgTakenPct, c.dmgTakenPct ?? 0),
      weakPct: Math.max(this.curse.weakPct, c.weakPct ?? 0),
      siphonPct: Math.max(this.curse.siphonPct, c.siphonPct ?? 0),
      t: Math.max(this.curse.t, t),
    };
  }

  release(): void {
    this.target = null;
    this.curse = { dmgTakenPct: 0, weakPct: 0, siphonPct: 0, t: 0 };
    this.inUse = false;
    this.alive = false;
    this.asleep = false;
    this.nameLabel.setVisible(false);
    this.body.setVisible(false);
    this.shadow.setVisible(false);
    this.aura.setVisible(false);
    this.hpBg.setVisible(false);
    this.hpFill.setVisible(false);
  }

  /** 물건 몹(석관·얼음 벽)의 그림: 묶음 그림 한 장, 땅에 닿는 높이, 크기, 키(픽셀), 자란 만큼 */
  dress(key: string, frame: string, originY: number, scale: number, tall: number, grow = 1, flip = false): void {
    this.art = { scale, tall, grow, flip };
    this.body.setTexture(key, frame).setOrigin(0.5, originY);
  }

  /** 살살 사라지는 물건용 (얼음 벽 자리 옮기기) */
  place(x: number, y: number): void {
    this.x = this.homeX = x;
    this.y = this.homeY = y;
  }

  /** 완전히 제거 (지역 이동 시) */
  destroy(): void {
    this.body.destroy();
    this.shadow.destroy();
    this.aura.destroy();
    this.hpBg.destroy();
    this.hpFill.destroy();
    this.nameLabel.destroy();
  }

  screenPos(): { sx: number; sy: number } {
    return { sx: isoX(this.x, this.y), sy: isoY(this.x, this.y) };
  }

  bodyHeight(): number {
    if (this.sheet) return this.sheet.tall * this.sheet.scale * this.scaleMul;
    if (this.mob) return this.mob.tall * this.data.scale * this.scaleMul;
    if (this.art) return this.art.tall * this.art.grow;
    return this.body.displayHeight;
  }
}
