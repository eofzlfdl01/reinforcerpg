// 메뉴 화면 (가방·능력치·스킬·설정). 아이템과 스킬은 아이콘으로만 보여주고, 누르면 설명이 팝업으로 뜬다.
// 계산은 src/core/ 함수를 호출하고, 여기서는 보여주기와 버튼 처리만 한다.

import { fullSetLevel, fullSetOf } from '../core/enhance';
import { FULL_SET, FULL_SET_SLOTS } from '../data/enhance';
import { FPS_CAPS } from '../data/display';
import { sfx } from '../audio/sfx';
import { TEST_TOOLS } from '../game/env';
import { errorReport, readErrors } from '../game/errorLog';
import { AUTO_POTION } from '../data/potions';
import { GRADES, type EquipSlotKey, type ItemGrade } from '../data/items';
import { SKILL_TRAIT, TRAIT_TEXT } from '../data/elements';
import { SKILL_BALANCE, SKILL_MAX_LEVEL, SKILL_TREES, SKILLS, SYNERGIES, isToggleSkill, LEARNABLE_SKILLS, type LearnableSkillId } from '../data/skills';
import { awakeningOf, isAwakening, lastSkills } from '../core/awaken';
import { AWAKEN } from '../data/awakenings';
import {
  actTimeText, allocateStat, canEquip, canLearn, discardFromInventory, equipFromInventory, expToNext,
  learnSkill, setSlot, slotKeyFor, unequip, type BaseStat,
} from '../core/character';
import { averageHit, summaryLines, upgradeMark } from '../core/compare';
import { openFloor } from '../core/riftFloor';
import { nextMilestone, skillValues, synergyPct } from '../core/skillcalc';
import { skillLevelOf, deriveStats, spellPower } from '../core/stats';
import { Game } from '../game/state';
import { bulkIndexes, sortInventory, takeItems } from '../core/inventory';
import { applyLoadout, saveLoadout } from '../core/loadout';
import { CLASSES } from '../data/classes';
import { MONSTERS, type MonsterId } from '../data/monsters';
import { WEEKLY_BOSS } from '../data/weeklyBoss';
import { FIND_CAP, STAT_EFFECTS } from '../data/player';
import { Settings, saveSettings } from '../game/settings';
import { PET_IDS, PETS } from '../data/pets';
import { Cloud, cloudStatus } from '../game/cloud';
import { riftKeyCount } from '../core/riftKey';
import { RIFT_KEY } from '../data/riftKey';
import { miscIconUrl, portraitHtml, skillIconUrl } from '../render/icons';
import type { WorldScene } from '../scenes/WorldScene';
import { setCellClass, compareHtml, compareSummaryHtml, sideBySide, esc, fmt, itemCell, makeOverlay, popup, tooltip, bagTools, bulkBar, newBulkState, renderKeepScroll } from './common';

type Tab = 'bag' | 'stats' | 'skills' | 'settings';
type Selection = { where: 'inv'; index: number } | { where: 'eq'; key: EquipSlotKey } | null;

const TABS: { id: Tab; name: string }[] = [
  { id: 'bag', name: '가방' },
  { id: 'stats', name: '능력치' },
  { id: 'skills', name: '스킬' },
  { id: 'settings', name: '설정' },
];

const EQ_SHORT: Record<EquipSlotKey, string> = {
  weapon: '무기', offhand: '보조', helm: '투구', armor: '갑옷', pants: '바지', gloves: '장갑',
  belt: '허리띠', boots: '신발', amulet: '목걸이', ring1: '반지', ring2: '반지',
};

/** 캐릭터 그림 양옆의 장비 칸 */
const DOLL_LEFT: EquipSlotKey[] = ['helm', 'armor', 'pants', 'gloves', 'boots'];
const DOLL_RIGHT: EquipSlotKey[] = ['weapon', 'offhand', 'amulet', 'ring1', 'ring2'];
/** 캐릭터 그림 아래 가운데 (장신구가 된 허리띠) */
const DOLL_BOTTOM: EquipSlotKey = 'belt';

const PARAM_LABELS: Record<string, (v: number) => string> = {
  repeatMul: (v) => `같은 적에게 여러 번 맞으면 두 번째부터 피해 ${Math.round(v * 100)}%`,
  damage: (v) => (v > 0 ? `피해 ${Math.round(v * 100)}%` : ''),
  bossMul: (v) => (v >= 1 ? `보스·정예에게 ${v}배 피해` : `보스·정예에게 ${Math.round(v * 100)}% 피해`),
  defIgnorePct: (v) => `몹 방어 ${Math.round(v)}% 무시`,
  splashRadius: (v) => (v > 0 ? `충격파 범위 ${v.toFixed(1)}칸` : ''),
  stun: (v) => `기절 ${v.toFixed(1)}초`,
  hits: (v) => `${Math.round(v)}연타`,
  passiveCrushing: (v) => `(패시브) 강타 확률 +${Math.round(v)}%`,
  radius: (v) => `범위 ${v.toFixed(1)}칸`,
  tickRate: (v) => `초당 ${v.toFixed(1)}회 타격`,
  manaRamp: (v) => `1초마다 마나 소모 +${Math.round(v * 100)}%`,
  duration: (v) => `지속 ${v.toFixed(1)}초`,
  hpCostPct: (v) => `체력 ${v.toFixed(0)}% 소모`,
  hpBackPct: (v) => `맞은 적마다 체력 ${+v.toFixed(1)}% 돌려받음`,
  hpBackMax: (v) => `한 번에 최대 ${+v.toFixed(1)}%까지`,
  hold: (v) => `${v.toFixed(1)}초 붙잡음`,
  soloHits: (v) => `적이 하나면 ${Math.round(v)}번`,
  atkSpd: (v) => `공격 속도 +${Math.round(v)}%`,
  moveSpd: (v) => `이동 속도 +${Math.round(v)}%`,
  crushing: (v) => `강타 확률 +${v.toFixed(1)}%`,
  dmgPct: (v) => `피해 +${Math.round(v)}%`,
  burnMul: (v) => `불타는 땅 피해: 운석의 ${Math.round(v * 100)}%/0.5초`,
  bounceGrow: (v) => (v > 0 ? `튕길 때마다 피해 +${Math.round(v)}%` : ''),
  guardPct: (v) => (v > 0 ? `도는 동안 받는 피해 -${Math.round(v)}%` : ''),
  dmgTakenPct: (v) => `걸린 적이 받는 피해 +${Math.round(v)}%`,
  weakPct: (v) => `걸린 적이 주는 피해 -${Math.round(v)}%`,
  siphonPct: (v) => `걸린 적을 때리면 피해의 ${v.toFixed(1)}% 체력 회복`,
  hp: (v) => `소환수 체력 ${Math.round(v)} (+캐릭터 레벨)`,
  dmgMax: () => '',
  taunt: (v) => `${v.toFixed(1)}칸 안의 몹을 끌어당김`,
  corpseRadius: (v) => `시체를 찾는 범위 ${v.toFixed(1)}칸`,
  blastRadius: (v) => `폭발 범위 ${v.toFixed(1)}칸`,
  hpPct: (v) => `시체 최대 체력의 ${Math.round(v)}% 화염 피해`,
  maxCorpses: (v) => `한 번에 시체 ${Math.round(v)}구까지`,
  damageReducePct: (v) => `받는 모든 피해 -${v.toFixed(1)}%`,
  range: (v) => `거리 ${v.toFixed(1)}칸`,
  count: (v) => `폭발 ${Math.round(v)}회`,
  aftershock: (v) => (v > 0 ? `여진 ${Math.round(v)}번 (피해 ${Math.round(SKILL_BALANCE.aftershock.mul * 100)}%)` : ''),
  explodeRadius: (v) => (v > 0 ? `폭발 범위 ${v.toFixed(1)}칸` : ''),
  pierce: (v) => (v >= 50 ? '모든 적 관통' : v > 0 ? `${Math.round(v)}마리 관통` : ''),
  slowPct: (v) => `감속 ${Math.round(v)}%`,
  slowDur: (v) => `감속 ${v.toFixed(1)}초`,
  defReflectPct: (v) => `근접 공격을 받으면 내 방어력의 ${Math.round(v)}%만큼 되돌려줌`,
  healPct: (v) => `초당 최대 체력 ${v.toFixed(1)}% 회복`,
  bounces: (v) => `${Math.round(v)}번 튕김`,
  length: (v) => `길이 ${v.toFixed(1)}칸`,
  delay: (v) => `${v.toFixed(1)}초 뒤 떨어짐`,
  burnDuration: (v) => `불타는 땅 ${v.toFixed(1)}초`,
  max: (v) => `최대 ${Math.round(v)}개 설치`,
  awDmgPct: (v) => `주는 피해 +${Math.round(v)}%`,
  endHealPct: (v) => `끝나는 순간 체력 ${Math.round(v)}% 회복`,
  fusePct: (v) => `합쳐진 스킬의 피해 +${Math.round(v)}%`,
  echoPct: (v) => `메아리 화살 피해: 원래 화살의 ${Math.round(v)}%`,
  mergePct: (v) => `검령 피해: 합친 소환수 피해를 더한 것의 ${Math.round(v)}%`,
};

/** 스킬마다 '개수'가 뜻하는 것 */
function countLabel(id: LearnableSkillId, v: number): string {
  const n = Math.round(v);
  const k = SKILLS[id].kind;
  if (k === 'hammers') return `망치 ${n}개`;
  if (id === 'divineWrath') return `폭발 ${n}회`;
  if (id === 'boneStorm') return `적마다 ${n}번 벰`;
  if (k === 'storm') return `낙뢰 ${n}번`;
  if (id === 'meteor') return `운석 ${n}개`;
  if (id === 'earthquake') return `바위 ${n}번`;
  if (id === 'chargedBolt') return `구슬 ${n}개`;
  if (id === 'raiseSkeleton') return `해골 최대 ${n}마리`;
  if (id === 'skeletonMage') return `해골 마법사 최대 ${n}마리`;
  if (id === 'boneGolem') return `골렘 ${n}마리`;
  if (k === 'projectile') return SKILLS[id].cls === 'archer' ? `화살 ${n}발` : `투사체 ${n}개`;
  return `폭발 ${n}회`;
}

const ELEMENT_NAME: Record<string, string> = { fire: '화염', cold: '냉기', light: '번개', poison: '독' };

const STAT_INFO: { id: BaseStat; name: string; desc: string }[] = [
  { id: 'str', name: '힘', desc: '물리 피해 +1%, 장비 착용 조건' },
  { id: 'dex', name: '민첩', desc: `공격 속도 +${STAT_EFFECTS.dexAtkSpdPct}%, 이동 속도 +${STAT_EFFECTS.dexMoveSpdPct}%` },
  { id: 'int', name: '지능', desc: '마법 피해 +1%, 마나 +2, 마나 회복 소폭' },
  { id: 'vit', name: '활력', desc: '체력 +3, 방어력 +1, 체력 회복 소폭' },
];

const TREE_ROWS = [1, 5, 10, 15, 20, 25];

export class Menu {
  private root: HTMLDivElement;
  private tab: Tab = 'bag';
  private sel: Selection = null;
  private bulk = newBulkState();
  private loOpen = false;
  /** 로그아웃 확인 */
  private outAsk = false;
  /** 설정 맨 아래 접힌 칸 중 펼친 것 */
  private setMore: 'help' | 'test' | null = null;
  private skillSel: LearnableSkillId | null = null;
  private openFlag = false;

  constructor(private getWorld: () => WorldScene, private onClose: () => void) {
    this.root = makeOverlay('menu');
    this.root.addEventListener('click', (e) => this.onClick(e));
    // 소리 크기 막대 (손을 뗄 때 저장)
    this.root.addEventListener('change', (e) => {
      const el = e.target as HTMLInputElement;
      const k = el.dataset.set;
      if (k === 'sfx' || k === 'music') {
        Settings[k] = Number(el.value) / 100;
        saveSettings();
      }
    });
  }

  get isOpen(): boolean {
    return this.openFlag;
  }

  private get w(): WorldScene {
    return this.getWorld();
  }

  private get c() {
    return Game.char;
  }

  open(tab?: Tab): void {
    if (tab) this.tab = tab;
    this.openFlag = true;
    this.w.paused = true;
    this.root.style.display = 'flex';
    sfx.menuOpen();
    this.render();
  }

  close(): void {
    sfx.menuClose();
    this.openFlag = false;
    this.w.paused = false;
    this.root.style.display = 'none';
    this.sel = null;
    void Game.persist();
    this.onClose();
  }

  render(): void {
    setCellClass(this.c);
    if (!this.openFlag) return;
    this.w.refreshStats();
    const c = this.c;
    const tabs = TABS.map((t) => {
      const dot = (t.id === 'stats' && c.statPoints > 0) || (t.id === 'skills' && c.skillPoints > 0) ? '<i class="dot"></i>' : '';
      return `<button class="tab ${this.tab === t.id ? 'on' : ''}" data-a="tab" data-v="${t.id}">${t.name}${dot}</button>`;
    }).join('');
    let body = '';
    if (this.tab === 'bag') body = this.renderBag();
    else if (this.tab === 'stats') body = this.renderStats();
    else if (this.tab === 'skills') body = this.renderSkills();
    else body = this.renderSettings();
    // 다시 그려도 스크롤 위치는 그대로
    renderKeepScroll(this.root, `
      <div class="top">${tabs}<span class="gold"><img src="${miscIconUrl('gold')}"> ${c.gold}</span><button class="close" data-a="close">닫기 ✕</button></div>
      <div class="body">${body}${this.tab === 'bag' || this.tab === 'stats' ? this.renderPopup() : ''}</div>`, `menu:${this.tab}`);
  }

  // ───────── 가방 ─────────

  private renderBag(): string {
    const c = this.c;
    const s = this.w.stats;
    const slot = (k: EquipSlotKey, col: number, row: number) =>
      `<div style="grid-column:${col};grid-row:${row}">${itemCell(c.equipment[k], 'eq', k, this.sel?.where === 'eq' && this.sel.key === k, EQ_SHORT[k])}</div>`;
    const doll = [
      ...DOLL_LEFT.map((k, i) => slot(k, 1, i + 1)),
      ...DOLL_RIGHT.map((k, i) => slot(k, 3, i + 1)),
      slot(DOLL_BOTTOM, 2, 5).replace('<div style="', '<div class="dollbot" style="'),
      portraitHtml(c.equipment, c.className, 'portrait'),
    ].join('');
    return `
      <div class="bag">
        <div class="col">
          <div class="h">${esc(c.name)} · Lv ${c.level} ${CLASSES[c.className].name}</div>
          <div class="doll">${doll}</div>
          <div class="quick">
            <span>체력 <b>${s.maxHp}</b></span><span>마나 <b>${s.maxMana}</b></span>
            <span>평균 피해 <b>${fmt(averageHit(s), 0)}</b></span><span>방어력 <b>${s.defense}</b></span>
          </div>
        </div>
        ${this.bagPane()}
      </div>`;
  }

  /** 오른쪽 칸: 내 가방 (가방·능력치 탭이 같은 자리에 똑같이) */
  private bagPane(): string {
    const c = this.c;
    const inv = c.inventory.map((it, i) => itemCell(it, 'inv', String(i), this.sel?.where === 'inv' && this.sel.index === i, '', it ? upgradeMark(c, it) : null)).join('');
    const used = c.inventory.filter(Boolean).length;
    return `
        <div class="col">
          <div class="h">가방 ${used}/${c.inventory.length}<span class="bagtools" style="margin-left:4px"><button class="mini ${this.loOpen ? 'main' : ''}" data-a="loToggle">장비 세트</button></span>${bagTools(this.bulk, '파괴')}</div>
          ${this.loOpen ? `<div class="bulk loadouts">${[0, 1].map((n) => `<span class="lo"><b>세트 ${n + 1}</b> <button class="mini ${c.loadouts?.[n] ? 'main' : ''}" data-a="loUse" data-v="${n}" ${c.loadouts?.[n] ? '' : 'disabled'}>착용</button><button class="mini" data-a="loSave" data-v="${n}">지금 장비 저장</button></span>`).join('')}<div class="dim small">사냥용·보스용 장비를 저장해 두고 한 번에 바꿔 껴요. 바꿀 장비는 가방에 있어야 해요.</div></div>` : ''}
          ${bulkBar(c, this.bulk, '파괴')}
          <div class="invgrid">${inv}</div>
          <div class="mats">
            <span><img src="${miscIconUrl('stone')}">강화석 ${c.stones}</span>
            ${c.goldStones ? `<span><img src="${miscIconUrl('goldstone')}">황금 ${c.goldStones}</span>` : ''}
            <span><img src="${miscIconUrl('protect')}">보호 ${c.protectScrolls}</span>
            <span><img src="${miscIconUrl('town')}">귀환 ${c.belt.town}</span>
            ${c.difficulty === 'hard' ? `<span><img src="${miscIconUrl('essence')}">균열 열쇠 ${riftKeyCount(c)}/${RIFT_KEY.maxKeys}</span>` : ''}
          </div>
        </div>`;
  }

  private renderPopup(): string {
    const c = this.c;
    const s = this.w.stats;
    const sel = this.sel;
    if (!sel) return '';
    if (sel.where === 'eq') {
      const item = c.equipment[sel.key];
      if (!item) return '';
      return popup(tooltip(item, c, s, '착용 중'), '<button data-a="unequip">해제</button>');
    }
    const item = c.inventory[sel.index];
    if (!item) return '';
    const cur = c.equipment[slotKeyFor(c, item)];
    const check = canEquip(c, item, s);
    const ringSwap = item.slot === 'ring' && c.equipment.ring1 && c.equipment.ring2 ? '<button data-a="equip" data-v="ring2">반지2에 착용</button>' : '';
    const buttons = `${check.ok ? `<button class="main" data-a="equip">착용</button>${ringSwap}` : `<button disabled>${check.reason}</button>`}<button data-a="discard">버리기</button><button data-a="lock">${item.locked ? '잠금 풀기' : '🔒 잠금'}</button>`;
    const content = cur
      ? `${compareSummaryHtml(c, item)}${sideBySide(tooltip(cur, c, s, '지금 착용 중'), tooltip(item, c, s, '새 아이템'))}<details class="small"><summary class="dim">능력치 전체 비교</summary>${compareHtml(c, item)}</details>`
      : `${compareSummaryHtml(c, item)}${tooltip(item, c, s)}`;
    return popup(content, buttons, !!cur);
  }

  // ───────── 능력치 ─────────

  private renderStats(): string {
    const c = this.c;
    const s = this.w.stats;
    const derived: Record<BaseStat, number> = { str: s.str, dex: s.dex, int: s.int, vit: s.vit };
    const rows = STAT_INFO.map((st) => {
      const bonus = derived[st.id] - c.stats[st.id];
      return `<div class="statrow">
        <div><b>${st.name}</b> ${derived[st.id]}${bonus ? ` <span class="up">(+${bonus})</span>` : ''}<div class="dim small">${st.id === 'vit' ? `체력 +${+(STAT_EFFECTS.vitHp * CLASSES[c.className].vitHpMul).toFixed(1)}, 방어력 +${STAT_EFFECTS.vitDefense}, 체력 회복 소폭` : st.desc}</div></div>
        <div>${c.statPoints > 0 ? `<button class="plus" data-a="stat" data-v="${st.id}">+1</button><button class="plus" data-a="stat5" data-v="${st.id}">+5</button>` : ''}</div>
      </div>`;
    }).join('');
    const lines = summaryLines(s).map((l) => `<div class="kv"><span>${l.label}</span><span>${fmt(l.value, l.decimals)}${l.suffix}</span></div>`).join('');
    const r = s.resist;
    return `
      <div class="stats">
        <div class="col">
          <div class="h">${esc(c.name)} · Lv ${c.level} ${CLASSES[c.className].name}</div>
          <div class="dim">경험치 ${c.exp} / ${expToNext(c.level)}</div>
          <div class="h2">남은 스탯 포인트: <b class="${c.statPoints ? 'up' : ''}">${c.statPoints}</b></div>
          ${rows}
          <div class="h2">전투 능력치</div>${lines}
          <div class="kv"><span>저항 (화/냉/번/독)</span><span>${r.fire}/${r.cold}/${r.light}/${r.poison}%</span></div>
          <div class="kv"><span>골드 획득량</span><span>+${s.goldFindPct}%${s.goldFindPct >= FIND_CAP ? ' (최대)' : ''}</span></div>
          <div class="kv"><span>상위 등급 확률</span><span>+${s.magicFindPct}%${s.magicFindPct >= FIND_CAP ? ' (최대)' : ''}</span></div>
          <div class="kv"><span>처치 수</span><span>${c.kills}</span></div>
          ${this.fullSetView()}
          <div class="h2">장별 걸린 시간 (${c.difficulty === 'hard' ? '어려움' : '일반'})</div>
          ${[1, 2, 3, 4, 5].map((a) => `<div class="kv"><span>${a}장</span><span>${actTimeText(c.progress[`${c.difficulty}:${a}`])}</span></div>`).join('')}
        </div>
        ${this.bagPane()}
      </div>`;
  }

  /** 풀세트 강화: 지금 효과와 다음 단계까지 남은 부위 */
  private fullSetView(): string {
    const items = Object.values(this.c.equipment);
    const lv = fullSetLevel(items);
    const rows = [...FULL_SET].reverse().map((f) => {
      const n = FULL_SET_SLOTS.filter((s) => (items.find((it) => it?.slot === s)?.enhance ?? 0) >= f.from).length;
      const on = fullSetOf(lv) === f;
      return `<div class="kv ${on ? '' : 'dim'}"><span style="${on ? `color:${f.color}` : ''}">${on ? '★ ' : ''}모두 +${f.from} (${n}/${FULL_SET_SLOTS.length})</span><span>최종 피해 +${f.finalDmg}% · 받는 피해 -${f.finalTaken}%</span></div>`;
    }).join('');
    return `<div class="h2">풀세트 강화 <span class="dim small">무기·투구·갑옷·바지·장갑·신발</span></div>${rows}`;
  }

  // ───────── 스킬 (테크트리) ─────────

  private renderSkills(): string {
    const c = this.c;
    const s = this.w.stats;
    const node = (id: LearnableSkillId, row: number, extra = '') => {
      const learned = c.skills[id] ?? 0;
      const eff = skillLevelOf(c, s, id);
      const can = canLearn(c, id);
      const locked = learned === 0 && !can.ok;
      const slot = c.slots.indexOf(id);
      const cls = ['node', extra, learned ? 'learned' : '', locked ? 'locked' : '', can.ok ? 'can' : '', this.skillSel === id ? 'sel' : ''].join(' ');
      return `<button class="${cls}" ${row ? `style="grid-row:${row}"` : ''} data-a="skill" data-v="${id}">
        <img src="${skillIconUrl(id)}" alt="">
        <span class="lv">${eff || ''}</span>
        ${slot >= 0 ? `<span class="slotno">${slot + 1}</span>` : ''}
        ${can.ok ? `<span class="pluscorner" data-a="learn" data-v="${id}">+</span>` : ''}
      </button>`;
    };
    const cols = SKILL_TREES[c.className].map((tree) => {
      const ids = LEARNABLE_SKILLS.filter((id) => SKILLS[id].tree === tree.id);
      const nodes = ids.map((id) => node(id, TREE_ROWS.indexOf(SKILLS[id].reqLevel) + 1)).join('');
      const links = ids
        .filter((id) => SKILLS[id].prereq)
        .map((id) => {
          const from = TREE_ROWS.indexOf(SKILLS[SKILLS[id].prereq!].reqLevel);
          const to = TREE_ROWS.indexOf(SKILLS[id].reqLevel);
          const on = (c.skills[SKILLS[id].prereq!] ?? 0) > 0;
          return `<div class="link ${on ? 'on' : ''}" style="top:calc(${from} * var(--rowh) + var(--node));height:calc(${to - from} * var(--rowh) - var(--node))"></div>`;
        })
        .join('');
      return `<div class="tree"><div class="h">${tree.name}</div><div class="treegrid">${links}${nodes}</div></div>`;
    }).join('');
    const rowLabels = TREE_ROWS.map((lv, i) => `<div class="rowlabel ${c.level >= lv ? 'reached' : ''}" style="grid-row:${i + 1}">Lv ${lv}</div>`).join('');
    // 각성기: 세 갈래 아래 가운데에 하나
    const aw = awakeningOf(c.className);
    return `<div class="skills">
      <div class="techtree">
        <div class="h2" style="margin-top:0">남은 스킬 포인트: <b class="${c.skillPoints ? 'up' : ''}">${c.skillPoints}</b></div>
        <div class="trees"><div class="rowlabels"><div class="h">&nbsp;</div><div class="treegrid">${rowLabels}</div></div>${cols}</div>
        <div class="awrow"><span class="rowlabel ${c.level >= AWAKEN.reqLevel ? 'reached' : ''}">Lv ${AWAKEN.reqLevel}</span>${node(aw, 0, 'aw')}<span class="awname">각성<b>${SKILLS[aw].name}</b></span></div>
      </div>
      <div class="col">${this.renderSkillDetail()}</div>
    </div>`;
  }

  private renderSkillDetail(): string {
    const id = this.skillSel;
    if (!id) return '<div class="hint">스킬 아이콘을 누르면 설명이 나와요.<br><br>선으로 이어진 위쪽 스킬을 1레벨 이상 배워야 아래 스킬이 열려요. 왼쪽 숫자는 필요한 캐릭터 레벨이에요.</div>';
    const c = this.c;
    const s = this.w.stats;
    const def = SKILLS[id];
    const eff = skillLevelOf(c, s, id);
    const learned = c.skills[id] ?? 0;
    const lines = (lv: number): string[] => {
      const v = skillValues(id, lv, s.skillMods, Math.max(1, learned + lv - eff));
      const parts = Object.entries(v.p)
        .map(([k, val]) => {
          if (k === 'magMax') return '';
          // 마법·소환수 피해 = 무기 피해의 % → 지금 무기·지능·마법 옵션을 넣은 실제 수치 (몹 방어 전)
          // 최종 피해 (무기 +8·+9) 까지 곱함 (유저: 강화·옵션으로 오르면 스킬 숫자도 올라야)
          const fin = 1 + s.finalDmgPct / 100;
          const of = s.defHitPct > 0 ? '무기+방어력의' : '무기의';
          const sp = spellPower(s, id);
          const mul = (1 + (sp.statPct + sp.optionPct) / 100) * fin;
          const real = (lo: number, hi: number) => `${Math.round(((s.weaponMin + sp.flat) * lo * mul) / 100)}~${Math.round(((s.weaponMax + sp.flat) * hi * mul) / 100)}`;
          if (k === 'dmgMin') return `소환수 피해 ${real(val, v.p.dmgMax ?? val)} <span class="dim">(${of} ${Math.round(val)}~${Math.round(v.p.dmgMax ?? val)}%)</span>`;
          // 물리 스킬: "무기의 %" 만 보이던 것 → 지금 무기·힘·공격력 옵션·강화를 넣은 실제 피해 (몹 방어 전)
          if (k === 'damage' && val > 0) {
            const pm = (1 + (s.physStatPct + s.physOptionPct) / 100) * fin;
            return `피해 ${Math.round((s.weaponMin + s.atkFlat) * val * pm)}~${Math.round((s.weaponMax + s.atkFlat) * val * pm)} <span class="dim">(${of} ${Math.round(val * 100)}%)</span>`;
          }
          if (k === 'magMin') {
            const el = def.element && def.element !== 'physical' ? ELEMENT_NAME[def.element] ?? '' : '';
            return `${el} 마법 피해 ${real(val, v.p.magMax)} <span class="dim">(${of} ${Math.round(val)}~${Math.round(v.p.magMax)}%)</span>`;
          }
          if (k === 'count') return countLabel(id, val);
          if (k === 'slowPct' && id === 'deathGrasp') return `준보스·보스는 ${Math.round(val)}% 감속`;
          if (k === 'hits' && def.kind === 'chain') return `최대 ${Math.round(val)}번 튕기며 때림`;
          return PARAM_LABELS[k] ? PARAM_LABELS[k](val) : '';
        })
        .filter(Boolean);
      const mana = def.kind === 'channel' ? `마나 초당 ${v.mana.toFixed(1)}부터` : def.kind === 'aura' ? `마나 초당 ${this.w.auraManaPerSec(v.mana).toFixed(1)}` : v.mana ? `마나 ${v.mana.toFixed(1)}` : '';
      const cd = id === 'shieldThrow' ? 0 : this.w.cooldownTotal(id);
      if (cd) parts.push(`재사용 대기 ${isAwakening(id) ? Math.round(cd) : cd.toFixed(1)}초`);
      return [mana, ...parts].filter(Boolean);
    };
    // 현재 | 다음 레벨을 나란히: 다음 레벨에서 바뀌는 줄은 초록 굵게
    const curL = eff ? lines(eff) : [];
    const nextL = lines(Math.max(1, eff + 1));
    const maxed = (c.skills[id] ?? 0) >= SKILL_MAX_LEVEL;
    const nextBox = maxed ? '' : `<div class="nx"><div class="h2">다음 (Lv ${eff + 1})</div>${nextL.map((t, i) => `<div class="${curL[i] !== t ? 'chg' : ''}">${t}</div>`).join('')}</div>`;
    const cmp = `<div class="cmp"><div><div class="h2">현재${eff ? ` (Lv ${eff})` : ''}</div>${eff ? curL.map((t) => `<div>${t}</div>`).join('') : '<div class="dim">아직 안 배움</div>'}</div>${nextBox}</div>`;
    const ms = nextMilestone(id, eff);
    const can = canLearn(c, id);
    const prereq = def.prereq ? `${SKILLS[def.prereq].name} 1레벨 이상` : '없음';
    const syn = SYNERGIES[id] ?? [];
    const synPct = synergyPct(id, c.skills);
    const synHtml = syn.length
      ? `<div class="h2">시너지 <span class="dim small">(직접 찍은 레벨만)</span></div>${syn.map((x) => `<div>${SKILLS[x.from].name} 1레벨당 피해 +${x.pct}% <span class="dim">(지금 ${c.skills[x.from] ?? 0}레벨)</span></div>`).join('')}<div class="up">현재 시너지 피해 +${synPct}%</div>`
      : '';
    const slotBtns = isAwakening(id) ? '' : isToggleSkill(id)
      ? (learned ? '<div class="dim small" style="margin-top:8px">오라는 체력·마나 구슬 사이의 <b>오라 버튼</b>에 자동으로 나와요.</div>' : '')
      : learned
      ? // 유저: 등록 버튼이 맨 아래에 작게 있어 스크롤해야 보임 → 스킬 이름 바로 아래 큰 칸 4개 (칸에 든 스킬 그림 + 번호)
        `<div class="slotrow"><span class="dim small">버튼 칸</span>${[0, 1, 2, 3]
          .map((i) => {
            const cur = c.slots[i];
            return `<button class="slotbtn ${cur === id ? 'on' : ''}" data-a="slot" data-v="${i}">${cur ? `<img src="${skillIconUrl(cur)}">` : ''}<span class="no">${i + 1}</span>${cur === id ? '<span class="x" data-a="unslot">×</span>' : ''}</button>`;
          })
          .join('')}</div>`
      : '';
    const kindText = isAwakening(id) ? '각성 버튼으로 발동' : def.aim
      ? '버튼을 길게 누르고 끌어서 조준'
      : def.kind === 'channel'
        ? '누르고 있는 동안 지속'
        : def.kind === 'aura'
          ? '눌러서 켜기/끄기'
          : def.kind === 'projectile' || def.kind === 'chain'
            ? '누르고 있으면 계속 발사'
            : def.kind === 'dash'
              ? '눌러서 돌진'
              : def.kind === 'shout' || def.kind === 'storm' || def.kind === 'hammers'
                ? '주변 범위'
                : '근접';
    const learnBtn = can.ok
      ? `<button class="main learnbtn" data-a="learn" data-v="${id}">${learned ? '레벨업' : '배우기'} +1</button>`
      : `<button class="learnbtn" disabled>${can.reason}</button>`;
    return `<div class="tt">
      <div class="tt-head sk-head"><span class="tt-iconwrap"><img class="tt-icon" src="${skillIconUrl(id)}"></span><div style="flex:1 1 110px;min-width:0">
        <div class="tt-name sk-name">${def.name}</div>
        <div class="tt-sub">${eff ? `<b>Lv ${eff}</b>` : '안 배움'}${eff > learned ? ` <span class="up">(+${eff - learned} 장비)</span>` : ''} · ${kindText}</div>
      </div>${learnBtn}</div>
      ${slotBtns}
      <div class="dim small">남은 스킬 포인트 ${c.skillPoints}</div>
      <div>${def.desc}${SKILL_TRAIT[id] ? ` ${TRAIT_TEXT[SKILL_TRAIT[id]!]}` : ''}</div>
      <div class="dim small">요구: 캐릭터 Lv ${def.reqLevel} · ${isAwakening(id) ? `${lastSkills(c.className).map((x) => SKILLS[x].name).join('·')} 중 하나를 직접 ${AWAKEN.lastSkillPoints}까지 찍기${id === 'awMage' ? ', 다른 하나도 배우기' : ''}` : `선행 스킬 ${prereq}`}</div>
      ${cmp}
      ${isAwakening(id) && !def.params.magMin ? '' : `<div class="dim small">앞의 숫자는 지금 무기·스탯·강화·옵션을 <b>모두 넣은 피해</b>예요 (몹 방어로 줄기 전). 괄호는 ${s.defHitPct > 0 ? '무기와 방어력을 합친' : '무기'} 피해의 몇 %인지예요.</div>`}
      ${ms ? `<div class="milestone">★ ${ms.at}레벨: ${ms.text}</div>` : ''}
      ${learned >= SKILL_MAX_LEVEL ? '<div class="dim">최대 레벨 (장비로 더 올릴 수 있음)</div>' : ''}
    </div>
    ${synHtml}`;
  }

  // ───────── 설정 ─────────

  private renderSettings(): string {
    const grades: ItemGrade[] = ['normal', 'rare', 'unique', 'set'];
    // 한 줄 = 이름 + 고르기. 설명은 꼭 필요한 것만, 가끔 쓰는 건 맨 아래 접어 둠 (유저: 설정이 너무 복잡함)
    const row = (name: string, ctl: string, note = '') => `<div class="setrow"><span>${name}${note ? `<i>${note}</i>` : ''}</span><span class="ctl">${ctl}</span></div>`;
    const bar = (k: 'sfx' | 'music') => `<input type="range" min="0" max="100" value="${Math.round(Settings[k] * 100)}" data-set="${k}">`;
    const sw = (k: 'vibration' | 'shake' | 'showFps' | 'autoPotion') => `<button class="mini${Settings[k] ? ' main' : ''}" data-a="toggle" data-v="${k}">${Settings[k] ? '켜짐' : '꺼짐'}</button>`;
    const pick = (a: string, now: string | number, opts: [string | number, string][]) => opts.map(([v, t]) => `<button class="mini${now === v ? ' main' : ''}" data-a="${a}" data-v="${v}">${t}</button>`).join('');
    const HIDE: [string, string][] = [['none', '없음'], ['normal', '노말'], ['rare', '레어까지']];
    const PET_PICKS: [string, string][] = [['good', '유니크·세트'], ['rare', '레어까지'], ['all', '전부']];
    const more = (k: 'help' | 'test', t: string) => `<button class="mini${this.setMore === k ? ' main' : ''}" data-a="setMore" data-v="${k}">${t} ${this.setMore === k ? '▴' : '▾'}</button>`;
    return `<div class="col single" style="height:100%">
      <div class="setgrid">
        <div>
          <div class="h2">소리</div>
          ${row('효과음', bar('sfx'))}
          ${row('배경음악', bar('music'))}
          ${row('진동', sw('vibration'))}
          <div class="h2">사냥</div>
          ${row('자동 물약', sw('autoPotion'), `체력 ${Math.round(AUTO_POTION.hpPct * 100)}% · 마나 ${Math.round(AUTO_POTION.mpPct * 100)}% 아래`)}
          ${row('장비 숨기기', pick('lootHide', Settings.lootHide, HIDE), '무기 · 방어구')}
          ${row('장신구 숨기기', pick('lootHideJewel', Settings.lootHideJewel, HIDE), '반지 · 목걸이 · 허리띠')}
        </div>
        <div>
          <div class="h2">펫</div>
          ${row('데려갈 펫', pick('pet', Settings.pet, [['none', '없음'], ...PET_IDS.map((id) => [id, PETS[id].short] as [string, string])]))}
          ${Settings.pet === 'none' ? '' : row('장비 줍기', pick('petPick', Settings.petPick, PET_PICKS)) + row('장신구 줍기', pick('petPickJewel', Settings.petPickJewel, PET_PICKS))}
          <div class="h2">화면</div>
          ${row('그래픽', pick('quality', Settings.quality, [['high', '높음'], ['low', '낮음']]), '다음 지역부터 바뀌어요')}
          ${row('화면 속도', pick('fpsCap', Settings.fpsCap, FPS_CAPS.map((f) => [f, f === 0 ? '최대' : String(f)] as [number, string])), '최대 말고는 마을에서 30')}
          ${row('화면 흔들림', sw('shake'))}
          ${row('fps 표시', sw('showFps'))}
          ${Cloud.user ? row('구글 로그인', `<button class="mini${this.outAsk ? ' bad' : ''}" data-a="logout">${this.outAsk ? '정말?' : '로그아웃'}</button>`, cloudStatus() || esc(Cloud.user.label)) : ''}
          <div class="btns setfoot"><button class="mini" data-a="toTitle">캐릭터 선택으로</button>${more('help', '도움말')}${TEST_TOOLS ? more('test', '테스트 도구') : ''}</div>
          ${this.setMore === 'help' ? `<div class="btns"><button class="mini" data-a="tutorial">조작 설명 다시 보기</button></div>
          <div class="dim small">PC: WASD 이동 · J/스페이스 공격 · K L U I 스킬 1~4번 · M 메뉴 · 1 2 물약 · 3 귀환 주문서</div>` : ''}
          ${TEST_TOOLS && this.setMore === 'test' ? `<div class="dim small">확인용이에요. 스토어 앱에는 나오지 않아요. 쓴 캐릭터는 균열 순위에 오르지 못해요.</div>
          <div class="btns">
            ${[1, 5, 10].map((n) => `<button class="mini" data-a="dbgLevel" data-v="${n}">레벨 +${n}</button>`).join('')}
            ${grades.map((g) => `<button class="mini" data-a="dbgItem" data-v="${g}" style="color:${GRADES[g].color}">${GRADES[g].name} 5개</button>`).join('')}
            <button class="mini" data-a="dbgFill">물약·주문서 가득 + 강화석 20 + 보호 3 + 골드 20000</button>
            <button class="mini" data-a="dbgAltar">보스 제단 바로 활성화 (필드에서)</button>
            <button class="mini" data-a="dbgActs">모든 액트 보스 처치 + 정수 5종</button>
            <button class="mini" data-a="dbgFloor">균열 층 +1 (지금 ${openFloor(this.c)}층까지)</button>
            ${WEEKLY_BOSS.order.map((id) => `<button class="mini" data-a="dbgWeekly" data-v="${id}">주간 보스: ${MONSTERS[id].name}</button>`).join('')}
            <button class="mini" data-a="dbgLord">군주가 마을에 오는 장면 다시 보기</button>
            <button class="mini" data-a="dbgErrors">오류 기록 복사 (${readErrors().length}개)</button>
          </div>` : ''}
        </div>
      </div>
    </div>`;
  }

  // ───────── 버튼 처리 ─────────

  private onClick(e: Event): void {
    const el = (e.target as HTMLElement).closest('[data-a]') as HTMLElement | null;
    if (!el) return;
    e.stopPropagation();
    const a = el.dataset.a!;
    const v = el.dataset.v ?? '';
    const c = this.c;
    const w = this.w;
    if (a !== 'noop') sfx.click();
    if (a !== 'bulkDo' && a !== 'noop') this.bulk.confirm = false;
    if (a !== 'logout') this.outAsk = false;
    if (a.startsWith('dbg') && !TEST_TOOLS) return;
    switch (a) {
      case 'dbgErrors':
        void navigator.clipboard?.writeText(errorReport()).then(() => w.toast('오류 기록을 복사했어요', '#ffd890'), () => w.toast('복사하지 못했어요', '#ffb060'));
        break;
      case 'sortInv':
        sortInventory(c);
        this.sel = null;
        sfx.pickup();
        break;
      case 'bulkToggle':
        this.bulk.open = !this.bulk.open;
        if (this.bulk.open) this.loOpen = false;
        break;
      case 'loToggle':
        this.loOpen = !this.loOpen;
        if (this.loOpen) this.bulk.open = false;
        break;
      case 'bulkGrade': {
        const g = v as ItemGrade;
        this.bulk.grades = this.bulk.grades.includes(g) ? this.bulk.grades.filter((x) => x !== g) : [...this.bulk.grades, g];
        break;
      }
      case 'bulkDo': {
        const idx = bulkIndexes(c, this.bulk.grades);
        if (!idx.length) break;
        if (!this.bulk.confirm) {
          this.bulk.confirm = true;
          break;
        }
        this.bulk.confirm = false;
        const n = takeItems(c, idx).length;
        this.sel = null;
        sfx.hammer();
        w.toast(`아이템 ${n}개를 파괴했다`, '#c0a080');
        void Game.persist();
        break;
      }
      case 'lock': {
        const it = this.sel?.where === 'inv' ? c.inventory[this.sel.index] : null;
        if (it) it.locked = !it.locked;
        break;
      }
      case 'noop':
        return;
      case 'close':
        this.close();
        return;
      case 'closePopup':
        this.sel = null;
        break;
      case 'tab':
        this.tab = v as Tab;
        this.sel = null;
        break;
      case 'inv':
        this.sel = c.inventory[Number(v)] ? { where: 'inv', index: Number(v) } : null;
        break;
      case 'eq':
        this.sel = c.equipment[v as EquipSlotKey] ? { where: 'eq', key: v as EquipSlotKey } : null;
        break;
      case 'equip':
        if (this.sel?.where === 'inv') {
          const item = c.inventory[this.sel.index];
          if (item && canEquip(c, item, w.stats).ok && equipFromInventory(c, this.sel.index, (v || undefined) as EquipSlotKey | undefined)) {
            sfx.equip();
            this.sel = null;
            void Game.persist();
          } else sfx.denied();
        }
        break;
      case 'unequip':
        if (this.sel?.where === 'eq') {
          if (unequip(c, this.sel.key)) {
            sfx.equip();
            this.sel = null;
            void Game.persist();
          } else sfx.denied();
        }
        break;
      case 'discard':
        if (this.sel?.where === 'inv') {
          const item = discardFromInventory(c, this.sel.index);
          if (item) w.dropOnGround(item);
          this.sel = null;
        }
        break;
      case 'stat':
      case 'stat5':
        allocateStat(c, v as BaseStat, a === 'stat5' ? 5 : 1);
        break;
      case 'skill':
        this.skillSel = v as LearnableSkillId;
        break;
      case 'learn':
        if (learnSkill(c, v as LearnableSkillId)) {
          sfx.learn();
          if (isAwakening(v as LearnableSkillId)) this.w.loadAwakening(true);
        }
        this.skillSel = v as LearnableSkillId;
        break;
      case 'slot':
        if (this.skillSel) setSlot(c, Number(v), this.skillSel);
        break;
      case 'unslot':
        if (this.skillSel) {
          const i = c.slots.indexOf(this.skillSel);
          if (i >= 0) c.slots[i] = null;
        }
        break;
      case 'toggle': {
        const k = v as 'vibration' | 'shake' | 'showFps' | 'autoPotion';
        Settings[k] = !Settings[k];
        saveSettings();
        break;
      }
      case 'fpsCap':
        Settings.fpsCap = Number(v) as typeof Settings.fpsCap;
        saveSettings();
        break;
      case 'setMore':
        this.setMore = this.setMore === v ? null : (v as 'help' | 'test');
        break;
      case 'tutorial':
        this.close();
        this.w.game.events.emit('show-tips');
        break;
      case 'lootHide':
      case 'lootHideJewel':
        Settings[a] = v as typeof Settings.lootHide;
        saveSettings();
        break;
      case 'pet':
        Settings.pet = v as typeof Settings.pet;
        saveSettings();
        break;
      case 'petPick':
      case 'petPickJewel':
        Settings[a] = v as typeof Settings.petPick;
        saveSettings();
        break;
      case 'loSave':
        saveLoadout(c, Number(v));
        w.toast(`장비 세트 ${Number(v) + 1} 저장`, '#ffd890');
        void Game.persist();
        break;
      case 'loUse': {
        const r = applyLoadout(c, Number(v), () => deriveStats(c));
        if (!r) break;
        w.refreshStats();
        const extra = [r.missing ? `${r.missing}개는 가방에 없음` : '', ...new Set(r.blocked)].filter(Boolean).join(' · ');
        w.toast(`장비 세트 ${Number(v) + 1} 착용${extra ? ` (${extra})` : ''}`, r.missing || r.blocked.length ? '#ffb060' : '#ffd890');
        if (r.changed) sfx.pickup();
        this.sel = null;
        void Game.persist();
        break;
      }
      case 'quality':
        Settings.quality = v as 'high' | 'low';
        saveSettings();
        break;
      case 'logout': {
        if (!this.outAsk) {
          this.outAsk = true;
          break;
        }
        this.outAsk = false;
        // 서버에 올리고 이 기기를 비우는 동안 게임을 멈춤 (비운 뒤 하던 캐릭터를 찾다가 오류가 나지 않게)
        const loop = w.game.loop;
        loop.sleep();
        void Game.persist()
          .then(() => Cloud.logout())
          .catch(() => false)
          .then((ok) => {
            if (ok) {
              Game.beforeSave = null;
              location.reload();
              return;
            }
            loop.wake();
            w.toast(cloudStatus() || '서버에 연결되지 않았어요', '#ffb060');
            this.render();
          });
        return;
      }
      case 'toTitle':
        this.close();
        void Game.persist().then(() => location.reload());
        return;
      case 'dbgLevel':
        w.debugLevelUp(Number(v));
        break;
      case 'dbgItem':
        w.debugGiveItems(v as ItemGrade, 5);
        break;
      case 'dbgFill':
        w.debugFill();
        break;
      case 'dbgAltar':
        w.debugUnlockAltar();
        break;
      case 'dbgActs':
        w.debugClearActs();
        break;
      case 'dbgFloor':
        c.tested = true;
        c.riftCleared = openFloor(c);
        c.riftPick = openFloor(c);
        break;
      case 'dbgLord':
        if (w.isTown) this.close();
        w.debugLordVisit();
        if (w.isTown) return;
        break;
      case 'dbgWeekly':
        if (!w.isTown) {
          w.toast('마을에서 눌러 주세요', '#a09080');
          break;
        }
        this.close();
        w.enterWeekly(v as MonsterId);
        return;
    }
    this.render();
  }
}
