// UI 장면: 터치 조작(플로팅 조이스틱, 공격·스킬 버튼), 체력/마나 구슬, 알림 문구.

import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { DISPLAY } from '../data/display';
import { FIELD_MAP } from '../data/map';
import { MANA_BASE, PLAYER_BASE, STAT_EFFECTS } from '../data/player';
import { SKILLS } from '../data/skills';
import { applyKeyboard } from '../input/inputState';
import type { FieldScene } from './FieldScene';

const JOY_RADIUS = 80;
const ORB_RADIUS = 58;
const SIDE_PAD = 56; // 노치 영역 피하기
const FONT = 'serif';

interface Button {
  x: number;
  y: number;
  r: number;
  slot: number; // -1 = 기본공격
  pointerId: number | null;
  label: Phaser.GameObjects.Text;
}

export class UIScene extends Phaser.Scene {
  private field!: FieldScene;
  private g!: Phaser.GameObjects.Graphics;
  private buttons: Button[] = [];
  private joyPointer: number | null = null;
  private joyBase = { x: 0, y: 0 };
  private joyKnob = { x: 0, y: 0 };
  private hpText!: Phaser.GameObjects.Text;
  private mpText!: Phaser.GameObjects.Text;
  private infoText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private fpsText!: Phaser.GameObjects.Text;
  private toasts: { text: Phaser.GameObjects.Text; life: number }[] = [];
  private keys: Record<string, boolean> = {};
  private hpOrb = { x: 0, y: 0 };
  private mpOrb = { x: 0, y: 0 };

  constructor() {
    super('UI');
  }

  create(): void {
    this.field = this.scene.get('Field') as FieldScene;
    this.g = this.add.graphics();
    this.input.addPointer(3); // 동시 터치 4개까지

    const txt = (size: number, color = '#d8c8a8') =>
      this.add.text(0, 0, '', { fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#000', strokeThickness: 4 }).setOrigin(0.5);
    this.hpText = txt(18);
    this.mpText = txt(18);
    this.levelText = txt(16, '#b8a888');
    this.infoText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '17px', color: '#c8b898', stroke: '#000', strokeThickness: 4 });
    this.fpsText = this.add.text(0, 0, '', { fontFamily: 'monospace', fontSize: '13px', color: '#666' }).setVisible(DISPLAY.showFps);

    // 버튼: 기본공격 + 스킬 4칸
    this.buttons.push({ x: 0, y: 0, r: 72, slot: -1, pointerId: null, label: txt(22, '#e8dcc0') });
    for (let i = 0; i < 4; i++) {
      this.buttons.push({ x: 0, y: 0, r: 44, slot: i, pointerId: null, label: txt(16, '#e8dcc0') });
    }
    this.layout();
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this));

    this.input.on('pointerdown', this.onDown, this);
    this.input.on('pointermove', this.onMove, this);
    this.input.on('pointerup', this.onUp, this);
    this.input.on('pointerupoutside', this.onUp, this);

    // PC 테스트용 키보드
    const onKey = (e: KeyboardEvent, down: boolean) => {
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
    this.showRegionTitle();
  }

  private layout(): void {
    const W = this.scale.width;
    const H = this.scale.height;
    const atk = this.buttons[0];
    atk.x = W - SIDE_PAD - 90;
    atk.y = H - 110;
    // 스킬 버튼: 공격 버튼 왼쪽~위쪽 부채꼴
    const angles = [180, 213, 246, 279];
    for (let i = 0; i < 4; i++) {
      const b = this.buttons[i + 1];
      const a = (angles[i] * Math.PI) / 180;
      b.x = atk.x + Math.cos(a) * 150;
      b.y = atk.y + Math.sin(a) * 150;
    }
    // 체력/마나 구슬: 화면 아래 가운데 양쪽 (나중에 벨트가 그 사이에 들어감)
    const orbY = H - ORB_RADIUS - 14;
    const gap = Math.min(190, W * 0.13);
    this.hpOrb = { x: W / 2 - gap, y: orbY };
    // 스킬 버튼과 겹치지 않게
    this.mpOrb = { x: Math.min(W / 2 + gap, atk.x - 150 - 44 - ORB_RADIUS - 16), y: orbY };
    this.hpText.setPosition(this.hpOrb.x, this.hpOrb.y);
    this.mpText.setPosition(this.mpOrb.x, this.mpOrb.y);
    this.levelText.setPosition(W / 2, 30);
    this.infoText.setPosition(SIDE_PAD, 20);
    this.fpsText.setPosition(W - SIDE_PAD - 60, 14);
  }

  // ───────────── 터치 ─────────────

  private buttonAt(x: number, y: number): Button | null {
    for (const b of this.buttons) {
      const r = b.r + 10; // 손가락 여유
      if ((x - b.x) ** 2 + (y - b.y) ** 2 <= r * r) return b;
    }
    return null;
  }

  private onDown(p: Phaser.Input.Pointer): void {
    sfx.unlock();
    const st = this.field.input2;
    const b = this.buttonAt(p.x, p.y);
    if (b) {
      if (b.slot >= 0 && !this.field.slots[b.slot]) return; // 빈 칸
      b.pointerId = p.id;
      if (b.slot < 0) {
        st.attackHeld = true;
        st.attackPressed = true;
      } else {
        st.skillHeld[b.slot] = true;
        st.skillPressed[b.slot] = true;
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
    if (p.id !== this.joyPointer) return;
    let dx = p.x - this.joyBase.x;
    let dy = p.y - this.joyBase.y;
    let len = Math.hypot(dx, dy);
    // 손가락이 많이 벗어나면 조이스틱 중심이 따라온다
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
      else st.skillHeld[b.slot] = false;
    }
  }

  // ───────────── 알림 ─────────────

  private toast(msg: string, color: string): void {
    const t = this.add
      .text(this.scale.width / 2, this.scale.height * 0.3, msg, {
        fontFamily: FONT,
        fontSize: '22px',
        color,
        stroke: '#000',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    for (const o of this.toasts) o.text.y -= 30;
    this.toasts.push({ text: t, life: 2 });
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

    // 키보드 (PC 테스트)
    if (this.joyPointer === null) {
      if (!applyKeyboard(st, this.keys)) st.moveStrength = 0;
    }
    const kbAttack = !!(this.keys.Space || this.keys.KeyJ);
    if (kbAttack && !st.attackHeld) st.attackPressed = true;
    if (this.buttons[0].pointerId === null) st.attackHeld = kbAttack;
    const skillKeys = ['KeyK', 'KeyL', 'KeyU', 'KeyI'];
    for (let i = 0; i < 4; i++) {
      if (this.buttons[i + 1].pointerId !== null) continue;
      const k = !!this.keys[skillKeys[i]];
      if (k && !st.skillHeld[i]) st.skillPressed[i] = true;
      st.skillHeld[i] = k;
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
    const p = this.field.player;
    const s = this.field.session;
    g.clear();

    // 체력(좌) / 마나(우) 구슬
    this.drawOrb(this.hpOrb.x, this.hpOrb.y, ORB_RADIUS, p.hp / p.maxHp, 0x9a1010, 0x4a0606);
    const maxMp = MANA_BASE.baseMana + PLAYER_BASE.stats.int * STAT_EFFECTS.intMana;
    this.drawOrb(this.mpOrb.x, this.mpOrb.y, ORB_RADIUS, 1, 0x1838a8, 0x08124a);
    this.hpText.setText(`${Math.ceil(p.hp)}/${p.maxHp}`);
    this.mpText.setText(`${maxMp}/${maxMp}`);

    // 경험치 바 (Phase 2에서 채워짐)
    const bw = Math.min(520, W * 0.4);
    g.fillStyle(0x000000, 0.7).fillRect(W / 2 - bw / 2, 8, bw, 8);
    g.lineStyle(1, 0x5a4a30, 1).strokeRect(W / 2 - bw / 2, 8, bw, 8);
    this.levelText.setText(`Lv ${p.level}  광전사`);

    this.infoText.setText(`골드 ${s.gold}   강화석 ${s.stones}   가방 ${s.items.length}   처치 ${s.kills}`);
    this.fpsText.setText(`${Math.round(this.game.loop.actualFps)} fps`);

    // 버튼
    for (const b of this.buttons) {
      const pressed = b.pointerId !== null;
      const id = b.slot >= 0 ? this.field.slots[b.slot] : null;
      const empty = b.slot >= 0 && !id;
      g.fillStyle(pressed ? 0x5a2a1a : 0x1a1210, empty ? 0.35 : 0.75);
      g.fillCircle(b.x, b.y, b.r);
      g.lineStyle(b.slot < 0 ? 5 : 3, pressed ? 0xe0b070 : empty ? 0x3a3028 : 0x7a6040, 1);
      g.strokeCircle(b.x, b.y, b.r);
      g.lineStyle(1, 0x000000, 0.8);
      g.strokeCircle(b.x, b.y, b.r - 5);
      if (b.slot < 0) {
        // 도끼 아이콘
        g.fillStyle(0xc8c0b0, pressed ? 1 : 0.85);
        g.fillTriangle(b.x - 4, b.y - 26, b.x + 24, b.y - 34, b.x + 18, b.y - 4);
        g.fillStyle(0x6a4a2a, 1);
        g.fillRect(b.x - 6, b.y - 28, 5, 50);
        b.label.setText('공격').setPosition(b.x, b.y + 46).setFontSize(18);
      } else {
        b.label.setText(empty ? '' : SKILLS[id!].name).setPosition(b.x, b.y).setFontSize(id && SKILLS[id].name.length > 3 ? 14 : 16);
      }
    }

    // 조이스틱
    if (this.joyPointer !== null) {
      g.fillStyle(0x000000, 0.35).fillCircle(this.joyBase.x, this.joyBase.y, JOY_RADIUS);
      g.lineStyle(3, 0x7a6040, 0.7).strokeCircle(this.joyBase.x, this.joyBase.y, JOY_RADIUS);
      g.fillStyle(0x8a6a40, 0.8).fillCircle(this.joyKnob.x, this.joyKnob.y, 32);
      g.lineStyle(2, 0xd0b080, 0.9).strokeCircle(this.joyKnob.x, this.joyKnob.y, 32);
    }
  }

  private drawOrb(cx: number, cy: number, r: number, ratio: number, color: number, dark: number): void {
    const g = this.g;
    ratio = Phaser.Math.Clamp(ratio, 0, 1);
    g.fillStyle(0x0a0505, 0.9).fillCircle(cx, cy, r);
    if (ratio > 0) {
      // 아래에서부터 차오르는 액체 (원의 활꼴)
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
    g.lineStyle(6, 0x3a302a, 1).strokeCircle(cx, cy, r);
    g.lineStyle(2, 0x8a7050, 1).strokeCircle(cx, cy, r + 3);
  }
}
