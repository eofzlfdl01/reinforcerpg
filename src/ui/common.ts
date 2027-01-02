// 메뉴·상점 화면 공통 조각: 아이템 아이콘 칸, 툴팁, 비교, 팝업.

import { CLASSES } from '../data/classes';
import { GOOD_ROLL } from '../data/display';
import { ENHANCE_ARMOR_PEN } from '../data/enhance';
import { GRADES, JEWEL_SLOTS, SLOT_NAMES } from '../data/items';
import { SET_MARK, setById, setPiecesWorn, SET_TIERS, setTierFor } from '../data/sets';
import type { StatKey } from '../data/affixes';
import { affixDef, hasClassSkillAffix, jewelRange } from '../core/items';
import type { ClassId } from '../data/classes';
import type { Character } from '../core/character';
import { compareEquip } from '../core/compare';
import { armorEnhanceMul, enhanceMul, enhanceBonus, quiverSpeed } from '../core/enhance';
import { affixMax, affixText, affixValue, itemRequirement, jewelQuality, reqStatName, softDefenseMul, type Item } from '../core/items';
import type { DerivedStats } from '../core/stats';
import { itemIconUrl } from '../render/icons';
import { bulkCounts, bulkIndexes } from '../core/inventory';
import type { ItemGrade } from '../data/items';

export function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

export function fmt(v: number, d: number): string {
  return d ? v.toFixed(d) : String(Math.round(v));
}

/** 강화 빛 효과 (아이콘): 무기 = 실루엣 발광, 방어구 = 빛이 스쳐 지나감 (단계별 색) */
export function enhanceClass(item: Item): string {
  const e = item.enhance;
  if (e < 4) return '';
  const tier = e >= 10 ? 10 : e >= 9 ? 9 : e >= 8 ? 8 : e >= 6 ? 6 : 4;
  return item.slot === 'weapon' ? `glow${tier}` : `shine${tier}`;
}

/** 아이콘만 있는 아이템 칸 */
/** 가방 칸 ★ 표시 기준 직업 (메뉴·마을 창이 그릴 때 정함) */
let cellCls: ClassId | null = null;
/** 세트 표시에 쓸 '지금 낀 개수' */
let cellWorn: (Item | null)[] = [];
export function setCellClass(c: Character): void {
  cellCls = c.className;
  cellWorn = Object.values(c.equipment);
}

/** 세트 표시: 세트마다 다른 글자·색 + 지금 낀 개수 */
function setBadge(item: Item): string {
  const m = item.setId ? SET_MARK[item.setId] : undefined;
  if (!m) return '';
  const n = setPiecesWorn(cellWorn, item.setId!);
  return `<span class="setmark" style="--sc:${m.color}">${m.ch}${n ? `<b>${n}</b>` : ''}</span>`;
}

export function itemCell(item: Item | null, action: string, value: string, selected: boolean, emptyLabel = '', mark: 'up' | 'mixed' | null = null): string {
  if (!item) {
    return `<button class="cell empty ${selected ? 'sel' : ''}" data-a="${action}" data-v="${value}">${emptyLabel ? `<span class="slotname">${emptyLabel}</span>` : ''}</button>`;
  }
  const g = GRADES[item.grade];
  return `<button class="cell ${selected ? 'sel' : ''} g-${item.grade}" data-a="${action}" data-v="${value}" style="border-color:${g.color}">
    <img class="icon ${enhanceClass(item)}" src="${itemIconUrl(item)}" alt="">
    ${item.enhance ? `<span class="enh">+${item.enhance}</span>` : ''}${item.locked ? '<span class="lock">🔒</span>' : ''}${mark ? `<span class="mark ${mark}">${mark === 'up' ? '▲' : '↕\uFE0E'}</span>` : ''}${cellCls && hasClassSkillAffix(item, cellCls) ? '<span class="mine" title="내 직업 스킬 옵션">★</span>' : ''}${setBadge(item)}</button>`;
}

/** 가방 일괄 처리 상태 (메뉴·상점이 각자 가진다) */
export interface BulkState {
  open: boolean;
  grades: ItemGrade[];
  confirm: boolean;
}

export function newBulkState(): BulkState {
  return { open: false, grades: ['normal'], confirm: false };
}

/** 가방 제목 줄의 정렬·일괄 버튼 */
export function bagTools(st: BulkState, verb: string): string {
  return `<span class="bagtools"><button class="mini" data-a="sortInv">정렬</button><button class="mini ${st.open ? 'main' : ''}" data-a="bulkToggle">일괄 ${verb}</button></span>`;
}

/** 일괄 처리 줄: 등급 고르기 + 실행 (두 번 눌러야 실행). value: 대상 칸들 → 덧붙일 글 (예: 골드) */
export function bulkBar(c: Character, st: BulkState, verb: string, value: (idx: number[]) => string = () => ''): string {
  if (!st.open) return '';
  const counts = bulkCounts(c);
  const chips = (['normal', 'rare', 'unique', 'set'] as ItemGrade[])
    .map((g) => `<button class="chip ${st.grades.includes(g) ? 'on' : ''}" style="--gc:${GRADES[g].color}" data-a="bulkGrade" data-v="${g}">${GRADES[g].name} ${counts[g]}</button>`)
    .join('');
  const idx = bulkIndexes(c, st.grades);
  const btn = idx.length
    ? `<button class="${st.confirm ? 'bad' : 'main'}" data-a="bulkDo">${st.confirm ? `정말 ${idx.length}개 ${verb}?` : `${idx.length}개 ${verb}`}${value(idx)}</button>`
    : `<button disabled>대상 없음</button>`;
  return `<div class="bulk"><div class="chips">${chips}</div>${btn}<div class="dim small">🔒잠금·강화한 아이템은 빠져요</div></div>`;
}

export function tooltip(item: Item, c: Character, s: DerivedStats, title = ''): string {
  const g = GRADES[item.grade];
  const q = jewelQuality(item);
  const lines: string[] = [];
  if (title) lines.push(`<div class="tt-title">${title}</div>`);
  lines.push(`<div class="tt-head"><span class="tt-iconwrap"><img class="tt-icon ${enhanceClass(item)}" src="${itemIconUrl(item)}" alt=""></span><div>
    <div class="tt-name" style="color:${g.color}">${esc(item.name)}${item.enhance ? ` <span class="enhtxt">+${item.enhance}</span>` : ''}</div>
    <div class="tt-sub">${g.name} ${item.twoHanded ? '양손 ' : ''}${SLOT_NAMES[item.slot]} · 아이템 레벨 ${item.itemLevel}${q !== null ? ` · <span class="${q >= 1 ? 'q-perfect' : ''}" style="white-space:nowrap">${q >= 1 ? '★' : ''}품질 ${Math.round(q * 100)}%</span>` : ''}</div></div></div>`);
  const mul = enhanceMul(item.enhance);
  if (item.damage) {
    // 지팡이 피해 = 마법 스킬의 바탕 (마법 피해 = 무기 피해의 %)
    const label = item.implicit?.stat === 'magFlat' ? '마법 공격력' : '피해';
    lines.push(`<div class="big">${label} ${Math.round(item.damage.min * mul)} ~ ${Math.round(item.damage.max * mul)}${item.enhance ? ` <span class="dim">(기본 ${item.damage.min}~${item.damage.max})</span>` : ''}</div>`);
    const pen = ENHANCE_ARMOR_PEN[Math.min(ENHANCE_ARMOR_PEN.length - 1, item.enhance)];
    if (pen) lines.push(`<div class="up">몹 방어 ${pen}% 무시</div>`);
  }
  if (item.defense) {
    // 큰 숫자 = 아이템 자체 방어력 (누가 봐도 같음 → 거래할 때 이 숫자). 아래 작은 줄 = 내 캐릭터가 입으면 (직업 방어구 효율·활력 부족)
    const own = Math.round(item.defense * armorEnhanceMul(item.enhance));
    lines.push(`<div class="big">방어력 ${own}${item.enhance ? ` <span class="dim">(기본 ${item.defense})</span>` : ''}</div>`);
    const soft = softDefenseMul(item, s.vit);
    const eff = CLASSES[c.className].armorEff;
    if (soft < 1 || eff !== 1) {
      const why = [eff !== 1 ? `${CLASSES[c.className].name} 효율 ${Math.round(eff * 100)}%` : '', soft < 1 ? `<span class="bad">활력 부족 -${Math.round((1 - soft) * 100)}%</span>` : ''].filter(Boolean).join(', ');
      lines.push(`<div class="small dim">내 캐릭터가 입으면 → <b style="color:${eff * soft >= 1 ? '#8fd08f' : '#e0a070'}">${Math.round(own * eff * soft)}</b> (${why})</div>`);
    }
  }
  // 기본 옵션 (방패 = 받는 피해, 장신구 = data/items JEWEL_BASE + 나올 수 있는 범위. 방어구는 없음). 지팡이 마법공격력은 위 '마법 공격력' 줄과 같은 뜻이라 뺌
  const range = jewelRange(item);
  if (item.implicit && item.implicit.stat !== 'magFlat') lines.push(`<div style="color:#9fc4e6">기본 · ${esc(item.implicit.text)}${range ? ` <span class="dim small">(${range[0]}~${range[1]})</span>` : ''}</div>`);
  const qs = quiverSpeed(item);
  if (qs) lines.push(`<div style="color:#9fc4e6">강화 · 공격 속도 +${qs}%</div>`);
  const eb = enhanceBonus(item);
  if (eb) lines.push(`<div class="${eb.full ? 'enh-full' : 'enh-taste'}">${eb.full ? '★ ' : ''}강화 · ${eb.label} ${eb.amount}</div>`);
  const req: string[] = JEWEL_SLOTS.includes(item.slot) ? [] : [`<span class="${c.level < item.reqLevel ? 'bad' : 'dim'}">요구 레벨 ${item.reqLevel}</span>`];
  const rq = itemRequirement(item);
  if (rq) {
    const short = s[rq.stat] < rq.value;
    req.push(`<span class="${short ? 'bad' : 'dim'}">요구 ${reqStatName(rq.stat)} ${rq.value}${rq.soft ? ' (부족하면 방어력 감소)' : ''}</span>`);
  }
  if (req.length) lines.push(`<div>${req.join(' · ')}</div>`);
  if (item.affixes.length) lines.push('<div class="sep"></div>');
  for (const a of item.affixes) {
    // 옆에 나올 수 있는 최고 값 (유저 12-29). 최고가 붙었으면 줄 전체가 금색으로 빛나고, 최고의 80% 이상이면 최고 숫자만 금색 (유저 12-31). 단계(Ⅰ~Ⅲ)는 안에서만 쓰고 안 보여 준다 (유저 12-31)
    const max = affixMax(item, a);
    const best = max !== null && affixValue(a) >= max;
    const good = max !== null && !best && affixValue(a) >= max * GOOD_ROLL;
    const side = max === null ? '' : ` <span class="amax${good ? ' good' : ''}">${best ? '★ 최고' : `(최고 ${max})`}</span>`;
    lines.push(`<div class="aff ${affixClass(affixDef(a.id).stat)}${best ? ' a-best' : ''}">${esc(affixText(a))}${side}</div>`);
  }
  const set = item.setId ? setById(item.setId) : undefined;
  if (set) {
    const worn = Object.values(c.equipment).filter((e) => e?.setId === set.id);
    const n = setPiecesWorn(worn, set.id); // 같은 조각 2개는 1개로
    lines.push(`<div class="sep"></div><div class="setname">${esc(set.name)} (${n}/${set.pieces.length})</div>`);
    for (const p of set.pieces) {
      const has = worn.some((e) => e!.name === p.name);
      lines.push(`<div class="small ${has ? 'set-on' : 'dim'}">· ${esc(p.name)}</div>`);
    }
    for (const need of SET_TIERS) {
      const on = setTierFor(n) === need;
      const txt = set.bonuses[need].map((b) => (b.sig ? `<b>${b.text}</b>` : b.text)).join(', ');
      lines.push(`<div class="small ${on ? 'set-on' : 'dim'}">(${need}세트) ${txt}</div>`);
    }
  }
  return `<div class="tt">${lines.join('')}</div>`;
}

/** 옵션 분류별 색: 스킬=빨강, 피해=파랑, 회복·흡수=초록, 방어·저항=은회색, 기본 스탯=금색, 편의(이동·골드·등급)=보라 */
export function affixClass(stat: StatKey): string {
  switch (stat) {
    case 'classSkills': case 'skillLevel': case 'skillMod':
      return 'a-skill';
    case 'atkFlat': case 'atkPct': case 'magFlat': case 'magPct': case 'dmgPct': case 'crushing': case 'atkSpd':
      return 'a-dmg';
    case 'hpFlat': case 'hpPct': case 'hpRegen': case 'mpFlat': case 'mpPct': case 'mpRegen': case 'lifeSteal': case 'manaSteal':
      return 'a-heal';
    case 'defFlat': case 'defPct': case 'resFire': case 'resCold': case 'resLight': case 'resPoison':
      return 'a-def';
    case 'str': case 'dex': case 'int': case 'vit':
      return 'a-stat';
    default:
      return 'a-util';
  }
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

/** 비교 요약: 중요한 변화 몇 개만 크게 (좋아지면 초록, 나빠지면 빨강) */
export function compareSummaryHtml(c: Character, item: Item): string {
  const diffs = compareEquip(c, item);
  if (!diffs.length) return '<div class="csum"><span class="dim">능력치 변화 없음</span></div>';
  const main = ['초당 피해', '최대 체력', '방어력'];
  const rel = (d: { before: number; after: number }) => Math.abs(d.after - d.before) / Math.max(1, Math.abs(d.before));
  const picked = [...diffs.filter((d) => main.includes(d.label)), ...diffs.filter((d) => !main.includes(d.label)).sort((a, b) => rel(b) - rel(a))].slice(0, 4);
  return `<div class="csum">${picked
    .map((d) => {
      const up = d.after > d.before;
      const delta = d.after - d.before;
      return `<span class="${up ? 'up' : 'down'}">${up ? '▲' : '▼'} ${d.label} ${up ? '+' : ''}${fmt(delta, d.decimals)}${d.suffix}</span>`;
    })
    .join('')}</div>`;
}

/** 지금 착용 | 새 아이템 나란히 */
export function sideBySide(left: string, right: string): string {
  return `<div class="cmp2"><div>${left}</div><div>${right}</div></div>`;
}

/** 화면 가운데 팝업 (바깥을 누르면 닫힘) */
export function popup(content: string, buttons: string, wide = false): string {
  return `<div class="popup-bg" data-a="closePopup"><div class="popup${wide ? ' wide' : ''}" data-a="noop">
    <div class="popup-body">${content}</div>
    <div class="popup-btns">${buttons}<button data-a="closePopup">닫기</button></div>
  </div></div>`;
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

/**
 * 창 내용을 다시 그리되 스크롤 위치는 그대로 (유저: 아이템을 보고 닫거나 설정을 누르면 맨 위로 올라가서 불편).
 * 같은 화면(scope: 탭·가게 종류)일 때만 되살린다. 스크롤 상자는 클래스 이름 + 같은 이름 중 몇 번째로 찾는다
 */
export function renderKeepScroll(root: HTMLElement, html: string, scope: string): void {
  const keep = root.dataset.scrollScope === scope;
  const saved: [string, number, number][] = [];
  if (keep) {
    const seen = new Map<string, number>();
    for (const el of Array.from(root.querySelectorAll<HTMLElement>('*'))) {
      const k = el.className || el.tagName;
      const n = seen.get(k) ?? 0;
      seen.set(k, n + 1);
      if (el.scrollTop > 0) saved.push([k, n, el.scrollTop]);
    }
  }
  const rootTop = keep ? root.scrollTop : 0;
  root.innerHTML = html;
  root.dataset.scrollScope = scope;
  root.scrollTop = rootTop;
  if (!saved.length) return;
  const seen = new Map<string, number>();
  const want = new Map(saved.map(([k, n, top]) => [`${k}#${n}`, top]));
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('*'))) {
    const k = el.className || el.tagName;
    const n = seen.get(k) ?? 0;
    seen.set(k, n + 1);
    const top = want.get(`${k}#${n}`);
    if (top !== undefined) el.scrollTop = top;
  }
}
