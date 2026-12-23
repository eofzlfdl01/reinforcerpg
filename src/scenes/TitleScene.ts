// 타이틀: 캐릭터 3슬롯 선택·생성·삭제 (설계서 4장, 16장)
// 유저 결정: 밤의 모닥불 야영지에 내 캐릭터들이 서 있고, 고른 캐릭터만 밝아지며 공격 동작을 한 번 → 숨쉬며 서 있음.
// 사람 모델 그림(정면 초상화)이 없는 직업은 예전 초상화 그림으로 세운다.

import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { music } from '../audio/music';
import { AREAS } from '../data/areas';
import { HeroGlow } from '../render/heroGlow';
import { queuePortraitMasks } from '../render/heroLoad';
import { HERO_SHEETS, weaponTierOf, heroBodyKey, heroHelmOf, heroLookOf, heroOffKey } from '../data/art';
import { createCharacter, type Character } from '../core/character';
import { CLASSES, type ClassId } from '../data/classes';
import { portraitHtml, portraitUrl } from '../render/icons';
import { CHARACTER_SLOTS } from '../core/save';
import { Game } from '../game/state';
import { CAN_LOGIN, Cloud, cloudStatus } from '../game/cloud';
import { inAppBrowser, loginError, warmLogin } from '../save/cloudAuth';
import type { Difficulty } from '../data/difficulty';
import { esc, makeOverlay } from '../ui/common';
import { setSceneBack } from '../ui/back';
import { exportSave, importSave, type SaveData } from '../core/save';
import { pickTextFile, saveTextFile } from '../save/backupFile';
import { MENU_CSS } from '../ui/menuStyle';

const CLASS_LIST: { id: ClassId; desc: string }[] = [
  { id: 'berserker', desc: '근접 광역 · 휠윈드' },
  { id: 'paladin', desc: '방패·오라 · 생존 최강' },
  { id: 'mage', desc: '원거리 마법 · 광역 최강' },
  { id: 'archer', desc: '원거리 화살 · 단일 딜 최강' },
  { id: 'necromancer', desc: '해골 군단 소환 · 저주 · 시체 폭발' },
];

/** 야영지 장면 숫자 (화면 크기 비율) */
const CAMP = {
  /** 모닥불 자리 */
  fire: { x: 0.5, y: 0.65 },
  /** 캐릭터 자리 (불 뒤로 둥글게) */
  stand: [{ x: 0.3, y: 0.6 }, { x: 0.5, y: 0.52 }, { x: 0.7, y: 0.6 }],
  /** 캐릭터 키 = 화면 높이 × */
  height: 0.36,
  /** 고르지 않은 캐릭터 색 (어둡고 잿빛) */
  dim: 0x5a5650,
  /** 모닥불 그림이 차지하는 곳 (가운데에서 좌우 폭 반, 아래 끝) — 고르기 창이 불을 가리지 않게 */
  fireHalfW: 0.07,
  fireBottom: 0.71,
  attackTime: 0.8,
};

let styleAdded = false;
export function ensureMenuStyle(): void {
  if (styleAdded) return;
  styleAdded = true;
  const style = document.createElement('style');
  style.textContent = MENU_CSS;
  document.head.appendChild(style);
}

interface Figure {
  slot: number;
  body: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;
  wpn: Phaser.GameObjects.Sprite | null;
  /** 보조 (방패·구슬·해골·화살통) */
  off: Phaser.GameObjects.Sprite | null;
  /** 투구 (쓰고 있을 때만) */
  helm: Phaser.GameObjects.Sprite | null;
  label: Phaser.GameObjects.Text;
  hero: boolean;
  /** 강화 빛 (무기·보조 외곽선 + 방어구 부위 빛 띠) */
  glow: HeroGlow | null;
  /** 공격 동작 진행 (초, -1 = 안 함) */
  attackT: number;
  phase: number;
}

export class TitleScene extends Phaser.Scene {
  private root!: HTMLDivElement;
  private pickCls: ClassId = 'berserker';
  private creating = -1;
  private confirmDelete = -1;
  /** 저장 백업 창 (load = 불러오려는 파일, 바꾸기 전에 확인) */
  private backup: { msg: string; load: SaveData | null } | null = null;
  /** 로그인·서버에 보내는 중 (단추 막음) */
  private wait = '';
  /** 로그아웃 확인 */
  private confirmLogout = false;
  private sel = 0;
  private figs: Figure[] = [];
  private glow: Phaser.GameObjects.Image | null = null;
  private t = 0;
  /** 고르기 창 자리를 다시 맞출 때까지 남은 시간 (화면 크기가 바뀌어도 따라가게) */
  private placeT = 0;
  /** 읽는 중인 예전 초상화 그림 */
  private pendingOld = new Set<string>();

  constructor() {
    super('Title');
  }

  preload(): void {
    // 선택창 캐릭터 강화 빛: 저장된 캐릭터의 직업·갑옷 모습 부위 지도만 불러옴
    for (const c of Game.save.characters) if (c) queuePortraitMasks(this, c.className ?? 'berserker', [heroLookOf(c.equipment.armor?.baseId)]);
  }

  create(): void {
    ensureMenuStyle();
    this.root = (document.getElementById('title') as HTMLDivElement) ?? makeOverlay('title');
    this.root.style.display = 'flex';
    this.root.classList.add('camp');
    this.root.onclick = (e) => this.onClick(e);
    setSceneBack(() => this.goBack());
    const chars = Game.save.characters;
    this.sel = chars[Game.save.lastSlot] ? Game.save.lastSlot : Math.max(0, chars.findIndex(Boolean));
    this.buildCamp();
    this.render();
    if (CAN_LOGIN && !Cloud.user) warmLogin();
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => {
      this.root.style.display = 'none';
      this.root.classList.remove('camp');
      this.scale.off('resize', this.layout, this);
    });
  }

  // ───────────── 야영지 장면 ─────────────

  private buildCamp(): void {
    const tex = this.textures;
    if (!tex.exists('camp_glow')) {
      const c = tex.createCanvas('camp_glow', 512, 512)!;
      const g = c.getContext();
      const grad = g.createRadialGradient(256, 256, 10, 256, 256, 256);
      grad.addColorStop(0, 'rgba(255,150,60,0.55)');
      grad.addColorStop(0.35, 'rgba(200,80,25,0.22)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 512, 512);
      c.refresh();
      const s = tex.createCanvas('camp_spark', 6, 6)!;
      const sg = s.getContext();
      sg.fillStyle = '#ffb060';
      sg.beginPath();
      sg.arc(3, 3, 2.5, 0, Math.PI * 2);
      sg.fill();
      s.refresh();
    }
    this.cameras.main.setBackgroundColor('#060404');
    this.layout();
  }

  /** 화면 크기에 맞춰 장면을 다시 놓는다 */
  private layout(): void {
    for (const f of this.figs) {
      f.body.destroy();
      f.wpn?.destroy();
      f.off?.destroy();
      f.helm?.destroy();
      f.glow?.destroy();
      f.label.destroy();
    }
    this.figs = [];
    this.children.removeAll(true);
    const W = this.scale.width;
    const H = this.scale.height;
    const pk = (k: string) => (this.textures.exists('bl_' + k) ? 'bl_' + k : k);
    // 땅: 불빛이 닿는 둥근 흙바닥
    const g = this.add.graphics().setDepth(0);
    for (let i = 10; i > 0; i--) g.fillStyle(0x1a120c, 0.09).fillEllipse(W * CAMP.fire.x, H * CAMP.fire.y, W * 0.1 * i, H * 0.06 * i);
    // 뒤 배경: 천막·마른 나무·바위 (어둡게)
    const back: [string, number, number, number][] = [
      ['deadtree_0', 0.03, 0.42, 1.6], ['deadtree_3', 0.97, 0.4, 1.7], ['pine_1', 0.2, 0.3, 1.5], ['pine_2', 0.82, 0.28, 1.5], ['deadtree_1', 0.62, 0.26, 1.3],
      ['tent_0', 0.12, 0.48, 1.5], ['tent_1', 0.88, 0.5, 1.5], ['fence_0', 0.38, 0.3, 1.2], ['fence_1', 0.47, 0.3, 1.2],
      ['rock_1', 0.2, 0.78, 1.1], ['rock_2', 0.84, 0.8, 1.1], ['crate', 0.7, 0.76, 1.1], ['stump', 0.33, 0.8, 1.1], ['torch', 0.4, 0.42, 1.2], ['torch', 0.6, 0.42, 1.2],
    ];
    for (const [k, x, y, s] of back) {
      if (!this.textures.exists(pk(k))) continue;
      // 불에서 멀수록 어둡게
      const far = Math.min(1, Math.hypot(x - CAMP.fire.x, (y - CAMP.fire.y) * 1.6) / 0.5);
      const v = Math.round(0x70 - far * 0x48);
      this.add.image(W * x, H * y, pk(k)).setOrigin(0.5, 0.95).setScale(s * (H / 720)).setTint((v << 16) | (Math.round(v * 0.78) << 8) | Math.round(v * 0.62)).setDepth(y * 10);
    }
    // 모닥불 + 빛 + 불똥
    const fx = W * CAMP.fire.x;
    const fy = H * CAMP.fire.y;
    if (this.textures.exists(pk('campfire'))) this.add.image(fx, fy, pk('campfire')).setOrigin(0.5, 0.8).setScale(2.2 * (H / 720)).setDepth(fy / H * 10 + 0.5);
    this.glow = this.add.image(fx, fy - 30, 'camp_glow').setBlendMode(Phaser.BlendModes.ADD).setScale((W * 0.95) / 512, (H * 0.9) / 512).setDepth(20);
    // 위쪽은 밤하늘처럼 어둡게 녹아들게
    const sky = this.add.graphics().setDepth(19);
    for (let i = 0; i < 12; i++) sky.fillStyle(0x030202, 0.09).fillRect(0, 0, W, H * (0.34 - i * 0.022));
    this.add.particles(fx, fy - 30, 'camp_spark', {
      speedY: { min: -60, max: -25 }, speedX: { min: -12, max: 12 }, lifespan: { min: 900, max: 1800 },
      alpha: { start: 1, end: 0 }, scale: { start: 1, end: 0.3 }, frequency: 90, blendMode: 'ADD',
    }).setDepth(21);
    // 캐릭터들
    const chars = Game.save.characters.slice(0, CHARACTER_SLOTS);
    chars.forEach((c, i) => this.addFigure(i, c, W * CAMP.stand[i].x, H * CAMP.stand[i].y, H));
    this.applySelection(false);
    this.placePick();
  }

  private addFigure(slot: number, c: Character | null, x: number, y: number, H: number): void {
    const height = H * CAMP.height;
    const depth = (y / H) * 10 + 1;
    let body: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;
    let wpn: Phaser.GameObjects.Sprite | null = null;
    let off: Phaser.GameObjects.Sprite | null = null;
    let helm: Phaser.GameObjects.Sprite | null = null;
    let glow: HeroGlow | null = null;
    let hero = false;
    if (!c) {
      // 빈 자리: 흐릿한 그림자 사람
      const gr = this.add.graphics();
      gr.fillStyle(0x2a2420, 0.55).fillEllipse(0, -height * 0.86, height * 0.16, height * 0.18).fillRoundedRect(-height * 0.13, -height * 0.76, height * 0.26, height * 0.46, 14).fillRect(-height * 0.1, -height * 0.32, height * 0.08, height * 0.3).fillRect(height * 0.02, -height * 0.32, height * 0.08, height * 0.3);
      const key = `title_empty_${Math.round(height)}`;
      if (!this.textures.exists(key)) {
        gr.setPosition(height * 0.3, height);
        gr.generateTexture(key, height * 0.6, height * 1.02);
      }
      gr.destroy();
      body = this.add.image(x, y, key).setOrigin(0.5, 0.98);
    } else {
      const cls = c.className ?? 'berserker';
      const hs = HERO_SHEETS[cls];
      // 입은 갑옷 단계에 맞는 몸 모습 (1·2 / 3·4 / 5)
      const pkey = heroBodyKey(cls, heroLookOf(c.equipment.armor?.baseId), true);
      if (hs?.portrait && this.textures.exists(pkey)) {
        hero = true;
        const P = hs.portrait;
        const scale = height / (P.frameH * 0.62); // 칸 높이의 약 62% 가 사람 키
        body = this.add.sprite(x, y, pkey, 'idle_p_0').setOrigin(0.5, 1 - P.foot / P.frameH).setScale(scale);
        const t = c.equipment.weapon ? weaponTierOf(c.equipment.weapon.baseId) : 0;
        if (t && this.textures.exists(`hero_${cls}_p_w${t}`)) wpn = this.add.sprite(x, y, `hero_${cls}_p_w${t}`, 'idle_p_0').setOrigin(0.5, 1 - P.foot / P.frameH).setScale(scale);
        const hl = heroHelmOf(c.equipment.helm?.baseId);
        if (hl && hs.helms && this.textures.exists(`hero_${cls}_p_helm${hl}`)) helm = this.add.sprite(x, y, `hero_${cls}_p_helm${hl}`, 'idle_p_0').setOrigin(0.5, 1 - P.foot / P.frameH).setScale(scale);
        const okey = heroOffKey(cls, c.equipment.offhand ? weaponTierOf(c.equipment.offhand.baseId) : 0, true);
        if (okey && this.textures.exists(okey)) off = this.add.sprite(x, y, okey, 'idle_p_0').setOrigin(0.5, 1 - P.foot / P.frameH).setScale(scale);
        // 강화 빛 (유저: 선택창 캐릭터도 강화한 만큼 빛나게)
        const eq = c.equipment;
        glow = new HeroGlow(
          this,
          { cls, look: heroLookOf(eq.armor?.baseId), helm: helm ? hl : 0, weaponEnh: wpn ? eq.weapon?.enhance ?? 0 : 0, offEnh: off ? eq.offhand?.enhance ?? 0 : 0,
            parts: { helm: eq.helm?.enhance ?? 0, armor: eq.armor?.enhance ?? 0, pants: eq.pants?.enhance ?? 0, gloves: eq.gloves?.enhance ?? 0, boots: eq.boots?.enhance ?? 0 } },
          x, y, height,
          (k) => this.add.sprite(x, y, k, 'idle_p_0').setOrigin(0.5, 1 - P.foot / P.frameH).setScale(scale),
          wpn ?? undefined, off ?? undefined,
        );
      } else {
        // 예전 초상화 그림으로 세움
        const key = `title_old_${slot}_${cls}`;
        const url = portraitUrl(c.equipment, cls);
        if (!this.textures.exists(key)) {
          // 그림을 한 번만 읽게 (읽는 중에 다시 그리면 또 읽으러 가서 끝없이 늘어남)
          if (!this.pendingOld.has(key)) {
            this.pendingOld.add(key);
            this.textures.once(`addtexture-${key}`, () => {
              this.pendingOld.delete(key);
              if (!this.pendingOld.size) this.layout();
            });
            this.textures.addBase64(key, url);
          }
          body = this.add.image(x, y, '__DEFAULT').setVisible(false);
        } else body = this.add.image(x, y, key).setOrigin(0.5, 0.92).setScale(height / 220);
      }
    }
    body.setDepth(depth).setInteractive({ useHandCursor: true });
    body.on('pointerdown', () => this.select(slot));
    wpn?.setDepth(depth + 0.01);
    off?.setDepth(depth + 0.005);
    const name = c ? `${c.name} · Lv ${c.level}` : '빈 자리';
    const label = this.add.text(x, y + 12, name, { fontFamily: 'serif', fontSize: `${Math.round(16 * (H / 720))}px`, color: '#d8c8a8', stroke: '#000', strokeThickness: 4 }).setOrigin(0.5, 0).setDepth(30);
    helm?.setDepth(depth + 0.003);
    this.figs.push({ slot, body, wpn, off, helm, glow, label, hero, attackT: -1, phase: slot * 1.3 });
  }

  /** 뒤로 가기: 열린 것(새 캐릭터·저장 창·삭제 확인)을 닫는다 */
  private goBack(): boolean {
    if (this.wait || Cloud.ask) return true;
    if (this.creating < 0 && !this.backup && this.confirmDelete < 0) return false;
    this.creating = -1;
    this.confirmLogout = false;
    this.backup = null;
    this.confirmDelete = -1;
    this.render();
    return true;
  }

  private select(slot: number): void {
    if (this.creating >= 0 || this.backup || this.wait || Cloud.ask || Game.loadFailed) return;
    sfx.unlock();
    music.playTitle();
    if (this.sel === slot) {
      // 빈 자리를 다시 누르면 바로 만들기
      if (!Game.save.characters[slot]) {
        this.creating = slot;
        this.render();
      }
      return;
    }
    this.sel = slot;
    this.confirmDelete = -1;
    sfx.swing();
    this.applySelection(true);
    this.render();
  }

  /** 고른 캐릭터만 밝게 (+ 공격 동작 한 번) */
  private applySelection(attack: boolean): void {
    for (const f of this.figs) {
      const on = f.slot === this.sel;
      const col = on ? 0xffffff : CAMP.dim;
      (f.body as Phaser.GameObjects.Sprite).setTint(col);
      f.wpn?.setTint(col);
      f.off?.setTint(col);
      f.helm?.setTint(col);
      f.label.setColor(on ? '#ffe8b8' : '#7a6e60');
      f.attackT = on && attack && f.hero ? 0 : -1;
    }
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.t += dt;
    this.placeT -= dt;
    if (this.placeT <= 0) {
      this.placeT = 0.3;
      this.placePick();
    }
    if (this.glow) this.glow.setAlpha(0.8 + Math.sin(this.t * 9) * 0.08 + Math.sin(this.t * 23) * 0.05);
    for (const f of this.figs) {
      if (!f.hero) continue;
      const cls = Game.save.characters[f.slot]?.className ?? 'berserker';
      const P = HERO_SHEETS[cls]!.portrait!;
      let name: string;
      if (f.attackT >= 0) {
        f.attackT += dt;
        const k = f.attackT / CAMP.attackTime;
        if (k >= 1) f.attackT = -1;
        name = `attack_p_${Math.min(P.attack - 1, Math.floor(k * P.attack))}`;
      } else {
        // 숨쉬기: 서기 동작을 한 바퀴씩 이어서
        const n = P.idle;
        name = `idle_p_${Math.floor(((this.t + f.phase) / P.idleSec) * n) % n}`;
      }
      (f.body as Phaser.GameObjects.Sprite).setFrame(name);
      f.wpn?.setFrame(name);
      f.off?.setFrame(name);
      f.helm?.setFrame(name);
      f.glow?.update(this.t, name, f.body.depth);
    }
  }

  // ───────────── 아래 정보창 (HTML) ─────────────

  private render(): void {
    const slots = Game.save.characters;
    let body: string;
    this.root.classList.toggle('solid', this.creating >= 0 || !!this.backup || !!this.wait || !!Cloud.ask || Game.loadFailed);
    if (Game.loadFailed) {
      body = `<div class="h">저장을 읽지 못했어요</div>
        <div class="dim">캐릭터는 그대로 있으니 걱정 마세요. 안전하게 지키려고 게임을 멈췄어요. 다시 시도하거나 폰을 껐다 켜 주세요.</div>
        <div class="btns"><button class="main big" data-a="reload">다시 시도</button></div>`;
    } else if (this.wait) body = `<div class="h">${this.wait}</div>`;
    else if (Cloud.ask) body = this.renderAsk(Cloud.ask);
    else if (this.backup) body = this.renderBackup(this.backup);
    else if (this.creating >= 0) {
      body = `
        <div class="h">새 캐릭터</div>
        <div class="classes">${CLASS_LIST.map((c) => `<button class="cls ${c.id === this.pickCls ? 'on' : ''}" data-a="pickCls" data-c="${c.id}">${portraitHtml({}, c.id, 'cpt')}<b>${CLASSES[c.id].name}</b><small>${c.desc}</small></button>`).join('')}</div>
        <input id="charname" maxlength="12" placeholder="이름 (최대 12자)" autocomplete="off">
        <div class="btns"><button class="main big" data-a="doCreate">생성</button><button data-a="cancel">취소</button></div>`;
    } else {
      const i = this.sel;
      const c = slots[i];
      const del = this.confirmDelete === i;
      // 고른 캐릭터 발밑에 작은 반투명 창 (직업·있는 곳, 난이도, 시작·삭제)
      body = c
        ? `<div class="pick">
            <div class="dim where">${CLASSES[c.className ?? 'berserker'].name} · ${AREAS[c.lastArea as keyof typeof AREAS]?.name ?? ''}</div>
            ${c.hardUnlocked ? `<div class="diff"><button class="${c.difficulty === 'normal' ? 'on' : ''}" data-a="diff" data-v="${i}" data-d="normal">일반</button><button class="${c.difficulty === 'hard' ? 'on' : ''}" data-a="diff" data-v="${i}" data-d="hard">어려움</button></div>` : ''}
            <div class="row"><button class="main start" data-a="start" data-v="${i}">시작</button><button data-a="delete" data-v="${i}" class="del ${del ? 'bad' : ''}">${del ? '정말?' : '삭제'}</button></div>
            ${del ? `<div class="bad small">가방·장비${c.stash.some(Boolean) ? `와 <b>개인창고 아이템 ${c.stash.filter(Boolean).length}개</b>` : ''}도 함께 사라져요</div>` : ''}
          </div>`
        : `<div class="pick"><button class="main start" data-a="create" data-v="${i}">새 캐릭터</button></div>`;
      // 지우기 확인 중에는 안내 글을 빼서 경고와 겹치지 않게
      if (!del) body += `<div class="dim small hint2">캐릭터를 눌러 고르기 · ${CAN_LOGIN ? cloudStatus() : '저장은 이 기기에 됩니다'} ${CAN_LOGIN && !Cloud.user ? '<button class="mini main" data-a="login">구글로 로그인</button> ' : ''}<button class="mini" data-a="backup">저장 관리</button></div>`;
    }
    this.root.innerHTML = `<div class="logo">어둠의 강화</div><div class="sub">— 다크 판타지 핵앤슬래시 —</div><div class="grow"></div>${body}`;
    if (this.creating >= 0) (this.root.querySelector('#charname') as HTMLInputElement)?.focus();
    this.placePick();
  }

  /** 이 기기와 서버가 따로 진행됐을 때만: 어느 쪽으로 이어할지 */
  private renderAsk(a: NonNullable<typeof Cloud.ask>): string {
    const list = (d: SaveData) => d.characters.filter((c) => !!c).map((c) => `${esc(c!.name)} Lv ${c!.level} ${CLASSES[c!.className ?? 'berserker'].name}`).join(', ') || '캐릭터 없음';
    const when = (t: number) => (t ? new Date(t).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '언제인지 모름');
    if (!a.server) {
      return `<div class="h">이 캐릭터를 이 계정에 저장할까요?</div>
        <div>${esc(Cloud.user?.label ?? '')}</div>
        <div>이 기기: <b>${list(Game.save)}</b></div>
        <div class="dim">다른 계정으로 하던 캐릭터예요. 이 계정에는 아직 저장이 없어요.</div>
        <div class="btns"><button class="main big" data-a="pickLocal">이 계정에 저장</button><button data-a="askCancel">취소</button></div>`;
    }
    return `<div class="h">어느 쪽으로 이어할까요?</div>
      <div class="dim">두 기기에서 따로 진행해서 하나만 남길 수 있어요. 고르지 않은 쪽은 사라져요.</div>
      <div>서버 (다른 기기): <b>${list(a.server)}</b> <span class="dim small">${when(a.serverAt)}</span></div>
      <div>이 기기: <b>${list(Game.save)}</b> <span class="dim small">${when(a.localAt)}</span></div>
      ${Cloud.canKeepLocal ? '' : '<div class="dim small">파일로 불러온 저장은 서버 저장을 덮을 수 없어요.</div>'}
      <div class="btns"><button class="main" data-a="pickServer">서버 것으로</button>${Cloud.canKeepLocal ? '<button class="main" data-a="pickLocal">이 기기 것으로</button>' : ''}<button data-a="askCancel">나중에</button></div>`;
  }

  /** 로그인·보내기처럼 기다리는 일: 그동안 단추를 막고, 끝나면 다시 그림 */
  private async busyDo(text: string, job: () => Promise<string | void>): Promise<void> {
    if (this.wait) return;
    this.wait = text;
    this.render();
    let msg: string | void = '';
    try {
      msg = await job();
    } catch (e) {
      msg = loginError(e);
    }
    this.wait = '';
    this.backup = msg ? { msg, load: null } : null;
    this.render();
  }

  private login(): void {
    if (inAppBrowser()) {
      this.backup = { msg: '여기서는 구글이 로그인을 막아요. 크롬이나 사파리로 게임을 열어 주세요.', load: null };
      this.render();
      return;
    }
    void this.busyDo('구글 로그인 창에서 계정을 골라 주세요…', async () => {
      const act = await Cloud.login();
      if (act === 'download') {
        // 받은 캐릭터의 그림을 처음부터 불러오게
        location.reload();
        return;
      }
      if (act === null || Cloud.state === 'offline') return '로그인은 됐는데 서버에 닿지 않아요. 잠시 뒤 다시 해 주세요.';
      if (act === 'newer') return '게임이 옛 버전이에요. 껐다 켜 주세요.';
      if (act === 'ask') return;
      return '로그인했어요. 이제 서버에도 자동으로 저장돼요.';
    });
  }

  /** 저장 백업 창: 파일로 내보내기·불러오기 (불러오기는 지금 저장과 비교해서 한 번 더 물어봄) */
  private renderBackup(b: { msg: string; load: SaveData | null }): string {
    const list = (d: SaveData) => d.characters.filter((c) => !!c).map((c) => `${esc(c!.name)} Lv ${c!.level} ${CLASSES[c!.className ?? 'berserker'].name}`).join(', ') || '캐릭터 없음';
    if (b.load) {
      return `<div class="h">이 파일로 바꿀까요?</div>
        <div>파일: <b>${list(b.load)}</b></div>
        <div>지금: <b>${list(Game.save)}</b></div>
        <div class="dim">지금 캐릭터와 창고는 사라지고 파일의 것으로 바뀌어요. 되돌릴 수 없어요.</div>
        <div class="btns"><button class="main big" data-a="importDo">바꾸기</button><button data-a="cancel">취소</button></div>`;
    }
    if (this.confirmLogout) {
      return `<div class="h">로그아웃할까요?</div>
        <div class="dim">서버에 저장한 뒤 이 기기에서는 캐릭터가 안 보여요. 다시 로그인하면 그대로 돌아와요.</div>
        <div class="btns"><button class="main" data-a="logoutDo">로그아웃</button><button data-a="cancel">취소</button></div>`;
    }
    const on = !!Cloud.link;
    const cloud = !CAN_LOGIN
      ? ''
      : Cloud.user
        ? `<div>${esc(Cloud.user.label)} · ${cloudStatus()}</div>
          <div class="dim">게임을 나갈 때와 30분마다 서버에 저장돼요. 폰을 바꿔도 같은 계정으로 로그인하면 이어서 할 수 있어요.</div>
          <div class="btns"><button class="main" data-a="cloudSave">지금 서버에 저장</button><button data-a="logout">로그아웃</button></div>`
        : `<div class="dim" style="text-align:center">${on ? cloudStatus() : '로그인하면 서버에 자동으로 저장돼요. 폰을 바꿔도 이어서 할 수 있어요.<br>+10 황금 강화도 로그인해야 할 수 있어요.'}</div>
          <div class="btns"><button class="main" data-a="login">구글로 로그인</button></div>`;
    // 로그인한 사람은 파일 불러오기를 못 씀 (강화 되돌리기 막기, 유저 결정)
    return `<div class="h">저장 관리</div>
      ${b.msg ? `<div>${b.msg}</div>` : ''}
      ${cloud}
      <div class="dim small">${on ? '파일로도 하나 남겨 둘 수 있어요 (로그인 중에는 파일을 불러올 수 없어요).' : '로그인하지 않아도 파일로 내보내고 불러올 수 있어요.'}</div>
      <div class="btns"><button data-a="export">파일로 내보내기</button>${on ? '' : '<button data-a="import">파일 불러오기</button>'}<button data-a="cancel">닫기</button></div>`;
  }

  /** 고르기 창을 고른 캐릭터 이름표 바로 아래에 (화면 밖으로 안 나가게) */
  private placePick(): void {
    const el = this.root?.querySelector('.pick') as HTMLElement | null;
    const f = this.figs.find((g) => g.slot === this.sel);
    if (!el || !f) return;
    const cv = this.game.canvas.getBoundingClientRect();
    const rr = this.root.getBoundingClientRect();
    const k = cv.width / this.scale.width;
    const x = cv.left - rr.left + f.label.x * k;
    const half = el.offsetWidth / 2;
    // 가운데 캐릭터는 바로 아래가 모닥불이라 불 밑으로 내림
    const W = this.scale.width;
    const H = this.scale.height;
    const overFire = Math.abs(f.label.x - W * CAMP.fire.x) < half / k + W * CAMP.fireHalfW;
    const gy = overFire ? Math.max(f.label.y + f.label.height, H * CAMP.fireBottom) : f.label.y + f.label.height;
    const y = cv.top - rr.top + gy * k + 4;
    el.style.left = `${Math.round(Math.max(half + 6, Math.min(rr.width - half - 6, x)))}px`;
    el.style.top = `${Math.round(Math.max(0, Math.min(rr.height - el.offsetHeight - 22, y)))}px`;
  }

  private onClick(e: Event): void {
    const el = (e.target as HTMLElement).closest('[data-a]') as HTMLElement | null;
    sfx.unlock();
    music.playTitle();
    if (!el) return;
    const a = el.dataset.a!;
    const i = Number(el.dataset.v ?? -1);
    if (this.wait) return;
    switch (a) {
      case 'login':
        this.login();
        return;
      case 'cloudSave':
        void this.busyDo('서버에 저장하는 중…', async () => ((await Cloud.push(true)) ? '서버에 저장했어요.' : `저장하지 못했어요. ${cloudStatus()}.`));
        return;
      case 'logout':
        this.confirmLogout = true;
        break;
      case 'logoutDo':
        this.confirmLogout = false;
        void this.busyDo('서버에 저장하고 로그아웃하는 중…', async () => {
          if (!(await Cloud.logout())) return `서버에 저장하지 못해서 로그아웃하지 않았어요. ${cloudStatus()}.`;
          location.reload();
        });
        return;
      case 'pickServer':
        void this.busyDo('불러오는 중…', async () => {
          await Cloud.resolve('server');
          location.reload();
        });
        return;
      case 'pickLocal':
        void this.busyDo('서버에 저장하는 중…', async () => ((await Cloud.resolve('local')) ? '서버에 저장했어요. 이제 이 기기 것으로 이어져요.' : `저장하지 못했어요. ${cloudStatus()}.`));
        return;
      case 'askCancel':
        void this.busyDo('잠시만요…', () => Cloud.cancelLogin());
        return;
      case 'create':
        this.creating = i;
        this.confirmDelete = -1;
        break;
      case 'cancel':
        this.creating = -1;
        this.backup = null;
        this.confirmLogout = false;
        break;
      case 'reload':
        location.reload();
        return;
      case 'backup':
        this.backup = { msg: '', load: null };
        this.confirmDelete = -1;
        break;
      case 'export': {
        if (!Game.save.characters.some(Boolean) && !Game.save.stash.some(Boolean)) {
          this.backup = { msg: '아직 내보낼 캐릭터가 없어요.', load: null };
          break;
        }
        const d = new Date();
        const p2 = (n: number) => String(n).padStart(2, '0');
        const name = `어둠의강화_저장_${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}.txt`;
        void saveTextFile(name, exportSave(Game.save)).then((ok) => {
          this.backup = { msg: ok ? '내보냈어요. 드라이브나 카톡처럼 폰 밖에도 보관해 두세요.' : '취소했어요.', load: null };
          this.render();
        });
        return;
      }
      case 'import':
        pickTextFile((text) => {
          const r = importSave(text);
          this.backup = r.ok ? { msg: '', load: r.data } : { msg: r.reason, load: null };
          this.render();
        });
        return;
      case 'importDo': {
        const load = this.backup?.load;
        if (!load || Cloud.link) break;
        Game.save = load;
        Game.slot = load.lastSlot;
        // 새 캐릭터 그림을 처음부터 불러오게 다시 시작
        void Game.persist().then(() => location.reload());
        return;
      }
      case 'pickCls': {
        // 이름 입력값을 지키면서 직업만 바꾼다
        const nm = (this.root.querySelector('#charname') as HTMLInputElement | null)?.value ?? '';
        this.pickCls = el.dataset.c as ClassId;
        this.render();
        const inp = this.root.querySelector('#charname') as HTMLInputElement | null;
        if (inp) inp.value = nm;
        return;
      }
      case 'doCreate': {
        const name = (this.root.querySelector('#charname') as HTMLInputElement).value.trim() || '방랑자';
        Game.save.characters[this.creating] = createCharacter(name.slice(0, 12), undefined, this.pickCls);
        Game.slot = this.creating;
        this.creating = -1;
        void Game.persist();
        this.startGame();
        return;
      }
      case 'diff': {
        const c = Game.save.characters[i];
        const d = el.dataset.d as Difficulty;
        if (c && c.difficulty !== d) {
          c.difficulty = d;
          c.lastArea = 'act1Town';
          c.fieldPortal = null;
          c.riftRun = null;
          void Game.persist();
        }
        break;
      }
      case 'start':
        Game.slot = i;
        this.startGame();
        return;
      case 'delete':
        if (this.confirmDelete === i) {
          Game.save.characters[i] = null;
          this.confirmDelete = -1;
          void Game.persist();
          this.layout();
        } else this.confirmDelete = i;
        break;
    }
    this.render();
  }

  private startGame(): void {
    sfx.portal();
    const c = Game.char;
    this.root.style.display = 'none';
    this.registry.remove('vitals');
    this.scene.start('World', { area: c.lastArea, entry: 'start' });
  }
}
