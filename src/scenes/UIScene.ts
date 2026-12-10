// UI 장면: 터치 조작(플로팅 조이스틱, 공격·스킬 버튼), 체력/마나 구슬, 벨트, 경험치, 메뉴 버튼.

import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { DISPLAY } from '../data/display';
import { FIELD_MAP } from '../data/map';
import { POTIONS, type PotionKind } from '../data/potions';
import { SKILLS } from '../data/skills';
import { expToNext } from '../core/character';
import { applyKeyboard } from '../input/inputState';
import { Menu } from '../ui/Menu';
import type { FieldScene } from './FieldScene';

const JOY_RADIUS = 80;
const ORB_RADIUS = 58;
const SIDE_PAD = 56; // 노치 영역 피하기
const AIM_DRAG = 130; // 이만큼 끌면 최대 사거리
const FONT = 'serif';

interface Button {
  x: number;
  y: number;
  r: number;
  slot: number; // -1 = 기본공격
  pointerId: number | null;
  label: Phaser.GameObjects.Text;
  sub: Phaser.GameObjects.Text;
}

interface BeltSlot {
  x: number;
  y: number;
  kind: PotionKind | 'town' | null;
  count: Phaser.GameObjects.Text;
}

export class UIScene extends Phaser.Scene {
  private field!: FieldScene;
  private g!: Phaser.GameObjects.Graphics;
  /** 도형 UI를 한 장의 그림으로 구워서 그린다 (매 프레임 도형 계산을 피함) */
  private hud!: Phaser.GameObjects.RenderTexture;
  private buttons: Button[] = [];
  private belt: BeltSlot[] = [];
  private joyPointer: number | null = null;
  private joyBase = { x: 0, y: 0 };
  private joyKnob = { x: 0, y: 0 };
  private hpText!: Phaser.GameObjects.Text;
  private mpText!: Phaser.GameObjects.Text;
  private infoText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private buffText!: Phaser.GameObjects.Text;
  private fpsText!: Phaser.GameObjects.Text;
  private menuText!: Phaser.GameObjects.Text;
  private toasts: { text: Phaser.GameObjects.Text; life: number }[] = [];
  private keys: Record<string, boolean> = {};
  private hpOrb = { x: 0, y: 0 };
  private mpOrb = { x: 0, y: 0 };
  private menuBtn = { x: 0, y: 0, r: 34 };
  private menu!: Menu;
  private lastDrawKey = '';
  private fpsT = 0;

  constructor() {
    super('UI');
  }

  create(): void {
    this.field = this.scene.get('Field') as FieldScene;
    this.g = this.make.graphics({}, false);
    this.hud = this.add.renderTexture(0, 0, this.scale.width, this.scale.height).setOrigin(0, 0).setDepth(-1);
    this.input.addPointer(3); // 동시 터치 4개까지

    const txt = (size: number, color = '#d8c8a8') =>
      this.add.text(0, 0, '', { fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#000', strokeThickness: 4 }).setOrigin(0.5);
    this.hpText = txt(17);
    this.mpText = txt(17);
    this.levelText = txt(16, '#b8a888');
    this.menuText = txt(15, '#e8dcc0');
    this.infoText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '17px', color: '#c8b898', stroke: '#000', strokeThickness: 4 });
    this.buffText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '16px', color: '#ff9070', stroke: '#000', strokeThickness: 4 });
    this.fpsText = this.add.text(0, 0, '', { fontFamily: 'monospace', fontSize: '13px', color: '#666' }).setVisible(DISPLAY.showFps);

    this.buttons.push({ x: 0, y: 0, r: 72, slot: -1, pointerId: null, label: txt(20, '#e8dcc0'), sub: txt(12) });
    for (let i = 0; i < 4; i++) {
      this.buttons.push({ x: 0, y: 0, r: 44, slot: i, pointerId: null, label: txt(15, '#e8dcc0'), sub: txt(12, '#8fa8ff') });
    }
    const kinds: BeltSlot['kind'][] = ['hp', 'mp', 'town', null];
    for (const k of kinds) this.belt.push({ x: 0, y: 0, kind: k, count: txt(15, '#ffffff') });

    this.layout();
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this));

    this.input.on('pointerdown', this.onDown, this);
    this.input.on('pointermove', this.onMove, this);
    this.input.on('pointerup', this.onUp, this);
    this.input.on('pointerupoutside', this.onUp, this);

    this.menu = new Menu(this.field, () => this.releaseAll());

    // PC 테스트용 키보드
    const onKey = (e: KeyboardEvent, down: boolean) => {
      if (down && !this.keys[e.code]) this.onKeyPress(e.code);
      if (!down && this.keys[e.code]) this.onKeyRelease(e.code);
      this.keys[e.code] = down;
      if (down) sfx.unlock();
    };
    const kd = (e: KeyboardEvent) => onKey(e, true);
    const ku = (e: KeyboardEvent) => onKey(e, false);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    this.events.once('shutdown', () => {
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
    });

    this.field.events.on('toast', (msg: string, color: string) => this.toast(msg, color));
    this.field.events.on('changed', () => this.menu.render());
    this.showRegionTitle();
  }

  private layout(): void {
    this.hud?.resize(this.scale.width, this.scale.height);
    this.lastDrawKey = '';
    const W = this.scale.width;
    const H = this.scale.height;
    const atk = this.buttons[0];
    atk.x = W - SIDE_PAD - 90;
    atk.y = H - 110;
    const angles = [180, 213, 246, 279];
    for (let i = 0; i < 4; i++) {
      const b = this.buttons[i + 1];
      const a = (angles[i] * Math.PI) / 180;
      b.x = atk.x + Math.cos(a) * 150;
      b.y = atk.y + Math.sin(a) * 150;
    }
    // 체력/마나 구슬은 아래 가운데 양쪽, 그 사이에 벨트 4칸
    const orbY = H - ORB_RADIUS - 14;
    const gap = Math.min(190, W * 0.13);
    this.hpOrb = { x: W / 2 - gap, y: orbY };
    this.mpOrb = { x: Math.min(W / 2 + gap, atk.x - 150 - 44 - ORB_RADIUS - 16), y: orbY };
    const beltL = this.hpOrb.x + ORB_RADIUS + 34;
    const beltR = this.mpOrb.x - ORB_RADIUS - 34;
    for (let i = 0; i < 4; i++) {
      const b = this.belt[i];
      b.x = beltL + ((beltR - beltL) * i) / 3;
      b.y = H - 44;
      b.count.setPosition(b.x + 14, b.y + 16);
    }
    this.hpText.setPosition(this.hpOrb.x, this.hpOrb.y);
    this.mpText.setPosition(this.mpOrb.x, this.mpOrb.y);
    this.levelText.setPosition(W / 2, 30);
    this.infoText.setPosition(SIDE_PAD, 20);
    this.buffText.setPosition(SIDE_PAD, 48);
    this.menuBtn = { x: W - SIDE_PAD - 30, y: 46, r: 34 };
    this.menuText.setPosition(this.menuBtn.x, this.menuBtn.y);
    this.fpsText.setPosition(W - SIDE_PAD - 130, 14);
  }

  // ───────────── 터치 ─────────────

  private buttonAt(x: number, y: number): Button | null {
    for (const b of this.buttons) {
      const r = b.r + 10;
      if ((x - b.x) ** 2 + (y - b.y) ** 2 <= r * r) return b;
    }
    return null;
  }

  private beltAt(x: number, y: number): BeltSlot | null {
    for (const b of this.belt) if (Math.abs(x - b.x) < 30 && Math.abs(y - b.y) < 30) return b;
    return null;
  }

  private onDown(p: Phaser.Input.Pointer): void {
    sfx.unlock();
    if (this.menu.isOpen) return;
    const st = this.field.input2;
    if ((p.x - this.menuBtn.x) ** 2 + (p.y - this.menuBtn.y) ** 2 <= (this.menuBtn.r + 8) ** 2) {
      this.openMenu();
      return;
    }
    const belt = this.beltAt(p.x, p.y);
    if (belt) {
      if (belt.kind === 'hp' || belt.kind === 'mp') this.field.usePotion(belt.kind);
      else if (belt.kind === 'town') this.toast('마을 귀환 주문서는 Phase 3에서 생겨요', '#a09080');
      return;
    }
    const b = this.buttonAt(p.x, p.y);
    if (b) {
      if (b.slot >= 0 && !this.field.character.slots[b.slot]) {
        this.openMenu('skills');
        return;
      }
      b.pointerId = p.id;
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
    if (this.field.tryTapLabel(p.x, p.y)) return;
    if (p.x < this.scale.width * 0.5 && this.joyPointer === null) {
      this.joyPointer = p.id;
      this.joyBase = { x: p.x, y: p.y };
      this.joyKnob = { x: p.x, y: p.y };
    }
  }

  private onMove(p: Phaser.Input.Pointer): void {
    // 위치 지정 스킬: 버튼에서 끌어서 조준
    for (const b of this.buttons) {
      if (b.slot < 0 || b.pointerId !== p.id) continue;
      const id = this.field.character.slots[b.slot];
      if (!id || !SKILLS[id].aim) continue;
      const dx = p.x - b.x;
      const dy = p.y - b.y;
      const len = Math.hypot(dx, dy);
      const aim = this.field.input2.aim[b.slot];
      if (len > 22) {
        aim.active = true;
        aim.dx = dx / len;
        aim.dy = dy / len;
        aim.amount = Math.min(1, (len - 22) / AIM_DRAG);
      }
    }
    if (p.id !== this.joyPointer) return;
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
    const st = this.field.input2;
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
    const st = this.field.input2;
    if (p.id === this.joyPointer) {
      this.joyPointer = null;
      st.moveStrength = 0;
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
    const st = this.field.input2;
    this.joyPointer = null;
    st.moveStrength = 0;
    st.attackHeld = false;
    for (const b of this.buttons) b.pointerId = null;
    st.skillHeld.fill(false);
    for (const a of st.aim) a.active = false;
  }

  private openMenu(tab?: 'bag' | 'stats' | 'skills' | 'settings'): void {
    this.releaseAll();
    this.menu.open(tab);
  }

  // ───────────── 키보드 (PC 테스트) ─────────────

  private static SKILL_KEYS = ['KeyK', 'KeyL', 'KeyU', 'KeyI'];

  private onKeyPress(code: string): void {
    if (code === 'KeyM' || code === 'Escape') {
      if (this.menu.isOpen) this.menu.close();
      else this.openMenu();
      return;
    }
    if (this.menu.isOpen) return;
    if (code === 'Digit1') this.field.usePotion('hp');
    if (code === 'Digit2') this.field.usePotion('mp');
    const i = UIScene.SKILL_KEYS.indexOf(code);
    if (i >= 0) this.field.input2.skillPressed[i] = true;
  }

  private onKeyRelease(code: string): void {
    const i = UIScene.SKILL_KEYS.indexOf(code);
    if (i >= 0) this.field.input2.skillReleased[i] = true;
  }

  // ───────────── 알림 ─────────────

  private toast(msg: string, color: string): void {
    const t = this.add
      .text(this.scale.width / 2, this.scale.height * 0.3, msg, { fontFamily: FONT, fontSize: '22px', color, stroke: '#000', strokeThickness: 5 })
      .setOrigin(0.5);
    for (const o of this.toasts) o.text.y -= 30;
    this.toasts.push({ text: t, life: 2 });
    if (this.toasts.length > 5) this.toasts.shift()!.text.destroy();
  }

  private showRegionTitle(): void {
    const W = this.scale.width;
    const H = this.scale.height;
    const sub = this.add
      .text(W / 2, H * 0.36, FIELD_MAP.regionSubtitle, { fontFamily: FONT, fontSize: '24px', color: '#8a7a60', stroke: '#000', strokeThickness: 4 })
      .setOrigin(0.5)
      .setAlpha(0);
    const title = this.add
      .text(W / 2, H * 0.45, FIELD_MAP.regionName, { fontFamily: FONT, fontSize: '64px', color: '#c9b48a', stroke: '#1a0505', strokeThickness: 8 })
      .setOrigin(0.5)
      .setAlpha(0);
    this.tweens.add({ targets: [sub, title], alpha: 1, duration: 1200, delay: 300, hold: 1600, yoyo: true, onComplete: () => { sub.destroy(); title.destroy(); } });
  }

  // ───────────── 그리기 ─────────────

  update(_t: number, delta: number): void {
    const dt = delta / 1000;
    const st = this.field.input2;

    if (!this.menu.isOpen) {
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
    this.draw();
  }

  private draw(): void {
    const g = this.g;
    const W = this.scale.width;
    const f = this.field;
    const p = f.player;
    const c = f.character;
    // 화면에 보이는 값이 바뀌었을 때만 다시 그린다 (폰 성능)
    const key = this.drawKey();
    this.fpsT -= this.game.loop.delta / 1000;
    if (this.fpsT <= 0) {
      this.fpsT = 0.5;
      this.fpsText.setText(`${Math.round(this.game.loop.actualFps)} fps`);
    }
    if (key === this.lastDrawKey) return;
    this.lastDrawKey = key;
    g.clear();

    // 체력/마나 구슬
    const hpPotion = f.potionEffects.has('hp');
    const mpPotion = f.potionEffects.has('mp');
    this.drawOrb(this.hpOrb.x, this.hpOrb.y, ORB_RADIUS, p.hp / p.maxHp, 0x9a1010, 0x4a0606, hpPotion);
    this.drawOrb(this.mpOrb.x, this.mpOrb.y, ORB_RADIUS, p.mana / p.maxMana, 0x1838a8, 0x08124a, mpPotion);
    this.hpText.setText(`${Math.ceil(p.hp)}/${p.maxHp}`);
    this.mpText.setText(`${Math.floor(p.mana)}/${p.maxMana}`);

    // 벨트
    for (const b of this.belt) {
      g.fillStyle(0x140c0a, 0.85).fillRoundedRect(b.x - 26, b.y - 26, 52, 52, 6);
      g.lineStyle(2, 0x5a4430, 1).strokeRoundedRect(b.x - 26, b.y - 26, 52, 52, 6);
      if (b.kind === 'hp' || b.kind === 'mp') {
        const n = c.belt[b.kind];
        const col = POTIONS[b.kind].colorNum;
        const a = n > 0 ? 1 : 0.25;
        g.fillStyle(col, a).fillCircle(b.x, b.y + 4, 12);
        g.fillStyle(col, a).fillRect(b.x - 4, b.y - 14, 8, 8);
        g.fillStyle(0x8a6a40, a).fillRect(b.x - 5, b.y - 18, 10, 4);
        b.count.setText(String(n));
      } else if (b.kind === 'town') {
        g.fillStyle(0x6a5a3a, 0.35).fillRect(b.x - 12, b.y - 14, 24, 28);
        b.count.setText('');
      } else {
        b.count.setText('');
      }
    }

    // 경험치 바
    const bw = Math.min(520, W * 0.4);
    const ratio = c.exp / expToNext(c.level);
    g.fillStyle(0x000000, 0.7).fillRect(W / 2 - bw / 2, 8, bw, 8);
    g.fillStyle(0xb08a30, 1).fillRect(W / 2 - bw / 2, 8, bw * Math.min(1, ratio), 8);
    g.lineStyle(1, 0x5a4a30, 1).strokeRect(W / 2 - bw / 2, 8, bw, 8);
    this.levelText.setText(`Lv ${c.level}  광전사`);

    this.infoText.setText(`골드 ${c.gold}   강화석 ${c.stones}`);
    const buffs = [...f.buffs.entries()].map(([id, b]) => `${SKILLS[id].name} ${Math.ceil(b.t)}초`);
    this.buffText.setText(buffs.join('   '));

    // 메뉴 버튼 (스탯/스킬 포인트가 있으면 빨간 점)
    const mb = this.menuBtn;
    g.fillStyle(0x1a1210, 0.85).fillCircle(mb.x, mb.y, mb.r);
    g.lineStyle(3, 0x7a6040, 1).strokeCircle(mb.x, mb.y, mb.r);
    this.menuText.setText('메뉴');
    if (c.statPoints > 0 || c.skillPoints > 0) g.fillStyle(0xe03030, 1).fillCircle(mb.x + mb.r * 0.7, mb.y - mb.r * 0.7, 8);

    // 공격·스킬 버튼
    for (const b of this.buttons) {
      const pressed = b.pointerId !== null;
      const id = b.slot >= 0 ? c.slots[b.slot] : null;
      const empty = b.slot >= 0 && !id;
      const v = id ? f.skill(id) : null;
      const noMana = !!v && p.mana < (SKILLS[id!].kind === 'channel' ? v.mana * 0.3 : v.mana);
      g.fillStyle(pressed ? 0x5a2a1a : 0x1a1210, empty ? 0.35 : 0.75);
      g.fillCircle(b.x, b.y, b.r);
      g.lineStyle(b.slot < 0 ? 5 : 3, pressed ? 0xe0b070 : empty ? 0x3a3028 : noMana ? 0x30406a : 0x7a6040, 1);
      g.strokeCircle(b.x, b.y, b.r);
      if (noMana) g.fillStyle(0x10204a, 0.55).fillCircle(b.x, b.y, b.r - 3);
      if (b.slot < 0) {
        g.fillStyle(0xc8c0b0, pressed ? 1 : 0.85);
        g.fillTriangle(b.x - 4, b.y - 26, b.x + 24, b.y - 34, b.x + 18, b.y - 4);
        g.fillStyle(0x6a4a2a, 1);
        g.fillRect(b.x - 6, b.y - 28, 5, 50);
        b.label.setText('공격').setPosition(b.x, b.y + 46).setFontSize(18);
        b.sub.setText('');
      } else if (empty) {
        b.label.setText('+').setPosition(b.x, b.y).setFontSize(22).setColor('#5a4a3a');
        b.sub.setText('');
      } else {
        const name = SKILLS[id!].name;
        b.label.setText(name).setPosition(b.x, b.y - 4).setFontSize(name.length > 3 ? 13 : 15).setColor('#e8dcc0');
        b.sub.setText(v ? `${Math.round(v.mana)}` : '').setPosition(b.x, b.y + 16);
      }
      // 조준 중이면 드래그 방향 표시
      if (b.slot >= 0 && pressed && f.input2.aim[b.slot].active) {
        const a = f.input2.aim[b.slot];
        g.lineStyle(3, 0xffc070, 0.9).lineBetween(b.x, b.y, b.x + a.dx * (22 + a.amount * AIM_DRAG), b.y + a.dy * (22 + a.amount * AIM_DRAG));
      }
    }

    // 조이스틱
    if (this.joyPointer !== null) {
      g.fillStyle(0x000000, 0.35).fillCircle(this.joyBase.x, this.joyBase.y, JOY_RADIUS);
      g.lineStyle(3, 0x7a6040, 0.7).strokeCircle(this.joyBase.x, this.joyBase.y, JOY_RADIUS);
      g.fillStyle(0x8a6a40, 0.8).fillCircle(this.joyKnob.x, this.joyKnob.y, 32);
      g.lineStyle(2, 0xd0b080, 0.9).strokeCircle(this.joyKnob.x, this.joyKnob.y, 32);
    }
    this.hud.clear();
    this.hud.draw(g);
  }

  private drawKey(): string {
    const f = this.field;
    const p = f.player;
    const c = f.character;
    const st = f.input2;
    const parts: (string | number | boolean)[] = [
      this.scale.width, Math.round((p.hp / p.maxHp) * 120), Math.round((p.mana / p.maxMana) * 120), Math.ceil(p.hp), Math.floor(p.mana), p.maxHp, p.maxMana,
      f.potionEffects.has('hp'), f.potionEffects.has('mp'), c.belt.hp, c.belt.mp, c.level, Math.round((c.exp / expToNext(c.level)) * 400),
      c.gold, c.stones, c.statPoints > 0 || c.skillPoints > 0, c.slots.join(),
      [...f.buffs.values()].map((b) => Math.ceil(b.t)).join(),
      this.joyPointer === null ? '-' : `${Math.round(this.joyKnob.x)},${Math.round(this.joyKnob.y)},${Math.round(this.joyBase.x)},${Math.round(this.joyBase.y)}`,
    ];
    for (const b of this.buttons) {
      parts.push(b.pointerId !== null);
      if (b.slot >= 0) {
        const id = c.slots[b.slot];
        const v = id ? f.skill(id) : null;
        parts.push(v ? Math.round(v.mana) : -1, !!v && p.mana < (SKILLS[id!].kind === 'channel' ? v.mana * 0.3 : v.mana));
        const a = st.aim[b.slot];
        parts.push(a.active ? `${a.dx.toFixed(2)},${a.dy.toFixed(2)},${a.amount.toFixed(2)}` : '');
      }
    }
    return parts.join('|');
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
