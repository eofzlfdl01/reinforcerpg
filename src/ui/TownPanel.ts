// 마을 시설 화면: 잡화점, 무기점, 방어구점, 창고, 대장간(강화·재련), 웨이포인트.

import { sfx } from '../audio/sfx';
import { AFFIX_TIERS } from '../data/affixes';
import { ACT_COUNT, ESSENCE_IDS, ESSENCE_NAMES, WAYPOINTS } from '../data/areas';
import { DIFFICULTY } from '../data/difficulty';
import { PRICES } from '../data/economy';
import { ENHANCE_FX, ENHANCE_MAX, ENHANCE_TABLE } from '../data/enhance';
import { EQUIP_SLOT_KEYS, GRADES, type EquipSlotKey } from '../data/items';
import { INVENTORY } from '../data/player';
import { REFINE } from '../data/refine';
import { addToInventory, respecStats, wpKey } from '../core/character';
import { buyPrice, sellPrice } from '../core/economy';
import { canDestroy, canRefineAffix, enhanceCost, refineCost, tryEnhance, tryRefine, type EnhanceOutcome, type RefineOutcome } from '../core/enhance';
import { affixText, type Item } from '../core/items';
import { mathRng } from '../core/rng';
import { Game } from '../game/state';
import { itemIconUrl, miscIconUrl, type MiscIcon } from '../render/icons';
import type { WorldScene } from '../scenes/WorldScene';
import { compareHtml, enhanceClass, esc, itemCell, makeOverlay, tooltip } from './common';

export type PanelKind = 'general' | 'weapon' | 'armor' | 'stash' | 'smith' | 'waypoint' | 'rift';

type Sel =
  | { where: 'inv'; index: number }
  | { where: 'eq'; key: EquipSlotKey }
  | { where: 'shop'; index: number }
  | { where: 'stash'; index: number }
  | null;

const TITLES: Record<PanelKind, string> = {
  general: '잡화상 오른',
  weapon: '무기상 브란',
  armor: '방어구상 헤일',
  stash: '창고 (모든 캐릭터 공유)',
  smith: '대장장이 고르',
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
  private smithMode: 'enhance' | 'refine' = 'enhance';
  private affixSel = -1;
  private useProtect = false;
  private busy = false;
  private openFlag = false;
  private lastResult = '';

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

  open(kind: PanelKind): void {
    this.kind = kind;
    this.sel = null;
    this.affixSel = -1;
    this.lastResult = '';
    this.openFlag = true;
    this.w.paused = true;
    this.root.style.display = 'flex';
    if (kind === 'weapon' || kind === 'armor') Game.shopStock(this.w.area.act);
    this.render();
  }

  close(): void {
    if (this.busy) return;
    this.openFlag = false;
    this.w.paused = false;
    this.root.style.display = 'none';
    void Game.persist();
    this.onClose();
  }

  render(): void {
    if (!this.openFlag) return;
    this.w.refreshStats();
    let body = '';
    switch (this.kind) {
      case 'general':
        body = this.renderGeneral();
        break;
      case 'weapon':
      case 'armor':
        body = this.renderShop();
        break;
      case 'stash':
        body = this.renderStash();
        break;
      case 'smith':
        body = this.renderSmith();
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
      <div class="top"><span class="title">${TITLES[this.kind]}</span>
        <span class="gold"><img src="${miscIconUrl('gold')}"> ${c.gold} &nbsp; <img src="${miscIconUrl('stone')}"> ${c.stones} &nbsp; <img src="${miscIconUrl('protect')}"> ${c.protectScrolls}</span>
        <button class="close" data-a="close">닫기 ✕</button></div>
      <div class="body">${body}</div>`;
  }

  private invGrid(): string {
    const c = this.c;
    return `<div class="invgrid">${c.inventory.map((it, i) => itemCell(it, 'inv', String(i), this.sel?.where === 'inv' && this.sel.index === i)).join('')}</div>`;
  }

  private selectedItem(): Item | null {
    const s = this.sel;
    const c = this.c;
    if (!s) return null;
    if (s.where === 'inv') return c.inventory[s.index];
    if (s.where === 'eq') return c.equipment[s.key];
    if (s.where === 'stash') return Game.save.stash[s.index];
    const stock = Game.shopStock(this.w.area.act);
    return (this.kind === 'weapon' ? stock.weapon : stock.armor)[s.index] ?? null;
  }

  // ───────── 잡화점 ─────────

  private renderGeneral(): string {
    const c = this.c;
    const goods = GENERAL_GOODS.map((g) => {
      const have = g.id === 'town' ? c.belt.town : c.belt[g.id];
      return `<div class="goods"><img src="${miscIconUrl(g.icon)}"><div><b>${g.name}</b><div class="dim small">${g.price} 골드 · 보유 ${have}/${INVENTORY.beltMax}</div></div>
        <button data-a="buyGood" data-v="${g.id}:1">1개</button><button data-a="buyGood" data-v="${g.id}:5">5개</button></div>`;
    }).join('');
    const respecPrice = c.freeRespec ? 0 : PRICES.respec;
    return `<div class="shop">
      <div class="col">
        <div class="h">물건 사기</div>${goods}
        <div class="goods"><img src="${miscIconUrl('respec')}"><div><b>망각의 물약</b><div class="dim small">스탯 초기화 · ${respecPrice ? `${respecPrice} 골드` : '1회 무료'}</div></div>
          <button data-a="respec">마시기</button></div>
      </div>
      <div class="col"><div class="h">가방 (눌러서 팔기)</div>${this.invGrid()}</div>
      <div class="col detail">${this.sellDetail()}${this.lastResult}</div>
    </div>`;
  }

  private sellDetail(): string {
    const item = this.sel?.where === 'inv' ? this.selectedItem() : null;
    if (!item) return '<div class="hint">가방의 아이템을 누르면 팔 수 있어요.</div>';
    return `${tooltip(item, this.c, this.w.stats)}<div class="btns"><button class="main" data-a="sell">팔기 (${sellPrice(item)} 골드)</button></div>`;
  }

  // ───────── 무기점·방어구점 ─────────

  private renderShop(): string {
    const stock = Game.shopStock(this.w.area.act);
    const list = this.kind === 'weapon' ? stock.weapon : stock.armor;
    const grid = list.map((it, i) => itemCell(it, 'shop', String(i), this.sel?.where === 'shop' && this.sel.index === i)).join('');
    const min = Math.ceil(Game.shopRefreshIn() / 60);
    let detail = '<div class="hint">상품이나 가방의 아이템을 누르세요. 가방 아이템은 팔 수 있어요.</div>';
    const item = this.selectedItem();
    if (item && this.sel?.where === 'shop') {
      const price = buyPrice(item);
      detail = `${tooltip(item, this.c, this.w.stats)}
        <div class="btns"><button class="main" data-a="buy" ${this.c.gold < price ? 'disabled' : ''}>구매 (${price} 골드)</button></div>
        <div class="h2">착용하면</div>${compareHtml(this.c, item)}`;
    } else if (item && this.sel?.where === 'inv') detail = this.sellDetail();
    return `<div class="shop">
      <div class="col"><div class="h">판매 목록 <span class="dim small">(${min}분 뒤 새 물건)</span></div><div class="shopgrid">${grid}</div></div>
      <div class="col"><div class="h">가방</div>${this.invGrid()}</div>
      <div class="col detail">${detail}${this.lastResult}</div>
    </div>`;
  }

  // ───────── 창고 ─────────

  private renderStash(): string {
    const stash = Game.save.stash;
    const grid = stash.map((it, i) => itemCell(it, 'stash', String(i), this.sel?.where === 'stash' && this.sel.index === i)).join('');
    let detail = '<div class="hint">창고는 세 캐릭터가 함께 써요. 아이템을 누르면 옮길 수 있어요.</div>';
    const item = this.selectedItem();
    if (item && this.sel?.where === 'stash') detail = `${tooltip(item, this.c, this.w.stats)}<div class="btns"><button class="main" data-a="takeStash">가방으로</button></div>`;
    if (item && this.sel?.where === 'inv') detail = `${tooltip(item, this.c, this.w.stats)}<div class="btns"><button class="main" data-a="putStash">창고에 넣기</button></div>`;
    return `<div class="shop">
      <div class="col"><div class="h">창고 ${stash.filter(Boolean).length}/${stash.length}</div><div class="stashgrid">${grid}</div></div>
      <div class="col"><div class="h">가방</div>${this.invGrid()}</div>
      <div class="col detail">${detail}</div>
    </div>`;
  }

  // ───────── 대장간 ─────────

  private renderSmith(): string {
    const c = this.c;
    const eq = EQUIP_SLOT_KEYS.map((k) => itemCell(c.equipment[k], 'eq', k, this.sel?.where === 'eq' && this.sel.key === k)).join('');
    const tabs = `<div class="btns"><button class="${this.smithMode === 'enhance' ? 'main' : ''}" data-a="smithMode" data-v="enhance">강화</button><button class="${this.smithMode === 'refine' ? 'main' : ''}" data-a="smithMode" data-v="refine">재련</button></div>`;
    const item = this.selectedItem();
    const work = !item
      ? `<div class="hint">${this.smithMode === 'enhance' ? '강화: 강화석과 골드로 무기의 피해, 방어구의 방어력을 올려요. 최대 +9. +4부터는 실패하면 단계가 내려가고, +7부터는 부서질 수 있어요.' : '재련: 추가 옵션 하나를 골라 단계(Ⅰ~Ⅴ)를 올려요. 아이템마다 재련 횟수가 정해져 있고, 실패해도 횟수가 줄어요.'}</div>`
      : this.smithMode === 'enhance'
        ? this.enhanceView(item)
        : this.refineView(item);
    return `<div class="shop">
      <div class="col"><div class="h">착용 중</div><div class="eqrow">${eq}</div><div class="h">가방</div>${this.invGrid()}</div>
      <div class="col detail smith">${tabs}${work}${this.lastResult}</div>
    </div>`;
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
    const failText = step.destroyOnFail > 0 ? `실패 시 -1단계, ${Math.round(step.destroyOnFail * 100)}% 확률로 파괴` : step.dropOnFail ? '실패 시 -1단계' : '실패 시 변화 없음';
    const enough = c.stones >= cost.stones && c.gold >= cost.gold;
    return `${head}
      <div class="kv"><span>+${item.enhance + 1} 성공 확률</span><span class="up">${Math.round(step.success * 100)}%</span></div>
      <div class="kv"><span>실패하면</span><span class="${step.destroyOnFail ? 'bad' : ''}">${failText}</span></div>
      <div class="kv"><span>비용</span><span><img class="inl" src="${miscIconUrl('stone')}">${cost.stones} · ${cost.gold} 골드</span></div>
      ${risk ? `<label class="chk"><input type="checkbox" data-a="protect" ${this.useProtect ? 'checked' : ''} ${c.protectScrolls ? '' : 'disabled'}> 보호 주문서 사용 (파괴만 막음 · 보유 ${c.protectScrolls})</label>` : ''}
      <div class="btns"><button class="main big" data-a="enhance" ${enough && !this.busy ? '' : 'disabled'}>강화하기</button></div>
      ${enough ? '' : '<div class="bad small">재료가 부족해요</div>'}`;
  }

  private refineView(item: Item): string {
    const c = this.c;
    const g = GRADES[item.grade];
    const head = `<div class="forge" id="forge"><img class="bigicon ${enhanceClass(item)}" src="${itemIconUrl(item)}"></div>
      <div class="tt-name" style="color:${g.color};text-align:center">${esc(item.name)}</div>
      <div class="kv"><span>재련 남은 횟수</span><span class="${item.refineLeft ? 'up' : 'bad'}">${item.refineLeft}/${item.refineMax}</span></div>`;
    if (!item.affixes.length) return `${head}<div class="hint">추가 옵션이 없는 아이템이에요.</div>`;
    const list = item.affixes
      .map((a, i) => {
        const ok = canRefineAffix(item, i);
        return `<button class="affix ${this.affixSel === i ? 'main' : ''}" data-a="affix" data-v="${i}" ${ok ? '' : 'disabled'}>${esc(affixText(a))} <span class="tier">${AFFIX_TIERS.names[a.tier]}</span></button>`;
      })
      .join('');
    const cost = refineCost(item);
    const enough = !!cost && c.stones >= cost.stones && c.gold >= cost.gold;
    return `${head}
      <div class="h2">강화할 옵션 고르기</div><div class="affixlist">${list}</div>
      <div class="dim small">실패 ${Math.round(REFINE.fail * 100)}% · 성공(+1단계) ${Math.round(REFINE.success * 100)}% · 대성공(+2단계) ${Math.round(REFINE.great * 100)}%</div>
      ${cost ? `<div class="kv"><span>비용</span><span><img class="inl" src="${miscIconUrl('stone')}">${cost.stones} · ${cost.gold} 골드</span></div>` : ''}
      <div class="btns"><button class="main big" data-a="refine" ${enough && this.affixSel >= 0 && !this.busy ? '' : 'disabled'}>재련하기</button></div>`;
  }

  // ───────── 웨이포인트 ─────────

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
          return `<button class="wp ${on ? '' : 'off'}" data-a="travel" data-v="${wp.id}" ${on && !here ? '' : 'disabled'}>${wp.name}${here ? ' (현재 위치)' : on ? '' : ' (미발견)'}</button>`;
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
      return `<div class="goods"><img src="${miscIconUrl('essence')}" style="${n ? '' : 'filter:grayscale(1) brightness(0.4)'}"><div><b>${ESSENCE_NAMES[id]}</b><div class="${n ? 'up' : 'dim'} small">보유 ${n}</div></div></div>`;
    }).join('');
    const ready = ESSENCE_IDS.every((id) => (c.essences[id] ?? 0) > 0);
    return `<div class="wplist">
      <div class="h">보스의 정수 5종을 바치면 균열이 열린다</div>
      <div class="dim small">균열: 몹이 3배로 몰려오고, 아이템·강화석 드랍 2배, 보호 주문서가 떨어질 수 있다. 몹 레벨 ${DIFFICULTY[c.difficulty].riftLevel} (${DIFFICULTY[c.difficulty].name}).</div>
      ${rows}
      <div class="btns"><button class="main big" data-a="openRift" ${ready ? '' : 'disabled'}>정수를 바치고 균열 열기</button></div>
      ${ready ? '' : '<div class="bad small">각 액트 보스를 처치해 정수를 모으세요</div>'}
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

  private async doEnhance(): Promise<void> {
    const item = this.selectedItem();
    if (!item || this.busy) return;
    const c = this.c;
    const cost = enhanceCost(item);
    if (!cost || c.stones < cost.stones || c.gold < cost.gold) return;
    const protect = this.useProtect && canDestroy(item) && c.protectScrolls > 0;
    // 결과를 먼저 계산하고 즉시 저장한다 (연출 중 앱을 꺼도 결과가 되돌아가지 않게)
    // [ONLINE] 이 판정과 저장은 서버에서
    c.stones -= cost.stones;
    c.gold -= cost.gold;
    const before = item.enhance;
    const outcome: EnhanceOutcome = tryEnhance(item, mathRng, protect);
    if (protect && outcome === 'protected') c.protectScrolls--;
    if (outcome === 'destroy') this.removeSelected();
    await Game.persist();

    this.busy = true;
    this.lastResult = '';
    this.render();
    await this.animateForge(ENHANCE_FX.hammerHits);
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
        sfx.enhanceFail();
        forge?.classList.add('fail');
        msg = `<div class="result bad">강화 실패… +${before} → +${item.enhance}</div>`;
        break;
      case 'protected':
        sfx.enhanceFail();
        forge?.classList.add('fail');
        msg = `<div class="result bad">부서질 뻔했지만 보호 주문서가 막았다. +${before} → +${item.enhance}</div>`;
        break;
      case 'destroy':
        sfx.enhanceDestroy();
        forge?.classList.add('destroy');
        msg = `<div class="result bad">${esc(item.name)}이(가) 산산조각 났다…</div>`;
        break;
    }
    await wait(900);
    this.busy = false;
    this.lastResult = msg;
    this.render();
  }

  private async doRefine(): Promise<void> {
    const item = this.selectedItem();
    if (!item || this.busy || this.affixSel < 0) return;
    const c = this.c;
    const cost = refineCost(item);
    if (!cost || c.stones < cost.stones || c.gold < cost.gold || !canRefineAffix(item, this.affixSel)) return;
    c.stones -= cost.stones;
    c.gold -= cost.gold;
    const before = item.affixes[this.affixSel].tier;
    const outcome: RefineOutcome = tryRefine(item, this.affixSel, mathRng); // [ONLINE] 서버 판정
    await Game.persist();
    this.busy = true;
    this.lastResult = '';
    this.render();
    await this.animateForge(2);
    const forge = this.root.querySelector('#forge');
    const a = item.affixes[this.affixSel];
    let msg = '';
    if (outcome === 'fail') {
      sfx.enhanceFail();
      forge?.classList.add('fail');
      msg = '<div class="result bad">재련 실패 (횟수만 줄었다)</div>';
    } else {
      sfx.enhanceSuccess();
      forge?.classList.add('success');
      msg = `<div class="result up">${outcome === 'great' ? '대성공! ' : '재련 성공! '}${esc(affixText(a))} ${AFFIX_TIERS.names[before]} → ${AFFIX_TIERS.names[a.tier]}</div>`;
    }
    await wait(800);
    this.busy = false;
    this.lastResult = msg;
    if (!canRefineAffix(item, this.affixSel)) this.affixSel = -1;
    this.render();
  }

  private removeSelected(): void {
    const s = this.sel;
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
    this.lastResult = '';
    switch (a) {
      case 'close':
        this.close();
        return;
      case 'inv':
        this.sel = { where: 'inv', index: Number(v) };
        this.affixSel = -1;
        break;
      case 'eq':
        this.sel = { where: 'eq', key: v as EquipSlotKey };
        this.affixSel = -1;
        break;
      case 'shop':
        this.sel = { where: 'shop', index: Number(v) };
        break;
      case 'stash':
        this.sel = { where: 'stash', index: Number(v) };
        break;
      case 'buyGood': {
        const [id, n] = v.split(':');
        const good = GENERAL_GOODS.find((g) => g.id === id)!;
        let bought = 0;
        for (let i = 0; i < Number(n); i++) {
          const key = good.id;
          if (c.gold < good.price || c.belt[key] >= INVENTORY.beltMax) break;
          c.gold -= good.price;
          c.belt[key]++;
          bought++;
        }
        if (bought) sfx.gold();
        else sfx.denied();
        break;
      }
      case 'respec': {
        const price = c.freeRespec ? 0 : PRICES.respec;
        if (c.gold < price) {
          sfx.denied();
          break;
        }
        c.gold -= price;
        c.freeRespec = false;
        respecStats(c);
        sfx.levelUp();
        this.lastResult = '<div class="result up">스탯이 초기화되었다. 능력치 메뉴에서 다시 분배하세요.</div>';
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
        const stock = Game.shopStock(this.w.area.act);
        const list = this.kind === 'weapon' ? stock.weapon : stock.armor;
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
        const slot = Game.save.stash.indexOf(null);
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
