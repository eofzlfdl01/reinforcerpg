// 플레이어(광전사): 이동, 소프트 타겟팅, 스킬 발동 동작과 그림.
// 피해·마나 계산은 FieldScene(→ src/core)이 맡고, 여기서는 "언제 무엇을 하는지"만 정한다.
// [ONLINE] 다른 플레이어는 이 클래스를 재사용하되 입력 대신 서버에서 받은 위치·행동으로 움직이게 한다.

import { bowPose } from '../core/heroHalf';
import { HERO_PARTS, type HeroLooks } from '../core/heroMix';
import { BOW } from '../data/bow';
import { dropSkins, heroSkin } from '../render/heroLoad';
import type { BladeBase } from '../render/bladeTrail';
import type { BodyLayer } from '../render/skillFx';
import Phaser from 'phaser';
import { isPaced, MOVE_WHILE_CAST, PACE } from '../data/classes';
import { HERO_SHEETS, type HeroAnim, type HeroSheet, heroBodyKey, heroOffKey } from '../data/art';
import { PLAYER_BASE } from '../data/player';
import { BASIC_ATTACK, SKILLS, type LearnableSkillId, SKILL_BALANCE, isPacedSkill } from '../data/skills';
import { fullSetOf } from '../core/enhance';
import { ENHANCE_GLOW, NINE_FX } from '../data/enhance';
import { BodySweep, type SweepPart } from '../render/bodySweep';
import { FEEL } from '../data/feel';
import { armorShineOf, weaponGlowOf } from '../core/enhance';
import { moveWithCollision, isWalkable, type Grid } from '../core/collision';
import type { SkillValues } from '../core/skillcalc';
import { meleeIntent, pickSoftTarget, STRIKE_REACH, type Targetable } from '../core/targeting';
import { normalize, type Vec2 } from '../core/vec';
import type { InputState } from '../input/inputState';
import { depthOf, isoX, isoY, screenDirToWorld, worldDirToScreen } from '../render/iso';
import { heroBreath } from '../render/heroBreath';
import { LAYER } from '../render/layers';
import { TEX } from '../render/textures';
import { PlayerBody, type ArmorPart } from '../render/playerParts';
import type { ArmorLook } from '../data/armorLooks';
import type { ClassId } from '../data/classes';

export type MeleeId = 'basicAttack' | LearnableSkillId;

export interface MeleeSpec {
  id: MeleeId;
  reach: number;
  arcDeg: number;
  windup: number;
  duration: number;
  hits: number;
  hitInterval: number;
}

export interface PlayerWorld {
  grid: Grid;
  targets: readonly Targetable[];
  slots: (LearnableSkillId | null)[];
  moveSpeed: number;
  attacksPerSec: number;
  /** 직업 기본 공격 속도 (스킬 동작 속도 기준) */
  baseAttacksPerSec: number;
  /** 기본 공격 방식 */
  basicKind: 'melee' | 'magicMissile' | 'arrow';
  /** 사용 가능한 스킬 수치 (배우지 않았으면 null) */
  skill(id: LearnableSkillId): SkillValues | null;
  /** 마나가 충분하면 소모하고 true */
  spendMana(amount: number): boolean;
  /** 체력을 최대 체력의 pct% 만큼 쓰고 true. 모자라면 false (피의 칼날) */
  spendHp(pct: number): boolean;
  /** 재사용 대기 남은 시간 (초) */
  cooldownLeft(id: LearnableSkillId): number;
  onMeleeStrike(spec: MeleeSpec, hitIndex: number, facing: Vec2, focus: Targetable | null): void;
  onChannelTick(id: LearnableSkillId): void;
  onInstant(id: LearnableSkillId): void;
  onLeapLand(id: LearnableSkillId, x: number, y: number): void;
  onLine(id: LearnableSkillId, dir: Vec2): void;
  /** 투사체·번개 (기본 원거리 공격은 'basicAttack') */
  onShoot(id: LearnableSkillId | 'basicAttack', dir: Vec2, focus: Targetable | null): void;
  /** 위치 지정 스킬 (메테오·블리자드·화살비·화염벽·덫·순간이동) */
  onAimCast(id: LearnableSkillId, dest: Vec2, from: Vec2): void;
  /** 돌진 중 매 프레임 */
  onDashStep(id: LearnableSkillId, x: number, y: number): void;
  /** 돌진·구르기 시작 (재사용 대기) */
  onDashStart(id: LearnableSkillId): void;
  onArriveAt(tag: unknown): void;
}

/** 구를 때 도는 축: 발에서 몇 px 위 */
const ROLL_PIVOT = 30;

type PlayerState = 'normal' | 'attack' | 'channel' | 'cast' | 'leap' | 'dash' | 'dead';

interface Action {
  spec: MeleeSpec;
  t: number;
  strikes: number;
  focus: Targetable | null;
}

export class Player {
  x = 0;
  y = 0;
  radius = PLAYER_BASE.radius;
  hp = 1;
  maxHp = 1;
  mana = 1;
  maxMana = 1;
  alive = true;
  facing: Vec2 = { x: 1, y: 0 };
  /** 지금까지 시작한 공격의 수 (파수꾼의 눈: 석상이 눈을 뜬 동안 때렸는지). 함성·오라는 세지 않는다 */
  acts = 0;
  /** 지금까지 제 발로 걸은 거리 (칸). 밀리거나 끌려간 것은 세지 않는다 */
  walked = 0;

  private state: PlayerState = 'normal';
  private action: Action | null = null;
  private approach: { spec: MeleeSpec; target: Targetable } | null = null;
  private walkTo: { x: number; y: number; tag: unknown } | null = null;
  private channelId: LearnableSkillId | null = null;
  private channelT = 0;
  /** 회전베기: 돈 시간 (공격 속도만큼 빨리 감. 그림용) */
  private spinT = 0;
  private channelTickT = 0;
  /** 회전베기: 날이 살에 박혀 회전이 밀린 시간 (판정·마나와 상관없이 그림만), 남은 멈칫 */
  private spinLag = 0;
  private biteT = 0;
  private castT = 0;
  /** 공격 박자(data/classes.ts PACE): 다음 공격까지 남은 시간(초), 기다리는 동안 누른 칸 (-1 = 기본 공격)과 기억할 시간 */
  private beatT = 0;
  private wish = { slot: -1, t: 0 };
  /** 지금 자세가 박자를 쓰는 공격인지 (큰 기술·회전베기 중에는 박자가 멈춘다) */
  private beatCast = false;
  private dash: { id: LearnableSkillId; dx: number; dy: number; left: number; speed: number } | null = null;
  /** 이번 돌진에서 지나온 거리 (구르는 각도) */
  private rollGone = 0;
  /** 시전 동작 모양: 원거리 쏘기 / 함성·주문 */
  private castPose: 'shoot' | 'spell' | 'throw' = 'spell';
  /** 방패가 날아가 있는 동안 손에 없음 */
  shieldAway = false;
  private leap: { id: LearnableSkillId; fx: number; fy: number; tx: number; ty: number; t: number; dur: number } | null = null;
  private animT = 0;
  /** 사람 모델 그림 (data/art.ts HERO_SHEETS) */
  private hero: Phaser.GameObjects.Sprite | null = null;
  private heroWeapon: Phaser.GameObjects.Sprite | null = null;
  private heroSheet: HeroSheet | null = null;
  /** 손에 든 무기 단계 (0 = 맨손) */
  private heroTier = 0;
  /** 사람 모델 보조 그림 (방패·구슬·해골·화살통) */
  private heroOff: Phaser.GameObjects.Sprite | null = null;
  /** 주문 동작 진행 계산용: 이번 주문의 처음 남은 시간 */
  private heroCastMax = 0;
  private heroPrevState = '';
  // ── 걸으면서 쏘기 (MOVE_WHILE_CAST 직업): 윗몸은 활, 다리는 걸음. data/bow.ts ──
  private heroTop: Phaser.GameObjects.Sprite | null = null;
  private heroLegs: Phaser.GameObjects.Sprite | null = null;
  private nock: Phaser.GameObjects.Image | null = null;
  /** 지금 활 자세인지: 쏜 뒤 흐른 시간, 다음 화살을 당긴 정도 (null = 아직), 겨눈 쪽. null = 활을 내리고 있음 */
  private bow: { since: number; draw: number | null; dir: Vec2 } | null = null;
  /** 걷는 방향이 겨눈 쪽과 반대면 -1 (뒷걸음) */
  private bowStep = 1;
  /** 지금 걷고 있는지 (조이스틱) */
  private bowMove = false;
  /** 걸음이 지금까지 나아간 장면 수 (쏘는 동안 느려져도 다리가 튀지 않게 이어서 센다) */
  private stride = 0;
  private strideAt = 0;
  /** 쓰러진 순간의 animT (쓰러지는 장면 진행) */
  private deathAt = 0;
  private hurtT = 0;
  private respawnT = 0;
  private moving = false;
  /** 이번 프레임에 걸었나 (발소리용) */
  get isWalking(): boolean {
    return this.moving;
  }

  private body: PlayerBody;
  private weapon: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private shield: Phaser.GameObjects.Image;
  private weaponScale = 1;
  private glowFx: Phaser.FX.Glow | null = null;
  private shineFx: Phaser.FX.Shine | null = null;
  private glowBase = 0;
  private shieldGlow: Phaser.FX.Glow | null = null;
  private shieldShine: { color: number; every: number } | null = null;
  private shieldBase = 0;
  private shieldEnhLv = 0;
  private glowPulse = false;
  private weaponEnh = 0;

  constructor(scene: Phaser.Scene, start: Vec2, private respawnPoint: Vec2, readonly cls: ClassId = 'berserker') {
    this.x = start.x;
    this.y = start.y;
    this.shadow = scene.add.image(0, 0, TEX.shadow).setDepth(LAYER.shadow);
    this.body = new PlayerBody(scene, cls);
    this.weapon = scene.add.image(0, 0, TEX.axe).setOrigin(0.5, 0.92);
    this.shield = scene.add.image(0, 0, TEX.axe).setVisible(false);
    // 사람 모델 그림 묶음이 있으면 그걸로 (몸·무기·방패 코드 그림은 숨김)
    const hs = HERO_SHEETS[cls];
    if (hs && scene.textures.exists(heroBodyKey(cls, 1))) {
      this.heroSheet = hs;
      const oy = 1 - hs.foot / hs.frameH;
      this.hero = scene.add.sprite(0, 0, heroBodyKey(cls, 1), 'idle_f_0').setOrigin(0.5, oy).setScale(0.5);
      this.sweep = new BodySweep(scene);
      // 투구 층
      if (hs.helms && scene.textures.exists(`hero_${cls}_helm1`)) {
        this.heroHelm = scene.add.sprite(0, 0, `hero_${cls}_helm1`, 'idle_f_0').setOrigin(0.5, oy).setScale(0.5).setVisible(false);
      }
      // 무기 층 (단계별 그림). 몸에 가려지는 부분은 그림에서 이미 빠져 있음
      this.heroWeapon = scene.add.sprite(0, 0, `hero_${cls}_w1`, 'idle_f_0').setOrigin(0.5, oy).setScale(0.5).setVisible(false);
      const ok0 = heroOffKey(cls, 1);
      if (ok0 && scene.textures.exists(ok0)) this.heroOff = scene.add.sprite(0, 0, ok0, 'idle_f_0').setOrigin(0.5, oy).setScale(0.5).setVisible(false);
      if (MOVE_WHILE_CAST.includes(cls)) {
        this.heroLegs = scene.add.sprite(0, 0, heroBodyKey(cls, 1), 'idle_f_0').setVisible(false);
        this.heroTop = scene.add.sprite(0, 0, heroBodyKey(cls, 1), 'idle_f_0').setVisible(false);
        if (scene.textures.exists('fx_arrow')) this.nock = scene.add.image(0, 0, 'fx_arrow').setVisible(false);
      }
    }
  }

  /** 장비에 따라 손에 든 무기·방패 그림을 바꾼다 (텍스처 키는 장면이 만들어 둔다) */
  setGear(weaponKey: string | null, twoHanded: boolean, shieldKey: string | null): void {
    if (weaponKey) this.weapon.setTexture(weaponKey).setOrigin(0.5, 0.95);
    else this.weapon.setTexture(TEX.axe).setOrigin(0.5, 0.92);
    this.weaponScale = weaponKey ? (twoHanded ? 1.35 : 1.05) : 1;
    if (shieldKey) this.shield.setTexture(shieldKey).setVisible(this.alive).setScale(0.55);
    else this.shield.setVisible(false);
  }

  /** 사람 모델 그림: 손에 든 무기 단계 (0 = 맨손) */
  /** 눌러서 걸어가는 중인지 (안내가 기다리게) */
  get isWalkingTo(): boolean {
    return !!this.walkTo;
  }

  setHeroWeapon(tier: number): void {
    if (!this.heroWeapon) return;
    const key = `hero_${this.cls}_w${tier}`;
    this.heroTier = tier > 0 && this.heroWeapon.scene.textures.exists(key) ? tier : 0;
    if (this.heroTier) this.heroWeapon.setTexture(key, this.hero!.frame.name);
  }

  /** +9 자랑 효과: 무기 불씨 · 장비 전부 +9 발밑 붉은 기운 */
  private embers: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private nineAura: Phaser.GameObjects.Image | null = null;

  private nineGold = { weapon: false, all: 0 };
  private auraMul = 1;
  private setNineFx(weaponEnh: number, allMin: number): void {
    const weapon9 = weaponEnh >= 9;
    const full = fullSetOf(allMin);
    const gold = { weapon: weaponEnh >= 10, all: full?.from ?? 0 };
    // 빛 색이 바뀌면 새로 만듦
    if (gold.weapon !== this.nineGold.weapon) {
      this.embers?.destroy();
      this.embers = null;
    }
    if (gold.all !== this.nineGold.all) {
      this.nineAura?.destroy();
      this.nineAura = null;
    }
    this.nineGold = gold;
    const scene = this.shadow.scene;
    if (!scene.textures.exists('fx_nine_ember')) {
      const c = scene.textures.createCanvas('fx_nine_ember', 8, 8)!;
      const g = c.getContext();
      const gr = g.createRadialGradient(4, 4, 0, 4, 4, 4);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 8, 8);
      c.refresh();
    }
    // (불씨 그림은 다른 곳에서 먼저 만들 수 있어서 따로 확인)
    if (!scene.textures.exists('fx_nine_aura')) {
      const a = scene.textures.createCanvas('fx_nine_aura', 128, 128)!;
      const ag = a.getContext();
      const ar = ag.createRadialGradient(64, 64, 0, 64, 64, 64);
      ar.addColorStop(0, 'rgba(255,255,255,0.9)');
      ar.addColorStop(0.5, 'rgba(255,255,255,0.35)');
      ar.addColorStop(1, 'rgba(255,255,255,0)');
      ag.fillStyle = ar;
      ag.fillRect(0, 0, 128, 128);
      a.refresh();
    }
    if (weapon9 && !this.embers) {
      const z = NINE_FX.emberZone;
      this.embers = scene.add.particles(0, 0, 'fx_nine_ember', {
        frequency: NINE_FX.emberEveryMs, quantity: 1, lifespan: NINE_FX.emberLifeMs,
        speedY: { min: -NINE_FX.emberRise.max, max: -NINE_FX.emberRise.min }, speedX: { min: -6, max: 6 },
        scale: { start: NINE_FX.emberSize, end: 0 }, alpha: { start: 0.9, end: 0 }, tint: gold.weapon ? NINE_FX.goldEmberColors : NINE_FX.emberColors, blendMode: 'ADD',
        emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(z.x, z.y, z.w, z.h) } as Phaser.Types.GameObjects.Particles.EmitZoneData,
      });
    }
    if (!weapon9 && this.embers) {
      this.embers.destroy();
      this.embers = null;
    }
    this.auraMul = full?.auraMul ?? 1;
    if (full && !this.nineAura) this.nineAura = scene.add.image(0, 0, 'fx_nine_aura').setBlendMode(Phaser.BlendModes.ADD).setTint(full.aura).setDepth(LAYER.shadow + 1);
    if (!full && this.nineAura) {
      this.nineAura.destroy();
      this.nineAura = null;
    }
  }

  /** 사람 모델: 투구 그림 */
  private heroHelm: Phaser.GameObjects.Sprite | null = null;
  private heroHelmLook = 0;
  private heroLooks: HeroLooks = { armor: 0, gloves: 0, pants: 0, boots: 0 };
  /** 사람 모델: 부위마다 따로 지나가는 강화 빛 */
  private sweep: BodySweep | null = null;
  private sweepKey: Partial<Record<SweepPart, string | null>> = {};
  private sweepEnh: Partial<Record<SweepPart, number>> = {};
  /** 입은 방어구대로 몸 그림과 부위별 빛 (빛 그림은 강화한 부위 것만 만듦) */
  private wearHero(): void {
    let old: string[] | null = null;
    if (this.hero && this.heroSheet?.looks) {
      const scene = this.hero.scene;
      const skin = heroSkin(scene, this.cls, this.heroLooks, 'field', { shine: HERO_PARTS.filter((p) => armorShineOf(this.sweepEnh[p] ?? 0)), half: !!this.heroTop });
      // 앞의 몸 그림은 한 번 더 남겨 둔다 (균열의 군주가 조금 전 내 모습을 불러낼 때 씀)
      old = [skin.body, this.hero.texture.key, ...Object.values(skin.parts)];
      if (scene.textures.exists(skin.body) && this.hero.texture.key !== skin.body) this.hero.setTexture(skin.body, this.hero.frame.name);
      if (this.heroTop && this.heroLegs) {
        old.push(this.heroTop.texture.key);
        this.halfOn = !!skin.half && scene.textures.exists(skin.half);
        if (this.halfOn) {
          old.push(skin.half!);
          this.heroTop.setTexture(skin.half!, 'top_f_4');
          this.heroLegs.setTexture(skin.half!, 'low_f_0');
        }
      }
      for (const p of HERO_PARTS) this.sweepKey[p] = skin.parts[p] ?? null;
    }
    for (const p of ['helm', 'armor', 'gloves', 'boots', 'pants'] as const) this.sweep?.set(p, this.sweepKey[p] ?? null, armorShineOf(this.sweepEnh[p] ?? 0));
    if (old) dropSkins(this.hero!.scene, 'field', old);
  }

  /** 사람 모델: 갑옷·바지·장갑·신발 모습 (0 = 안 입음, 1~3) + 투구 모습 (0 = 없음). 그림은 바로 뒤에 부르는 setEnhanceVisuals 가 바꾼다 (한 번만 만들게) */
  setHeroArmor(looks: HeroLooks, helm: number): void {
    const S = this.heroSheet;
    if (!S || !this.hero) return;
    this.heroLooks = looks;
    this.heroHelmLook = this.heroHelm ? Math.min(S.looks ?? 1, Math.max(0, helm)) : 0;
    if (this.heroHelmLook) {
      const k = `hero_${this.cls}_helm${this.heroHelmLook}`;
      this.heroHelm!.setTexture(k, this.hero.frame.name);
    }
    this.sweepKey.helm = this.heroHelmLook ? `hero_${this.cls}_helm${this.heroHelmLook}` : null;
  }

  /** 사람 모델 그림: 보조(방패 등)를 끼고 있는지 */
  setHeroOffhand(tier: number): void {
    this.heroOffOn = tier > 0 && !!this.heroOff;
    const k = heroOffKey(this.cls, tier);
    if (this.heroOff && k && this.heroOff.scene.textures.exists(k) && this.heroOff.texture.key !== k) this.heroOff.setTexture(k, this.heroOff.frame.name);
  }
  private heroOffOn = false;
  /** 윗몸·다리 그림이 준비됐는지 */
  private halfOn = false;

  /** 입은 방어구 단계에 따라 몸 그림을 바꾼다 */
  setArmorLook(looks: Partial<Record<ArmorPart, ArmorLook | null>>): void {
    this.body.setLook(looks);
  }

  /**
   * 강화 빛 효과 (설계서 10장): 무기는 실루엣 외곽선 발광, 방어구는 표면에 빛이 스쳐 지나감
   */
  setEnhanceVisuals(weaponEnh: number, parts: Record<ArmorPart, number> & { pants?: number }, shieldEnh: number, allMin = 0): void {
    this.weaponEnh = weaponEnh;
    this.setNineFx(weaponEnh, allMin);
    // 사람 모델이면 무기 층에 빛을 입힌다
    const wfx = (this.heroWeapon ?? this.weapon).preFX;
    // 방어구: 부위마다 따로, 강화 단계별 색으로 빛이 스친다
    this.body.setEnhance(parts);
    // 사람 모델: 부위마다 제 강화 색으로
    this.sweepEnh = { helm: parts.helm, armor: parts.armor, gloves: parts.gloves, boots: parts.boots, pants: parts.pants };
    this.wearHero();
    // 방패: 같은 색으로 주기적으로 번쩍
    const sfx = (this.heroOff ?? this.shield).preFX;
    if (sfx && this.shieldGlow) {
      sfx.remove(this.shieldGlow);
      this.shieldGlow = null;
    }
    const st = ENHANCE_GLOW.find((t) => shieldEnh >= t.from && shieldEnh <= t.to);
    this.shieldEnhLv = shieldEnh;
    this.shieldShine = st ? { color: st.weapon.color, every: st.armorShineEvery } : null;
    this.shieldBase = st ? 1 + st.weapon.strength * 0.35 : 0;
    if (sfx && this.shieldShine) this.shieldGlow = sfx.addGlow(this.shieldShine.color, this.shieldBase, 0, false, 0.1, 5);
    if (wfx) {
      if (this.glowFx) {
        wfx.remove(this.glowFx);
        this.glowFx = null;
      }
      if (this.shineFx) {
        wfx.remove(this.shineFx);
        this.shineFx = null;
      }
      const tier = ENHANCE_GLOW.find((t) => weaponEnh >= t.from && weaponEnh <= t.to);
      if (tier) {
        const color = tier.weapon.color;
        // 외곽선 빛: 얇게 (유저 피드백: 너무 두껍다), 늘 은은히 맥동
        this.glowBase = weaponGlowOf(weaponEnh, this.cls)!.strength;
        this.glowFx = wfx.addGlow(color, this.glowBase, 0, false, 0.1, 5);
        this.glowPulse = true;
        // 칼날 위로 빛줄기가 스쳐 지나간다 (높은 강화일수록 빠르게)
        this.shineFx = wfx.addShine(0.4 + (weaponEnh - 4) * 0.12, 0.35, 4);
      }
    }
  }

  get isChanneling(): boolean {
    return this.state === 'channel';
  }

  /** 도약·구르기 중에는 맞지 않는다 */
  get isAirborne(): boolean {
    return this.state === 'leap' || (this.state === 'dash' && this.dash?.id === 'roll');
  }

  get channelSkill(): LearnableSkillId | null {
    return this.state === 'channel' ? this.channelId : null;
  }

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
      this.leap = null;
      this.dash = null;
      this.respawnT = PLAYER_BASE.respawnDelay;
      this.body.setTint(0x502020).setRotation(1.4).setOrigin(0.5, 0.6);
      this.deathAt = this.animT;
      this.weapon.setVisible(false);
      this.shield.setVisible(false);
      return true;
    }
    return false;
  }

  /** 스킬 ID → 근접 동작 */
  private meleeSpec(id: MeleeId, w: PlayerWorld): MeleeSpec | null {
    if (id === 'basicAttack') {
      const paced = isPaced(this.cls);
      const cycle = paced ? Math.min(PACE.pose, 1 / w.attacksPerSec) : 1 / w.attacksPerSec;
      return { id, reach: BASIC_ATTACK.reach, arcDeg: BASIC_ATTACK.arcDeg, windup: cycle * BASIC_ATTACK.windupFrac, duration: cycle, hits: 1, hitInterval: 0 };
    }
    const v = w.skill(id);
    if (!v) return null;
    // 공격 속도가 스킬 동작에도 일부 적용
    const spd = Math.sqrt(w.attacksPerSec / w.baseAttacksPerSec);
    if ((v.p.hits ?? 1) <= 1) {
      return { id, reach: v.p.reach, arcDeg: v.p.arcDeg ?? 0, windup: (v.p.windup ?? 0.12) / spd, duration: (v.p.swingTime ?? 0.4) / spd, hits: 1, hitInterval: 0 };
    }
    const hits = Math.round(v.p.hits);
    const windup = 0.1 / spd;
    const interval = v.p.hitInterval / spd;
    return { id, reach: v.p.reach, arcDeg: v.p.arcDeg, windup, duration: windup + interval * hits + 0.12, hits, hitInterval: interval };
  }

  update(dt: number, input: InputState, w: PlayerWorld): void {
    this.animT += dt;
    this.hurtT -= dt;
    this.tickBeat(dt, input, w);

    if (this.state === 'dead') {
      this.respawnT -= dt;
      if (this.respawnT <= 0) this.respawn();
      this.render();
      return;
    }

    // 조이스틱 → 월드 방향
    let mv: Vec2 = { x: 0, y: 0 };
    if (input.moveStrength > 0.05) {
      const wd = screenDirToWorld(input.moveX, input.moveY);
      const n = normalize(wd.x, wd.y);
      mv = { x: n.x * input.moveStrength, y: n.y * input.moveStrength };
      this.walkTo = null;
    }
    const hasMove = mv.x !== 0 || mv.y !== 0;
    if (this.heroTop) this.tickBow(dt, input, w, mv);

    // ── 도약 중 ──
    if (this.state === 'leap' && this.leap) {
      const L = this.leap;
      L.t += dt;
      const t = Math.min(1, L.t / L.dur);
      this.x = L.fx + (L.tx - L.fx) * t;
      this.y = L.fy + (L.ty - L.fy) * t;
      if (t >= 1) {
        this.state = 'normal';
        this.leap = null;
        w.onLeapLand(L.id, this.x, this.y);
      }
      this.render();
      return;
    }

    // ── 돌진·구르기 중 ──
    if (this.state === 'dash' && this.dash) {
      const D = this.dash;
      const step = Math.min(D.left, D.speed * dt);
      const bx = this.x;
      const by = this.y;
      moveWithCollision(w.grid, this, D.dx * step, D.dy * step, this.radius);
      D.left -= step;
      this.rollGone += step;
      w.onDashStep(D.id, this.x, this.y);
      // 막혀서 못 가면 끝
      if (D.left <= 0.01 || (dt > 0 && Math.hypot(this.x - bx, this.y - by) < step * 0.3)) {
        this.state = 'normal';
        this.dash = null;
      }
      this.render();
      return;
    }

    // ── 시전 동작 (함성·오라) ──
    if (this.state === 'cast') {
      this.castT -= dt;
      this.moving = false;
      // MOVE_WHILE_CAST 에 있는 직업만 쏘는 동안에도 걸을 수 있다 (느리게). 나머지는 멈춰서 쏨
      if (MOVE_WHILE_CAST.includes(this.cls) && hasMove) this.move(w.grid, normalize(mv.x, mv.y), w.moveSpeed * BOW.walk, dt);
      if (this.castT <= 0) {
        this.state = 'normal';
        this.beatCast = false;
      } else {
        this.render();
        return;
      }
    }

    // ── 채널링 (회전베기) ──
    const channelSlot = w.slots.findIndex((id) => id && SKILLS[id].kind === 'channel' && w.skill(id));
    const channelHeld = channelSlot >= 0 && input.skillHeld[channelSlot];
    if (channelHeld && this.state !== 'attack') {
      if (this.state !== 'channel') {
        // 첫 타격 마나가 있어야 시작
        const id = w.slots[channelSlot]!;
        const v0 = w.skill(id)!;
        if (this.mana >= v0.mana / v0.p.tickRate) {
          this.channelId = id;
          this.channelTickT = 0;
          this.channelT = 0;
          this.spinT = 0;
          this.spinLag = 0;
          this.biteT = 0;
          this.state = 'channel';
        }
      }
      if (this.state === 'channel') {
        this.approach = null;
        this.walkTo = null;
      }
    } else if (this.state === 'channel' && !channelHeld) {
      this.state = 'normal';
    }

    this.moving = false;
    if (this.state === 'channel' && this.channelId) {
      const v = w.skill(this.channelId)!;
      // 타격할 때마다 마나 소모. 오래 돌수록 비싸진다 (manaRamp). 모자라면 멈춤
      let stop = false;
      if (dt > 0) {
        // 공격 속도가 빠르면 더 빨리 돌고 더 자주 벤다 (유저 12-30). 다른 스킬 동작처럼 절반쯤만
        const spd = Math.sqrt(w.attacksPerSec / w.baseAttacksPerSec);
        this.channelT += dt;
        this.spinT += dt * spd;
        this.channelTickT -= dt * spd;
        if (this.biteT > 0) {
          this.biteT -= dt;
          this.spinLag += dt * spd;
        } else this.spinLag = Math.max(0, this.spinLag - dt * (FEEL.whirl.catchUp - 1));
        if (this.channelTickT <= 0) {
          const ramp = Math.min(v.p.manaRampMax ?? 1, 1 + (v.p.manaRamp ?? 0) * this.channelT);
          if (w.spendMana((v.mana / v.p.tickRate) * ramp)) {
            this.channelTickT += 1 / v.p.tickRate;
            this.acts++;
            w.onChannelTick(this.channelId);
          } else stop = true;
        }
      }
      if (stop) {
        this.state = 'normal';
      } else {
        if (hasMove) {
          this.move(w.grid, mv, w.moveSpeed * v.p.moveSpeedMul, dt);
          this.facing = normalize(mv.x, mv.y);
        }
        this.render();
        return;
      }
    }

    // ── 근접 공격 진행 중 ──
    if (this.state === 'attack' && this.action) {
      const a = this.action;
      a.t += dt;
      while (a.strikes < a.spec.hits && a.t >= a.spec.windup + a.strikes * a.spec.hitInterval) {
        w.onMeleeStrike(a.spec, a.strikes, this.facing, a.focus);
        a.strikes++;
      }
      if (a.t >= a.spec.duration) {
        this.action = null;
        this.state = 'normal';
        this.beatCast = false;
      } else {
        this.render();
        return;
      }
    }

    // ── 새 행동 ──
    let want: MeleeSpec | null = null;
    let wantCost = 0;
    let tapped = false;
    for (let i = 0; i < w.slots.length; i++) {
      const id = w.slots[i];
      if (!id) continue;
      const def = SKILLS[id];
      const v = w.skill(id);
      if (!v) continue;
      if (w.cooldownLeft(id) > 0) continue;
      const paced = isPacedSkill(id);
      const wait = paced && this.beatT > 0;
      const pressed = input.skillPressed[i] || (paced && this.wish.t > 0 && this.wish.slot === i);
      if (def.kind === 'melee' && (input.skillHeld[i] || pressed)) {
        if (want) continue;
        want = this.meleeSpec(id as MeleeId, w);
        wantCost = v.mana;
        tapped = pressed;
        // 박자를 기다리는 동안에는 다른 칸의 큰 기술이 나갈 수 있게 계속 본다
        if (wait) continue;
        break;
      }
      if (wait) continue;
      const spd = Math.sqrt(w.attacksPerSec / w.baseAttacksPerSec);
      // 투사체·번개: 누르고 있으면 계속 쏜다
      if ((def.kind === 'projectile' || def.kind === 'chain') && (input.skillHeld[i] || pressed)) {
        if ((!v.p.hpCostPct || w.spendHp(v.p.hpCostPct)) && w.spendMana(v.mana)) {
          const aim = this.rangedAim(w, mv, v.p.range ?? 10);
          this.facing = aim.dir;
          this.state = 'cast';
          this.castPose = id === 'shieldThrow' ? 'throw' : 'shoot';
          this.castT = paced ? this.startBeat(w) : (v.p.castTime ?? 0.4) / spd;
          this.walkTo = null;
          this.approach = null;
          this.acts++;
          w.onShoot(id, aim.dir, aim.focus);
          this.loose(aim.dir);
          this.render();
          return;
        }
        continue;
      }
      // 돌진·구르기
      if (def.kind === 'dash' && input.skillPressed[i]) {
        if (w.spendMana(v.mana)) {
          this.acts++;
          let dir: Vec2;
          if (hasMove) dir = normalize(mv.x, mv.y);
          else if (id === 'roll') {
            // 조이스틱이 없으면 가장 가까운 적의 반대쪽으로
            const ti = pickSoftTarget(this, w.targets, 8, null);
            dir = ti >= 0 ? normalize(this.x - w.targets[ti].x, this.y - w.targets[ti].y) : { x: -this.facing.x, y: -this.facing.y };
          } else {
            const ti = pickSoftTarget(this, w.targets, v.p.range, null);
            dir = ti >= 0 ? normalize(w.targets[ti].x - this.x, w.targets[ti].y - this.y) : this.facing;
          }
          if (id !== 'roll') this.facing = dir;
          this.state = 'dash';
          this.dash = { id, dx: dir.x, dy: dir.y, left: v.p.range, speed: v.p.speed };
          w.onDashStart(id);
          this.rollGone = 0;
          if (id === 'roll') this.facing = dir;
          this.walkTo = null;
          this.approach = null;
          this.render();
          return;
        }
        continue;
      }
      if ((def.kind === 'shout' || def.kind === 'aura' || def.kind === 'storm' || def.kind === 'hammers') && input.skillPressed[i]) {
        // 오라는 켜고 끌 때 마나를 쓰지 않는다 (켜둔 동안 초당 소모)
        if (w.spendMana(def.kind === 'aura' ? 0 : v.mana)) {
          this.castPose = 'spell';
          this.state = 'cast';
          this.castT = SKILL_BALANCE.limits.minCast / spd;
          this.walkTo = null;
          this.approach = null;
          if (def.kind === 'storm' || def.kind === 'hammers') this.acts++;
          w.onInstant(id);
          this.render();
          return;
        }
      }
      if (def.aim && input.skillReleased[i]) {
        const dest = this.aimTarget(id, v, input, i, w, mv);
        if (dest && w.spendMana(v.mana)) {
          this.acts++;
          this.walkTo = null;
          this.approach = null;
          if (def.kind === 'leap') {
            this.facing = normalize(dest.x - this.x, dest.y - this.y);
            this.state = 'leap';
            this.leap = { id, fx: this.x, fy: this.y, tx: dest.x, ty: dest.y, t: 0, dur: v.p.airTime };
            w.onDashStart(id); // 재사용 대기 (스킬 창에는 나오는데 처음부터 걸리지 않던 것)
          } else if (def.kind === 'blink') {
            const from = { x: this.x, y: this.y };
            this.x = dest.x;
            this.y = dest.y;
            w.onAimCast(id, dest, from);
          } else if (def.kind === 'area' || def.kind === 'trap') {
            this.facing = normalize(dest.x - this.x, dest.y - this.y);
            this.state = 'cast';
            this.castPose = 'spell';
            this.castT = SKILL_BALANCE.limits.minCast / spd;
            w.onAimCast(id, dest, { x: this.x, y: this.y });
            if (def.kind === 'area') this.loose(this.facing);
          } else {
            this.facing = normalize(dest.x - this.x, dest.y - this.y);
            this.state = 'cast';
            this.castT = SKILL_BALANCE.limits.minCast / spd;
            w.onLine(id, this.facing);
          }
          this.render();
          return;
        }
      }
    }
    // 원거리 기본 공격 (마법사·궁수)
    const paced = isPaced(this.cls);
    const basicTap = input.attackPressed || (paced && this.wish.t > 0 && this.wish.slot < 0);
    const basicReady = !paced || this.beatT <= 0;
    if (w.basicKind !== 'melee' && basicReady && (input.attackHeld || basicTap)) {
      const aim = this.rangedAim(w, mv, 10);
      this.facing = aim.dir;
      this.state = 'cast';
      this.castPose = 'shoot';
      this.castT = paced ? this.startBeat(w) : 1 / w.attacksPerSec;
      this.walkTo = null;
      this.approach = null;
      this.acts++;
      w.onShoot('basicAttack', aim.dir, aim.focus);
      this.loose(aim.dir);
      this.render();
      return;
    }
    if (!want && w.basicKind === 'melee' && (input.attackHeld || basicTap)) {
      want = this.meleeSpec('basicAttack', w);
      tapped = basicTap;
    }

    if (want) {
      this.walkTo = null;
      const ti = pickSoftTarget(this, w.targets, BASIC_ATTACK.acquireRange, hasMove ? mv : null);
      const target = ti >= 0 ? w.targets[ti] : null;
      const gap = target ? Math.hypot(target.x - this.x, target.y - this.y) - target.radius - this.radius : null;
      const todo = meleeIntent(hasMove, gap, want.reach, tapped);
      // 박자를 기다리는 동안에는 때리지 않고, 다가가거나 걷기만 한다
      const ready = !isPaced(this.cls) || this.beatT <= 0;
      if (ready && todo === 'swing' && hasMove) this.facing = normalize(mv.x, mv.y);
      if (todo === 'strike' || todo === 'swing') {
        if (ready) this.startAction(want, target, wantCost, w);
      } else if (todo === 'approach') this.approach = { spec: want, target: target! };
    }

    if (this.state === 'normal') {
      // 스스로 다가가다가도 조이스틱을 밀면 바로 조이스틱대로 걷는다 (예전엔 공격을 누른 채 밀면 제자리에 멈췄다)
      if (this.approach && (!this.approach.target.alive || hasMove || !want)) this.approach = null;
      if (this.approach) {
        const t = this.approach.target;
        const d = Math.hypot(t.x - this.x, t.y - this.y) - t.radius - this.radius;
        if (d <= this.approach.spec.reach * STRIKE_REACH) {
          const spec = this.approach.spec;
          this.approach = null;
          if (!isPaced(this.cls) || this.beatT <= 0) this.startAction(spec, t, wantCost, w);
        } else {
          const dir = normalize(t.x - this.x, t.y - this.y);
          this.facing = dir;
          this.move(w.grid, dir, w.moveSpeed, dt);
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
          this.move(w.grid, dir, w.moveSpeed, dt);
        }
      } else if (hasMove) {
        this.facing = normalize(mv.x, mv.y);
        this.move(w.grid, mv, w.moveSpeed, dt);
      }
    }
    this.render();
  }

  /** 화살을 놓았다 (그림) */
  private loose(dir: Vec2): void {
    if (!this.heroTop) return;
    this.bow = { since: 0, draw: null, dir };
    this.moving = this.bowMove; // 쏘는 순간에도 다리는 이어서 걷는다 (한 장면만 선 자세가 끼면 깜빡인다)
  }

  /** 활 자세 (그림만, 쏘는 때와 맞는 때는 그대로): 쏜 뒤 잠깐 겨눈 채로 있고, 계속 쏘는 중이면 다음 화살이 나가기 조금 전부터 당긴다 */
  private tickBow(dt: number, input: InputState, w: PlayerWorld, mv: Vec2): void {
    const b = this.bow;
    const hasMove = mv.x !== 0 || mv.y !== 0;
    this.bowMove = hasMove;
    if (b) b.since += dt;
    if (this.state !== 'normal' && !(this.state === 'cast' && b)) {
      this.bow = null;
      return;
    }
    const held = (input.attackHeld && w.basicKind === 'arrow') || w.slots.some((id, i) => !!id && input.skillHeld[i] && SKILLS[id].kind === 'projectile' && isPacedSkill(id));
    const lead = Math.min(BOW.draw, BOW.drawShare / w.attacksPerSec);
    const left = this.beatT;
    if (held && left > 0 && left <= lead) {
      const dir = this.rangedAim(w, mv, 10).dir;
      this.bow = { since: b?.since ?? 9, draw: 1 - left / lead, dir };
    } else if (b) {
      b.draw = null;
      // 걷는 중에는 쏜 뒤 활을 내리고 달린다. 다시 당길 때까지 잠깐이거나 서 있으면 계속 겨눈다
      const wait = held && left > 0 && (!hasMove || left - lead < BOW.keep);
      if (this.state !== 'cast' && !wait) this.bow = null;
    }
    if (this.bow) this.bowStep = hasMove && mv.x * this.bow.dir.x + mv.y * this.bow.dir.y < -0.25 * Math.hypot(mv.x, mv.y) ? -1 : 1;
  }

  /** 공격 박자: 남은 시간을 줄이고, 기다리는 동안 새로 누른 것을 잠깐 기억한다 */
  private tickBeat(dt: number, input: InputState, w: PlayerWorld): void {
    if (!isPaced(this.cls)) return;
    // 큰 기술을 쓰거나 도는 동안에는 박자가 멈춘다 (안 그러면 그 사이에 일반 스킬이 예전보다 더 끼어 나가 마나와 피해가 늘어남)
    if (this.state !== 'channel' && (this.state !== 'cast' || this.beatCast)) this.beatT = Math.max(0, this.beatT - dt);
    this.wish.t -= dt;
    if (input.attackPressed) this.wish = { slot: -1, t: PACE.remember };
    w.slots.forEach((id, i) => {
      if (id && input.skillPressed[i] && isPacedSkill(id)) this.wish = { slot: i, t: PACE.remember };
    });
  }

  /** 한 번 쏨: 다음 박자를 시작하고 자세로 멈춰 있을 시간을 돌려준다 */
  private startBeat(w: PlayerWorld): number {
    this.beatT = 1 / w.attacksPerSec;
    this.beatCast = true;
    this.wish.t = 0;
    return Math.min(PACE.pose, this.beatT);
  }

  /** 위치 지정 스킬의 목표 지점. 끌어서 조준했으면 그 위치, 아니면 가까운 적 → 조이스틱 방향 → 바라보는 방향 */
  private aimTarget(id: LearnableSkillId, v: SkillValues, input: InputState, slot: number, w: PlayerWorld, mv: Vec2): Vec2 | null {
    const range = v.p.range ?? v.p.count * v.p.spacing;
    let dir: Vec2;
    let dist = range;
    const aim = input.aim[slot];
    if (aim.active && aim.amount > 0.05) {
      const wd = screenDirToWorld(aim.dx, aim.dy);
      dir = normalize(wd.x, wd.y);
      dist = range * aim.amount;
    } else {
      const ti = pickSoftTarget(this, w.targets, range, mv.x || mv.y ? mv : null);
      if (ti >= 0) {
        const t = w.targets[ti];
        dir = normalize(t.x - this.x, t.y - this.y);
        dist = Math.min(range, Math.hypot(t.x - this.x, t.y - this.y));
      } else if (mv.x || mv.y) {
        dir = normalize(mv.x, mv.y);
      } else {
        dir = this.facing;
      }
    }
    if (SKILLS[id].kind !== 'leap' && SKILLS[id].kind !== 'blink') return { x: this.x + dir.x * dist, y: this.y + dir.y * dist };
    // 도약: 막힌 곳이면 걸을 수 있는 곳까지 당긴다
    for (let d = dist; d >= 0; d -= 0.25) {
      const p = { x: this.x + dir.x * d, y: this.y + dir.y * d };
      if (this.clear(w.grid, p)) return p;
    }
    return null;
  }

  /** 원거리 조준: 조이스틱 방향을 우선한 가까운 적, 없으면 조이스틱·바라보는 방향 */
  private rangedAim(w: PlayerWorld, mv: Vec2, range: number): { dir: Vec2; focus: Targetable | null } {
    const hasMove = mv.x !== 0 || mv.y !== 0;
    // 이동 방향 쪽 적을 먼저, 없으면 사거리 안 아무 적이나 (도망치면서도 뒤의 적을 쏜다)
    let ti = pickSoftTarget(this, w.targets, range, hasMove ? mv : null);
    if (ti < 0 && hasMove) ti = pickSoftTarget(this, w.targets, range, null);
    if (ti >= 0) {
      const t = w.targets[ti];
      return { dir: normalize(t.x - this.x, t.y - this.y), focus: t };
    }
    return { dir: hasMove ? normalize(mv.x, mv.y) : this.facing, focus: null };
  }

  private clear(g: Grid, p: Vec2): boolean {
    const r = this.radius;
    return isWalkable(g, p.x, p.y) && isWalkable(g, p.x + r, p.y) && isWalkable(g, p.x - r, p.y) && isWalkable(g, p.x, p.y + r) && isWalkable(g, p.x, p.y - r);
  }

  private move(grid: Grid, dir: Vec2, speed: number, dt: number) {
    moveWithCollision(grid, this, dir.x * speed * dt, dir.y * speed * dt, this.radius);
    this.walked += Math.hypot(dir.x, dir.y) * speed * dt;
    this.moving = true;
  }

  /** 눌러 두었던 공격과 다가가던 것을 잊는다 (손을 뗐는데 뒤늦게 나가지 않게) */
  forget(): void {
    this.wish.t = 0;
    this.approach = null;
  }

  private startAction(spec: MeleeSpec, focus: Targetable | null, cost: number, w: PlayerWorld) {
    if (cost > 0 && !w.spendMana(cost)) {
      // 마나가 없으면 기본 공격으로 대신
      if (spec.id !== 'basicAttack') {
        const basic = this.meleeSpec('basicAttack', w);
        if (basic) this.startAction(basic, focus, 0, w);
      }
      return;
    }
    if (isPaced(this.cls)) this.startBeat(w);
    if (focus) this.facing = normalize(focus.x - this.x, focus.y - this.y);
    this.acts++;
    this.action = { spec, t: 0, strikes: 0, focus };
    this.state = 'attack';
  }

  private respawn() {
    this.x = this.respawnPoint.x;
    this.y = this.respawnPoint.y;
    this.hp = this.maxHp;
    this.mana = this.maxMana;
    this.alive = true;
    this.state = 'normal';
    this.body.clearTint().setRotation(0).setOrigin(0.5, 0.95);
    this.weapon.setVisible(true);
    if (this.shield.texture.key !== TEX.axe) this.shield.setVisible(true);
  }

  /** 지금 몸 장면 (과거의 나: 균열의 군주 기술) */
  ghost(): { key: string; frame: string | number; flip: boolean; scale: number } | null {
    const h = this.hero;
    return h && (h.visible || this.heroTop?.visible) ? { key: h.texture.key, frame: h.frame.name, flip: h.flipX, scale: h.scaleX } : null;
  }

  ghostOrigin(): { x: number; y: number } {
    return { x: this.hero?.originX ?? 0.5, y: this.hero?.originY ?? 1 };
  }

  screenPos(): { sx: number; sy: number } {
    return { sx: isoX(this.x, this.y), sy: isoY(this.x, this.y) };
  }

  /** 지금 보이는 몸 그림 겹들 (잔상용: render/skillFx.ts echo) */
  /** 멈춘 화면에서 캐릭터를 감춘다 (연출이 몸 그림을 따로 그릴 때). 다시 움직이면 저절로 보임 */
  hide(): void {
    for (const o of [this.hero, this.heroTop, this.heroLegs, this.nock, this.heroHelm, this.heroWeapon, this.heroOff, this.shadow, this.nineAura]) o?.setVisible(false);
    this.sweep?.update(null, 0, 0, 1, 0, () => {});
  }

  /** 게임이 멈춘 연출에서: 그 자리에 서서 화면의 한 점을 바라본다 */
  standFacing(sx: number, sy: number): void {
    const dx = sx - isoX(this.x, this.y);
    const dy = (sy - isoY(this.x, this.y)) * 2; // 화면 → 땅
    const n = Math.hypot(dx, dy) || 1;
    this.facing = { x: (dx / n + dy / n) * Math.SQRT1_2, y: (dy / n - dx / n) * Math.SQRT1_2 };
    this.state = 'normal';
    this.moving = false;
    this.render();
  }

  bodyLayers(): BodyLayer[] {
    const out: BodyLayer[] = [];
    for (const o of [this.heroLegs, this.hero, this.heroTop, this.heroHelm, this.heroWeapon, this.heroOff]) {
      if (!o?.visible) continue;
      out.push({ key: o.texture.key, frame: o.frame.name, x: o.x, y: o.y, flip: o.flipX, ox: o.originX, oy: o.originY, scaleX: o.scaleX, scaleY: o.scaleY, rot: o.rotation, depth: o.depth });
    }
    return out;
  }

  /** 회전베기가 살을 벴다: 회전만 잠깐 멈칫 */
  spinBite(): void {
    this.biteT = FEEL.whirl.bite;
  }

  /** 회전베기로 지금까지 돈 바퀴 수 (그림) */
  private get spinTurns(): number {
    return (this.spinT - this.spinLag) * (this.channelId ? SKILLS[this.channelId].params.spinsPerSec?.base ?? 3 : 3);
  }

  /** 무기 자국을 그릴 자리 (render/bladeTrail.ts): 지금 그려진 캐릭터의 발 위치·방향 */
  bladeBase(): BladeBase {
    const fs = worldDirToScreen(this.facing.x, this.facing.y);
    const spinning = this.state === 'channel' && !!this.channelId;
    const h = this.hero;
    return {
      x: h ? h.x : isoX(this.x, this.y), y: h ? h.y : isoY(this.x, this.y), depth: h ? h.depth : depthOf(this.x, this.y),
      back: fs.y < -0.1, flip: fs.x < 0,
      turns: spinning ? this.spinTurns : null,
    };
  }

  /** 도약 진행 (0~1), 도약 중이 아니면 -1 */
  get leapK(): number {
    return this.state === 'leap' && this.leap ? Math.min(1, this.leap.t / this.leap.dur) : -1;
  }

  /** 돌진·구르기·도약 중인 스킬 (잔상 색을 고르려고) */
  get rushing(): LearnableSkillId | null {
    return this.state === 'dash' ? (this.dash?.id ?? null) : this.state === 'leap' ? (this.leap?.id ?? null) : null;
  }

  private render() {
    this.renderParts();
    if (this.hero) this.renderHero();
  }

  /** 사람 모델 그림: 상태·방향에 맞는 줄과 장면을 고른다 (무기는 그림 안 손에 쥐어져 있음) */
  private renderHero() {
    const h = this.hero!;
    const wpn = this.heroWeapon!;
    const S = this.heroSheet!;
    this.body.container.setVisible(false);
    this.weapon.setVisible(false);
    this.shield.setVisible(false);
    const sx = isoX(this.x, this.y);
    const sy = isoY(this.x, this.y);
    const aiming = !!this.bow && this.halfOn && (this.state === 'normal' || this.state === 'cast');
    // 걸음: 쏘는 동안에는 천천히, 뒷걸음이면 거꾸로
    this.stride += (this.animT - this.strideAt) * (S.anims.walk.fps ?? 12) * (aiming ? this.bowStep * (this.state === 'cast' ? BOW.legs : 1) : 1);
    this.strideAt = this.animT;
    this.heroTop?.setVisible(aiming);
    this.heroLegs?.setVisible(aiming);
    h.setVisible(!aiming);
    if (aiming) {
      this.renderAim(sx, sy);
      return;
    }
    this.nock?.setVisible(false);
    const fs = worldDirToScreen(this.facing.x, this.facing.y);
    let dir: 'f' | 'b' = fs.y < -0.1 ? 'b' : 'f';
    let anim: HeroAnim = 'idle';
    let k = 0; // 0~1 진행
    let lift = 0;
    let flip = fs.x < 0;
    let depth = depthOf(this.x, this.y);
    // 몸 전체를 기울이거나(rot) 앞으로 내미는(ox·oy) 자세
    let rot = 0;
    let ox = 0;
    let oy = 0;
    let fixed = -1;
    let roll = false;
    if (this.state === 'dead') {
      anim = 'death';
      k = Math.min(0.999, (this.animT - this.deathAt) / 0.9);
      depth = LAYER.corpse + 1;
    } else if (this.state === 'attack' && this.action) {
      const a = this.action;
      anim = a.spec.id === 'smash' ? 'smash' : 'attack';
      if (a.spec.hits > 1) {
        // 연타: 맞는 순간마다 도끼가 내려와 있게 (장면 2번 = 찍는 순간)
        const HIT = 0.28;
        const last = a.spec.windup + a.spec.hitInterval * (a.spec.hits - 1);
        if (a.t < a.spec.windup) k = (HIT * a.t) / a.spec.windup;
        else if (a.t < last) k = (HIT + (a.t - a.spec.windup) / a.spec.hitInterval) % 1;
        else k = Math.min(0.999, HIT + ((1 - HIT) * (a.t - last)) / Math.max(0.05, a.spec.duration - last));
      } else if (S.hitAt) k = Math.min(0.999, a.t < a.spec.windup ? (S.hitAt * a.t) / a.spec.windup : S.hitAt + ((1 - S.hitAt) * (a.t - a.spec.windup)) / Math.max(0.05, a.spec.duration - a.spec.windup));
      else k = Math.min(0.999, a.t / a.spec.duration);
      if (a.spec.id === 'shieldBash' && S.anims.bash) {
        // 방패치기: 방패를 뻗으며 몸째 들이받음
        anim = 'bash';
        const w = a.spec.windup;
        const q = a.t < w ? -0.35 * (a.t / w) : Math.max(0, 1 - (a.t - w) / Math.max(0.05, a.spec.duration - w));
        const n = Math.hypot(fs.x, fs.y) || 1;
        ox = (fs.x / n) * 20 * q;
        oy = (fs.y / n) * 20 * q;
      }
    } else if (this.state === 'channel') {
      // 회전베기: 한 바퀴 돌아가는 장면을 회전 속도에 맞춰
      anim = 'spin';
      dir = 'f';
      flip = false;
      const turns = this.spinTurns;
      k = turns - Math.floor(turns);
    } else if (this.state === 'leap' && this.leap) {
      // 도약·도약 강타: 뛰어들며 내려찍기
      const t = Math.min(1, this.leap.t / this.leap.dur);
      lift = Math.sin(t * Math.PI) * 40;
      anim = 'leap';
      k = Math.min(0.999, t);
    } else if (this.state === 'cast' && this.moving) {
      // 쏘면서 걷는 중: 서서 쏘는 자세로 미끄러지지 않게 걷는 동작으로 (유저: 궁수가 활 쏘는 자세로 미끄러짐)
      anim = 'walk';
      k = this.walkK;
    } else if (this.state === 'cast') {
      // 주문·활쏘기·함성: 주문 동작이 있으면 그걸로, 없으면 공격 동작을 주문 시간에 맞춰 한 번
      anim = this.castPose === 'throw' && S.anims.bash ? 'bash' : S.anims.cast ? 'cast' : 'attack';
      if (this.castT > this.heroCastMax || this.heroPrevState !== 'cast') this.heroCastMax = Math.max(0.01, this.castT);
      k = Math.min(0.999, Math.max(0, 1 - this.castT / this.heroCastMax));
    } else if (this.state === 'dash' && this.dash?.id === 'roll') {
      // 구르기: 웅크린 장면을 몸 가운데를 축으로 한 바퀴 굴린다
      anim = 'walk';
      fixed = 1;
      roll = true;
      const total = this.dash.left + this.rollGone;
      rot = (fs.x < 0 ? -1 : 1) * Math.PI * 2 * (total > 0 ? this.rollGone / total : 0);
      lift = 4;
    } else if (this.state === 'dash' && S.anims.bash) {
      // 방패 돌진: 방패를 앞세우고 몸을 실은 장면으로
      anim = 'bash';
      fixed = 3;
    } else if (this.moving || this.state === 'dash') {
      anim = 'walk';
      k = this.walkK;
    } else if (this.hurtT > 0) {
      anim = 'hit';
      k = Math.min(0.999, 1 - this.hurtT / PLAYER_BASE.hurtFlash);
    }
    this.heroPrevState = this.state;
    // 이 직업에 없는 동작 (도약·회전베기·내려찍기 등) → 공격 동작
    if (!S.anims[anim]) anim = 'attack';
    const n = S.anims[anim]!.n;
    const still = anim === 'idle' ? S.idleFrom ?? 'idle_0' : undefined;
    // 내려찍기·도약은 장면 순서를 다시 짬 (들어 올림 → 찍음). 표는 data/art.ts
    const seq = S.order?.[anim];
    const name = still ? still.replace('_', `_${dir}_`) : seq ? seq[Math.min(seq.length - 1, Math.floor(k * seq.length))].replace('_', `_${dir}_`) : `${anim}_${dir}_${fixed >= 0 ? Math.min(n - 1, fixed) : Math.min(n - 1, Math.floor(k * n))}`;
    // 서기는 한 장면에 멈춰 두고, 발을 붙인 채 모든 층이 똑같이 숨쉬게
    const br = still ? heroBreath(this.animT) : null;
    if (br) rot = br.rot;
    const breathe = 0.5 * (br?.sy ?? 1);
    const footY = 1 - S.foot / S.frameH;
    const originY = roll ? footY - ROLL_PIVOT / (S.frameH * 0.5) : footY;
    for (const o of [h, wpn, this.heroHelm, this.heroOff]) o?.setScale(0.5, breathe).setOrigin(0.5, originY).setRotation(rot);
    const px = sx + ox;
    const py = sy - lift + oy - (roll ? ROLL_PIVOT : 0);
    h.setFrame(name).setPosition(px, py).setDepth(depth).setFlipX(flip);
    if (this.hurtT > 0 || this.state === 'dead') h.setTint(this.state === 'dead' ? 0x806060 : 0xff6060);
    else h.clearTint();
    wpn.setVisible(this.heroTier > 0);
    if (this.heroTier > 0) wpn.setFrame(name).setPosition(px, py).setDepth(depth + 0.01).setFlipX(flip);
    if (this.heroHelm) {
      this.heroHelm.setVisible(this.heroHelmLook > 0);
      if (this.heroHelmLook > 0) {
        this.heroHelm.setFrame(name).setPosition(px, py).setDepth(depth + 0.003).setFlipX(flip);
        if (this.hurtT > 0 || this.state === 'dead') this.heroHelm.setTint(this.state === 'dead' ? 0x806060 : 0xff6060);
        else this.heroHelm.clearTint();
      }
    }
    // 방어구 강화 빛: 부위마다 제 때에 제 강화 색의 빛 띠가 스쳐 지나간다
    this.sweep?.update(this.state === 'dead' || roll ? null : this.animT, sx, sy - lift, 100, depth, (s) => s.setFrame(name).setPosition(px, py).setScale(0.5, breathe).setOrigin(0.5, originY).setRotation(rot).setFlipX(flip));
    if (this.heroOff) {
      const on = this.heroOffOn && !this.shieldAway;
      this.heroOff.setVisible(on);
      if (on) this.heroOff.setFrame(name).setPosition(px, py).setDepth(S.offBehind && dir === 'b' ? depth - 0.002 : depth + 0.005).setFlipX(flip);
    }
  }

  /** 걷는 장면의 진행 (0~1) */
  private get walkK(): number {
    const n = this.heroSheet!.anims.walk.n;
    return (((this.stride % n) + n) % n) / n;
  }

  /** 활을 겨눈 모습: 다리는 걷는(또는 선) 장면, 윗몸은 쏘는 장면을 엉덩이에 맞춰 겹치고, 윗몸과 든 것을 한 덩어리로 젖혔다 튕긴다 */
  private renderAim(sx: number, sy: number): void {
    const S = this.heroSheet!;
    const b = this.bow!;
    const fs = worldDirToScreen(b.dir.x, b.dir.y);
    const d = fs.y < -0.1 ? 'b' : 'f';
    const flip = fs.x < 0;
    const side = flip ? -1 : 1;
    const H = BOW.hip[d];
    const pose = bowPose(b.since, b.draw);
    const step = Math.floor(this.walkK * S.anims.walk.n) % S.anims.walk.n;
    const depth = depthOf(this.x, this.y);
    const tint = this.hurtT > 0 ? 0xff6060 : null;
    const paint = (o: Phaser.GameObjects.Sprite) => (tint === null ? o.clearTint() : o.setTint(tint));
    const foot = S.frameH - S.foot;
    // 숨긴 온몸 그림도 비슷한 장면으로 맞춰 둔다 (과거의 나 기술이 이 그림을 빌려 쓴다)
    this.hero!.setFrame(this.moving ? `walk_${d}_${step}` : `attack_${d}_${pose.frame}`).setOrigin(0.5, foot / S.frameH).setScale(0.5).setRotation(0).setPosition(sx, sy).setFlipX(flip);
    paint(this.heroLegs!.setFrame(this.moving ? `low_${d}_${step}` : `stand_${d}`).setOrigin(0.5, foot / S.frameH).setScale(0.5).setPosition(sx, sy).setRotation(0).setFlipX(flip).setDepth(depth - 0.001));
    // 윗몸: 엉덩이를 축으로
    const hip = this.moving ? H.walk[step] : H.aim;
    const n = Math.hypot(fs.x, fs.y) || 1;
    const px = sx + side * (hip[0] - S.frameW / 2) * 0.5 + (fs.x / n) * pose.push * 0.5;
    const py = sy + (hip[1] - foot) * 0.5 + (fs.y / n) * pose.push * 0.5;
    const rot = side * pose.lean;
    const name = `attack_${d}_${pose.frame}`;
    const top = (o: Phaser.GameObjects.Sprite, frame = name) => o.setFrame(frame).setOrigin(H.aim[0] / S.frameW, H.aim[1] / S.frameH).setScale(0.5).setPosition(px, py).setRotation(rot).setFlipX(flip);
    paint(top(this.heroTop!, `top_${d}_${pose.frame}`).setDepth(depth));
    const wpn = this.heroWeapon!.setVisible(this.heroTier > 0);
    if (this.heroTier > 0) top(wpn).setDepth(depth + 0.01);
    if (this.heroHelm?.setVisible(this.heroHelmLook > 0) && this.heroHelmLook > 0) paint(top(this.heroHelm).setDepth(depth + 0.003));
    if (this.heroOff?.setVisible(this.heroOffOn) && this.heroOffOn) top(this.heroOff).setDepth(depth + 0.005);
    this.sweep?.update(this.animT, sx, sy, 100, depth, (s, part) => {
      if (part === 'pants' || part === 'boots') s.setFrame(this.moving ? `walk_${d}_${step}` : `attack_${d}_0`).setOrigin(0.5, foot / S.frameH).setScale(0.5).setPosition(sx, sy).setRotation(0).setFlipX(flip);
      else top(s);
    });
    // 시위에 얹은 화살
    const show = pose.arrow && this.heroTier > 0;
    this.nock?.setVisible(show);
    if (show && this.nock) {
      const A = BOW.arrow[d];
      const ax = side * (A.rest[0] + (A.full[0] - A.rest[0]) * pose.pull - H.aim[0]) * 0.5;
      const ay = (A.rest[1] + (A.full[1] - A.rest[1]) * pose.pull - H.aim[1]) * 0.5;
      const c = Math.cos(rot);
      const s = Math.sin(rot);
      const a = A.deg * (Math.PI / 180);
      this.nock.setOrigin(0, 0.5).setScale(BOW.arrow.scale * 0.5).setPosition(px + ax * c - ay * s, py + ax * s + ay * c).setRotation(rot + (flip ? Math.PI - a : a)).setDepth(d === 'b' ? depth - 0.0005 : depth + 0.009);
    }
    this.heroPrevState = this.state;
  }

  private renderParts() {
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
    const backFacing = fs.y < -0.1;

    let lift = 0;
    let scaleX = 1;
    let scaleY = 1;
    let bodyRot = 0;
    let weaponRot = side * 0.5;
    let handX = side * 15;
    let handY = -34;

    if (this.state === 'channel') {
      const ang = this.spinTurns * Math.PI * 2;
      const c = Math.cos(ang);
      this.body.setFlipX(c < 0);
      this.weapon
        .setPosition(sx + Math.cos(ang) * 22, sy - 30 + Math.sin(ang) * 6)
        .setRotation(ang + Math.PI / 2)
        .setScale(this.weaponScale)
        .setDepth(depth + (Math.sin(ang) > 0 ? 1 : -1));
      this.shield.setPosition(sx - Math.cos(ang) * 14, sy - 30).setDepth(depth + (Math.sin(ang) > 0 ? -1 : 1));
      this.body.setPosition(sx, sy).setDepth(depth).setScale(Math.max(0.25, Math.abs(c)), 1).setRotation(0);
      this.applyHurtTint();
      return;
    }

    if (this.state === 'leap' && this.leap) {
      const t = Math.min(1, this.leap.t / this.leap.dur);
      lift = Math.sin(t * Math.PI) * 70;
      weaponRot = side * Phaser.Math.Linear(-2.4, 1.8, t);
      handY = -40;
      scaleY = 1.05;
      this.shadow.setScale(1 - 0.4 * Math.sin(t * Math.PI));
    } else {
      this.shadow.setScale(1);
    }

    if (this.state === 'cast' && this.castPose === 'shoot' && this.cls === 'archer') {
      // 활을 몸 앞 손에 세워 들고 목표 쪽으로 살짝 기울인다
      weaponRot = side * 0.25 + fs.y * 0.3;
      handX = side * 16;
      handY = -24;
    } else if (this.state === 'cast' && this.castPose === 'shoot') {
      // 마법: 지팡이·무기를 앞으로 내민다
      weaponRot = side * 0.9;
      handX = side * 20;
      handY = -42;
      bodyRot = side * 0.06;
    } else if (this.state === 'dash') {
      weaponRot = side * 1.3;
      bodyRot = side * (this.dash?.id === 'roll' ? (this.animT * 20) % (Math.PI * 2) : 0.2);
    } else if (this.state === 'cast') {
      // 함성·주문: 몸을 젖히고 무기를 치켜든다
      weaponRot = side * -1.2;
      handY = -48;
      scaleY = 1.08;
      bodyRot = -side * 0.1;
    } else if (this.state === 'attack' && this.action) {
      const a = this.action;
      const heavy = a.spec.id === 'smash';
      const multi = a.spec.hits > 1;
      if (a.t < a.spec.windup) {
        const t = a.t / a.spec.windup;
        weaponRot = side * Phaser.Math.Linear(0.5, heavy ? -2.6 : -1.8, easeOut(t));
        handY = -34 - (heavy ? 14 : 6) * t;
        bodyRot = -side * 0.12 * t;
        scaleY = 1 + (heavy ? 0.1 : 0.04) * t;
      } else {
        // 연타는 휘두를 때마다 위아래를 번갈아
        const sinceStrike = multi ? ((a.t - a.spec.windup) % a.spec.hitInterval) / a.spec.hitInterval : Math.min(1, (a.t - a.spec.windup) / Math.max(0.05, (a.spec.duration - a.spec.windup) * 0.5));
        const t = easeOut(Math.min(1, sinceStrike));
        const flip = multi && a.strikes % 2 === 0 ? -1 : 1;
        weaponRot = side * flip * Phaser.Math.Linear(heavy ? -2.6 : -1.8, heavy ? 2.2 : 1.9, t);
        handX = side * (15 + 8 * t);
        handY = -34 + (heavy ? 10 : 4) * t;
        bodyRot = side * 0.15 * t;
        scaleY = 1 - (heavy ? 0.1 : 0.04) * t;
        scaleX = 1 + (heavy ? 0.08 : 0.03) * t;
      }
    } else if (this.moving) {
      lift = Math.abs(Math.sin(this.animT * 11)) * 3;
      weaponRot = side * (0.5 + Math.sin(this.animT * 11) * 0.15);
    } else if (this.state === 'normal') {
      scaleY = 1 + Math.sin(this.animT * 2) * 0.015;
    }

    this.body.setPosition(sx, sy - lift).setDepth(depth).setFlipX(left).setScale(scaleX, scaleY).setRotation(bodyRot);
    this.weapon
      .setPosition(sx + handX, sy + handY - lift)
      .setRotation(weaponRot)
      .setScale(this.weaponScale)
      .setFlipX(left)
      .setDepth(backFacing ? depth - 1 : depth + 1);
    // 방패: 무기 반대쪽 팔
    this.shield.setPosition(sx - side * 16, sy - 30 - lift).setFlipX(left).setDepth(backFacing ? depth + 1 : depth - 0.5);
    this.applyHurtTint();
  }

  private applyHurtTint() {
    this.body.animate(this.animT);
    if (this.shieldGlow && this.shieldShine) {
      // 무기 빛과 똑같이: 늘 은은히, 8강부터 조금 더 크게 맥동
      const amp = this.shieldEnhLv >= 8 ? 0.6 : 0.3;
      this.shieldGlow.outerStrength = this.shieldBase * (1 + Math.sin(this.animT * 5 + 1.3) * amp);
    }
    // +9 자랑 효과: 캐릭터를 따라다님 (쓰러지면 끔)
    if (this.embers) {
      this.embers.setPosition(isoX(this.x, this.y), isoY(this.x, this.y)).setDepth(depthOf(this.x, this.y) + 0.02);
      this.embers.emitting = this.state !== 'dead';
    }
    if (this.nineAura) {
      const k = 0.5 + 0.5 * Math.sin((this.animT / NINE_FX.auraPeriod) * Math.PI * 2);
      this.nineAura.setPosition(isoX(this.x, this.y), isoY(this.x, this.y)).setDisplaySize(NINE_FX.auraW, NINE_FX.auraH)
        .setAlpha(this.state === 'dead' ? 0 : (NINE_FX.auraAlpha.min + (NINE_FX.auraAlpha.max - NINE_FX.auraAlpha.min) * k) * this.auraMul);
    }
    if (this.glowFx && this.glowPulse) {
      const amp = this.weaponEnh >= 8 ? 0.6 : 0.3;
      this.glowFx.outerStrength = this.glowBase * (1 + Math.sin(this.animT * 5) * amp);
    }
    if (this.hurtT > 0) this.body.setTint(0xff6060);
    else this.body.clearTint();
  }
}

function easeOut(t: number): number {
  return 1 - (1 - t) * (1 - t);
}
