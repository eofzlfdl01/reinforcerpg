// 타이틀: 캐릭터 3슬롯 선택·생성·삭제 (설계서 4장, 16장)

import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { music } from '../audio/music';
import { AREAS } from '../data/areas';
import { createCharacter } from '../core/character';
import { CLASSES, type ClassId } from '../data/classes';
import { portraitHtml } from '../render/icons';
import { CHARACTER_SLOTS } from '../core/save';
import { Game } from '../game/state';
import type { Difficulty } from '../data/difficulty';
import { esc, makeOverlay } from '../ui/common';
import { MENU_CSS } from '../ui/menuStyle';

const CLASS_LIST: { id: ClassId; desc: string }[] = [
  { id: 'berserker', desc: '근접 광역 · 휠윈드' },
  { id: 'paladin', desc: '방패·오라 · 생존 최강' },
  { id: 'mage', desc: '원거리 마법 · 광역 최강' },
  { id: 'archer', desc: '원거리 화살 · 단일 딜 최강' },
  { id: 'necromancer', desc: '해골 군단 소환 · 저주 · 시체 폭발' },
];

let styleAdded = false;
export function ensureMenuStyle(): void {
  if (styleAdded) return;
  styleAdded = true;
  const style = document.createElement('style');
  style.textContent = MENU_CSS;
  document.head.appendChild(style);
}

export class TitleScene extends Phaser.Scene {
  private root!: HTMLDivElement;
  private pickCls: ClassId = 'berserker';
  private creating = -1;
  private confirmDelete = -1;

  constructor() {
    super('Title');
  }

  create(): void {
    ensureMenuStyle();
    this.root = (document.getElementById('title') as HTMLDivElement) ?? makeOverlay('title');
    this.root.style.display = 'flex';
    this.root.onclick = (e) => this.onClick(e);
    this.render();
    this.events.once('shutdown', () => {
      this.root.style.display = 'none';
    });
  }

  private render(): void {
    const slots = Game.save.characters;
    let body: string;
    if (this.creating >= 0) {
      body = `
        <div class="h">새 캐릭터</div>
        <div class="classes">${CLASS_LIST.map((c) => `<button class="cls ${c.id === this.pickCls ? 'on' : ''}" data-a="pickCls" data-c="${c.id}">${portraitHtml({}, c.id, 'cpt')}<b>${CLASSES[c.id].name}</b><small>${c.desc}</small></button>`).join('')}</div>
        <input id="charname" maxlength="12" placeholder="이름 (최대 12자)" autocomplete="off">
        <div class="btns"><button class="main big" data-a="doCreate">생성</button><button data-a="cancel">취소</button></div>`;
    } else {
      body = `<div class="slots">${slots
        .slice(0, CHARACTER_SLOTS)
        .map((c, i) => {
          if (!c) return `<div class="slot empty"><div>빈 슬롯</div><button class="main" data-a="create" data-v="${i}">새 캐릭터</button></div>`;
          const del = this.confirmDelete === i;
          return `<div class="slot">
            <div class="who">
              ${portraitHtml(c.equipment, c.className ?? 'berserker', 'pt')}
              <div class="info">
                <div class="nm">${esc(c.name)}</div>
                <div>${CLASSES[c.className ?? 'berserker'].name}</div>
                <div>Lv ${c.level}${c.difficulty === 'hard' ? ' · <span class="bad">어려움</span>' : ''}</div>
                <div class="dim small">${AREAS[c.lastArea as keyof typeof AREAS]?.name ?? ''}</div>
              </div>
            </div>
            ${c.hardUnlocked ? `<div class="diff"><button class="${c.difficulty === 'normal' ? 'on' : ''}" data-a="diff" data-v="${i}" data-d="normal">일반</button><button class="${c.difficulty === 'hard' ? 'on' : ''}" data-a="diff" data-v="${i}" data-d="hard">어려움</button></div>` : ''}
            <div class="acts">
              <button class="main" data-a="start" data-v="${i}">시작</button>
              <button data-a="delete" data-v="${i}" class="del ${del ? 'bad' : ''}">${del ? '정말?' : '삭제'}</button>
            </div>
          </div>`;
        })
        .join('')}</div>
        <div class="dim small" style="margin-top:14px">창고는 세 캐릭터가 함께 씁니다 · 저장은 이 기기에 됩니다</div>`;
    }
    this.root.innerHTML = `<div class="logo">어둠의 강화</div><div class="sub">— 다크 판타지 핵앤슬래시 —</div>${body}`;
    if (this.creating >= 0) (this.root.querySelector('#charname') as HTMLInputElement)?.focus();
  }

  private onClick(e: Event): void {
    const el = (e.target as HTMLElement).closest('[data-a]') as HTMLElement | null;
    sfx.unlock();
    music.playTitle();
    if (!el) return;
    const a = el.dataset.a!;
    const i = Number(el.dataset.v ?? -1);
    switch (a) {
      case 'create':
        this.creating = i;
        this.confirmDelete = -1;
        break;
      case 'cancel':
        this.creating = -1;
        break;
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
