// 메뉴 화면 (가방·능력치·스킬·설정). 폰에서 다루기 쉽게 HTML로 그린다.
// 계산은 src/core/ 함수를 호출하고, 여기서는 보여주기와 버튼 처리만 한다.

import { sfx } from '../audio/sfx';
import { AFFIX_TIERS } from '../data/affixes';
import { EQUIP_SLOT_KEYS, GRADES, SLOT_NAMES, type EquipSlotKey, type ItemGrade } from '../data/items';
import { SKILL_MAX_LEVEL, SKILL_TREES, SKILLS, LEARNABLE_SKILLS, type LearnableSkillId } from '../data/skills';
import {
  allocateStat, canEquip, canLearn, discardFromInventory, equipFromInventory, expToNext,
  learnSkill, setSlot, slotKeyFor, unequip, type BaseStat,
} from '../core/character';
import { compareEquip, summaryLines } from '../core/compare';
import { affixText, type Item } from '../core/items';
import { nextMilestone, skillValues } from '../core/skillcalc';
import { skillLevelOf } from '../core/stats';
import type { FieldScene } from '../scenes/FieldScene';
import { MENU_CSS } from './menuStyle';

type Tab = 'bag' | 'stats' | 'skills' | 'settings';
type Selection = { where: 'inv'; index: number } | { where: 'eq'; key: EquipSlotKey } | null;

const TABS: { id: Tab; name: string }[] = [
  { id: 'bag', name: '가방' },
  { id: 'stats', name: '능력치' },
  { id: 'skills', name: '스킬' },
  { id: 'settings', name: '설정' },
];

const EQ_SHORT: Record<EquipSlotKey, string> = {
  weapon: '무기', offhand: '보조', helm: '투구', armor: '갑옷', gloves: '장갑',
  belt: '허리띠', boots: '신발', amulet: '목걸이', ring1: '반지', ring2: '반지',
};

/** 스킬 창에 보여줄 수치 */
const PARAM_LABELS: Record<string, (v: number) => string> = {
  damage: (v) => `피해 ${Math.round(v * 100)}%`,
  splashRadius: (v) => (v > 0 ? `충격파 범위 ${v.toFixed(1)}칸` : ''),
  splashDamage: () => '',
  stun: (v) => `기절 ${v.toFixed(1)}초`,
  hits: (v) => `${Math.round(v)}연타`,
  passiveCrushing: (v) => `(패시브) 강타 확률 +${Math.round(v)}%`,
  radius: (v) => `범위 ${v.toFixed(1)}칸`,
  tickRate: (v) => `초당 ${v.toFixed(1)}회 타격`,
  duration: (v) => `지속 ${v.toFixed(1)}초`,
  atkSpd: (v) => `공격 속도 +${Math.round(v)}%`,
  moveSpd: (v) => `이동 속도 +${Math.round(v)}%`,
  crushing: (v) => `강타 확률 +${v.toFixed(1)}%`,
  dmgPct: (v) => `피해 +${Math.round(v)}%`,
  range: (v) => `거리 ${v.toFixed(1)}칸`,
  count: (v) => `폭발 ${Math.round(v)}회`,
};

const STAT_INFO: { id: BaseStat; name: string; desc: string }[] = [
  { id: 'str', name: '힘', desc: '물리 피해 +1%, 장비 착용 조건' },
  { id: 'dex', name: '민첩', desc: '방어력 +1, 공격 속도 소폭' },
  { id: 'int', name: '지능', desc: '마나 +2, 마나 회복 소폭' },
  { id: 'vit', name: '활력', desc: '체력 +3, 체력 회복 소폭' },
];

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

function fmt(v: number, d: number): string {
  return d ? v.toFixed(d) : String(Math.round(v));
}

export class Menu {
  private root: HTMLDivElement;
  private tab: Tab = 'bag';
  private sel: Selection = null;
  private skillSel: LearnableSkillId | null = null;
  private openFlag = false;

  constructor(private field: FieldScene, private onClose: () => void) {
    const style = document.createElement('style');
    style.textContent = MENU_CSS;
    document.head.appendChild(style);
    this.root = document.createElement('div');
    this.root.id = 'menu';
    this.root.style.display = 'none';
    document.body.appendChild(this.root);
    this.root.addEventListener('click', (e) => this.onClick(e));
    // 메뉴 위의 터치가 게임으로 새지 않게
    for (const ev of ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchend']) {
      this.root.addEventListener(ev, (e) => e.stopPropagation());
    }
  }

  get isOpen(): boolean {
    return this.openFlag;
  }

  open(tab?: Tab): void {
    if (tab) this.tab = tab;
    this.openFlag = true;
    this.field.paused = true;
    this.root.style.display = 'flex';
    this.render();
  }

  close(): void {
    this.openFlag = false;
    this.field.paused = false;
    this.root.style.display = 'none';
    this.sel = null;
    this.onClose();
  }

  private get c() {
    return this.field.character;
  }

  render(): void {
    if (!this.openFlag) return;
    this.field.refreshStats();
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
    this.root.innerHTML = `
      <div class="top">${tabs}<span class="gold">골드 ${c.gold} · 강화석 ${c.stones}</span><button class="close" data-a="close">닫기 ✕</button></div>
      <div class="body">${body}</div>`;
  }

  // ───────── 가방 ─────────

  private itemCell(item: Item | null, action: string, value: string, label: string, selected: boolean): string {
    if (!item) return `<button class="cell empty ${selected ? 'sel' : ''}" data-a="${action}" data-v="${value}"><span class="slotname">${label}</span></button>`;
    const color = GRADES[item.grade].color;
    return `<button class="cell ${selected ? 'sel' : ''}" data-a="${action}" data-v="${value}" style="border-color:${color}55">
      <span class="slotname">${label}</span><span class="iname" style="color:${color}">${esc(item.name)}</span></button>`;
  }

  private renderBag(): string {
    const c = this.c;
    const eq = EQUIP_SLOT_KEYS.map((k) =>
      this.itemCell(c.equipment[k], 'eq', k, EQ_SHORT[k], this.sel?.where === 'eq' && this.sel.key === k),
    ).join('');
    const inv = c.inventory
      .map((it, i) => this.itemCell(it, 'inv', String(i), it ? SLOT_NAMES[it.slot] : '', this.sel?.where === 'inv' && this.sel.index === i))
      .join('');
    const used = c.inventory.filter(Boolean).length;
    return `
      <div class="bag">
        <div class="col"><div class="h">장비</div><div class="eqgrid">${eq}</div></div>
        <div class="col"><div class="h">가방 ${used}/${c.inventory.length}</div><div class="invgrid">${inv}</div></div>
        <div class="col detail">${this.renderDetail()}</div>
      </div>`;
  }

  private tooltip(item: Item, title = ''): string {
    const c = this.c;
    const g = GRADES[item.grade];
    const s = this.field.stats;
    const lines: string[] = [];
    if (title) lines.push(`<div class="tt-title">${title}</div>`);
    lines.push(`<div class="tt-name" style="color:${g.color}">${esc(item.name)}${item.enhance ? ` +${item.enhance}` : ''}</div>`);
    lines.push(`<div class="tt-sub">${g.name} ${SLOT_NAMES[item.slot]} · 아이템 레벨 ${item.itemLevel}</div>`);
    if (item.damage) lines.push(`<div>피해 ${item.damage.min} ~ ${item.damage.max}</div>`);
    if (item.defense) lines.push(`<div>방어력 ${item.defense}</div>`);
    const lvBad = c.level < item.reqLevel;
    const strBad = s.str < item.reqStr;
    lines.push(`<div class="${lvBad ? 'bad' : 'dim'}">요구 레벨 ${item.reqLevel}</div>`);
    if (item.reqStr) lines.push(`<div class="${strBad ? 'bad' : 'dim'}">요구 힘 ${item.reqStr}</div>`);
    for (const a of item.affixes) {
      lines.push(`<div class="aff">${esc(affixText(a))} <span class="tier">${AFFIX_TIERS.names[a.tier]}</span></div>`);
    }
    lines.push(`<div class="dim">재련 남은 횟수 ${item.refineLeft}/${item.refineMax}</div>`);
    return `<div class="tt">${lines.join('')}</div>`;
  }

  private renderDetail(): string {
    const c = this.c;
    const sel = this.sel;
    if (!sel) return '<div class="hint">아이템을 누르면 자세히 볼 수 있어요.</div>';
    if (sel.where === 'eq') {
      const item = c.equipment[sel.key];
      if (!item) return '<div class="hint">빈 칸이에요.</div>';
      return `${this.tooltip(item, '착용 중')}
        <div class="btns"><button data-a="unequip">해제</button></div>`;
    }
    const item = c.inventory[sel.index];
    if (!item) return '<div class="hint">빈 칸이에요.</div>';
    const key = slotKeyFor(c, item);
    const cur = c.equipment[key];
    const check = canEquip(c, item, this.field.stats.str);
    const diffs = compareEquip(c, item);
    const diffHtml = diffs.length
      ? `<div class="diff">${diffs
          .map((d) => {
            const up = d.after > d.before;
            const delta = d.after - d.before;
            return `<div class="${up ? 'up' : 'down'}">${d.label} ${fmt(d.before, d.decimals)}${d.suffix} → ${fmt(d.after, d.decimals)}${d.suffix} (${up ? '+' : ''}${fmt(delta, d.decimals)})</div>`;
          })
          .join('')}</div>`
      : '<div class="dim">능력치 변화 없음</div>';
    const ringSwap =
      item.slot === 'ring' && c.equipment.ring1 && c.equipment.ring2
        ? `<button data-a="equip" data-v="ring2">반지2에 착용</button>`
        : '';
    return `${this.tooltip(item)}
      <div class="h2">착용하면</div>${diffHtml}
      ${cur ? this.tooltip(cur, '착용 중') : ''}
      <div class="btns">
        ${check.ok ? `<button class="main" data-a="equip">착용</button>${ringSwap}` : `<button disabled>${check.reason}</button>`}
        <button data-a="discard">버리기</button>
      </div>`;
  }

  // ───────── 능력치 ─────────

  private renderStats(): string {
    const c = this.c;
    const s = this.field.stats;
    const derived: Record<BaseStat, number> = { str: s.str, dex: s.dex, int: s.int, vit: s.vit };
    const rows = STAT_INFO.map((st) => {
      const bonus = derived[st.id] - c.stats[st.id];
      return `<div class="statrow">
        <div><b>${st.name}</b> ${derived[st.id]}${bonus ? ` <span class="up">(+${bonus})</span>` : ''}<div class="dim small">${st.desc}</div></div>
        <div>${c.statPoints > 0 ? `<button class="plus" data-a="stat" data-v="${st.id}">+1</button><button class="plus" data-a="stat5" data-v="${st.id}">+5</button>` : ''}</div>
      </div>`;
    }).join('');
    const lines = summaryLines(s)
      .map((l) => `<div class="kv"><span>${l.label}</span><span>${fmt(l.value, l.decimals)}${l.suffix}</span></div>`)
      .join('');
    const r = s.resist;
    return `
      <div class="stats">
        <div class="col">
          <div class="h">Lv ${c.level} 광전사</div>
          <div class="dim">경험치 ${c.exp} / ${expToNext(c.level)}</div>
          <div class="h2">남은 스탯 포인트: <b class="${c.statPoints ? 'up' : ''}">${c.statPoints}</b></div>
          ${rows}
        </div>
        <div class="col">
          <div class="h">전투 능력치</div>${lines}
          <div class="kv"><span>저항 (화/냉/번/독)</span><span>${r.fire}/${r.cold}/${r.light}/${r.poison}%</span></div>
          <div class="kv"><span>골드 획득량</span><span>+${s.goldFindPct}%</span></div>
          <div class="kv"><span>아이템 발견</span><span>+${s.magicFindPct}%</span></div>
          <div class="dim small">스탯 초기화는 마을 잡화점에서 (Phase 3)</div>
        </div>
      </div>`;
  }

  // ───────── 스킬 ─────────

  private renderSkills(): string {
    const c = this.c;
    const s = this.field.stats;
    const cols = SKILL_TREES.map((tree) => {
      const cards = LEARNABLE_SKILLS.filter((id) => SKILLS[id].tree === tree.id)
        .sort((a, b) => SKILLS[a].tier - SKILLS[b].tier)
        .map((id) => {
          const def = SKILLS[id];
          const learned = c.skills[id] ?? 0;
          const eff = skillLevelOf(c, s, id);
          const can = canLearn(c, id);
          const locked = learned === 0 && !can.ok && can.reason !== '스킬 포인트 부족';
          const slot = c.slots.indexOf(id);
          return `<div class="skill ${this.skillSel === id ? 'sel' : ''} ${locked ? 'locked' : ''}" data-a="skill" data-v="${id}">
            <div><b>${def.name}</b>${slot >= 0 ? ` <span class="badge">${slot + 1}번</span>` : ''}</div>
            <div class="small">${learned ? `Lv ${learned}${eff > learned ? ` <span class="up">+${eff - learned}</span>` : ''}` : `<span class="dim">요구 Lv ${def.reqLevel}</span>`}</div>
            ${can.ok ? `<button class="plus" data-a="learn" data-v="${id}">+</button>` : ''}
          </div>`;
        })
        .join('');
      return `<div class="tree"><div class="h">${tree.name}</div>${cards}</div>`;
    }).join('');
    return `<div class="skills">
      <div class="trees"><div class="h2 full">남은 스킬 포인트: <b class="${c.skillPoints ? 'up' : ''}">${c.skillPoints}</b></div>${cols}</div>
      <div class="col detail">${this.renderSkillDetail()}</div>
    </div>`;
  }

  private renderSkillDetail(): string {
    const id = this.skillSel;
    if (!id) return '<div class="hint">스킬을 누르면 설명이 나와요. 배운 스킬은 버튼 칸에 등록할 수 있어요.</div>';
    const c = this.c;
    const s = this.field.stats;
    const def = SKILLS[id];
    const eff = skillLevelOf(c, s, id);
    const learned = c.skills[id] ?? 0;
    const values = (lv: number) => {
      const v = skillValues(id, lv, s.skillMods);
      const parts = Object.entries(v.p)
        .map(([k, val]) => (PARAM_LABELS[k] ? PARAM_LABELS[k](val) : ''))
        .filter(Boolean);
      const mana = def.kind === 'channel' ? `마나 초당 ${v.mana.toFixed(1)}` : `마나 ${v.mana.toFixed(1)}`;
      return [mana, ...parts].map((t) => `<div>${t}</div>`).join('');
    };
    const ms = nextMilestone(id, eff);
    const can = canLearn(c, id);
    const prereq = def.prereq ? `${SKILLS[def.prereq].name} 1레벨 이상` : '없음';
    const slotBtns = learned
      ? `<div class="h2">버튼 칸에 등록</div><div class="btns">${[0, 1, 2, 3]
          .map((i) => {
            const cur = c.slots[i];
            return `<button class="${cur === id ? 'main' : ''}" data-a="slot" data-v="${i}">${i + 1}번${cur && cur !== id ? `<span class="small dim"> (${SKILLS[cur].name})</span>` : ''}</button>`;
          })
          .join('')}${c.slots.includes(id) ? '<button data-a="unslot">빼기</button>' : ''}</div>`
      : '';
    return `<div class="tt">
      <div class="tt-name">${def.name} ${eff ? `Lv ${eff}` : ''}</div>
      <div class="tt-sub">${def.aim ? '버튼을 길게 누르고 끌어서 조준' : def.kind === 'channel' ? '누르고 있는 동안 지속' : ''}</div>
      <div>${def.desc}</div>
      <div class="dim small">요구: 캐릭터 Lv ${def.reqLevel}, 선행 스킬 ${prereq}</div>
      ${eff ? `<div class="h2">현재</div>${values(eff)}` : ''}
      ${eff < SKILL_MAX_LEVEL + 10 ? `<div class="h2">다음 레벨</div><div class="up">${values(Math.max(1, eff + 1))}</div>` : ''}
      ${ms ? `<div class="milestone">${ms.at}레벨: ${ms.text}</div>` : ''}
    </div>
    <div class="btns">${can.ok ? `<button class="main" data-a="learn" data-v="${id}">배우기 (+1)</button>` : `<button disabled>${can.reason}</button>`}</div>
    ${slotBtns}`;
  }

  // ───────── 설정 ─────────

  private renderSettings(): string {
    const grades: ItemGrade[] = ['normal', 'rare', 'unique'];
    return `<div class="settings">
      <div class="h">테스트 버튼</div>
      <div class="dim small">확인용 기능이에요. 출시 전(Phase 7)에 빠집니다.</div>
      <div class="btns">
        <button data-a="dbgLevel" data-v="1">레벨 +1</button>
        <button data-a="dbgLevel" data-v="5">레벨 +5</button>
        <button data-a="dbgLevel" data-v="10">레벨 +10</button>
      </div>
      <div class="btns">
        ${grades.map((g) => `<button data-a="dbgItem" data-v="${g}" style="color:${GRADES[g].color}">${GRADES[g].name} 아이템 5개</button>`).join('')}
      </div>
      <div class="btns"><button data-a="dbgFill">물약 가득 + 강화석 10개 + 체력·마나 회복</button></div>
      <div class="h2">PC 조작</div>
      <div class="dim small">WASD 이동 · J/스페이스 공격 · K L U I 스킬 1~4번 · M 메뉴 · 1 2 물약</div>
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
    const f = this.field;
    switch (a) {
      case 'close':
        this.close();
        return;
      case 'tab':
        this.tab = v as Tab;
        this.sel = null;
        break;
      case 'inv':
        this.sel = { where: 'inv', index: Number(v) };
        break;
      case 'eq':
        this.sel = { where: 'eq', key: v as EquipSlotKey };
        break;
      case 'equip':
        if (this.sel?.where === 'inv') {
          const item = c.inventory[this.sel.index];
          if (item && canEquip(c, item, f.stats.str).ok) {
            equipFromInventory(c, this.sel.index, (v || undefined) as EquipSlotKey | undefined);
            sfx.pickup();
            if (!c.inventory[this.sel.index]) this.sel = null;
          }
        }
        break;
      case 'unequip':
        if (this.sel?.where === 'eq') {
          if (unequip(c, this.sel.key)) {
            sfx.pickup();
            this.sel = null;
          } else sfx.denied();
        }
        break;
      case 'discard':
        if (this.sel?.where === 'inv') {
          const item = discardFromInventory(c, this.sel.index);
          if (item) f.dropOnGround(item);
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
        if (learnSkill(c, v as LearnableSkillId)) sfx.levelUp();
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
      case 'dbgLevel':
        f.debugLevelUp(Number(v));
        break;
      case 'dbgItem':
        f.debugGiveItems(v as ItemGrade, 5);
        break;
      case 'dbgFill':
        f.debugFill();
        break;
    }
    this.render();
  }
}
