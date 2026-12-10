// 메뉴·상점 화면 공통 조각: 아이템 아이콘 칸, 툴팁, 비교.

import { AFFIX_TIERS } from '../data/affixes';
import { GRADES, SLOT_NAMES } from '../data/items';
import { setById } from '../data/sets';
import type { Character } from '../core/character';
import { compareEquip } from '../core/compare';
import { enhanceMul } from '../core/enhance';
import { affixText, type Item } from '../core/items';
import type { DerivedStats } from '../core/stats';
import { itemIconUrl } from '../render/icons';

export function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

export function fmt(v: number, d: number): string {
  return d ? v.toFixed(d) : String(Math.round(v));
}

/** 강화 빛 효과 (아이콘): 무기 = 실루엣 발광, 방어구 = 빛이 스쳐 지나감 */
export function enhanceClass(item: Item): string {
  const e = item.enhance;
  if (e < 4) return '';
  const tier = e >= 9 ? 9 : e >= 8 ? 8 : e >= 6 ? 6 : 4;
  return item.slot === 'weapon' ? `glow${tier}` : `shine${tier}`;
}

/** 아이콘만 있는 아이템 칸 */
export function itemCell(item: Item | null, action: string, value: string, selected: boolean, emptyLabel = '', extra = ''): string {
  if (!item) {
    return `<button class="cell empty ${selected ? 'sel' : ''}" data-a="${action}" data-v="${value}">${emptyLabel ? `<span class="slotname">${emptyLabel}</span>` : ''}</button>`;
  }
  const g = GRADES[item.grade];
  return `<button class="cell ${selected ? 'sel' : ''} g-${item.grade}" data-a="${action}" data-v="${value}" style="border-color:${g.color}">
    <img class="icon ${enhanceClass(item)}" src="${itemIconUrl(item)}" alt="">
    ${item.enhance ? `<span class="enh">+${item.enhance}</span>` : ''}${extra}</button>`;
}

export function tooltip(item: Item, c: Character, s: DerivedStats, title = ''): string {
  const g = GRADES[item.grade];
  const lines: string[] = [];
  if (title) lines.push(`<div class="tt-title">${title}</div>`);
  lines.push(`<div class="tt-head"><img class="tt-icon ${enhanceClass(item)}" src="${itemIconUrl(item)}" alt=""><div>
    <div class="tt-name" style="color:${g.color}">${esc(item.name)}${item.enhance ? ` <span class="enhtxt">+${item.enhance}</span>` : ''}</div>
    <div class="tt-sub">${g.name} ${SLOT_NAMES[item.slot]} · 아이템 레벨 ${item.itemLevel}</div></div></div>`);
  const mul = enhanceMul(item.enhance);
  if (item.damage) {
    const min = Math.round(item.damage.min * mul);
    const max = Math.round(item.damage.max * mul);
    lines.push(`<div>피해 ${min} ~ ${max}${item.enhance ? ` <span class="dim small">(기본 ${item.damage.min}~${item.damage.max})</span>` : ''}</div>`);
  }
  if (item.defense) {
    lines.push(`<div>방어력 ${Math.round(item.defense * mul)}${item.enhance ? ` <span class="dim small">(기본 ${item.defense})</span>` : ''}</div>`);
  }
  lines.push(`<div class="${c.level < item.reqLevel ? 'bad' : 'dim'}">요구 레벨 ${item.reqLevel}</div>`);
  if (item.reqStr) lines.push(`<div class="${s.str < item.reqStr ? 'bad' : 'dim'}">요구 힘 ${item.reqStr}</div>`);
  for (const a of item.affixes) lines.push(`<div class="aff">${esc(affixText(a))} <span class="tier">${AFFIX_TIERS.names[a.tier]}</span></div>`);
  lines.push(`<div class="dim">재련 남은 횟수 ${item.refineLeft}/${item.refineMax}</div>`);
  const set = item.setId ? setById(item.setId) : undefined;
  if (set) {
    const worn = Object.values(c.equipment).filter((e) => e?.setId === set.id);
    const n = worn.length;
    lines.push(`<div class="setname">${esc(set.name)} (${n}/${set.pieces.length})</div>`);
    for (const p of set.pieces) {
      const has = worn.some((e) => e!.name === p.name);
      lines.push(`<div class="small ${has ? 'set-on' : 'dim'}">· ${esc(p.name)}</div>`);
    }
    for (const need of [2, 4] as const) {
      const on = n >= need;
      lines.push(`<div class="small ${on ? 'set-on' : 'dim'}">(${need}세트) ${set.bonuses[need].map((b) => b.text).join(', ')}</div>`);
    }
  }
  return `<div class="tt">${lines.join('')}</div>`;
}

/** 착용하면 바뀌는 능력치 (초록=오름, 빨강=내림) */
export function compareHtml(c: Character, item: Item): string {
  const diffs = compareEquip(c, item);
  if (!diffs.length) return '<div class="dim">능력치 변화 없음</div>';
  return `<div class="diff">${diffs
    .map((d) => {
      const up = d.after > d.before;
      const delta = d.after - d.before;
      return `<div class="${up ? 'up' : 'down'}">${up ? '▲' : '▼'} ${d.label} ${fmt(d.before, d.decimals)}${d.suffix} → ${fmt(d.after, d.decimals)}${d.suffix} (${up ? '+' : ''}${fmt(delta, d.decimals)})</div>`;
    })
    .join('')}</div>`;
}

/** 오버레이 공통: 터치가 게임으로 새지 않게 */
export function makeOverlay(id: string): HTMLDivElement {
  const root = document.createElement('div');
  root.id = id;
  root.className = 'overlay';
  root.style.display = 'none';
  document.body.appendChild(root);
  for (const ev of ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchend']) {
    root.addEventListener(ev, (e) => e.stopPropagation());
  }
  return root;
}
