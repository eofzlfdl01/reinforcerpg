// UI 장면: 터치 조작(플로팅 조이스틱, 공격·스킬 버튼), 체력/마나 구슬, 벨트, 경험치, 미니맵, 보스 체력바, 메뉴.
// 월드 장면(마을↔필드)이 바뀌어도 이 장면은 계속 살아 있다.

import Phaser from 'phaser';
import { UI_ART } from '../data/art';
import { POTION_COOLDOWN } from '../data/potions';
import { showSpots } from '../ui/Tutorial';
import { startCoach } from '../ui/Coach';
import { sfx } from '../audio/sfx';
import { music } from '../audio/music';
import { setSceneBack } from '../ui/back';
import { DISPLAY } from '../data/display';
import { Settings, onSettingsChange } from '../game/settings';
import { SKILLS, classSkills, isToggleSkill, type LearnableSkillId, LEARNABLE_SKILLS } from '../data/skills';
import { expToNext } from '../core/character';
import { Game } from '../game/state';
import { applyKeyboard } from '../input/inputState';
import type { ClassId } from '../data/classes';
import { miscIcon, skillIcon } from '../render/icons';
import { MinimapTexture, type MarkerKind } from '../render/minimap';
import { Menu } from '../ui/Menu';
import { TownPanel, type PanelKind, type PodiumView } from '../ui/TownPanel';
import type { TalkNpc } from '../data/npcTalk';
import type { WorldScene } from './WorldScene';
import { ensureMenuStyle } from './TitleScene';

const JOY_RADIUS = 80;
const ORB_RADIUS = 58;
const SIDE_PAD = 56;
const AIM_DRAG = 110;
/** 화면 왼쪽: 이만큼 안 움직이고(픽셀) 이 시간 안에 떼면(ms) 이름표 누르기, 아니면 이동 (유저: 마을에서 이동하려는데 이상한 데로 감) */
const TAP = { move: 18, ms: 350 };
const FONT = 'serif';
const MINIMAP_W = 300; // 유저: 미니맵 조금 더 크게
/** 오른쪽 아래 버튼 (유저: 일반 공격은 잘 안 써서 작게, 스킬 버튼끼리 고리가 겹치지 않게) */
const ATTACK_R = 56;
const SKILL_R = 38;
/** 스킬 버튼이 공격 버튼을 둘러싼 거리와 각도 (40° 간격 = 고리끼리 안 겹침). 유저: 마지막 스킬이 너무 끝이라 오른쪽으로 못 끎 → 안쪽으로 */
const SKILL_ARC = 175;
const SKILL_ANGLES = [166, 206, 246, 286];
/** 공격 버튼 가운데에서 화면 오른쪽 끝까지 (SIDE_PAD 더하기) */
const ATTACK_IN = 125;
/** 물약 칸을 누를 수 있는 크기 (가운데에서) */
const BELT_R = 38;
/** 첫 사냥터에서 버튼 설명이 뜨기까지 (화면이 밝아진 뒤, ms) */
const FIELD_TIPS_MS = 900;
/** 왼쪽 위 바로가기 (가방·상태·스킬·설정) 간격 */
const QUICK_GAP = 100;
/** 왼쪽 위 바로가기 버튼 반지름 */
const QUICK_R = 38;
/** 무기를 안 꼈을 때 공격 버튼 그림 */
const BARE_WEAPON: Record<ClassId, string> = { berserker: 'greataxe1', paladin: 'mace1', mage: 'staff1', archer: 'bow1', necromancer: 'bonedagger1' };

interface Button {
  x: number;
  y: number;
  r: number;
  slot: number; // -1 = 기본공격
  pointerId: number | null;
  /** 손가락을 댄 자리 (조준은 여기서부터 잰다) */
  downX?: number;
  downY?: number;
  label: Phaser.GameObjects.Text;
  sub: Phaser.GameObjects.Text;
  icon: Phaser.GameObjects.Image | null;
}

interface BeltSlot {
  x: number;
  y: number;
  kind: 'hp' | 'mp' | 'town' | null;
  count: Phaser.GameObjects.Text;
  icon: Phaser.GameObjects.Image | null;
  /** 재사용 대기 남은 초 (아이콘 위) */
  cd: Phaser.GameObjects.Text;
}

const MARKER_STYLE: Record<MarkerKind, { color: number; r: number }> = {
  player: { color: 0xffffff, r: 3.5 },
  pack: { color: 0xc04060, r: 3 },
  subboss: { color: 0xff3030, r: 4 },
  subbossDead: { color: 0x5a4a4a, r: 3 },
  altar: { color: 0x8a6a5a, r: 4 },
  altarActive: { color: 0xff6020, r: 5 },
  boss: { color: 0xff1010, r: 6 },
  waypoint: { color: 0x60a0ff, r: 4 },
  gate: { color: 0xe0c070, r: 4 },
  exit: { color: 0xc0a0ff, r: 4 },
  portal: { color: 0x4080ff, r: 4 },
  npc: { color: 0xe0d0a0, r: 3 },
};

/** 오라 켜고 끄는 버튼 (유저: 너무 작음 → 반지름 25 → 33) */
const BUFF_BTN = { r: 33, icon: 53, gap: 74, hit: 37, bottom: 162 };

/** 각성 버튼: 공격 버튼 가운데에서 오른쪽 위로 (스킬 네 칸과 따로) */
const AWAKEN_BTN = { r: 37, dx: 125, dy: -84 };

export class UIScene extends Phaser.Scene {
  private g!: Phaser.GameObjects.Graphics;
  private hud!: Phaser.GameObjects.RenderTexture;
  private markerGfx!: Phaser.GameObjects.Graphics;
  private vignette!: Phaser.GameObjects.Image;
  private buttons: Button[] = [];
  private belt: BeltSlot[] = [];
  private buffBtns: { x: number; y: number; id: LearnableSkillId | null; icon: Phaser.GameObjects.Image }[] = [];
  private awBtn!: { x: number; y: number; id: LearnableSkillId | null; icon: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text };
  /** 각성 버튼의 빛 (준비됨·켜져 있음). 매 프레임 */
  private awGlow!: Phaser.GameObjects.Graphics;
  private joyPointer: number | null = null;
  /** 이동 키를 댄 자리에 이름표가 있었으면: 톡 떼었을 때 할 일 */
  private joyTap: { run: () => void; x: number; y: number; at: number } | null = null;
  private joyBase = { x: 0, y: 0 };
  private joyKnob = { x: 0, y: 0 };
  private hpText!: Phaser.GameObjects.Text;
  private mpText!: Phaser.GameObjects.Text;
  private infoText!: Phaser.GameObjects.Text;
  private hpPend!: Phaser.GameObjects.Text;
  private mpPend!: Phaser.GameObjects.Text;
  private orbOver!: Phaser.GameObjects.Graphics;
  private beltOver!: Phaser.GameObjects.Graphics;
  /** 설정 버튼 아래 글씨 */
  private menuLabel!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private buffText!: Phaser.GameObjects.Text;
  private fpsText!: Phaser.GameObjects.Text;
  private menuText!: Phaser.GameObjects.Text;
  /** Blender UI 그림 (없으면 null → 코드 그림) */
  private orbImgs: { hpFill: Phaser.GameObjects.Image; mpFill: Phaser.GameObjects.Image; hpFrame: Phaser.GameObjects.Image; mpFrame: Phaser.GameObjects.Image } | null = null;
  private rings = new Map<object, Phaser.GameObjects.Image>();
  private slotImgs: Phaser.GameObjects.Image[] = [];
  private menuIcon: Phaser.GameObjects.Image | null = null;
  private menuRing: Phaser.GameObjects.Image | null = null;
  private awRing: Phaser.GameObjects.Image | null = null;
  /** 돌·뼈 UI (유저 결정 "나"): 아래 띠 한 덩어리, 바로가기 해골 액자 */
  private barImg: Phaser.GameObjects.NineSlice | null = null;
  private tablets = new Map<object, Phaser.GameObjects.Image>();
  private menuTablet: Phaser.GameObjects.Image | null = null;
  /** 바로가기 바탕이 꽉 찬 돌판(아이콘이 위)인지, 가운데 빈 액자(아이콘이 안)인지 */
  private tabletIsBase = false;
  /** 바로가기 버튼 (유저 요청: 메뉴를 거치지 않고 가방·상태·스킬 바로 열기) */
  private quick: { tab: 'bag' | 'stats' | 'skills'; x: number; y: number; r: number; icon: Phaser.GameObjects.Image | null; label: Phaser.GameObjects.Text }[] = [];
  private bossText!: Phaser.GameObjects.Text;
  private toasts: { text: Phaser.GameObjects.Text; life: number }[] = [];
  private keys: Record<string, boolean> = {};
  private hpOrb = { x: 0, y: 0 };
  private mpOrb = { x: 0, y: 0 };
  private menuBtn = { x: 0, y: 0, r: 34 };
  private menu!: Menu;
  private panel!: TownPanel;
  private lastDrawKey = '';
  private fpsT = 0;
  private minimap: MinimapTexture | null = null;
  private minimapImg: Phaser.GameObjects.Image | null = null;
  private minimapBig = false;
  /** 균열 시간 (미니맵 아래) */
  private clockText: Phaser.GameObjects.Text | null = null;
  private minimapRect = new Phaser.Geom.Rectangle();
  private revealT = 0;
  private regionTitle: Phaser.GameObjects.Text[] = [];

  constructor() {
    super('UI');
  }

  private get world(): WorldScene {
    return this.scene.get('World') as WorldScene;
  }

  create(): void {
    ensureMenuStyle();
    this.g = this.make.graphics({}, false);
    this.hud = this.add.renderTexture(0, 0, this.scale.width, this.scale.height).setOrigin(0, 0).setDepth(-1);
    this.markerGfx = this.add.graphics().setDepth(6);
    // 체력이 낮으면 화면 가장자리가 붉게 맥동
    if (!this.textures.exists('vignette')) {
      const t = this.textures.createCanvas('vignette', 256, 256)!;
      const ctx = t.getContext();
      const grad = ctx.createRadialGradient(128, 128, 70, 128, 128, 182);
      grad.addColorStop(0, 'rgba(120,0,0,0)');
      grad.addColorStop(1, 'rgba(160,0,0,1)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      t.refresh();
    }
    this.vignette = this.add.image(0, 0, 'vignette').setOrigin(0, 0).setDepth(-2).setAlpha(0);
    this.input.addPointer(3);

    // 아이콘을 게임 텍스처로 등록 (메뉴와 같은 그림)
    for (const id of LEARNABLE_SKILLS) if (!this.textures.exists(`skillicon_${id}`)) this.textures.addCanvas(`skillicon_${id}`, skillIcon(id));
    for (const id of ['hp', 'mp', 'town'] as const) if (!this.textures.exists(`misc_${id}`)) this.textures.addCanvas(`misc_${id}`, miscIcon(id));

    const txt = (size: number, color = '#d8c8a8') =>
      this.add.text(0, 0, '', { fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#000', strokeThickness: 4 }).setOrigin(0.5).setDepth(3);
    this.hpText = txt(17);
    this.mpText = txt(17);
    // 물약으로 차오를 양 (+숫자) — 구슬 글씨 아래 초록·하늘색
    this.hpPend = txt(14, '#9fe08a');
    this.mpPend = txt(14, '#9fd0ff');
    // 물약 표시 (매 프레임 다시 그림): 구슬 안 차오를 자리 / 벨트 칸 재사용 대기
    this.orbOver = this.add.graphics().setDepth(0.6);
    this.beltOver = this.add.graphics().setDepth(1.15);
    this.levelText = txt(16, '#b8a888');
    this.menuText = txt(15, '#e8dcc0');
    this.menuLabel = txt(13, '#c8b898').setText('설정');
    this.bossText = txt(18, '#ffb090').setVisible(false);
    this.infoText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '17px', color: '#c8b898', stroke: '#000', strokeThickness: 4 }).setDepth(3);
    this.buffText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '16px', color: '#ff9070', stroke: '#000', strokeThickness: 4 }).setDepth(3);
    this.fpsText = this.add.text(0, 0, '', { fontFamily: 'monospace', fontSize: '13px', color: '#666' }).setVisible(DISPLAY.showFps && Settings.showFps).setDepth(3);
    onSettingsChange(() => {
      this.fpsText.setVisible(DISPLAY.showFps && Settings.showFps);
      this.startMusic();
    });

    this.buttons.push({ x: 0, y: 0, r: ATTACK_R, slot: -1, pointerId: null, label: txt(20, '#e8dcc0'), sub: txt(12), icon: this.add.image(0, 0, 'skillicon_smash').setDepth(1).setVisible(false) });
    for (let i = 0; i < 4; i++) {
      const icon = this.add.image(0, 0, 'skillicon_smash').setDepth(1).setVisible(false);
      this.buttons.push({ x: 0, y: 0, r: SKILL_R, slot: i, pointerId: null, label: txt(22, '#5a4a3a'), sub: txt(13, '#9fb8ff'), icon });
    }
    for (let i = 0; i < 4; i++) this.buffBtns.push({ x: 0, y: 0, id: null, icon: this.add.image(0, 0, 'skillicon_smash').setDepth(1).setVisible(false) });
    this.awBtn = { x: 0, y: 0, id: null, icon: this.add.image(0, 0, 'skillicon_smash').setDepth(1).setVisible(false), label: txt(20, '#ffe6b0') };
    this.awGlow = this.add.graphics().setDepth(1.6);
    const kinds: BeltSlot['kind'][] = ['hp', 'mp', 'town', null];
    for (const k of kinds) {
      // 물약·귀환 주문서는 AI 그림 (유저 13·20번)
      const pk = k === 'town' ? 'ui_town_scroll' : `ui_potion_${k}`;
      const icon = k ? this.add.image(0, 0, this.textures.exists(pk) ? pk : `misc_${k}`).setDepth(1) : null;
      if (icon) fitIcon(icon, 54);
      this.belt.push({ x: 0, y: 0, kind: k, count: txt(15, '#ffffff'), icon, cd: txt(24, '#ffffff').setDepth(1.25) });
    }

    this.makeUiArt(txt);
    this.layout();
    this.scale.on('resize', this.layout, this);

    this.input.on('pointerdown', this.onDown, this);
    this.input.on('pointermove', this.onMove, this);
    this.input.on('pointerup', this.onUp, this);
    this.input.on('pointerupoutside', this.onUp, this);

    setSceneBack(this.goBack);
    this.menu = new Menu(() => this.world, () => this.releaseAll());
    this.panel = new TownPanel(() => this.world, () => this.releaseAll(), (on) => this.scene.setVisible(on));

    const onKey = (e: KeyboardEvent, down: boolean) => {
      if (e.target instanceof HTMLInputElement) return;
      if (down && !this.keys[e.code]) this.onKeyPress(e.code);
      if (!down && this.keys[e.code]) this.onKeyRelease(e.code);
      this.keys[e.code] = down;
      if (down) sfx.unlock();
    };
    window.addEventListener('keydown', (e) => onKey(e, true));
    window.addEventListener('keyup', (e) => onKey(e, false));

    this.game.events.on('toast', (msg: string, color: string) => this.toast(msg, color));
    this.game.events.on('big-title', (sub: string, title: string) => this.showRegionTitle(sub, title));
    this.clockText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '18px', color: '#d8b8f0', stroke: '#000', strokeThickness: 4 }).setOrigin(0.5, 0).setDepth(6);
    this.game.events.on('show-tips', () => this.showTips(true));
    this.game.events.on('changed', () => this.menu.render());
    this.game.events.on('open-panel', (kind: PanelKind, name?: string, hero?: PodiumView, npc?: TalkNpc) => {
      this.releaseAll();
      const at = npc && this.world.npcPoint(npc);
      const r = at && this.toPage(at.x, at.y, 0, 0);
      this.panel.open(kind, name, hero, npc && { kind: npc, x: r ? r.x : window.innerWidth / 2, y: r ? r.y : window.innerHeight / 2 });
    });
    this.game.events.on('area-ready', (w: WorldScene) => this.onAreaReady(w));
    this.onAreaReady(this.world);
  }

  /** 게임 화면 픽셀 → 페이지 픽셀 */
  private readonly toPage = (x: number, y: number, w: number, h: number): DOMRect => {
    const cv = this.game.canvas.getBoundingClientRect();
    const k = cv.width / this.scale.width;
    return new DOMRect(cv.left + x * k, cv.top + y * k, w * k, h * k);
  };

  private onAreaReady(w: WorldScene): void {
    if (!w.map) return;
    this.releaseAll();
    this.cameras.main.setAlpha(1).fadeIn(700, 0, 0, 0); // 워프 때 게임 화면과 같이 켜짐
    this.minimap = new MinimapTexture(this, w.map, w.areaId, w.isTown || w.isArena);
    if (this.minimapImg) this.minimapImg.destroy();
    this.minimapImg = this.add.image(0, 0, this.minimap.key).setOrigin(0, 0).setDepth(5).setAlpha(0.85);
    this.minimapBig = false;
    this.layoutMinimap();
    this.lastDrawKey = '';
    if (!w.visit) this.showRegionTitle(w.area.subtitle, w.area.name);
    this.startMusic();
    if (w.isTown) this.showTips(false);
    else if (!w.character.fieldTips) this.waitFieldTips();
    // 처음 안내 따라 하기 (새 캐릭터마다, 마을에서만)
    const toPage = this.toPage;
    startCoach(w, {
      quickRect: (tab) => {
        const q = this.quick.find((b) => b.tab === tab);
        return q ? toPage(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2) : null;
      },
      npcRect: (kind) => {
        const r = this.world.npcLabelRect(kind);
        return r && toPage(r.x, r.y, r.w, r.h);
      },
    });
  }

  /** 화면이 밝아지고 다른 창이 없을 때 버튼 설명을 띄움 */
  private waitFieldTips(): void {
    this.time.delayedCall(FIELD_TIPS_MS, () => {
      const w = this.world;
      if (w.isTown || w.character.fieldTips) return;
      if (w.paused || !w.player?.alive) this.waitFieldTips();
      else this.showTips(false);
    });
  }

  /** 처음 조작 설명: 마을 = 걷는 법, 사냥터 = 진짜 버튼을 하나씩 (마을에는 공격·스킬 버튼이 없음). again = 설정에서 다시 보기 */
  private showTips(again: boolean): void {
    const w = this.world;
    const c = w.character;
    const at = (b: { x: number; y: number }, r: number) => () => this.toPage(b.x - r, b.y - r, r * 2, r * 2);
    if (w.isTown) {
      if (c.tutorialDone && !again) return;
      const keys = window.matchMedia('(pointer: fine)').matches ? ' <span class="dim">(키보드는 WASD)</span>' : '';
      const left = () => this.toPage(this.scale.width * 0.05, this.scale.height * 0.36, this.scale.width * 0.28, this.scale.height * 0.4);
      showSpots(w, [{ rect: left, text: `화면 <b>왼쪽</b>을 누른 채 끌면 걸어요${keys}`, drag: true }], () => {
        c.tutorialDone = true;
        if (again) {
          c.fieldTips = false;
          this.toast('공격·스킬 버튼 설명은 사냥터에 가면 나와요', '#ffd890');
        }
        void Game.persist();
      });
      return;
    }
    if (c.fieldTips && !again) return;
    const [atk, skill] = this.buttons;
    const [hp, mp, town] = (['hp', 'mp', 'town'] as const).map((k) => this.belt.find((b) => b.kind === k)!);
    const two = () => {
      const a = at(hp, BELT_R)();
      const b = at(mp, BELT_R)();
      return new DOMRect(a.left, a.top, b.right - a.left, a.height);
    };
    showSpots(
      w,
      [
        { rect: at(atk, atk.r), text: '<b>공격</b> · 누르고 있으면 계속 때려요' },
        { rect: at(skill, skill.r), text: '<b>스킬</b> · 톡 누르면 가까운 적에게, 누른 채 끌면 원하는 곳에 써요' },
        { rect: two, text: '<b>물약</b> · 체력과 마나가 적어지면 저절로 마셔요. 눌러서 마셔도 돼요' },
        { rect: at(town, BELT_R), text: '<b>귀환 주문서</b> · 마을로 가요. 포탈로 돌아오면 바로 이 자리예요' },
      ],
      () => {
        c.fieldTips = true;
        void Game.persist();
      },
    );
  }

  private startMusic(): void {
    const w = this.world;
    if (w?.area) music.play(w.area.theme, w.isTown);
  }

  private layoutMinimap(): void {
    if (!this.minimap || !this.minimapImg) return;
    const W = this.scale.width;
    const H = this.scale.height;
    const mw = this.minimapBig ? Math.min(W * 0.8, (H - 80) * (this.minimap.width / this.minimap.height)) : MINIMAP_W;
    const scale = mw / this.minimap.width;
    const mh = this.minimap.height * scale;
    // 바로가기가 왼쪽 위로 옮겨가서 미니맵을 오른쪽 끝으로 (유저)
    const x = this.minimapBig ? (W - mw) / 2 : W - SIDE_PAD * 0.5 - mw;
    const y = this.minimapBig ? (H - mh) / 2 : 10;
    this.minimapImg.setPosition(x, y).setScale(scale).setAlpha(this.minimapBig ? 0.95 : 0.85);
    this.minimapRect.setTo(x, y, mw, mh);
  }

  private layout(): void {
    this.hud?.resize(this.scale.width, this.scale.height);
    this.lastDrawKey = '';
    const W = this.scale.width;
    const H = this.scale.height;
    const atk = this.buttons[0];
    atk.x = W - SIDE_PAD - ATTACK_IN;
    atk.y = H - 110;
    for (let i = 0; i < 4; i++) {
      const b = this.buttons[i + 1];
      const a = (SKILL_ANGLES[i] * Math.PI) / 180;
      b.x = atk.x + Math.cos(a) * SKILL_ARC;
      b.y = atk.y + Math.sin(a) * SKILL_ARC;
      b.icon?.setPosition(b.x, b.y).setDisplaySize(b.r * 1.75, b.r * 1.75);
    }
    this.awBtn.x = atk.x + AWAKEN_BTN.dx;
    this.awBtn.y = atk.y + AWAKEN_BTN.dy;
    this.awBtn.icon.setPosition(this.awBtn.x, this.awBtn.y).setDisplaySize(AWAKEN_BTN.r * 1.75, AWAKEN_BTN.r * 1.75);
    this.awBtn.label.setPosition(this.awBtn.x, this.awBtn.y);
    const orbY = H - ORB_RADIUS - 30;
    const gap = Math.min(255, W * 0.17);
    this.hpOrb = { x: W / 2 - gap, y: orbY };
    this.mpOrb = { x: Math.min(W / 2 + gap, atk.x - SKILL_ARC - SKILL_R * 1.4 - ORB_RADIUS - 10), y: orbY };
    const beltL = this.hpOrb.x + ORB_RADIUS + 40;
    const beltR = this.mpOrb.x - ORB_RADIUS - 40;
    for (let i = 0; i < 4; i++) {
      const b = this.belt[i];
      b.x = beltL + ((beltR - beltL) * i) / 3;
      b.y = H - 86;
      b.count.setPosition(b.x + 18, b.y + 20);
      b.icon?.setPosition(b.x, b.y);
    }
    // 오라 버튼: 벨트 위 가운데
    const bmid = (beltL + beltR) / 2;
    for (let i = 0; i < this.buffBtns.length; i++) {
      const bb = this.buffBtns[i];
      bb.x = bmid + (i - 1.5) * BUFF_BTN.gap;
      bb.y = H - BUFF_BTN.bottom;
      bb.icon.setPosition(bb.x, bb.y).setDisplaySize(BUFF_BTN.icon, BUFF_BTN.icon);
    }
    this.hpText.setPosition(this.hpOrb.x, this.hpOrb.y);
    this.mpText.setPosition(this.mpOrb.x, this.mpOrb.y);
    this.hpPend.setPosition(this.hpOrb.x, this.hpOrb.y + 22);
    this.mpPend.setPosition(this.mpOrb.x, this.mpOrb.y + 22);
    this.levelText.setPosition(W / 2, 30);
    this.bossText.setPosition(W / 2, 58);
    // 골드·강화석 줄은 지움 (유저: 필요 없음 — 가방·상점에서 보임)
    this.infoText.setVisible(false);
    // 바로가기: 왼쪽 위 가로 줄 (가방 · 상태 · 스킬 · 설정) (유저)
    const qx0 = SIDE_PAD + 40; // 폰 노치·둥근 모서리에 안 가리게 (예전 골드 글씨 시작 자리)
    const qy = 50;
    this.menuBtn = { x: qx0 + QUICK_GAP * this.quick.length, y: qy, r: QUICK_R };
    this.menuText.setPosition(this.menuBtn.x, this.menuBtn.y);
    this.menuLabel.setPosition(this.menuBtn.x, this.menuBtn.y + QUICK_R * 1.15 + 6);
    this.buffText.setPosition(SIDE_PAD - 26, qy + 62);
    this.quick.forEach((q, i) => {
      q.x = qx0 + QUICK_GAP * i;
      q.y = qy;
      q.icon?.setPosition(q.x, q.y).setDisplaySize(q.r * 1.5, q.r * 1.5);
      q.label.setPosition(q.x, q.y + q.r * 1.15 + 6);
    });
    this.layoutUiArt();
    this.fpsText.setPosition(SIDE_PAD, H - 18);
    this.layoutMinimap();
  }

  // ───────────── 터치 ─────────────

  private get blocked(): boolean {
    return this.menu.isOpen || this.panel.isOpen || !!this.world.visit;
  }

  private buttonAt(x: number, y: number): Button | null {
    if (this.world.isTown) return null; // 마을에서는 숨겨져 있음
    for (const b of this.buttons) {
      const r = b.r + 10;
      if ((x - b.x) ** 2 + (y - b.y) ** 2 <= r * r) return b;
    }
    return null;
  }

  private beltAt(x: number, y: number): BeltSlot | null {
    for (const b of this.belt) if (Math.abs(x - b.x) < BELT_R && Math.abs(y - b.y) < BELT_R) return b;
    return null;
  }

  private onDown(p: Phaser.Input.Pointer): void {
    sfx.unlock();
    this.startMusic();
    if (this.blocked || !Game.save.characters[Game.slot]) return;
    const w = this.world;
    const st = w.input2;
    if (this.minimapRect.contains(p.x, p.y)) {
      this.minimapBig = !this.minimapBig;
      this.layoutMinimap();
      return;
    }
    if (this.minimapBig) {
      this.minimapBig = false;
      this.layoutMinimap();
    }
    if ((p.x - this.menuBtn.x) ** 2 + (p.y - this.menuBtn.y) ** 2 <= (this.menuBtn.r + 8) ** 2) {
      this.openMenu('settings');
      return;
    }
    const qb = this.quick.find((q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2 <= (q.r + 8) ** 2);
    if (qb) {
      sfx.menuOpen?.();
      this.openMenu(qb.tab);
      return;
    }
    const bb = this.buffBtns.find((x) => x.id && (p.x - x.x) ** 2 + (p.y - x.y) ** 2 <= BUFF_BTN.hit ** 2);
    if (bb?.id) {
      w.toggleAura(bb.id);
      this.lastDrawKey = '';
      return;
    }
    const aw = this.awBtn;
    if (aw.id && !w.isTown && (p.x - aw.x) ** 2 + (p.y - aw.y) ** 2 <= (AWAKEN_BTN.r + 8) ** 2) {
      w.useAwakening();
      this.lastDrawKey = '';
      return;
    }
    const belt = this.beltAt(p.x, p.y);
    if (belt) {
      if (belt.kind === 'hp' || belt.kind === 'mp') w.usePotion(belt.kind);
      else if (belt.kind === 'town') w.useTownScroll();
      return;
    }
    const b = this.buttonAt(p.x, p.y);
    if (b) {
      if (b.slot >= 0 && !Game.char.slots[b.slot]) {
        this.openMenu('skills');
        return;
      }
      b.pointerId = p.id;
      b.downX = p.x;
      b.downY = p.y;
      if (b.slot < 0) {
        st.attackHeld = true;
        st.attackPressed = true;
      } else {
        st.skillHeld[b.slot] = true;
        st.skillPressed[b.slot] = true;
        st.aim[b.slot] = { active: false, dx: 0, dy: 0, amount: 0 };
      }
      return;
    }
    // 왼쪽은 언제나 이동 키가 먼저. 짧게 톡 눌렀을 때만 이름표 (onUp)
    const joy = p.x < this.scale.width * 0.5 && this.joyPointer === null;
    if (!joy && w.tryTapLabel(p.x, p.y)) return;
    if (joy) {
      const run = w.labelTap(p.x, p.y);
      this.joyTap = run && { run, x: p.x, y: p.y, at: performance.now() };
      this.joyPointer = p.id;
      this.joyBase = { x: p.x, y: p.y };
      this.joyKnob = { x: p.x, y: p.y };
    }
  }

  private onMove(p: Phaser.Input.Pointer): void {
    const w = this.world;
    if (!w.input2) return;
    for (const b of this.buttons) {
      if (b.slot < 0 || b.pointerId !== p.id) continue;
      const id = Game.char.slots[b.slot];
      if (!id || !SKILLS[id].aim) continue;
      const dx = p.x - (b.downX ?? b.x);
      const dy = p.y - (b.downY ?? b.y);
      const len = Math.hypot(dx, dy);
      const aim = w.input2.aim[b.slot];
      if (len > 22) {
        aim.active = true;
        aim.dx = dx / len;
        aim.dy = dy / len;
        aim.amount = Math.min(1, (len - 22) / AIM_DRAG);
      }
    }
    if (p.id !== this.joyPointer) return;
    if (this.joyTap) {
      if (Math.hypot(p.x - this.joyTap.x, p.y - this.joyTap.y) < TAP.move) return;
      this.joyTap = null;
    }
    let dx = p.x - this.joyBase.x;
    let dy = p.y - this.joyBase.y;
    let len = Math.hypot(dx, dy);
    if (len > JOY_RADIUS * 1.3) {
      const over = len - JOY_RADIUS * 1.3;
      this.joyBase.x += (dx / len) * over;
      this.joyBase.y += (dy / len) * over;
      dx = p.x - this.joyBase.x;
      dy = p.y - this.joyBase.y;
      len = Math.hypot(dx, dy);
    }
    const st = w.input2;
    const clamped = Math.min(len, JOY_RADIUS);
    this.joyKnob = { x: this.joyBase.x + (len > 0 ? (dx / len) * clamped : 0), y: this.joyBase.y + (len > 0 ? (dy / len) * clamped : 0) };
    const strength = clamped / JOY_RADIUS;
    if (strength < 0.15) {
      st.moveStrength = 0;
      return;
    }
    st.moveX = dx / len;
    st.moveY = dy / len;
    st.moveStrength = Math.min(1, (strength - 0.15) / 0.6);
  }

  private onUp(p: Phaser.Input.Pointer): void {
    const st = this.world.input2;
    if (!st) return;
    if (p.id === this.joyPointer) {
      this.joyPointer = null;
      st.moveStrength = 0;
      const tap = this.joyTap;
      this.joyTap = null;
      if (tap && performance.now() - tap.at <= TAP.ms) tap.run();
    }
    for (const b of this.buttons) {
      if (b.pointerId !== p.id) continue;
      b.pointerId = null;
      if (b.slot < 0) st.attackHeld = false;
      else {
        st.skillHeld[b.slot] = false;
        st.skillReleased[b.slot] = true;
      }
    }
  }

  private releaseAll(): void {
    const st = this.world?.input2;
    this.joyPointer = null;
    this.joyTap = null;
    for (const b of this.buttons) b.pointerId = null;
    if (!st) return;
    st.moveStrength = 0;
    st.attackHeld = false;
    st.skillHeld.fill(false);
    for (const a of st.aim) a.active = false;
  }

  private openMenu(tab?: 'bag' | 'stats' | 'skills' | 'settings'): void {
    this.releaseAll();
    this.menu.open(tab);
  }

  // ───────────── 키보드 (PC 테스트) ─────────────

  private static SKILL_KEYS = ['KeyK', 'KeyL', 'KeyU', 'KeyI'];

  /** 뒤로 가기: 창은 back.ts 가 닫고, 여기서는 큰 지도만 */
  private readonly goBack = (): boolean => {
    if (!this.scene.isActive() || !this.minimapBig) return false;
    this.minimapBig = false;
    this.layoutMinimap();
    return true;
  };

  private onKeyPress(code: string): void {
    if (!this.scene.isActive() || !Game.save.characters[Game.slot]) return;
    if (code === 'KeyM' || code === 'Escape') {
      if (this.panel.isOpen) this.panel.close();
      else if (this.menu.isOpen) this.menu.close();
      else if (code === 'KeyM') this.openMenu();
      return;
    }
    if (this.blocked) return;
    const w = this.world;
    if (code === 'Digit1') w.usePotion('hp');
    if (code === 'Digit2') w.usePotion('mp');
    if (code === 'Digit3') w.useTownScroll();
    if (code === 'KeyO' && w.awakening) w.useAwakening();
    const i = UIScene.SKILL_KEYS.indexOf(code);
    if (i >= 0) w.input2.skillPressed[i] = true;
  }

  private onKeyRelease(code: string): void {
    const i = UIScene.SKILL_KEYS.indexOf(code);
    if (i >= 0 && this.world.input2) this.world.input2.skillReleased[i] = true;
  }

  // ───────────── 알림 ─────────────

  private toast(msg: string, color: string): void {
    const t = this.add
      .text(this.scale.width / 2, this.scale.height * 0.3, msg, { fontFamily: FONT, fontSize: '22px', color, stroke: '#000', strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(8);
    for (const o of this.toasts) o.text.y -= 30;
    this.toasts.push({ text: t, life: 2.2 });
    if (this.toasts.length > 5) this.toasts.shift()!.text.destroy();
  }

  private showRegionTitle(subtitle: string, name: string): void {
    for (const t of this.regionTitle) t.destroy();
    const W = this.scale.width;
    const H = this.scale.height;
    const sub = this.add.text(W / 2, H * 0.36, subtitle, { fontFamily: FONT, fontSize: '24px', color: '#8a7a60', stroke: '#000', strokeThickness: 4 }).setOrigin(0.5).setAlpha(0).setDepth(8);
    const title = this.add.text(W / 2, H * 0.45, name, { fontFamily: FONT, fontSize: '64px', color: '#c9b48a', stroke: '#1a0505', strokeThickness: 8 }).setOrigin(0.5).setAlpha(0).setDepth(8);
    this.regionTitle = [sub, title];
    this.tweens.add({ targets: [sub, title], alpha: 1, duration: 900, delay: 200, hold: 1300, yoyo: true, onComplete: () => { sub.destroy(); title.destroy(); } });
  }

  // ───────────── 그리기 ─────────────

  update(_t: number, delta: number): void {
    const dt = delta / 1000;
    const w = this.world;
    if (!w || !w.player || !w.scene.isActive()) return;
    const st = w.input2;
    // 마을에 군주가 온 동안은 화면의 버튼·글자를 감춘다
    const cam = this.cameras.main;
    if (w.visit) cam.setAlpha(0);
    else if (cam.alpha < 1) cam.setAlpha(Math.min(1, cam.alpha + dt * 2));

    if (!this.blocked) {
      if (this.joyPointer === null && !applyKeyboard(st, this.keys)) st.moveStrength = 0;
      const kbAttack = !!(this.keys.Space || this.keys.KeyJ);
      if (kbAttack && !st.attackHeld) st.attackPressed = true;
      if (this.buttons[0].pointerId === null) st.attackHeld = kbAttack;
      for (let i = 0; i < 4; i++) {
        if (this.buttons[i + 1].pointerId !== null) continue;
        st.skillHeld[i] = !!this.keys[UIScene.SKILL_KEYS[i]];
      }
    }

    for (let i = this.toasts.length - 1; i >= 0; i--) {
      const o = this.toasts[i];
      o.life -= dt;
      o.text.setAlpha(Math.min(1, o.life));
      if (o.life <= 0) {
        o.text.destroy();
        this.toasts.splice(i, 1);
      }
    }

    const hpRatio = w.player.hp / w.player.maxHp;
    this.vignette.setDisplaySize(this.scale.width, this.scale.height);
    this.vignette.setAlpha(hpRatio < 0.35 && w.player.alive ? (0.35 - hpRatio) * 2.2 * (0.75 + Math.sin(this.time.now / 180) * 0.25) : 0);
    this.revealT -= dt;
    const clock = this.minimapBig ? null : w.riftClock();
    this.clockText?.setVisible(!!clock).setPosition(this.minimapRect.centerX, this.minimapRect.bottom + 2);
    if (clock && this.clockText?.text !== clock) this.clockText?.setText(clock);
    if (this.revealT <= 0 && this.minimap) {
      this.revealT = 0.3;
      this.minimap.reveal(w.player.x, w.player.y);
    }
    this.drawMarkers(w);
    this.draw(w);
  }

  private drawMarkers(w: WorldScene): void {
    const g = this.markerGfx;
    g.clear();
    if (!this.minimap || !this.minimapImg) return;
    const s = this.minimapImg.scaleX;
    const ox = this.minimapImg.x;
    const oy = this.minimapImg.y;
    if (this.minimapBig) g.fillStyle(0x000000, 0.6).fillRect(0, 0, this.scale.width, this.scale.height);
    const blink = Math.sin(this.time.now / 150) > 0;
    for (const m of w.markers()) {
      const st = MARKER_STYLE[m.kind];
      const { px, py } = this.minimap.toPixel(m.x, m.y);
      const x = ox + px * s;
      const y = oy + py * s;
      const r = st.r * (this.minimapBig ? 1.6 : 1);
      if (m.kind === 'subboss' || m.kind === 'subbossDead' || m.kind === 'boss') {
        g.fillStyle(st.color, 1).fillCircle(x, y - r * 0.2, r);
        g.fillRect(x - r * 0.55, y + r * 0.4, r * 1.1, r * 0.7);
        g.fillStyle(0x000000, 1).fillCircle(x - r * 0.38, y - r * 0.3, r * 0.28).fillCircle(x + r * 0.38, y - r * 0.3, r * 0.28);
      } else if (m.kind === 'player') {
        if (blink || this.minimapBig) g.fillStyle(st.color, 1).fillCircle(x, y, r);
        g.lineStyle(1, 0x000000, 1).strokeCircle(x, y, r);
      } else {
        g.fillStyle(st.color, 1).fillCircle(x, y, r);
      }
    }
    // 미니맵 테두리 없음 (유저: 부산스러움)
    // 준보스 기척: 그쪽 화면 가장자리에 붉은 기운이 맥동
    const hint = this.minimapBig ? null : w.subbossHint();
    if (hint) {
      const SW = this.scale.width;
      const SH = this.scale.height;
      const t = Math.min((SW / 2 - 40) / Math.abs(hint.dx || 1e-6), (SH / 2 - 40) / Math.abs(hint.dy || 1e-6));
      const x = SW / 2 + hint.dx * t;
      const y = SH / 2 + hint.dy * t;
      const pulse = 0.7 + Math.sin(this.time.now / 260) * 0.3;
      const a = (0.25 + hint.k * 0.55) * pulse;
      for (let r = 90; r > 10; r -= 16) g.fillStyle(0xc01808, (a * (1 - r / 100)) / 2.2).fillCircle(x, y, r);
      const ang = Math.atan2(hint.dy, hint.dx);
      const tip = { x: x + Math.cos(ang) * 22, y: y + Math.sin(ang) * 22 };
      g.fillStyle(0xff5030, Math.min(1, a * 1.6)).fillTriangle(
        tip.x, tip.y,
        x + Math.cos(ang + 2.5) * 14, y + Math.sin(ang + 2.5) * 14,
        x + Math.cos(ang - 2.5) * 14, y + Math.sin(ang - 2.5) * 14,
      );
    }
  }

  private draw(w: WorldScene): void {
    const g = this.g;
    const W = this.scale.width;
    const p = w.player;
    const c = Game.char;
    this.fpsT -= this.game.loop.delta / 1000;
    if (this.fpsT <= 0) {
      this.fpsT = 0.5;
      this.fpsText.setText(`${Math.round(this.game.loop.actualFps)} fps`);
    }
    const boss = w.engagedBoss();
    this.drawPotionFeedback(w);
    this.drawAwakenGlow(w);
    const key = this.drawKey(w, boss ? Math.round((boss.hp / boss.maxHp) * 200) : -1);
    if (key === this.lastDrawKey) return;
    this.lastDrawKey = key;
    g.clear();

    if (this.orbImgs) {
      this.fillOrb(this.orbImgs.hpFill, p.hp / p.maxHp);
      this.fillOrb(this.orbImgs.mpFill, p.mana / p.maxMana);
      g.fillStyle(0x050303, 0.92).fillCircle(this.hpOrb.x, this.hpOrb.y, ORB_RADIUS).fillCircle(this.mpOrb.x, this.mpOrb.y, ORB_RADIUS);
      // 물약 효과 중: 금빛 테
      if (w.potionEffects.has('hp')) g.lineStyle(6, 0xd0a050, 0.8).strokeCircle(this.hpOrb.x, this.hpOrb.y, ORB_RADIUS + 9);
      if (w.potionEffects.has('mp')) g.lineStyle(6, 0xd0a050, 0.8).strokeCircle(this.mpOrb.x, this.mpOrb.y, ORB_RADIUS + 9);
    } else {
      this.drawOrb(this.hpOrb.x, this.hpOrb.y, ORB_RADIUS, p.hp / p.maxHp, 0x9a1010, 0x4a0606, w.potionEffects.has('hp'));
      this.drawOrb(this.mpOrb.x, this.mpOrb.y, ORB_RADIUS, p.mana / p.maxMana, 0x1838a8, 0x08124a, w.potionEffects.has('mp'));
    }
    this.hpText.setText(`${Math.ceil(p.hp)}/${p.maxHp}`);
    this.mpText.setText(`${Math.floor(p.mana)}/${p.maxMana}`);

    for (const b of this.belt) {
      g.fillStyle(0x140c0a, 0.85).fillRoundedRect(b.x - 32, b.y - 32, 64, 64, 8);
      if (!this.slotImgs.length) g.lineStyle(2, 0x5a4430, 1).strokeRoundedRect(b.x - 32, b.y - 32, 64, 64, 8);
      if (b.kind) {
        const n = c.belt[b.kind];
        b.icon?.setAlpha(n > 0 && !(b.kind === 'hp' && w.raging) ? 1 : 0.3);
        b.count.setText(String(n));
      } else b.count.setText('');
    }

    const bw = Math.min(520, W * 0.4);
    const ratio = c.exp / expToNext(c.level);
    g.fillStyle(0x000000, 0.7).fillRect(W / 2 - bw / 2, 8, bw, 8);
    g.fillStyle(0xb08a30, 1).fillRect(W / 2 - bw / 2, 8, bw * Math.min(1, ratio), 8);
    g.lineStyle(1, 0x5a4a30, 1).strokeRect(W / 2 - bw / 2, 8, bw, 8);
    this.levelText.setText(`${c.name} · Lv ${c.level}`);
    // 뒤에 이름표가 지나가도 읽히게
    const lw = this.levelText.width + 26;
    g.fillStyle(0x060403, 0.72).fillRoundedRect(W / 2 - lw / 2, 19, lw, 23, 6);

    if (boss) {
      const bbw = Math.min(460, W * 0.36);
      const r = Math.max(0, boss.hp / boss.maxHp);
      g.fillStyle(0x000000, 0.75).fillRect(W / 2 - bbw / 2, 70, bbw, 14);
      g.fillStyle(boss.rank === 'boss' ? 0xb01010 : 0x902818, 1).fillRect(W / 2 - bbw / 2, 70, bbw * r, 14);
      g.lineStyle(2, 0xa08050, 1).strokeRect(W / 2 - bbw / 2, 70, bbw, 14);
      this.bossText.setText(boss.data.name).setVisible(true).setPosition(W / 2, 56);
    } else this.bossText.setVisible(false);

    this.infoText.setText(`골드 ${c.gold}   강화석 ${c.stones}`);
    // 각성기는 버튼에 남은 시간이 보인다
    this.buffText.setText([...w.buffs.entries()].filter(([id]) => SKILLS[id].kind !== 'awaken').map(([id, b]) => `${SKILLS[id].name} ${Math.ceil(b.t)}초`).join('   '));

    const mb = this.menuBtn;
    if (!this.menuTablet) {
      g.fillStyle(0x1a1210, 0.85).fillCircle(mb.x, mb.y, mb.r);
      if (!this.rings.size) g.lineStyle(3, 0x7a6040, 1).strokeCircle(mb.x, mb.y, mb.r);
    }
    this.menuText.setText(this.menuIcon ? '' : '메뉴');
    for (const q of this.quick) {
      if (!this.tablets.size) {
        g.fillStyle(0x1a1210, 0.85).fillCircle(q.x, q.y, q.r);
        if (!this.rings.size) g.lineStyle(3, 0x7a6040, 1).strokeCircle(q.x, q.y, q.r);
      }
      // 알림 점: 상태창 = 남은 스탯, 스킬 = 남은 스킬 포인트
      const dot = (q.tab === 'stats' && c.statPoints > 0) || (q.tab === 'skills' && c.skillPoints > 0);
      if (dot) g.fillStyle(0xe03030, 1).fillCircle(q.x + q.r * 0.72, q.y - q.r * 0.72, 7);
    }

    // 오라 버튼 (배운 오라가 자동으로 나옴)
    const toggles = this.toggleList(w);
    for (let i = 0; i < this.buffBtns.length; i++) {
      const bb = this.buffBtns[i];
      const id = toggles[i] ?? null;
      bb.id = id;
      if (!id || w.isTown) {
        bb.icon.setVisible(false);
        continue;
      }
      const on = w.activeAura === id;
      g.fillStyle(0x120c09, 0.8).fillCircle(bb.x, bb.y, BUFF_BTN.r);
      g.lineStyle(on ? 4 : 2, on ? 0xffd060 : 0x5a4430, 1).strokeCircle(bb.x, bb.y, BUFF_BTN.r);
      bb.icon.setTexture(`skillicon_${id}`).setDisplaySize(BUFF_BTN.icon, BUFF_BTN.icon).setVisible(true).setAlpha(on ? 1 : 0.55);
    }
    this.drawAwakenButton(w, g);
    for (const b of this.buttons) {
      // 마을에서는 싸울 일이 없으니 숨김 (이동 지점·문을 가리던 것)
      this.rings.get(b)?.setVisible(!w.isTown);
      if (w.isTown) {
        b.icon?.setVisible(false);
        b.label.setText('');
        b.sub.setText('');
        continue;
      }
      const pressed = b.pointerId !== null;
      const id = b.slot >= 0 ? c.slots[b.slot] : null;
      const empty = b.slot >= 0 && !id;
      const v = id ? w.skill(id) : null;
      const hpCost = ((v?.p.hpCostPct ?? 0) * p.maxHp) / 100; // 피의 칼날: 마나 대신 체력
      const noMana = !!v && (hpCost ? p.hp <= hpCost : p.mana < (SKILLS[id!].kind === 'channel' ? v.mana * 0.3 : v.mana));
      g.fillStyle(pressed ? 0x5a2a1a : 0x1a1210, empty ? 0.35 : 0.75);
      g.fillCircle(b.x, b.y, b.r);
      const ring = this.rings.get(b);
      if (ring) ring.setTint(pressed ? 0xffe0a0 : noMana ? 0x7090ff : 0xffffff).setAlpha(empty ? 0.45 : 1);
      else {
        g.lineStyle(b.slot < 0 ? 5 : 3, pressed ? 0xe0b070 : empty ? 0x3a3028 : noMana ? 0x30406a : 0x7a6040, 1);
        g.strokeCircle(b.x, b.y, b.r);
      }
      if (b.slot < 0) {
        // 끼고 있는 무기 그림 (유저: 기본 공격 아이콘이 구림)
        const key = this.attackIcon(c.equipment.weapon?.baseId ?? BARE_WEAPON[c.className]);
        b.icon?.setVisible(!!key);
        if (key) b.icon?.setTexture(key).setPosition(b.x, b.y).setDisplaySize(b.r * 1.5, b.r * 1.5).setAlpha(pressed ? 1 : 0.92);
        b.label.setText('');
        b.sub.setText('');
      } else if (empty) {
        b.icon?.setVisible(false);
        b.label.setText('+').setPosition(b.x, b.y).setFontSize(22).setColor('#5a4a3a');
        b.sub.setText('');
      } else {
        const off = noMana || w.isTown;
        b.icon?.setTexture(`skillicon_${id}`).setDisplaySize(b.r * 1.75, b.r * 1.75).setVisible(true).setAlpha(off ? SKILL_BTN_OFF.alpha : pressed ? 1 : 0.92);
        // 못 쓸 때는 살짝 흑백 + 어둡게 (유저: 너무 투명해서 무슨 스킬인지 안 보임)
        if (b.icon) this.setIconGray(b.icon, off ? SKILL_BTN_OFF.gray : 0);
        b.label.setText('');
        b.sub.setText(v ? `${Math.round(hpCost || v.mana)}` : '').setColor(hpCost ? '#ff8070' : '#9fb8ff').setPosition(b.x, b.y + b.r - 8);
        // 각성 중에는 금빛 테두리
        if (w.buffs.has(id!)) g.lineStyle(4, 0xffd060, 0.6 + Math.sin(this.time.now / 200) * 0.3).strokeCircle(b.x, b.y, b.r + 4);
        // 재사용 대기: 어두운 부채꼴이 시계 방향으로 걷힌다
        const cdLeft = w.cooldownLeft(id!);
        if (cdLeft > 0) {
          const frac = cdLeft / Math.max(0.01, w.cooldownTotal(id!));
          g.fillStyle(0x000000, 0.6).slice(b.x, b.y, b.r, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2, false).fillPath();
          b.label.setText(id === 'shieldThrow' ? '' : cdLeft.toFixed(1)).setPosition(b.x, b.y).setFontSize(18).setColor('#e8dcc0');
        }
      }
      if (b.slot >= 0 && pressed && w.input2.aim[b.slot].active) {
        const a = w.input2.aim[b.slot];
        g.lineStyle(3, 0xffc070, 0.9).lineBetween(b.x, b.y, b.x + a.dx * (22 + a.amount * AIM_DRAG), b.y + a.dy * (22 + a.amount * AIM_DRAG));
      }
    }

    if (this.joyPointer !== null) {
      g.fillStyle(0x000000, 0.35).fillCircle(this.joyBase.x, this.joyBase.y, JOY_RADIUS);
      g.lineStyle(3, 0x7a6040, 0.7).strokeCircle(this.joyBase.x, this.joyBase.y, JOY_RADIUS);
      g.fillStyle(0x8a6a40, 0.8).fillCircle(this.joyKnob.x, this.joyKnob.y, 32);
      g.lineStyle(2, 0xd0b080, 0.9).strokeCircle(this.joyKnob.x, this.joyKnob.y, 32);
    }
    this.hud.clear();
    this.hud.draw(g);
  }

  /** 각성 버튼 (배웠을 때만): 쓰는 동안과 기다리는 동안 남은 초 */
  private drawAwakenButton(w: WorldScene, g: Phaser.GameObjects.Graphics): void {
    const aw = this.awBtn;
    const id = w.isTown ? null : w.awakening;
    aw.id = id;
    aw.icon.setVisible(!!id);
    this.awRing?.setVisible(!!id);
    aw.label.setText('');
    if (!id) return;
    const R = AWAKEN_BTN.r;
    const buff = w.buffs.get(id);
    const cd = w.cooldownLeft(id);
    const off = !buff && (cd > 0 || w.player.mana < (w.skill(id)?.mana ?? 0));
    g.fillStyle(0x1a1210, 0.8).fillCircle(aw.x, aw.y, R);
    if (!this.awRing) g.lineStyle(3, 0xc89a5a, 1).strokeCircle(aw.x, aw.y, R);
    else this.awRing.setTint(off ? 0x9a8a78 : 0xffe0a0);
    aw.icon.setTexture(`skillicon_${id}`).setDisplaySize(R * 1.75, R * 1.75).setAlpha(off ? SKILL_BTN_OFF.alpha : 1);
    this.setIconGray(aw.icon, off ? SKILL_BTN_OFF.gray : 0);
    if (buff) aw.label.setText(String(Math.ceil(buff.t))).setColor('#fff0c0');
    else if (cd > 0) aw.label.setText(String(Math.ceil(cd))).setColor('#e8dcc0');
  }

  /** 각성 버튼의 테: 켜져 있으면 남은 만큼 금빛, 기다리는 동안은 어두운 부채꼴, 준비되면 은은히 숨쉼 */
  private drawAwakenGlow(w: WorldScene): void {
    const g = this.awGlow.clear();
    const aw = this.awBtn;
    if (!aw.id || w.isTown) return;
    const R = AWAKEN_BTN.r;
    const buff = w.buffs.get(aw.id);
    const cd = w.cooldownLeft(aw.id);
    const top = -Math.PI / 2;
    if (buff) {
      const k = Math.min(1, buff.t / Math.max(0.1, w.skill(aw.id)?.p.duration ?? 10));
      g.fillStyle(0x000000, 0.35).fillCircle(aw.x, aw.y, R * 0.86);
      g.lineStyle(6, 0xffd060, 1).beginPath().arc(aw.x, aw.y, R + 3, top, top + k * Math.PI * 2, false).strokePath();
    } else if (cd > 0) {
      g.fillStyle(0x000000, 0.55).slice(aw.x, aw.y, R * 0.88, top, top + (cd / Math.max(0.01, w.cooldownTotal(aw.id))) * Math.PI * 2, false).fillPath();
    } else {
      const b = 0.5 + 0.5 * Math.sin(this.time.now / 420);
      g.lineStyle(3, 0xffc850, 0.25 + 0.5 * b).strokeCircle(aw.x, aw.y, R + 5 + b * 2);
    }
  }

  /** 이 캐릭터가 배운 오라 (최대 4개) */
  private toggleList(_w: WorldScene): LearnableSkillId[] {
    const c = Game.char;
    return classSkills(c.className)
      .filter((id) => isToggleSkill(id) && (c.skills[id] ?? 0) > 0)
      .slice(0, 4);
  }

  /** 무기 그림 (public/art/items). 아직 없으면 불러오고, 오면 다시 그림 */
  private attackIcon(baseId: string): string | null {
    const key = `atkicon_${baseId}`;
    if (this.textures.exists(key)) return key;
    if (!this.atkLoading.has(key)) {
      this.atkLoading.add(key);
      this.load.image(key, `${import.meta.env.BASE_URL}art/items/${baseId}.png?v=${__ASSET_V__}`);
      this.load.once(`filecomplete-image-${key}`, () => (this.lastDrawKey = ''));
      this.load.start();
    }
    return null;
  }
  private atkLoading = new Set<string>();

  private drawKey(w: WorldScene, bossHp: number): string {
    const p = w.player;
    const c = Game.char;
    const st = w.input2;
    const parts: (string | number | boolean)[] = [
      this.scale.width, Math.round((p.hp / p.maxHp) * 120), Math.round((p.mana / p.maxMana) * 120), Math.ceil(p.hp), Math.floor(p.mana), p.maxHp, p.maxMana,
      w.potionEffects.has('hp'), w.potionEffects.has('mp'), Math.ceil(w.potionCooldown.mp * 4), Math.ceil(w.potionCooldown.hp * 4), c.belt.hp, c.belt.mp, c.belt.town, c.level, Math.round((c.exp / expToNext(c.level)) * 400),
      c.gold, c.stones, c.statPoints > 0 || c.skillPoints > 0, c.slots.join(), c.equipment.weapon?.baseId ?? '', w.isTown, bossHp, c.name,
      [...w.buffs.entries()].map(([id, b]) => id + Math.ceil(b.t)).join(),
      this.toggleList(w).join(), w.activeAura ?? '',
      w.awakening ? `${w.awakening}${Math.ceil(w.cooldownLeft(w.awakening))}${p.mana < (w.skill(w.awakening)?.mana ?? 0)}` : '',
      this.joyPointer === null ? '-' : `${Math.round(this.joyKnob.x)},${Math.round(this.joyKnob.y)},${Math.round(this.joyBase.x)},${Math.round(this.joyBase.y)}`,
    ];
    for (const b of this.buttons) {
      parts.push(b.pointerId !== null);
      if (b.slot >= 0) {
        const id = c.slots[b.slot];
        const v = id ? w.skill(id) : null;
        parts.push(v ? Math.round(v.mana) : -1, !!v && p.mana < (SKILLS[id!].kind === 'channel' ? v.mana * 0.3 : v.mana));
        const a = st.aim[b.slot];
        parts.push(a.active ? `${a.dx.toFixed(2)},${a.dy.toFixed(2)},${a.amount.toFixed(2)}` : '');
      }
    }
    return parts.join('|');
  }

  /** Blender UI 그림 만들기 (있을 때만) */
  /** 그림을 흑백으로 (0 = 원래 색, 1 = 완전 흑백 + 조금 어둡게). 같은 값이면 다시 만들지 않음 */
  private grayFx = new Map<Phaser.GameObjects.Image, { fx: Phaser.FX.ColorMatrix; v: number }>();
  private setIconGray(img: Phaser.GameObjects.Image, v: number): void {
    if (!img.preFX) return;
    let e = this.grayFx.get(img);
    if (!e) {
      if (v <= 0) return;
      e = { fx: img.preFX.addColorMatrix(), v: -1 };
      this.grayFx.set(img, e);
    }
    if (e.v === v) return;
    e.v = v;
    e.fx.reset();
    if (v > 0) {
      e.fx.grayscale(v);
      e.fx.brightness(1 - 0.25 * v, true);
    }
  }

  private makeUiArt(txt: (size: number, color?: string) => Phaser.GameObjects.Text): void {
    const has = (k: string) => this.textures.exists(k);
    if (has('ui_orb_frame') && has('ui_orb_hp') && has('ui_orb_mp')) {
      this.orbImgs = {
        hpFill: this.add.image(0, 0, 'ui_orb_hp').setDepth(0.5).setTint(UI_ART.orbTint),
        mpFill: this.add.image(0, 0, 'ui_orb_mp').setDepth(0.5).setTint(UI_ART.orbTint),
        hpFrame: this.add.image(0, 0, 'ui_orb_frame').setDepth(0.8).setTint(UI_ART.boneTint),
        mpFrame: this.add.image(0, 0, 'ui_orb_frame').setDepth(0.8).setTint(UI_ART.boneTint),
      };
    }
    const tabs: { tab: 'bag' | 'stats' | 'skills'; icon: string; name: string }[] = [
      { tab: 'bag', icon: 'ui_icon_bag', name: '가방' },
      { tab: 'stats', icon: 'ui_icon_stats', name: '상태' },
      { tab: 'skills', icon: 'ui_icon_skills', name: '스킬' },
    ];
    for (const t of tabs) {
      const label = txt(13, '#c8b898').setText(t.name);
      this.quick.push({ tab: t.tab, x: 0, y: 0, r: QUICK_R, icon: has(t.icon) ? this.add.image(0, 0, t.icon).setDepth(1.2) : null, label });
    }
    if (has('ui_icon_menu')) this.menuIcon = this.add.image(0, 0, 'ui_icon_menu').setDepth(1.2);
    // 바로가기·메뉴: 네모 돌판 (AI 8번, 아이콘 아래 바탕) — 없으면 해골 액자. 스킬 버튼만 둥근 고리
    const tabKey = has('ui_btn_sq') ? 'ui_btn_sq' : has('ui_slot') ? 'ui_slot' : null;
    if (tabKey) {
      this.tabletIsBase = tabKey === 'ui_btn_sq';
      const d = this.tabletIsBase ? 1.1 : 1.3;
      this.menuTablet = this.add.image(0, 0, tabKey).setDepth(d);
      for (const q of this.quick) this.tablets.set(q, this.add.image(0, 0, tabKey).setDepth(d));
    }
    if (has('ui_ring')) {
      for (const b of this.buttons) this.rings.set(b, this.add.image(0, 0, 'ui_ring').setDepth(1.5));
      this.awRing = this.add.image(0, 0, 'ui_ring').setDepth(1.5).setVisible(false);
      if (!this.menuTablet) {
        this.menuRing = this.add.image(0, 0, 'ui_ring').setDepth(1.5);
        for (const q of this.quick) this.rings.set(q, this.add.image(0, 0, 'ui_ring').setDepth(1.5));
      }
    }
    // 아래 띠: HP 구슬 · 벨트 · MP 구슬을 한 덩어리로 (양 끝 조각은 늘리지 않음)
    if (has('ui_bar')) this.barImg = this.add.nineslice(0, 0, 'ui_bar', undefined, 1400, UI_ART.barH, UI_ART.barCap, UI_ART.barCap, 0, 0).setDepth(-2).setTint(UI_ART.boneTint);
    if (has('ui_slot')) for (let i = 0; i < this.belt.length; i++) this.slotImgs.push(this.add.image(0, 0, 'ui_slot').setDepth(0.9).setTint(UI_ART.boneTint));
  }

  private layoutUiArt(): void {
    const A = UI_ART;
    if (this.orbImgs) {
      const fill = ORB_RADIUS * 0.94 * A.orbFillDiv;
      const frame = ORB_RADIUS * A.orbFrameDiv;
      this.orbImgs.hpFill.setPosition(this.hpOrb.x, this.hpOrb.y).setDisplaySize(fill, fill);
      this.orbImgs.mpFill.setPosition(this.mpOrb.x, this.mpOrb.y).setDisplaySize(fill, fill);
      this.orbImgs.hpFrame.setPosition(this.hpOrb.x, this.hpOrb.y).setDisplaySize(frame, frame);
      this.orbImgs.mpFrame.setPosition(this.mpOrb.x, this.mpOrb.y).setDisplaySize(frame, frame);
    }
    for (const b of this.buttons) this.rings.get(b)?.setPosition(b.x, b.y).setDisplaySize((b.r + 3) * A.ringDiv, (b.r + 3) * A.ringDiv);
    this.awRing?.setPosition(this.awBtn.x, this.awBtn.y).setDisplaySize((AWAKEN_BTN.r + 3) * A.ringDiv, (AWAKEN_BTN.r + 3) * A.ringDiv);
    // 메뉴 버튼은 배치할 때마다 새 객체라 고리를 따로 둔다
    this.menuRing?.setPosition(this.menuBtn.x, this.menuBtn.y).setDisplaySize((this.menuBtn.r + 3) * A.ringDiv, (this.menuBtn.r + 3) * A.ringDiv);
    this.menuIcon?.setPosition(this.menuBtn.x, this.menuBtn.y).setDisplaySize(this.menuBtn.r * 1.5, this.menuBtn.r * 1.5);
    // 액자 구멍 = 버튼 지름 → 아이콘이 구멍 안에 들어가게
    const tabK = this.tabletIsBase ? 2.2 : 1.4 * UI_ART.slotFrame;
    const tab = this.menuBtn.r * tabK;
    this.menuTablet?.setPosition(this.menuBtn.x, this.menuBtn.y).setDisplaySize(tab, tab);
    if (this.menuIcon) fitIcon(this.menuIcon, this.menuBtn.r * 1.3);
    for (const q of this.quick) {
      const s = q.r * tabK;
      this.tablets.get(q)?.setPosition(q.x, q.y).setDisplaySize(s, s);
      if (q.icon) fitIcon(q.icon, q.r * (this.tabletIsBase ? 1.55 : 1.35));
    }
    if (this.barImg) {
      // 띠 높이를 화면 크기에 맞추고, 양 끝이 구슬 밑으로 들어가게
      const h = 96;
      const k = h / UI_ART.barH;
      const w = this.mpOrb.x - this.hpOrb.x - ORB_RADIUS * 0.9;
      this.barImg.setPosition((this.hpOrb.x + this.mpOrb.x) / 2, this.belt[0].y + 4).setSize(w / k, UI_ART.barH).setScale(k);
    }
    for (const q of this.quick) this.rings.get(q)?.setPosition(q.x, q.y).setDisplaySize((q.r + 3) * A.ringDiv, (q.r + 3) * A.ringDiv);
    const gapX = this.belt.length > 1 ? this.belt[1].x - this.belt[0].x : 96;
    const slotSize = Math.min(92, gapX - 2);
    this.slotImgs.forEach((s, i) => {
      const b = this.belt[i];
      if (b) s.setPosition(b.x, b.y).setDisplaySize(slotSize, slotSize);
    });
  }

  /** 구슬 액체를 남은 양만큼 위에서 잘라 보여준다 */
  /**
   * 물약 표시 (유저: 재사용 대기가 안 보이고, 얼마나 차는지·회복 중인지 알 수 없음)
   * - 구슬: 지금 높이 위로 물약이 앞으로 채울 만큼을 밝은 띠로 (숨 쉬듯 깜빡) + 글씨 아래 "+남은 회복량"
   * - 벨트 칸: 아이콘 위를 어둡게 덮고 남은 초 (아래에서부터 걷힘)
   */
  private drawPotionFeedback(w: WorldScene): void {
    const p = w.player;
    const go = this.orbOver;
    const gb = this.beltOver;
    go.clear();
    gb.clear();
    const pulse = 0.55 + 0.25 * Math.sin(this.time.now / 180);
    const orbs = [
      { kind: 'hp' as const, cx: this.hpOrb.x, cy: this.hpOrb.y, cur: p.hp, max: p.maxHp, color: 0xff8070, text: this.hpPend },
      { kind: 'mp' as const, cx: this.mpOrb.x, cy: this.mpOrb.y, cur: p.mana, max: p.maxMana, color: 0x80b0ff, text: this.mpPend },
    ];
    for (const o of orbs) {
      const e = w.potionEffects.get(o.kind);
      const pend = e ? Math.min(o.max - o.cur, e.perSec * e.t) : 0;
      o.text.setText(pend >= 1 ? `+${Math.round(pend)}` : '');
      if (pend < 1) continue;
      const r = ORB_RADIUS * 0.94;
      const from = Phaser.Math.Clamp(o.cur / o.max, 0, 1);
      const to = Phaser.Math.Clamp((o.cur + pend) / o.max, 0, 1);
      const y0 = o.cy + r - 2 * r * to;
      const y1 = o.cy + r - 2 * r * from;
      go.fillStyle(o.color, 0.32 * pulse);
      for (let y = y0; y < y1; y += 2) {
        const dy = y + 1 - o.cy;
        const hw = Math.sqrt(Math.max(0, r * r - dy * dy));
        go.fillRect(o.cx - hw, y, hw * 2, Math.min(2, y1 - y));
      }
      // 차오를 끝 높이에 가는 선
      const dyt = y0 - o.cy;
      const hwt = Math.sqrt(Math.max(0, r * r - dyt * dyt));
      go.lineStyle(2, o.color, 0.8 * pulse).lineBetween(o.cx - hwt, y0, o.cx + hwt, y0);
    }
    for (const b of this.belt) {
      const cd = b.kind === 'hp' || b.kind === 'mp' ? w.potionCooldown[b.kind] : 0;
      if (cd > 0) {
        const k = cd / ((POTION_COOLDOWN[b.kind as 'hp' | 'mp'] || 1) * (1 - w.stats.potionCdCutPct / 100));
        gb.fillStyle(0x000000, 0.65).fillRect(b.x - 28, b.y + 28 - 56 * k, 56, 56 * k);
        b.cd.setPosition(b.x, b.y).setText(String(Math.ceil(cd)));
      } else b.cd.setText('');
    }
  }

  private fillOrb(img: Phaser.GameObjects.Image, ratio: number): void {
    const r = Phaser.Math.Clamp(ratio, 0, 1);
    const H = img.height;
    const m = UI_ART.orbFillMargin * H;
    const top = m + (1 - r) * (H - 2 * m);
    img.setCrop(0, top, img.width, H - top);
  }

  private drawOrb(cx: number, cy: number, r: number, ratio: number, color: number, dark: number, glowing: boolean): void {
    const g = this.g;
    ratio = Phaser.Math.Clamp(ratio, 0, 1);
    g.fillStyle(0x0a0505, 0.9).fillCircle(cx, cy, r);
    if (ratio > 0) {
      const level = cy + r - 2 * r * ratio;
      const a = Math.asin(Phaser.Math.Clamp((level - cy) / r, -1, 1));
      const pts: Phaser.Types.Math.Vector2Like[] = [];
      const steps = 28;
      for (let i = 0; i <= steps; i++) {
        const t = a + ((Math.PI - 2 * a) * i) / steps;
        pts.push({ x: cx + Math.cos(t) * (r - 3), y: cy + Math.sin(t) * (r - 3) });
      }
      g.fillStyle(color, 1).fillPoints(pts, true);
      g.lineStyle(2, dark, 1).lineBetween(pts[0].x, pts[0].y, pts[steps].x, pts[steps].y);
    }
    g.fillStyle(0xffffff, 0.1).fillEllipse(cx - r * 0.25, cy - r * 0.45, r * 0.9, r * 0.45);
    g.lineStyle(6, glowing ? 0xd0a050 : 0x3a302a, 1).strokeCircle(cx, cy, r);
    g.lineStyle(2, 0x8a7050, 1).strokeCircle(cx, cy, r + 3);
  }
}

/** 아이콘을 긴 변이 size 가 되게 (비율 유지) */
/** 못 쓰는 스킬 버튼: 투명도 / 흑백 정도 (0~1) */
const SKILL_BTN_OFF = { alpha: 0.65, gray: 0.7 };

function fitIcon(img: Phaser.GameObjects.Image, size: number): void {
  img.setScale(size / Math.max(img.width, img.height));
}
