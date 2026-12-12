// 마을 시설 화면: 잡화점, 무기점, 방어구점, 창고, 대장간(강화·재련), 웨이포인트, 균열 제단.
// 왼쪽 = 시설, 오른쪽 = 가방. 아이템을 누르면 가운데 팝업으로 설명과 버튼이 뜬다.

import { sfx } from '../audio/sfx';
import { AFFIX_TIERS } from '../data/affixes';
import { ACT_COUNT, ESSENCE_IDS, ESSENCE_NAMES, WAYPOINTS } from '../data/areas';
import { DIFFICULTY } from '../data/difficulty';
import { PRICES } from '../data/economy';
import { ENHANCE_FX, ENHANCE_MAX, ENHANCE_TABLE } from '../data/enhance';
import { EQUIP_SLOT_KEYS, GRADES, type EquipSlotKey } from '../data/items';
import { INVENTORY } from '../data/player';
import { addToInventory, respecSkills, respecStats, slotKeyFor, wpKey } from '../core/character';
import { buyPrice, gamble, gamblePrice, respecPrice, sellPrice, stonePrice, type GambleKind } from '../core/economy';
import { GAMBLE } from '../data/economy';
import { upgradeMark } from '../core/compare';
import { canDestroy, canRefineAffix, enhanceCost, refineChance, refineCost, tryEnhance, tryRefine, type EnhanceOutcome, type RefineOutcome } from '../core/enhance';
import { affixText, type Item } from '../core/items';
import { mathRng } from '../core/rng';
import { Game } from '../game/state';
import type { ItemGrade } from '../data/items';
import { bulkIndexes, sortInventory, sortItems, takeItems } from '../core/inventory';
import { STASH_GOLD_STEPS, STASH_TAB_SIZE } from '../data/economy';
import { itemIconUrl, miscIconUrl, type MiscIcon } from '../render/icons';
import type { WorldScene } from '../scenes/WorldScene';
import { compareHtml, compareSummaryHtml, sideBySide, enhanceClass, esc, itemCell, makeOverlay, popup, tooltip, bagTools, bulkBar, newBulkState } from './common';

export type PanelKind = 'general' | 'weapon' | 'armor' | 'stash' | 'smith' | 'waypoint' | 'rift';

type Sel =
  | { where: 'inv'; index: number }
  | { where: 'eq'; key: EquipSlotKey }
  | { where: 'shop'; index: number }
  | { where: 'stash'; index: number }
  | null;

const TITLES: Record<PanelKind, string> = {
  general: '잡화점',
  weapon: '무기점',
  armor: '방어구점',
  stash: '창고 (모든 캐릭터 공유)',
  smith: '대장간',
  waypoint: '웨이포인트',
  rift: '균열 제단',
};

const GENERAL_GOODS: { id: 'hp' | 'mp' | 'town'; name: string; price: number; icon: MiscIcon }[] = [
  { id: 'hp', name: '체력 물약', price: PRICES.hpPotion, icon: 'hp' },
  { id: 'mp', name: '마나 물약', price: PRICES.mpPotion, icon: 'mp' },
  { id: 'town', name: '마을 귀환 주문서', price: PRICES.townScroll, icon: 'town' },
];

export class TownPanel {
  private root: HTMLDivElement;
  private kind: PanelKind = 'general';
  private sel: Sel = null;
  private bulk = newBulkState();
  private stashTab = 0;
  private respecConfirm: 'stat' | 'skill' | null = null;
  /** 대장간에서 작업 중인 아이템 (팝업이 아니라 오른쪽 작업대에 놓인다) */
  private work: Sel = null;
  private smithMode: 'enhance' | 'refine' = 'enhance';
  private affixSel = -1;
  private useProtect = false;
  private busy = false;
  private openFlag = false;
  private lastResult = '';
  private npcName = '';

  constructor(private getWorld: () => WorldScene, private onClose: () => void) {
    this.root = makeOverlay('townpanel');
    this.root.addEventListener('click', (e) => this.onClick(e));
  }

  get isOpen(): boolean {
    return this.openFlag;
  }

  private get w() {
    return this.getWorld();
  }

  private get c() {
    return Game.char;
  }

  open(kind: PanelKind, npcName = ''): void {
    this.kind = kind;
    this.npcName = npcName;
    this.sel = null;
    this.work = null;
    this.affixSel = -1;
    this.lastResult = '';
    this.openFlag = true;
    this.w.paused = true;
    this.root.style.display = 'flex';
    sfx.menuOpen();
    if (kind === 'weapon' || kind === 'armor') Game.shopStock(this.w.area.act);
    this.render();
  }

  close(): void {
    if (this.busy) return;
    this.openFlag = false;
    this.w.paused = false;
    this.root.style.display = 'none';
    sfx.menuClose();
    void Game.persist();
    this.onClose();
  }

  render(): void {
    if (!this.openFlag) return;
    this.w.refreshStats();
    let body = '';
    switch (this.kind) {
      case 'general':
        body = this.twoCols(this.renderGeneral(), this.invCol('눌러서 팔기'));
        break;
      case 'weapon':
      case 'armor':
        body = this.twoCols(this.renderShop(), this.invCol('눌러서 팔기'));
        break;
      case 'stash':
        body = this.twoCols(this.renderStash(), this.invCol('눌러서 창고에 넣기'));
        break;
      case 'smith':
        body = this.twoCols(this.renderSmithPick(), `<div class="col smith">${this.renderForge()}</div>`);
        break;
      case 'waypoint':
        body = this.renderWaypoint();
        break;
      case 'rift':
        body = this.renderRift();
        break;
    }
    const c = this.c;
    this.root.innerHTML = `
      <div class="top"><span class="title">${TITLES[this.kind]}${this.npcName ? ` · <span class="dim">${esc(this.npcName)}</span>` : ''}</span>
        <span class="gold"><img src="${miscIconUrl('gold')}"> ${c.gold} &nbsp; <img src="${miscIconUrl('stone')}"> ${c.stones} &nbsp; <img src="${miscIconUrl('protect')}"> ${c.protectScrolls}</span>
        <button class="close" data-a="close">닫기 ✕</button></div>
      <div class="body">${body}${this.renderPopup()}</div>`;
  }

  private twoCols(left: string, right: string): string {
    return `<div class="shop">${left}${right}</div>`;
  }

  private invCol(title: string): string {
    const c = this.c;
    const used = c.inventory.filter(Boolean).length;
    const selling = this.kind === 'general' || this.kind === 'weapon' || this.kind === 'armor';
    const tools = selling ? bagTools(this.bulk, '판매') : '<span class="bagtools"><button class="mini" data-a="sortInv">정렬</button></span>';
    const bar = selling ? bulkBar(c, this.bulk, '판매', (idx) => ` (${idx.reduce((s, i) => s + sellPrice(c.inventory[i]!), 0)} 골드)`) : '';
    return `<div class="col"><div class="h">가방 ${used}/${c.inventory.length} <span class="dim small">${title}</span>${tools}</div>${bar}
      <div class="invgrid g5">${c.inventory.map((it, i) => itemCell(it, 'inv', String(i), this.sel?.where === 'inv' && this.sel.index === i, '', it ? upgradeMark(c, it) : null)).join('')}</div>
      ${this.lastResult}</div>`;
  }

  private stock(): Item[] {
    const s = Game.shopStock(this.w.area.act);
    return this.kind === 'weapon' ? s.weapon : s.armor;
  }

  private itemAt(sel: Sel): Item | null {
    const c = this.c;
    if (!sel) return null;
    if (sel.where === 'inv') return c.inventory[sel.index];
    if (sel.where === 'eq') return c.equipment[sel.key];
    if (sel.where === 'stash') return Game.save.stash[sel.index];
    return this.stock()[sel.index] ?? null;
  }

  // ───────── 팝업 ─────────

  private renderPopup(): string {
    const item = this.itemAt(this.sel);
    if (!item || this.kind === 'smith') return '';
    const c = this.c;
    const s = this.w.stats;
    const where = this.sel!.where;
    if (where === 'shop') {
      const price = buyPrice(item);
      const cur = c.equipment[slotKeyFor(c, item)];
      const body = cur
        ? `${compareSummaryHtml(c, item)}${sideBySide(tooltip(cur, c, s, '지금 착용 중'), tooltip(item, c, s, '상점 물건'))}<details class="small"><summary class="dim">능력치 전체 비교</summary>${compareHtml(c, item)}</details>`
        : `${compareSummaryHtml(c, item)}${tooltip(item, c, s)}`;
      return popup(body, `<button class="main" data-a="buy" ${c.gold < price ? 'disabled' : ''}>구매 (${price} 골드)</button>`, !!cur);
    }
    if (where === 'stash') return popup(tooltip(item, c, s), '<button class="main" data-a="takeStash">가방으로</button>');
    if (this.kind === 'stash') return popup(tooltip(item, c, s), '<button class="main" data-a="putStash">창고에 넣기</button>');
    return popup(tooltip(item, c, s), `<button class="main" data-a="sell">팔기 (${sellPrice(item)} 골드)</button><button data-a="lock">${item.locked ? '잠금 풀기' : '🔒 잠금'}</button>`);
  }

  // ───────── 잡화점 ─────────

  private renderGeneral(): string {
    const c = this.c;
    const goods = GENERAL_GOODS.map((g) => {
      const have = c.belt[g.id];
      return `<div class="goods"><img src="${miscIconUrl(g.icon)}"><div><b>${g.name}</b><div class="dim small">${g.price} 골드 · 보유 ${have}/${INVENTORY.beltMax}</div></div>
        <button data-a="buyGood" data-v="${g.id}:1">1개</button><button data-a="buyGood" data-v="${g.id}:5">5개</button></div>`;
    }).join('');
    const statPrice = c.freeRespec ? 0 : respecPrice(c.level);
    const skillPrice = c.freeSkillRespec === false ? respecPrice(c.level) : 0;
    const gp = gamblePrice(c.level);
    const box = (Object.keys(GAMBLE.kinds) as GambleKind[])
      .map((k) => `<button data-a="gamble" data-v="${k}" ${c.gold < gp ? 'disabled' : ''}>${GAMBLE.kinds[k].name}</button>`)
      .join('');
    const confirmTxt = (k: string, label: string) => (this.respecConfirm === k ? '정말? (한 번 더)' : label);
    return `<div class="col" style="width:min(420px,46vw)">
      <div class="h">물건 사기</div>${goods}
      <div class="goods"><img src="${miscIconUrl('stone')}"><div><b>강화석</b><div class="dim small">${stonePrice(c.level).toLocaleString()} 골드 · 보유 ${c.stones}</div></div>
        <button data-a="buyStone" data-v="1" ${c.gold < stonePrice(c.level) ? 'disabled' : ''}>1개</button><button data-a="buyStone" data-v="5" ${c.gold < stonePrice(c.level) * 5 ? 'disabled' : ''}>5개</button></div>
      <div class="h">초기화 <span class="dim small">레벨이 오를수록 비싸져요</span></div>
      <div class="goods"><img src="${miscIconUrl('respec')}"><div><b>망각의 물약</b><div class="dim small">스탯 초기화 · ${statPrice ? `${statPrice.toLocaleString()} 골드` : '1회 무료'}</div></div>
        <button data-a="respec" ${c.gold < statPrice ? 'disabled' : ''}>${confirmTxt('stat', '마시기')}</button></div>
      <div class="goods"><img src="${miscIconUrl('respec')}" style="filter:hue-rotate(160deg)"><div><b>망각의 두루마리</b><div class="dim small">스킬 초기화 · ${skillPrice ? `${skillPrice.toLocaleString()} 골드` : '1회 무료'}</div></div>
        <button data-a="respecSkill" ${c.gold < skillPrice ? 'disabled' : ''}>${confirmTxt('skill', '읽기')}</button></div>
      <div class="h">운명의 상자 <span class="dim small">${gp.toLocaleString()} 골드 · 무엇이 나올지 몰라요</span></div>
      <div class="btns">${box}</div>
      <div class="dim small">종류만 고르면 내 레벨의 장비가 무작위로 나와요. 대부분 노말·레어지만, 가끔 유니크·세트!</div>
    </div>`;
  }

  // ───────── 무기점·방어구점 ─────────

  private renderShop(): string {
    const grid = this.stock().map((it, i) => itemCell(it, 'shop', String(i), this.sel?.where === 'shop' && this.sel.index === i, '', upgradeMark(this.c, it))).join('');
    const min = Math.ceil(Game.shopRefreshIn() / 60);
    return `<div class="col"><div class="h">판매 목록 <span class="dim small">${min}분 뒤 새 물건</span></div><div class="shopgrid">${grid}</div></div>`;
  }

  // ───────── 창고 ─────────

  private renderStash(): string {
    const stash = Game.save.stash;
    const tabs = Math.ceil(stash.length / STASH_TAB_SIZE);
    const from = this.stashTab * STASH_TAB_SIZE;
    const tabBtns = Array.from({ length: tabs }, (_, t) => {
      const n = stash.slice(t * STASH_TAB_SIZE, (t + 1) * STASH_TAB_SIZE).filter(Boolean).length;
      return `<button class="${t === this.stashTab ? 'main' : ''}" data-a="stashTab" data-v="${t}">${t + 1} <span class="dim small">${n}</span></button>`;
    }).join('');
    const grid = stash
      .slice(from, from + STASH_TAB_SIZE)
      .map((it, k) => itemCell(it, 'stash', String(from + k), this.sel?.where === 'stash' && this.sel.index === from + k))
      .join('');
    return `<div class="col"><div class="h">창고 ${stash.filter(Boolean).length}/${stash.length} <span class="dim small">눌러서 꺼내기</span><span class="bagtools"><button class="mini" data-a="sortStash">전체 정렬</button></span></div>${this.stashGoldHtml()}<div class="stabs">${tabBtns}</div><div class="stashgrid">${grid}</div></div>`;
  }

  /** 창고 골드: 모든 캐릭터가 같이 쓴다 */
  private stashGoldHtml(): string {
    const c = this.c;
    const sg = Game.save.stashGold;
    const steps = STASH_GOLD_STEPS.map((n) => `<button class="mini" data-a="goldIn" data-v="${n}" ${c.gold < n ? 'disabled' : ''}>${n}</button>`).join('');
    const outs = STASH_GOLD_STEPS.map((n) => `<button class="mini" data-a="goldOut" data-v="${n}" ${sg < n ? 'disabled' : ''}>${n}</button>`).join('');
    return `<div class="small" style="margin:2px 0"><img class="inl" src="${miscIconUrl('gold')}"> 창고 골드 <b>${sg}</b> <span class="dim">(모든 캐릭터 공유)</span></div>
      <div class="small" style="display:flex;flex-wrap:wrap;align-items:center"><span class="dim">넣기</span>${steps}<button class="mini" data-a="goldIn" data-v="all" ${c.gold <= 0 ? 'disabled' : ''}>전부</button>
      <span class="dim" style="margin-left:8px">꺼내기</span>${outs}<button class="mini" data-a="goldOut" data-v="all" ${sg <= 0 ? 'disabled' : ''}>전부</button></div>`;
  }

  // ───────── 대장간 ─────────

  private renderSmithPick(): string {
    const c = this.c;
    const eq = EQUIP_SLOT_KEYS.map((k) => itemCell(c.equipment[k], 'eq', k, this.work?.where === 'eq' && this.work.key === k)).join('');
    const inv = c.inventory.map((it, i) => itemCell(it, 'inv', String(i), this.work?.where === 'inv' && this.work.index === i)).join('');
    return `<div class="col"><div class="h">착용 중</div><div class="eqrow">${eq}</div><div class="h">가방</div><div class="invgrid g5">${inv}</div></div>`;
  }

  private renderForge(): string {
    const tabs = `<div class="btns"><button class="${this.smithMode === 'enhance' ? 'main' : ''}" data-a="smithMode" data-v="enhance">강화</button><button class="${this.smithMode === 'refine' ? 'main' : ''}" data-a="smithMode" data-v="refine">재련</button></div>`;
    const item = this.itemAt(this.work);
    const body = !item
      ? `<div class="hint">왼쪽에서 아이템을 고르세요.<br><br>${this.smithMode === 'enhance' ? '<b>강화</b>: 강화석과 골드로 무기 피해·방어구 방어력을 올려요. 최대 +9. +4부터 실패하면 단계가 내려가고, +7부터는 부서질 수 있어요.' : '<b>재련</b>: 추가 옵션 하나를 골라 단계(Ⅰ~Ⅴ)를 올려요. 아이템마다 재련 횟수가 정해져 있고, 실패해도 횟수가 줄어요.'}</div>`
      : this.smithMode === 'enhance'
        ? this.enhanceView(item)
        : this.refineView(item);
    return `${tabs}${body}${this.lastResult}`;
  }

  private enhanceView(item: Item): string {
    const c = this.c;
    const g = GRADES[item.grade];
    const head = `<div class="forge" id="forge"><img class="bigicon ${enhanceClass(item)}" src="${itemIconUrl(item)}"><div class="bigenh">+${item.enhance}</div></div>
      <div class="tt-name" style="color:${g.color};text-align:center">${esc(item.name)}</div>`;
    if (item.enhance >= ENHANCE_MAX) return `${head}<div class="hint">최대 강화(+9)에 도달했어요.</div>`;
    const step = ENHANCE_TABLE[item.enhance];
    const cost = enhanceCost(item)!;
    const risk = canDestroy(item);
    const failText = step.destroyOnFail > 0 ? `-1단계, ${Math.round(step.destroyOnFail * 100)}% 확률로 파괴` : step.dropOnFail ? '-1단계' : '변화 없음';
    const enough = c.stones >= cost.stones && c.gold >= cost.gold;
    return `${head}
      <div class="kv"><span>+${item.enhance + 1} 성공 확률</span><span class="up">${Math.round(step.success * 100)}%</span></div>
      <div class="kv"><span>실패하면</span><span class="${step.destroyOnFail ? 'bad' : ''}">${failText}</span></div>
      <div class="kv"><span>비용</span><span>${cost.stones ? `<img class="inl" src="${miscIconUrl('stone')}">${cost.stones} · ` : ''}${cost.gold} 골드</span></div>
      ${risk ? `<label class="chk"><input type="checkbox" data-a="protect" ${this.useProtect ? 'checked' : ''} ${c.protectScrolls ? '' : 'disabled'}> 보호 주문서 사용 (파괴만 막음 · 보유 ${c.protectScrolls})</label>` : ''}
      <div class="btns" style="justify-content:center"><button class="main big" data-a="enhance" ${enough ? '' : 'disabled'}>강화하기</button></div>
      ${enough ? '' : '<div class="bad small" style="text-align:center">재료가 부족해요</div>'}`;
  }

  private refineView(item: Item): string {
    const c = this.c;
    const g = GRADES[item.grade];
    const head = `<div class="forge" id="forge"><img class="bigicon ${enhanceClass(item)}" src="${itemIconUrl(item)}"></div>
      <div class="tt-name" style="color:${g.color};text-align:center">${esc(item.name)}</div>
      <div class="kv"><span>재련 남은 횟수</span><span class="${item.refineLeft ? 'up' : 'bad'}">${item.refineLeft}/${item.refineMax}</span></div>`;
    if (!item.affixes.length) return `${head}<div class="hint">추가 옵션이 없는 아이템이에요.</div>`;
    const list = item.affixes
      .map((a, i) => `<button class="affix ${this.affixSel === i ? 'main' : ''}" data-a="affix" data-v="${i}" ${canRefineAffix(item, i) ? '' : 'disabled'}>${esc(affixText(a))} <span class="tier">${AFFIX_TIERS.names[a.tier]}</span></button>`)
      .join('');
    const cost = refineCost(item, this.affixSel);
    const enough = !!cost && c.stones >= cost.stones && c.gold >= cost.gold;
    const sel = this.affixSel >= 0 ? item.affixes[this.affixSel] : null;
    const chanceTxt = sel
      ? `${AFFIX_TIERS.names[sel.tier]} → ${AFFIX_TIERS.names[sel.tier + 1] ?? ''} 성공 확률 <b>${Math.round(refineChance(sel.tier) * 100)}%</b> · 성공·실패 관계없이 횟수 1 소모`
      : `성공 확률 ${Math.round(refineChance(1) * 100)}% (+1단계) · 성공·실패 관계없이 횟수 1 소모`;
    return `${head}
      <div class="h2">강화할 옵션 고르기</div><div class="affixlist">${list}</div>
      <div class="dim small">${chanceTxt}</div>
      ${cost ? `<div class="kv"><span>비용</span><span>${cost.stones ? `<img class="inl" src="${miscIconUrl('stone')}">${cost.stones} · ` : ''}${cost.gold} 골드</span></div>` : ''}
      <div class="btns" style="justify-content:center"><button class="main big" data-a="refine" ${enough && this.affixSel >= 0 ? '' : 'disabled'}>재련하기</button></div>`;
  }

  // ───────── 웨이포인트·균열 ─────────

  private renderWaypoint(): string {
    const c = this.c;
    const acts: string[] = [];
    for (let act = 1; act <= ACT_COUNT; act++) {
      const list = WAYPOINTS.filter((w) => w.act === act);
      if (!list.some((w) => c.waypoints.includes(wpKey(c, w.id)))) continue;
      const rows = list
        .map((wp) => {
          const on = c.waypoints.includes(wpKey(c, wp.id));
          const here = wp.area === this.w.areaId;
          return `<button class="wp" data-a="travel" data-v="${wp.id}" ${on && !here ? '' : 'disabled'}>${wp.name}${here ? ' (현재 위치)' : on ? '' : ' (아직 못 가봄)'}</button>`;
        })
        .join('');
      acts.push(`<div class="h2">제${act}장</div>${rows}`);
    }
    return `<div class="wplist"><div class="h">이동할 곳 · ${DIFFICULTY[c.difficulty].name}</div>${acts.join('')}<div class="dim small">한 번 가본 웨이포인트로 바로 이동할 수 있어요.</div></div>`;
  }

  private renderRift(): string {
    const c = this.c;
    const rows = ESSENCE_IDS.map((id) => {
      const n = c.essences[id] ?? 0;
      return `<div class="goods"><img src="${miscIconUrl('essence')}" style="${n ? '' : 'filter:grayscale(1) brightness(0.4)'}"><div><b>${ESSENCE_NAMES[id]}</b><div class="${n ? 'up' : 'dim'} small">${n ? '있음' : '없음'}</div></div></div>`;
    }).join('');
    const ready = ESSENCE_IDS.every((id) => (c.essences[id] ?? 0) > 0);
    return `<div class="wplist">
      <div class="h">보스의 정수 5종을 바치면 균열이 열린다</div>
      <div class="dim">균열: 몹이 아주 많고 다시 생기지 않는다. 아이템·강화석 2배, 보호 주문서가 떨어진다. 몹 레벨 ${DIFFICULTY[c.difficulty].riftLevel}. 가장 깊은 곳에는 <b class="bad">균열의 군주</b>가 기다린다 (싸울지는 선택).</div>
      ${rows}
      <div class="btns"><button class="main big" data-a="openRift" ${ready ? '' : 'disabled'}>정수를 바치고 균열 열기</button></div>
      ${ready ? '' : '<div class="bad small">각 액트 보스를 처치해 정수를 모으세요 (종류별 1개까지)</div>'}
    </div>`;
  }

  // ───────── 강화·재련 연출 ─────────

  private async animateForge(hits: number): Promise<void> {
    const forge = this.root.querySelector('#forge');
    for (let i = 0; i < hits; i++) {
      forge?.classList.remove('hit');
      void (forge as HTMLElement | null)?.offsetWidth;
      forge?.classList.add('hit');
      sfx.hammer();
      await wait(ENHANCE_FX.hammerInterval * 1000);
    }
    forge?.classList.remove('hit');
    forge?.classList.add('tense');
    await wait(ENHANCE_FX.silence * 1000); // 긴장되는 잠깐의 정적
    forge?.classList.remove('tense');
  }

  private setButtonsDisabled(): void {
    this.root.querySelectorAll('button').forEach((b) => ((b as HTMLButtonElement).disabled = true));
  }

  private async doEnhance(): Promise<void> {
    const item = this.itemAt(this.work);
    if (!item || this.busy) return;
    const c = this.c;
    const cost = enhanceCost(item);
    if (!cost || c.stones < cost.stones || c.gold < cost.gold) return;
    const protect = this.useProtect && canDestroy(item) && c.protectScrolls > 0;
    // 화면은 그대로 둔 채(결과가 미리 보이지 않게) 결과를 계산하고 즉시 저장한다
    // [ONLINE] 이 판정과 저장은 서버에서
    this.busy = true;
    this.setButtonsDisabled();
    c.stones -= cost.stones;
    c.gold -= cost.gold;
    const before = item.enhance;
    // 실패해도 단계가 안 내려가는 구간은 연출 없이 바로 (유저 결정: 쪼는 맛은 하락 구간부터)
    const quick = !ENHANCE_TABLE[before].dropOnFail && ENHANCE_TABLE[before].destroyOnFail === 0;
    const outcome: EnhanceOutcome = tryEnhance(item, mathRng, protect);
    if (protect && outcome === 'protected') c.protectScrolls--;
    if (outcome === 'destroy') this.removeAt(this.work);
    await Game.persist();

    if (!quick) await this.animateForge(ENHANCE_FX.hammerHits);
    else sfx.hammer();
    const forge = this.root.querySelector('#forge');
    let msg = '';
    switch (outcome) {
      case 'success':
        sfx.enhanceSuccess();
        forge?.classList.add('success');
        msg = `<div class="result up">강화 성공! +${before} → +${item.enhance}</div>`;
        break;
      case 'fail':
        sfx.enhanceFail();
        forge?.classList.add('fail');
        msg = '<div class="result bad">강화 실패 (변화 없음)</div>';
        break;
      case 'drop':
        sfx.enhanceDrop();
        forge?.classList.add('fail');
        msg = `<div class="result bad">강화 실패… +${before} → +${item.enhance}</div>`;
        break;
      case 'protected':
        sfx.enhanceProtected();
        forge?.classList.add('fail');
        msg = `<div class="result bad">부서질 뻔했지만 보호 주문서가 막았다. +${before} → +${item.enhance}</div>`;
        break;
      case 'destroy':
        sfx.enhanceDestroy();
        forge?.classList.add('destroy');
        msg = `<div class="result bad">${esc(item.name)}이(가) 산산조각 났다…</div>`;
        this.work = null;
        break;
    }
    await wait(quick ? 250 : 900);
    this.busy = false;
    this.lastResult = msg;
    this.render();
  }

  private async doRefine(): Promise<void> {
    const item = this.itemAt(this.work);
    if (!item || this.busy || this.affixSel < 0) return;
    const c = this.c;
    const cost = refineCost(item, this.affixSel);
    if (!cost || c.stones < cost.stones || c.gold < cost.gold || !canRefineAffix(item, this.affixSel)) return;
    this.busy = true;
    this.setButtonsDisabled();
    c.stones -= cost.stones;
    c.gold -= cost.gold;
    const before = item.affixes[this.affixSel].tier;
    const outcome: RefineOutcome = tryRefine(item, this.affixSel, mathRng); // [ONLINE] 서버 판정
    await Game.persist();
    await this.animateForge(2);
    const forge = this.root.querySelector('#forge');
    const a = item.affixes[this.affixSel];
    let msg = '';
    if (outcome === 'fail') {
      sfx.enhanceFail();
      forge?.classList.add('fail');
      msg = '<div class="result bad">재련 실패 (횟수 1 소모)</div>';
    } else {
      sfx.enhanceSuccess();
      forge?.classList.add('success');
      msg = `<div class="result up">재련 성공! ${esc(affixText(a))} ${AFFIX_TIERS.names[before]} → ${AFFIX_TIERS.names[a.tier]}</div>`;
    }
    await wait(800);
    this.busy = false;
    this.lastResult = msg;
    if (!canRefineAffix(item, this.affixSel)) this.affixSel = -1;
    this.render();
  }

  private removeAt(s: Sel): void {
    const c = this.c;
    if (!s) return;
    if (s.where === 'inv') c.inventory[s.index] = null;
    else if (s.where === 'eq') c.equipment[s.key] = null;
  }

  // ───────── 버튼 처리 ─────────

  private onClick(e: Event): void {
    const el = (e.target as HTMLElement).closest('[data-a]') as HTMLElement | null;
    if (!el || this.busy) return;
    e.stopPropagation();
    const a = el.dataset.a!;
    const v = el.dataset.v ?? '';
    const c = this.c;
    if (a === 'noop') return;
    sfx.click();
    if (a !== 'protect') this.lastResult = '';
    if (a !== 'bulkDo') this.bulk.confirm = false;
    if (a !== 'respec' && a !== 'respecSkill') this.respecConfirm = null;
    switch (a) {
      case 'stashTab':
        this.stashTab = Number(v);
        this.sel = null;
        break;
      case 'goldIn': {
        // [ONLINE] 서버에서 처리 (골드 복사 방지)
        const n = v === 'all' ? c.gold : Math.min(c.gold, Number(v));
        if (n <= 0) break;
        c.gold -= n;
        Game.save.stashGold += n;
        sfx.gold();
        void Game.persist();
        break;
      }
      case 'goldOut': {
        // [ONLINE] 서버에서 처리
        const n = v === 'all' ? Game.save.stashGold : Math.min(Game.save.stashGold, Number(v));
        if (n <= 0) break;
        Game.save.stashGold -= n;
        c.gold += n;
        sfx.gold();
        void Game.persist();
        break;
      }
      case 'sortStash':
        sortItems(Game.save.stash);
        this.sel = null;
        sfx.pickup();
        void Game.persist();
        break;
      case 'sortInv':
        sortInventory(c);
        this.sel = null;
        sfx.pickup();
        break;
      case 'bulkToggle':
        this.bulk.open = !this.bulk.open;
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
        const items = takeItems(c, idx);
        const gold = items.reduce((s, it) => s + sellPrice(it), 0);
        c.gold += gold;
        this.sel = null;
        sfx.gold();
        this.lastResult = `<div class="result up">${items.length}개 판매 · +${gold} 골드</div>`;
        void Game.persist();
        break;
      }
      case 'lock': {
        const it = this.sel?.where === 'inv' ? c.inventory[this.sel.index] : null;
        if (it) it.locked = !it.locked;
        break;
      }
      case 'close':
        this.close();
        return;
      case 'closePopup':
        this.sel = null;
        break;
      case 'inv':
      case 'eq': {
        const s: Sel = a === 'inv' ? { where: 'inv', index: Number(v) } : { where: 'eq', key: v as EquipSlotKey };
        if (!this.itemAt(s)) break;
        if (this.kind === 'smith') {
          this.work = s;
          this.affixSel = -1;
        } else this.sel = s;
        break;
      }
      case 'shop':
        this.sel = { where: 'shop', index: Number(v) };
        break;
      case 'stash':
        if (Game.save.stash[Number(v)]) this.sel = { where: 'stash', index: Number(v) };
        break;
      case 'buyGood': {
        const [id, n] = v.split(':');
        const good = GENERAL_GOODS.find((g) => g.id === id)!;
        let bought = 0;
        for (let i = 0; i < Number(n); i++) {
          if (c.gold < good.price || c.belt[good.id] >= INVENTORY.beltMax) break;
          c.gold -= good.price;
          c.belt[good.id]++;
          bought++;
        }
        if (bought) sfx.gold();
        else sfx.denied();
        break;
      }
      case 'respec': {
        const price = c.freeRespec ? 0 : respecPrice(c.level);
        if (c.gold < price) {
          sfx.denied();
          break;
        }
        if (this.respecConfirm !== 'stat') {
          this.respecConfirm = 'stat';
          break;
        }
        this.respecConfirm = null;
        c.gold -= price;
        c.freeRespec = false;
        respecStats(c);
        sfx.levelUp();
        this.lastResult = `<div class="result up">스탯이 초기화되었다${price ? ` (-${price.toLocaleString()} 골드)` : ''}. 메뉴 → 능력치에서 다시 분배하세요.</div>`;
        void Game.persist();
        break;
      }
      case 'respecSkill': {
        const price = c.freeSkillRespec === false ? respecPrice(c.level) : 0;
        if (c.gold < price) {
          sfx.denied();
          break;
        }
        if (this.respecConfirm !== 'skill') {
          this.respecConfirm = 'skill';
          break;
        }
        this.respecConfirm = null;
        c.gold -= price;
        c.freeSkillRespec = false;
        const n = respecSkills(c);
        this.w.clearSkillEffects();
        sfx.levelUp();
        this.lastResult = `<div class="result up">스킬 포인트 ${n}개를 돌려받았다${price ? ` (-${price.toLocaleString()} 골드)` : ''}. 메뉴 → 스킬에서 다시 배우세요.</div>`;
        void Game.persist();
        break;
      }
      case 'buyStone': {
        const n = Number(v) || 1;
        const price = stonePrice(c.level) * n;
        if (c.gold < price) {
          sfx.denied();
          break;
        }
        c.gold -= price;
        c.stones += n;
        sfx.stone();
        void Game.persist();
        break;
      }
      case 'gamble': {
        const price = gamblePrice(c.level);
        if (c.gold < price || !c.inventory.includes(null)) {
          sfx.denied();
          this.lastResult = c.gold < price ? '' : '<div class="result bad">가방에 빈칸이 없어요</div>';
          break;
        }
        c.gold -= price;
        const item = gamble(v as GambleKind, c.level, mathRng, c.className);
        addToInventory(c, item);
        if (item.grade === 'unique' || item.grade === 'set') sfx.rareDrop(true);
        else sfx.gold();
        this.lastResult = `<div class="result ${item.grade === 'normal' ? '' : 'up'}">운명의 상자: <b style="color:${GRADES[item.grade].color}">${esc(item.name)}</b></div>`;
        void Game.persist();
        break;
      }
      case 'sell': {
        if (this.sel?.where !== 'inv') break;
        const item = c.inventory[this.sel.index];
        if (!item) break;
        c.gold += sellPrice(item);
        c.inventory[this.sel.index] = null;
        this.sel = null;
        sfx.gold();
        break;
      }
      case 'buy': {
        if (this.sel?.where !== 'shop') break;
        const list = this.stock();
        const item = list[this.sel.index];
        if (!item) break;
        const price = buyPrice(item);
        if (c.gold < price || !addToInventory(c, item)) {
          sfx.denied();
          break;
        }
        c.gold -= price;
        list.splice(this.sel.index, 1);
        this.sel = null;
        sfx.gold();
        break;
      }
      case 'takeStash': {
        if (this.sel?.where !== 'stash') break;
        const item = Game.save.stash[this.sel.index];
        if (item && addToInventory(c, item)) {
          Game.save.stash[this.sel.index] = null;
          this.sel = null;
          sfx.pickup();
        } else sfx.denied();
        break;
      }
      case 'putStash': {
        if (this.sel?.where !== 'inv') break;
        const item = c.inventory[this.sel.index];
        // 보고 있는 탭에 먼저, 꽉 찼으면 다른 탭에
        const st = Game.save.stash;
        let slot = st.findIndex((x, i) => !x && i >= this.stashTab * STASH_TAB_SIZE && i < (this.stashTab + 1) * STASH_TAB_SIZE);
        if (slot < 0) slot = st.indexOf(null);
        if (item && slot >= 0) {
          Game.save.stash[slot] = item;
          c.inventory[this.sel.index] = null;
          this.sel = null;
          sfx.pickup();
        } else sfx.denied();
        break;
      }
      case 'smithMode':
        this.smithMode = v as 'enhance' | 'refine';
        this.affixSel = -1;
        break;
      case 'protect':
        this.useProtect = (el as HTMLInputElement).checked;
        return;
      case 'affix':
        this.affixSel = Number(v);
        break;
      case 'enhance':
        void this.doEnhance();
        return;
      case 'refine':
        void this.doRefine();
        return;
      case 'openRift':
        this.openFlag = false;
        this.root.style.display = 'none';
        this.onClose();
        this.w.paused = false;
        if (!this.w.openRift()) sfx.denied();
        return;
      case 'travel':
        this.openFlag = false;
        this.root.style.display = 'none';
        this.onClose();
        this.w.paused = false;
        this.w.travelTo(v);
        return;
    }
    void Game.persist();
    this.render();
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
