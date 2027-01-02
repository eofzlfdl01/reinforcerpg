// 마을 시설 화면: 상인 선택창(거래·강화·대화…), 잡화점, 무기점, 방어구점, 창고, 대장간, 웨이포인트, 균열 문(균열·주간 보스), 명예의 단상.
// 왼쪽 = 시설, 오른쪽 = 가방. 아이템을 누르면 맞은편 판에 옵션과 지금 낀 장비가 나란히 뜬다. 모양은 townStyle.ts

import { josa } from '../core/josa';
import { armorEnhanceMul, enhanceBonus, enhanceMul, quiverSpeed } from '../core/enhance';
import { ENHANCE_ARMOR_PEN } from '../data/enhance';
import { sfx } from '../audio/sfx';
import { AREAS, ACT_COUNT, WAYPOINTS } from '../data/areas';
import { CLASSES } from '../data/classes';
import { DIFFICULTY, FIELD_AGAIN } from '../data/difficulty';
import { SKILL_MOVE } from '../data/skillMove';
import { skillClass } from '../data/skills';
import { PRICES } from '../data/economy';
import { ENHANCE_FX, ENHANCE_GUARD, ENHANCE_MAX, ENHANCE_TABLE, FIRST_ENHANCE_TO, GOLD_ENHANCE, GOLD_STONE, PROTECT_SCROLL } from '../data/enhance';
import { EQUIP_SLOT_KEYS, GRADES, type EquipSlotKey, JEWEL_SLOTS } from '../data/items';
import { INVENTORY } from '../data/player';
import { addToInventory, respecSkills, respecStats, slotKeyFor, wpKey } from '../core/character';
import { potionPrice, buyPrice, gamble, gamblePrice, respecPrice, sellPrice, stonePrice, type GambleKind } from '../core/economy';
import { GAMBLE } from '../data/economy';
import { upgradeMark } from '../core/compare';
import { applyFirstEnhance, canGuard, canPayEnhance, enhanceCost, firstEnhanceReady, fullSetLevel, fullSetOf, tryEnhance, type EnhanceGuard, type EnhanceOutcome } from '../core/enhance';
import { affixText, type Item } from '../core/items';
import { CLOUD } from '../data/online';
import { podiumLine, type RankRow } from '../core/rank';
import { Rank } from '../game/rank';
import { CAN_LOGIN, Cloud, cloudStatus } from '../game/cloud';
import { affixSkillId, donorAffix, moveChance, moveGold, receiveBlock, skillAffix, tryMoveSkill } from '../core/skillMove';
import { mathRng } from '../core/rng';
import { claimQuest, questState, questText } from '../core/quests';
import { buyShelf, holdShelf, shelfPrice, todayShelf } from '../core/shelf';
import { riftKeyCount, riftKeyNeeded, riftKeyReady, riftOpen } from '../core/riftKey';
import { firstPrize, floorMul, floorsIn, isLordFloor, openFloor, pickedFloor } from '../core/riftFloor';
import { fmtRiftRecord, riftMod, riftWeek, riftWeekDaysLeft, weekTime, type RiftTime } from '../core/riftWeek';
import { RIFT_KEY } from '../data/riftKey';
import { weeklyBoss, weeklyState, weeklyTake } from '../core/weeklyBoss';
import { MONSTERS } from '../data/monsters';
import { RIFT_BOSS } from '../data/riftWeek';
import { WEEKLY_BOSS, type WeeklyPick } from '../data/weeklyBoss';
import { STATUES } from '../data/rank';
import { QUESTS } from '../data/quests';
import { Game } from '../game/state';
import type { ItemGrade } from '../data/items';
import { bulkIndexes, sortInventory, sortItems, takeItems } from '../core/inventory';
import { STASH_GOLD_STEPS, STASH_TAB_SIZE } from '../data/economy';
import { itemIconUrl, miscIconUrl, portraitHtml, type MiscIcon } from '../render/icons';
import { npcLines, type TalkNpc } from '../data/npcTalk';
import { bossCardUrl, npcFaceUrl, riftArtUrl, uiArtUrl } from './townStyle';
import type { WorldScene } from '../scenes/WorldScene';
import { FORGE_SHOW } from '../data/forgeShow';
import { playForge, warmForge, type ForgePlay } from './forgeStage';
import { setCellClass, compareHtml, compareSummaryHtml, sideBySide, enhanceClass, esc, itemCell, makeOverlay, tooltip, bagTools, bulkBar, newBulkState, renderKeepScroll } from './common';

export type PanelKind = 'talk' | 'box' | 'general' | 'weapon' | 'armor' | 'stash' | 'smith' | 'waypoint' | 'rift' | 'weekly' | 'rank' | 'hero';
/** 명예의 단상에서 누른 사람 */
export interface PodiumView {
  row: RankRow;
  place: number;
  last: boolean;
}

type Sel =
  | { where: 'inv'; index: number }
  | { where: 'eq'; key: EquipSlotKey }
  | { where: 'shop'; index: number }
  | { where: 'shelf'; index: number }
  | { where: 'stash'; index: number }
  | null;

/** 말을 건 상인과 그 자리 (페이지 픽셀) */
interface Npc {
  kind: TalkNpc;
  x: number;
  y: number;
}
/** 강화 결과 한 줄 (글·색·CSS) 과 작은 모루 칸에서 보여 줄 때의 모양·소리 */
interface OutcomeLook {
  text: string;
  color: string;
  cls: string;
  box: string;
  sound: () => void;
}
/** 선택창 안의 쪽: 메뉴 / 의뢰 / 초기화 */
type TalkPage = 'menu' | 'quest' | 'respec';

const TITLES: Record<PanelKind, string> = {
  talk: '',
  box: '운명의 상자',
  general: '잡화점',
  weapon: '무기점',
  armor: '방어구점',
  stash: '창고',
  smith: '대장간',
  waypoint: '웨이포인트',
  rift: '균열 문',
  weekly: '주간 보스',
  rank: '균열 순위',
  hero: '명예의 단상',
};

const GENERAL_GOODS: { id: 'hp' | 'mp' | 'town'; name: string; price: (level: number) => number; icon: MiscIcon }[] = [
  { id: 'hp', name: '체력 물약', price: potionPrice, icon: 'hp' },
  { id: 'mp', name: '마나 물약', price: potionPrice, icon: 'mp' },
  { id: 'town', name: '마을 귀환 주문서', price: () => PRICES.townScroll, icon: 'town' },
];

export class TownPanel {
  private root: HTMLDivElement;
  private kind: PanelKind = 'general';
  private sel: Sel = null;
  private bulk = newBulkState();
  private stashTab = 0;
  /** 보고 있는 창고: 개인(이 캐릭터) / 계정(모든 캐릭터) */
  private stashBox: 'mine' | 'all' = 'mine';
  /** 대장간: 강화 / 스킬 옮기기, 고른 재료 (uid) */
  private smithMode: 'enhance' | 'move' = 'enhance';
  private donor: string | null = null;
  /** 순위판: null = 읽는 중, 글자 = 못 읽은 까닭 */
  private ranks: RankRow[] | string | null = null;
  private hero: (PodiumView & { say: string }) | null = null;
  /** 주간 보스 보상에서 고른 것 (받기를 눌러야 받음) */
  private prize: WeeklyPick | null = null;
  private respecConfirm: 'stat' | 'skill' | null = null;
  /** 대장간에서 작업 중인 아이템 (팝업이 아니라 오른쪽 작업대에 놓인다) */
  private work: Sel = null;
  /** 켜 둔 물건 (data/enhance.ts ENHANCE_GUARD). 귀한 것이라 다른 아이템을 고르면 꺼진 채로 시작 */
  private guard: EnhanceGuard = {};
  /** +10 도전에서는 주문서가 저절로 켜지는데, 직접 끔 */
  private protectOff = false;
  private busy = false;
  private openFlag = false;
  private lastResult = '';
  /** 방금 다른 물건을 골랐음 → 설명을 맨 위부터 */
  private newSel = false;
  private npcName = '';
  private npc: Npc | null = null;
  private talkPage: TalkPage = 'menu';
  /** 상인이 지금 하는 말 (npcLines 몇 번째) */
  private line = 0;
  /** 새로 열렸을 때만 살짝 떠오르게 */
  private fresh = false;
  private openedAt = 0;

  /** setHud: 게임 화면 단추·구슬 보이기 (선택창에서만 뒤에 보임) */
  constructor(private getWorld: () => WorldScene, private onClose: () => void, private setHud: (on: boolean) => void) {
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

  open(kind: PanelKind, npcName = '', hero?: PodiumView, npc?: Npc): void {
    this.kind = kind;
    this.npc = npc ?? null;
    this.talkPage = 'menu';
    this.line = 0;
    this.fresh = true;
    this.openedAt = performance.now();
    this.respecConfirm = null;
    if (hero) this.hero = { ...hero, say: podiumLine(hero.row, hero.place, { me: hero.row.uid === Cloud.user?.uid, last: hero.last }, Math.random()) };
    this.npcName = npcName;
    this.prize = null;
    this.sel = null;
    this.pickWork(null);
    this.donor = null;
    this.smithMode = 'enhance';
    this.stashTab = 0;
    // 개인창고가 비었고 계정창고에만 있으면 그쪽부터 (창고가 나뉘기 전부터 하던 사람이 놀라지 않게)
    this.stashBox = !this.c.stash.some(Boolean) && Game.save.stash.some(Boolean) ? 'all' : 'mine';
    this.lastResult = '';
    this.openFlag = true;
    this.w.paused = true;
    this.root.style.display = 'flex';
    sfx.menuOpen();
    if (kind === 'rank') void this.loadRanks();
    this.render();
  }

  close(): void {
    if (this.busy) return;
    this.openFlag = false;
    this.w.paused = false;
    this.root.style.display = 'none';
    sfx.menuClose();
    void Game.persist();
    this.done();
  }

  private done(): void {
    this.setHud(true);
    this.onClose();
  }

  render(): void {
    setCellClass(this.c);
    if (!this.openFlag) return;
    this.w.refreshStats();
    this.setHud(this.kind === 'talk');
    this.root.className = `overlay k-${this.kind}${this.fresh ? ' fresh' : ''}`;
    this.fresh = false;
    if (this.kind === 'talk') {
      this.renderTalk();
      return;
    }
    let body = '';
    switch (this.kind) {
      case 'general':
        body = this.twoCols(this.renderGeneral(), this.invCol('눌러서 팔기'));
        break;
      case 'box':
        body = this.twoCols(this.renderBox(), this.invCol('눌러서 팔기'));
        break;
      case 'weapon':
      case 'armor':
        body = this.twoCols(this.renderShop(), this.invCol('눌러서 팔기'));
        break;
      case 'stash':
        body = this.twoCols(this.renderStash(), this.invCol('눌러서 창고에 넣기'));
        break;
      case 'smith':
        body = this.twoCols(`<div class="col smith">${this.smithMode === 'move' ? this.moveView() : this.renderEnhance()}</div>`, this.renderSmithPick());
        break;
      case 'waypoint':
        body = this.renderWaypoint();
        break;
      case 'rift':
        body = this.renderRift();
        break;
      case 'weekly':
        body = this.renderWeekly();
        break;
      case 'rank':
        body = this.renderRank();
        break;
      case 'hero':
        body = this.renderHero();
        break;
    }
    // 다시 그려도 스크롤 위치는 그대로
    renderKeepScroll(this.root, `${this.header()}<div class="body">${body}</div>`, `town:${this.kind}`);
    if (this.newSel) this.root.querySelector('.detail .scr')?.scrollTo(0, 0);
    this.newSel = false;
  }

  /** 위 줄: 상인이면 뒤로(선택창)·얼굴·이름, 이 창에서 쓰는 재화, 닫기 */
  private header(): string {
    const c = this.c;
    const coin = (icon: MiscIcon, n: number) => `<img src="${miscIconUrl(icon)}">${n.toLocaleString()}`;
    const smith = this.kind === 'smith';
    const coins = ['general', 'box', 'weapon', 'armor', 'stash', 'smith'].includes(this.kind)
      ? coin('gold', c.gold) + (smith || this.kind === 'general' ? coin('stone', c.stones) : '') + (smith ? coin('protect', c.protectScrolls) + (c.goldStones ? coin('goldstone', c.goldStones) : '') : '')
      : '';
    const who = this.npc
      ? `<button class="round" data-a="backTalk" aria-label="뒤로">◀\uFE0E</button><span class="face"><img src="${npcFaceUrl(this.w.area.act, this.npc.kind)}" alt=""></span><span class="title">${esc(this.npcName)}</span>`
      : this.kind === 'rift' || this.kind === 'weekly' ? this.gateTabs() : `<span class="title">${TITLES[this.kind]}${this.kind === 'waypoint' && c.hardUnlocked ? ` <span class="dim small">${DIFFICULTY[c.difficulty].name}</span>` : ''}</span>`;
    return `<div class="top">${who}<span class="gold">${coins}</span><button class="round close" data-a="close" aria-label="닫기">✕</button></div>`;
  }

  // ───────── 상인 선택창 ─────────

  private renderTalk(): void {
    const npc = this.npc;
    if (!npc) return;
    const act = this.w.area.act;
    const lines = npcLines(act, npc.kind, this.c.difficulty === 'hard');
    const opt = (go: string, name: string, icon: string, cls = '') => `<button class="opt ${cls}" data-a="go" data-v="${go}">${icon}${name}</button>`;
    const img = (url: string) => `<img src="${url}" alt="">`;
    let page = '';
    if (this.talkPage === 'quest') page = this.renderQuest();
    else if (this.talkPage === 'respec') page = this.renderRespec();
    else {
      const st = npc.kind === 'general' && QUESTS[act] ? questState(this.c, act) : null;
      const quest = st === 'active' || st === 'ready' ? opt('quest', st === 'ready' ? '의뢰 <span class="up small">보상 받기</span>' : '의뢰', '<i class="hot">!</i>') : '';
      const main: Record<TalkNpc, string> = {
        smith: opt('enhance', '강화', img(miscIconUrl('stone')), 'first') + opt('move', '스킬 옮기기', img(uiArtUrl('ui_icon_skills'))),
        general: opt('general', '거래', img(miscIconUrl('gold')), 'first') + quest + opt('box', '운명의 상자', '<i>?</i>') + opt('respec', '초기화', img(miscIconUrl('respec'))),
        weapon: opt('weapon', '거래', img(miscIconUrl('gold')), 'first'),
        armor: opt('armor', '거래', img(miscIconUrl('gold')), 'first'),
      };
      page = `<div class="line">“${esc(lines[this.line % lines.length])}”</div>${main[npc.kind]}
        <button class="opt sub" data-a="say"><i>…</i>대화</button><button class="opt sub" data-a="close"><i>✕</i>나가기</button>`;
    }
    const sub = this.talkPage !== 'menu';
    // 상인 둘레만 밝게
    const bg = `radial-gradient(circle 200px at ${npc.x}px ${npc.y}px, transparent 35%, rgba(5,3,2,0.45) 100%)`;
    renderKeepScroll(this.root, `<div class="talkbg" data-a="close" style="background:${bg}"></div>
      <div class="plate ${sub ? 'wide' : ''}" data-a="noop"><div class="who">${esc(this.npcName)}</div>${page}${sub ? `${this.lastResult}<button class="opt sub" data-a="backTalk"><i>◀\uFE0E</i>뒤로</button>` : ''}</div>`, `town:talk:${this.talkPage}`);
    const plate = this.root.querySelector<HTMLElement>('.plate')!;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const { offsetWidth: w, offsetHeight: h } = plate;
    const right = npc.x + 46;
    const x = right + w <= W - 8 ? right : Math.max(8, npc.x - 46 - w);
    plate.style.left = `${Math.round(x)}px`;
    plate.style.top = `${Math.round(Math.max(6, Math.min(H - h - 6, npc.y - h / 2)))}px`;
  }

  /** 선택창에서 고른 것 열기 */
  private go(v: string): void {
    this.fresh = true;
    this.sel = null;
    if (v === 'quest' || v === 'respec') this.talkPage = v;
    else if (v === 'enhance' || v === 'move') {
      this.kind = 'smith';
      this.smithMode = v;
      this.donor = null;
      // 강화는 늘 첫 화면(설명·미리 보기)부터
      if (v === 'enhance') {
        this.pickWork(null);
        this.lastResult = '';
      }
    } else {
      this.kind = v as PanelKind;
      if (v === 'weapon' || v === 'armor') Game.shopStock(this.w.area.act);
    }
  }

  private twoCols(left: string, right: string): string {
    // 고른 물건 설명은 맞은편 판을 덮는다 (고른 쪽은 그대로라 하나씩 눌러 보며 견줄 수 있게). 빈 곳을 누르면 닫힘
    const d = this.renderDetail();
    const mine = this.sel?.where === 'inv';
    return `<div class="shop" ${d ? 'data-a="closePopup"' : ''}>${d && mine ? d : left}${d && !mine ? d : right}</div>`;
  }

  private invCol(title: string): string {
    const c = this.c;
    const used = c.inventory.filter(Boolean).length;
    const selling = this.kind !== 'stash';
    const tools = selling ? bagTools(this.bulk, '판매') : '<span class="bagtools"><button class="mini" data-a="sortInv">정렬</button></span>';
    const bar = selling ? bulkBar(c, this.bulk, '판매', (idx) => ` (${idx.reduce((s, i) => s + sellPrice(c.inventory[i]!), 0)} 골드)`) : '';
    return `<div class="col"><div class="h">가방 ${used}/${c.inventory.length} <span class="dim small">${title}</span>${tools}</div>${bar}${this.lastResult}
      <div class="invgrid">${c.inventory.map((it, i) => itemCell(it, 'inv', String(i), this.sel?.where === 'inv' && this.sel.index === i, '', it ? upgradeMark(c, it) : null)).join('')}</div></div>`;
  }

  private stock(): Item[] {
    const s = Game.shopStock(this.w.area.act);
    return this.kind === 'weapon' ? s.weapon : s.armor;
  }

  private box(which = this.stashBox): (Item | null)[] {
    return which === 'mine' ? this.c.stash : Game.save.stash;
  }

  private itemAt(sel: Sel): Item | null {
    const c = this.c;
    if (!sel) return null;
    if (sel.where === 'inv') return c.inventory[sel.index];
    if (sel.where === 'eq') return c.equipment[sel.key];
    if (sel.where === 'stash') return this.box()[sel.index];
    if (sel.where === 'shelf') return this.c.shelf?.items[sel.index] ?? null;
    return this.stock()[sel.index] ?? null;
  }

  // ───────── 물건 설명 ─────────

  /** 고른 물건: 옵션 전부 + 지금 낀 장비 나란히 */
  private renderDetail(): string {
    const item = this.itemAt(this.sel);
    if (!item || this.kind === 'smith') return '';
    const c = this.c;
    const s = this.w.stats;
    const where = this.sel!.where === 'shelf' ? 'shop' : this.sel!.where;
    const cur = c.equipment[slotKeyFor(c, item)];
    const close = '<button data-a="closePopup">닫기</button>';
    let acts = close;
    if (where === 'stash') acts = `<button class="main" data-a="takeStash">가방으로</button><button data-a="swapStash">${this.stashBox === 'mine' ? '계정창고로' : '개인창고로'}</button>${close}`;
    else if (where === 'inv' && this.kind === 'stash') acts = `<button class="main" data-a="putStash">창고에 넣기</button>${close}`;
    else if (where === 'inv') acts = `<button class="main" data-a="sell">팔기 (${sellPrice(item).toLocaleString()} 골드)</button><button data-a="lock">${item.locked ? '잠금 풀기' : '🔒 잠금'}</button>${close}`;
    const body = cur
      ? `${sideBySide(tooltip(cur, c, s, '지금 착용 중'), tooltip(item, c, s, where === 'shop' ? '상점 물건' : '고른 물건'))}<details class="small"><summary class="dim">능력치 전체 비교</summary>${compareHtml(c, item)}</details>`
      : tooltip(item, c, s);
    return `<div class="col detail" data-a="noop"><div class="scr">${where === 'shop' ? '' : compareSummaryHtml(c, item)}${body}</div><div class="acts">${acts}</div></div>`;
  }

  // ───────── 잡화점 ─────────

  /** 들고 다닐 수 있는 수: 물약은 허리띠의 소지량 옵션만큼 늘어남 */
  private goodMax(id: 'hp' | 'mp' | 'town'): number {
    return id === 'town' ? INVENTORY.beltMax : this.w.stats.potionMax;
  }

  private renderGeneral(): string {
    const c = this.c;
    const goods = GENERAL_GOODS.map((g) => {
      const have = c.belt[g.id];
      const max = this.goodMax(g.id);
      return `<div class="goods"><img src="${miscIconUrl(g.icon)}"><div><b>${g.name}</b><div class="dim small">${g.price(c.level).toLocaleString()} 골드 · 보유 ${have}/${max}</div></div>
        <button data-a="buyGood" data-v="${g.id}:1">1개</button><button data-a="buyGood" data-v="${g.id}:5">5개</button>${g.id === 'town' ? '' : `<button data-a="buyGood" data-v="${g.id}:${max}">가득</button>`}</div>`;
    }).join('');
    return `<div class="col">${goods}
      <div class="goods"><img src="${miscIconUrl('stone')}"><div><b>강화석</b><div class="dim small">${stonePrice(c.level).toLocaleString()} 골드 · 보유 ${c.stones}</div></div>
        <button data-a="buyStone" data-v="1" ${c.gold < stonePrice(c.level) ? 'disabled' : ''}>1개</button><button data-a="buyStone" data-v="5" ${c.gold < stonePrice(c.level) * 5 ? 'disabled' : ''}>5개</button></div>
    </div>`;
  }

  /** 스탯·스킬 초기화 (선택창 안) */
  private renderRespec(): string {
    const c = this.c;
    const statPrice = c.freeRespec ? 0 : respecPrice(c.level);
    const skillPrice = c.freeSkillRespec === false ? respecPrice(c.level) : 0;
    const confirmTxt = (k: string, label: string) => (this.respecConfirm === k ? '정말?' : label);
    const price = (n: number) => (n ? `${n.toLocaleString()} 골드` : '1회 무료');
    return `<div class="pg">
      <div class="goods"><img src="${miscIconUrl('respec')}"><div><b>스탯 초기화</b><div class="dim small">${price(statPrice)}</div></div>
        <button data-a="respec" ${c.gold < statPrice ? 'disabled' : ''}>${confirmTxt('stat', '하기')}</button></div>
      <div class="goods"><img src="${miscIconUrl('respec')}" style="filter:hue-rotate(160deg)"><div><b>스킬 초기화</b><div class="dim small">${price(skillPrice)}</div></div>
        <button data-a="respecSkill" ${c.gold < skillPrice ? 'disabled' : ''}>${confirmTxt('skill', '하기')}</button></div>
      <div class="dim small" style="margin-top:6px"><img class="inl" src="${miscIconUrl('gold')}"> ${c.gold.toLocaleString()}</div></div>`;
  }

  /** 운명의 상자: 종류만 고르면 내 레벨 장비가 무작위로 */
  private renderBox(): string {
    const c = this.c;
    const gp = gamblePrice(c.level);
    const box = (Object.keys(GAMBLE.kinds) as GambleKind[])
      .map((k) => `<button data-a="gamble" data-v="${k}" ${c.gold < gp ? 'disabled' : ''}>${GAMBLE.kinds[k].name}</button>`)
      .join('');
    return `<div class="col"><div class="h">운명의 상자 <span class="dim small">${gp.toLocaleString()} 골드</span></div>
      <div class="btns">${box}</div>
      <div class="dim small">내 레벨 장비가 무작위로 나와요. 가끔 유니크·세트!</div></div>`;
  }

  /** 잡화상의 의뢰 (data/quests.ts) */
  private renderQuest(): string {
    const act = this.w.area.act;
    const q = QUESTS[act];
    const st = questState(this.c, act);
    if (!q || !st) return '';
    if (st === 'done') return `<div class="pg"><div class="h">${esc(q.title)} <span class="dim small">완료</span></div></div>`;
    const ready = st === 'ready';
    return `<div class="pg"><div class="h">${esc(q.title)}</div>
      <div class="say">“${esc(questText(act, ready ? 'thanks' : 'ask'))}”</div>
      <div class="dim small">보상: 내 직업 유니크 무기</div>
      ${ready ? '<button class="main" data-a="claimQuest">보상 받기</button>' : ''}</div>`;
  }

  // ───────── 무기점·방어구점 ─────────

  private renderShop(): string {
    const c = this.c;
    const wares = this.stock()
      .map((it, i) => {
        const price = buyPrice(it);
        return `<div class="ware ${c.gold < price ? 'poor' : ''}">${itemCell(it, 'shop', String(i), this.sel?.where === 'shop' && this.sel.index === i, '', upgradeMark(c, it))}${price.toLocaleString()}</div>`;
      })
      .join('');
    // 오늘의 유니크 세 칸 (core/shelf.ts)
    const shelf = todayShelf(c, Date.now(), mathRng); // [ONLINE] 서버 시간으로
    const best = shelf.items
      .map((it, i) => {
        if (!it) return '<div class="ware sold"><div class="cell empty"></div>팔림</div>';
        const price = shelfPrice(it, c.className);
        return `<div class="ware ${c.gold < price ? 'poor' : ''}">${itemCell(it, 'shelf', String(i), this.sel?.where === 'shelf' && this.sel.index === i, '', upgradeMark(c, it))}${shelf.hold === i ? '<i class="hold">찜</i>' : ''}${price.toLocaleString()}</div>`;
      })
      .join('');
    const pick = this.sel?.where === 'shelf' ? this.sel.index : -1;
    const item = this.sel?.where === 'shop' || pick >= 0 ? this.itemAt(this.sel) : null;
    const price = !item ? 0 : pick >= 0 ? shelfPrice(item, c.className) : buyPrice(item);
    const hold = pick >= 0 ? `<button data-a="holdShelf">${shelf.hold === pick ? '찜 풀기' : '찜'}</button>` : '';
    const bar = item
      ? `<div><div class="nm" style="color:${GRADES[item.grade].color}">${esc(item.name)}</div>${compareSummaryHtml(c, item)}</div>${hold}<button class="main" data-a="buy" ${c.gold < price ? 'disabled' : ''}>${price.toLocaleString()} 사기</button>`
      : `<div class="dim small">${Math.ceil(Game.shopRefreshIn() / 60)}분 뒤 새 물건</div>`;
    return `<div class="col stall"><div class="best"><div class="cap"><b>오늘의 유니크</b>찜하면 살 때까지 안 바뀌어요</div>${best}</div><div class="shelf">${wares}</div><div class="buybar">${bar}</div></div>`;
  }

  // ───────── 창고 ─────────

  private renderStash(): string {
    const stash = this.box();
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
    const boxBtn = (k: 'mine' | 'all', name: string) => {
      const b = this.box(k);
      return `<button class="${this.stashBox === k ? 'main' : ''}" data-a="stashBox" data-v="${k}">${name} <span class="dim small">${b.filter(Boolean).length}/${b.length}</span></button>`;
    };
    return `<div class="col"><div class="stabs">${boxBtn('mine', '개인창고')}${boxBtn('all', '계정창고')}</div><div class="h"><span class="dim small">${this.stashBox === 'mine' ? '이 캐릭터만 써요' : '모든 캐릭터가 같이 써요'} · 눌러서 꺼내기</span><span class="bagtools"><button class="mini" data-a="sortStash">전체 정렬</button></span></div>${this.stashBox === 'all' ? this.stashGoldHtml() : ''}${tabs > 1 ? `<div class="stabs">${tabBtns}</div>` : ''}<div class="stashgrid">${grid}</div></div>`;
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
    return `<div class="col"><div class="h">착용 중</div><div class="eqrow">${eq}</div><div class="h">가방</div><div class="invgrid">${inv}</div></div>`;
  }

  // ───────── 스킬 옮기기 ─────────

  /** 재료로 쓸 수 있는 유니크: 가방 + 개인창고 + 계정창고 (잠금·장비 세트에 넣은 것은 빠짐) */
  private donors(target: Item): { item: Item; from: string; box: (Item | null)[]; index: number }[] {
    const kept = new Set(Game.save.characters.flatMap((c) => (c?.loadouts ?? []).flatMap((l) => Object.values(l ?? {}))));
    const cls = this.c.className;
    const own = (it: Item) => {
      const id = affixSkillId(donorAffix(target, it)!);
      return id && skillClass(id) === cls ? (this.c.skills[id] ? 2 : 1) : 0;
    };
    const places: [(Item | null)[], string][] = [[this.c.inventory, '가방'], [this.c.stash, '개인창고'], [Game.save.stash, '계정창고']];
    return places
      .flatMap(([box, from]) => box.flatMap((item, index) => (item && !kept.has(item.uid) && donorAffix(target, item) ? [{ item, from, box, index }] : [])))
      .sort((a, b) => own(b.item) - own(a.item) || a.item.enhance - b.item.enhance);
  }

  private moveView(): string {
    const target = this.itemAt(this.work);
    const pct = (n: number) => Math.round(Math.min(1, SKILL_MOVE.base + n * SKILL_MOVE.failBonus) * 100);
    if (!target) {
      return `<div class="hint">스킬을 <b>받을 유니크</b>를 오른쪽에서 고르세요.<br><br>다른 유니크에 붙은 <b>스킬 옵션만</b> 떼어 와요. 강화와 나머지 옵션은 그대로예요.<br><br>같은 부위 유니크가 재료로 하나 사라져요 (무기는 종류가 달라도 돼요). 실패해도 내 아이템은 안전하고, 다음 확률이 올라요 (${[0, 1, 2, 3].map(pct).join(' → ')}%).</div>${this.lastResult}`;
    }
    const g = GRADES[target.grade];
    const now = skillAffix(target);
    const block = receiveBlock(target);
    const list = block ? [] : this.donors(target);
    const pick = list.find((d) => d.item.uid === this.donor);
    const gain = pick ? donorAffix(target, pick.item)! : null;
    const gold = moveGold(target);
    const enough = this.c.gold >= gold;
    const head = `<div class="av-top">
        <div class="forge" id="forge"><img class="bigicon ${enhanceClass(target)}" src="${itemIconUrl(target)}">${target.enhance ? `<div class="bigenh">+${target.enhance}</div>` : ''}</div>
        <div class="av-info">
          <div class="tt-name" style="color:${g.color}">${esc(target.name)}</div>
          ${now ? `<div class="mv-now ${gain ? 'off' : ''}">${esc(affixText(now))}</div>` : ''}
          ${gain ? `<div class="mv-new">→ ${esc(affixText(gain))}</div>` : ''}
        </div>
      </div>`;
    if (block) return `<div class="anvil">${head}<div class="hint">${block}</div>${this.lastResult}</div>`;
    const odds = pick
      ? `<div class="av-odds">
        <div class="pill ok"><small>성공</small><b>${Math.round(moveChance(target) * 100)}%</b>${target.skillFails ? `<small>${target.skillFails}번 쌓임</small>` : ''}</div>
        <div class="pill"><small>실패하면</small><b>재료만 잃음</b><small>${moveChance(target) < 1 ? `다음 ${pct((target.skillFails ?? 0) + 1)}%` : ''}</small></div>
        <div class="pill ${enough ? '' : 'bad'}"><small>비용</small><b>${gold.toLocaleString()}</b><small>골드${target.skillMoves ? ` · ${target.skillMoves}번 옮김` : ''}</small></div>
      </div>
      <div class="small dim">${josa(`재료 <b style="color:${GRADES.unique.color}">${esc(pick.item.name)}</b>${pick.item.enhance ? ` <b class="bad">+${pick.item.enhance}</b>` : ''}은(는) 성공해도 실패해도 사라져요`)}</div>`
      : '';
    const go = pick ? `<button class="main big av-go" data-a="moveGo" ${enough ? '' : 'disabled'}>${enough ? '스킬 옮기기' : '골드가 부족해요'}</button>` : '';
    const rows = list
      .map(({ item, from }) => {
        const a = donorAffix(target, item)!;
        const id = affixSkillId(a);
        const cls = id ? skillClass(id) : null;
        return `<div class="mvrow ${item.uid === this.donor ? 'on' : ''}" data-a="donor" data-v="${item.uid}"><img src="${itemIconUrl(item)}"><div><b>${esc(affixText(a))}</b><div class="dim small">${cls ? `${CLASSES[cls].name} · ` : ''}${esc(item.name)}${item.enhance ? ` <span class="bad">+${item.enhance}</span>` : ''} · ${from}</div></div></div>`;
      })
      .join('');
    return `<div class="anvil">${head}${odds}${this.lastResult}${go}
      <div class="h2">재료 고르기 <span class="dim small">같은 부위 유니크</span></div>
      ${rows || '<div class="hint">재료로 쓸 유니크가 없어요. 같은 부위 유니크가 가방이나 창고에 있어야 해요 (잠근 것과 장비 세트에 넣은 것은 안 나와요).</div>'}</div>`;
  }

  private async doMove(): Promise<void> {
    const target = this.itemAt(this.work);
    if (!target || this.busy || receiveBlock(target)) return;
    const d = this.donors(target).find((x) => x.item.uid === this.donor);
    const gold = moveGold(target);
    if (!d || this.c.gold < gold) return;
    // 강화처럼 결과를 먼저 저장하고 나서 보여 준다 // [ONLINE] 판정과 저장은 서버에서
    this.busy = true;
    this.setButtonsDisabled();
    this.c.gold -= gold;
    const ok = tryMoveSkill(target, d.item, mathRng);
    d.box[d.index] = null;
    this.donor = null;
    await Game.persist();
    void Cloud.push();
    await this.animateForge(ENHANCE_FX.hammerHits);
    const forge = this.root.querySelector('#forge');
    if (ok) {
      sfx.enhanceSuccess();
      forge?.classList.add('success');
      this.lastResult = `<div class="result up">성공! <b>${esc(affixText(skillAffix(target)!))}</b></div>`;
    } else {
      sfx.enhanceFail();
      forge?.classList.add('fail');
      this.lastResult = `<div class="result bad">실패… 재료가 사라졌어요. 다음 성공 확률 <b class="up">${Math.round(moveChance(target) * 100)}%</b></div>`;
    }
    await wait(900);
    this.busy = false;
    this.render();
  }

  private renderEnhance(): string {
    const item = this.itemAt(this.work);
    if (item) return this.enhanceView(item, this.lastResult);
    // 아직 아무것도 안 고름: 설명과 +10 미리 보기 (유저: 강화하려고 고른 뒤에는 미리 보기가 필요 없음)
    const guard = (icon: MiscIcon, it: { name: string; color: string }, text: string) =>
      `<div class="enh-guard"><img src="${miscIconUrl(icon)}" alt=""><span><b style="color:${it.color}">${it.name}</b> ${text}</span></div>`;
    // 어려움이 있다는 것은 열리기 전까지 비밀 (유저 결정 2027-01-02)
    const from = (hard: string) => (this.c.hardUnlocked ? hard : '나중에 균열에서 얻을 수 있어요.');
    return `${this.lastResult}<div class="hint enh-intro">오른쪽 가방·장비에서 아이템을 고르세요.
      <button data-a="preview9">✨ +10 미리 보기</button>
      <p>강화석과 골드로 무기와 방어구를 세게 만들어요. 높을수록 크게 올라요.</p>
      <p>+4부터는 실패하면 한 단계 내려가고, +8부터는 깨져서 사라질 수도 있어요.</p>
      ${guard('goldstone', GOLD_STONE, `내려가는 것을 막아요. ${from('어려움 균열 보스가 가끔 줘요.')}`)}
      ${guard('protect', PROTECT_SCROLL, `깨지는 것을 막아요. ${from('어려움 균열에 갑자기 쳐들어오는 보스가 가끔 줘요.')}`)}</div>`;
  }

  private enhanceView(item: Item, result: string): string {
    const c = this.c;
    const g = GRADES[item.grade];
    const head = `<div class="forge" id="forge"><img class="bigicon ${enhanceClass(item)}" src="${itemIconUrl(item)}"><div class="bigenh">+${item.enhance}</div></div>
      <div class="tt-name" style="color:${g.color};text-align:center">${esc(item.name)}</div>`;
    if (JEWEL_SLOTS.includes(item.slot)) return `${head}<div class="hint">장신구(반지·목걸이·허리띠)는 강화할 수 없어요.</div>${result}`;
    if (item.enhance >= ENHANCE_MAX) return `${head}<div class="hint"><b class="enh-full">★ 황금 +10</b> 강화의 끝에 도달했어요!</div>${result}`;
    // 첫 강화 선물: 공짜·무조건 성공·바로 +4
    if (firstEnhanceReady(c, item)) {
      return `<div class="anvil">
      <div class="av-top">
        <div class="forge" id="forge"><img class="bigicon ${enhanceClass(item)}" src="${itemIconUrl(item)}"><div class="bigenh">+0</div></div>
        <div class="av-info">
          <div class="tt-name" style="color:${g.color}">${esc(item.name)}</div>
          <div class="av-step">+0 → <b>+${FIRST_ENHANCE_TO}</b></div>
          <div class="av-gain">${this.enhanceGain(item, FIRST_ENHANCE_TO)}</div>
        </div>
      </div>
      <div class="av-gift">첫 강화 선물! <b>공짜로, 실패 없이, 바로 +${FIRST_ENHANCE_TO}</b></div>
      ${result}
      <button class="main big av-go" data-a="enhance">첫 강화하기 (+${FIRST_ENHANCE_TO})</button>
    </div>`;
    }
    const step = ENHANCE_TABLE[item.enhance];
    const cost = enhanceCost(item)!;
    const enough = canPayEnhance(c, cost);
    const e = item.enhance;
    const on = this.guardOf(item);
    // 유저: 배치가 별로 → 모루 카드 한 장: 위 = 아이템·+단계·바뀌는 수치 / 가운데 = 성공·하락·깨짐·비용 칸 / 막아 주는 물건 / 결과 / 꽉 찬 강화 버튼
    const pct = (p: number) => Math.round(p * 100);
    const pill = (cls: string, top: string, main: string) => `<div class="pill ${cls}"><small>${top}</small><b>${main}</b></div>`;
    const down = pct(1 - step.success - step.destroy);
    const gone = pct(step.destroy);
    const pills = [pill('ok', '성공', `${pct(step.success)}%`)];
    if (down) pills.push(!step.drop ? pill('', `실패 ${down}%`, '그대로') : on.hold ? pill('safe', `하락 ${down}%`, '막음') : pill('warn', `하락 → +${e - 1}`, `${down}%`));
    if (gone) pills.push(on.protect ? pill('safe', `깨짐 ${gone}%`, '막음') : pill('bad', '깨짐', `${gone}%`));
    pills.push(pill(enough ? '' : 'bad', `${cost.gold.toLocaleString()} 골드`, `<img class="inl" src="${miscIconUrl('stone')}">${cost.stones}`));
    const guards = canGuard(item)
      ? `<div class="av-guards">${this.guardSwitch('protect', '깨짐 막기', PROTECT_SCROLL, c.protectScrolls, '장', !!on.protect)}${this.guardSwitch('hold', '하락 막기', GOLD_STONE, c.goldStones ?? 0, '개', !!on.hold)}</div>`
      : '';
    const g2 = GRADES[item.grade];
    return `<div class="anvil">
      <div class="av-top">
        <div class="forge" id="forge"><img class="bigicon ${enhanceClass(item)}" src="${itemIconUrl(item)}"><div class="bigenh">+${item.enhance}</div></div>
        <div class="av-info">
          <div class="tt-name" style="color:${g2.color}">${esc(item.name)}</div>
          <div class="av-step">+${item.enhance} → <b>+${item.enhance + 1}</b></div>
          <div class="av-gain">${this.enhanceGain(item)}</div>
        </div>
      </div>
      <div class="av-odds" style="--n:${pills.length}">${pills.join('')}</div>
      ${guards}
      <div class="av-foot">${result}<button class="main big av-go" data-a="enhance" ${enough ? '' : 'disabled'}>${enough ? `강화하기 (+${e + 1})` : '재료가 부족해요'}</button></div>
    </div>`;
  }

  /** 지금 켜져 있는 막아 주는 물건 (없거나 아직 못 쓰는 단계면 꺼짐). +10 도전은 주문서가 저절로 켜짐 */
  private guardOf(item: Item): EnhanceGuard {
    if (!canGuard(item)) return {};
    const c = this.c;
    const protect = item.enhance === ENHANCE_GUARD.autoProtectAt ? !this.protectOff : !!this.guard.protect;
    return { protect: protect && c.protectScrolls > 0, hold: !!this.guard.hold && (c.goldStones ?? 0) > 0 };
  }

  /** 막아 주는 물건 스위치: 무엇을 막는지 크게, 그 아래에 물건 이름과 가진 수 (켜면 하나씩 쓴다고) */
  private guardSwitch(key: 'protect' | 'hold', what: string, it: { name: string; color: string }, have: number, unit: string, on: boolean): string {
    const icon = miscIconUrl(key === 'protect' ? 'protect' : 'goldstone');
    const note = !have ? `${it.name} 없음` : `${on ? `1${unit}씩 사용` : it.name} · 보유 ${have}`;
    return `<label class="av-guard${on ? ' on' : ''}${have ? '' : ' none'}" style="--g:${it.color}"><input type="checkbox" data-a="guard" data-v="${key}" ${on ? 'checked' : ''} ${have ? '' : 'disabled'}><img src="${icon}" alt=""><span><b>${what}</b><small>${note}</small></span></label>`;
  }

  /** 작업대에 올리기. 막아 주는 물건은 꺼진 채로 */
  private pickWork(s: Sel): void {
    this.work = s;
    if (this.kind === 'smith' && this.smithMode === 'enhance') warmForge(this.itemAt(s));
    this.guard = {};
    this.protectOff = false;
  }

  /** 강화하면 바뀌는 수치: 지금 → 성공하면 (유저: 성공 시 공격력·방어력이 얼마나 오르는지 보이게) */
  private enhanceGain(item: Item, to = item.enhance + 1): string {
    const e = item.enhance;
    const rows: string[] = [];
    const row = (label: string, now: string, next: string, diff: string) =>
      `<div class="kv"><span>${label}</span><span>${now} → <b class="up">${next}</b> <span class="up small">(${diff})</span></span></div>`;
    if (item.damage) {
      const m0 = enhanceMul(e);
      const m1 = enhanceMul(to);
      const lo0 = Math.round(item.damage.min * m0), hi0 = Math.round(item.damage.max * m0);
      const lo1 = Math.round(item.damage.min * m1), hi1 = Math.round(item.damage.max * m1);
      const label = item.implicit?.stat === 'magFlat' ? '마법 공격력' : '피해';
      rows.push(row(label, `${lo0}~${hi0}`, `${lo1}~${hi1}`, `+${Math.round((lo1 + hi1) / 2 - (lo0 + hi0) / 2)}`));
      const pen0 = ENHANCE_ARMOR_PEN[Math.min(ENHANCE_ARMOR_PEN.length - 1, e)] ?? 0;
      const pen1 = ENHANCE_ARMOR_PEN[Math.min(ENHANCE_ARMOR_PEN.length - 1, to)] ?? 0;
      if (pen1 > pen0) rows.push(row('몹 방어 무시', `${pen0}%`, `${pen1}%`, `+${pen1 - pen0}%`));
    }
    if (item.defense) {
      const d0 = Math.round(item.defense * armorEnhanceMul(e));
      const d1 = Math.round(item.defense * armorEnhanceMul(to));
      rows.push(row('방어력', `${d0}`, `${d1}`, `+${d1 - d0}`));
    }
    const q0 = quiverSpeed(item);
    const q1 = quiverSpeed(item, to);
    if (q1 > q0) rows.push(row('공격 속도', `+${item.implicit!.value + q0}%`, `+${item.implicit!.value + q1}%`, `+${q1 - q0}%`));
    // 부위별 강화 효과 (받는 최종 피해·강타 확률·이동 속도 등)
    const b0 = enhanceBonus(item);
    const b1 = enhanceBonus(item, to);
    if (b1 && b1.value !== b0?.value) rows.push(row(b1.label, b0?.amount ?? '0%', b1.amount, `${b1.amount[0]}${b1.value - (b0?.value ?? 0)}%`));
    return rows.length ? `<div class="h2" style="margin:6px 0 2px">성공하면</div>${rows.join('')}` : '';
  }

  // ───────── 웨이포인트·균열 ─────────

  private renderWaypoint(): string {
    const c = this.c;
    const acts: string[] = [];
    const beaten = (act: number) => !!c.progress[`${c.difficulty}:${act}`]?.bossKilled;
    for (let act = 1; act <= ACT_COUNT; act++) {
      const list = WAYPOINTS.filter((w) => w.act === act);
      if (!list.some((w) => c.waypoints.includes(wpKey(c, w.id)))) continue;
      const rows = list
        .map((wp) => {
          const on = c.waypoints.includes(wpKey(c, wp.id));
          const here = wp.id === this.w.waypointHere;
          const cls = `wp${wp.landmark ? '' : ' town'}${wp.landmark === 'waypoint3' ? ' boss' : ''}${here ? ' here' : on ? '' : ' no'}`;
          return `<button class="${cls}" data-a="travel" data-v="${wp.id}" ${on && !here ? '' : 'disabled'}><i></i><span>${on ? wp.short : '아직 못 가봄'}${here ? '<small>지금 여기</small>' : ''}</span></button>`;
        })
        .join('');
      acts.push(`<div class="wpact${act === this.w.area.act ? ' cur' : ''}"><div class="a"><small>제${act}장${beaten(act) ? ' <b>✓</b>' : ''}</small>${AREAS[`act${act}Field`].name}</div>${rows}</div>`);
    }
    const again = Array.from({ length: ACT_COUNT }, (_, i) => i + 1).some(beaten);
    const keep = c.difficulty === 'hard' ? '경험치와 열쇠는' : '경험치는';
    return `<div class="wplist">${acts.join('')}${again ? `<div class="wpnote"><b>✓</b> 보스를 잡은 장은 장비·골드·강화석이 ${FIELD_AGAIN.text}만 나와요. ${keep} 그대로예요.</div>` : ''}</div>`;
  }

  private async loadRanks(): Promise<void> {
    this.ranks = Cloud.link ? null : CAN_LOGIN ? '구글로 로그인하면 볼 수 있어요.' : '아직 볼 수 없어요.';
    if (this.ranks) return;
    try {
      await Rank.submit(); // 못 올린 기록이 있으면 먼저
      this.ranks = await Rank.board();
    } catch {
      this.ranks = `${cloudStatus() || '서버에 연결되지 않았어요'}.`;
    }
    if (this.openFlag && this.kind === 'rank') this.render();
  }

  private renderRank(): string {
    const now = Date.now();
    const list = this.ranks;
    const me = Cloud.user?.uid;
    let body: string;
    if (!list) body = '<div class="dim">불러오는 중…</div>';
    else if (typeof list === 'string') body = `<div class="dim">${esc(list)}</div>`;
    else if (!list.length) body = '<div class="dim">아직 기록이 없어요. 첫 번째가 되어 보세요!</div>';
    else
      body = list
        .map((r, i) => `<div class="rankrow${r.uid === me ? ' me' : ''}${i < 3 ? ' top3' : ''}" style="--m:${STATUES.label[i] ?? '#6b5a44'}"><b class="no">${i + 1}</b><span class="nm">${esc(r.name)}<small>${CLASSES[r.cls].name} Lv ${r.lv}</small></span>${r.gear.weapon ? `<span class="wpn"><img src="${itemIconUrl(r.gear.weapon)}" alt="">${r.gear.weapon.enhance ? `+${r.gear.weapon.enhance}` : ''}</span>` : ''}<b class="tm">${fmtRiftRecord(r)}</b></div>`)
        .join('');
    return `<div class="wplist rank">
      <div class="h">이번 주 ${this.c.hardUnlocked ? '어려움 ' : ''}균열 <span class="dim small">${riftWeekDaysLeft(now)}일 뒤 새로 시작</span></div>
      ${body}
    </div>`;
  }

  /** 단상에 선 사람: 한마디 + 입은 장비 (옵션 수치는 안 보임) */
  private renderHero(): string {
    const h = this.hero;
    if (!h) return '';
    const { row, place, last } = h;
    const items = EQUIP_SLOT_KEYS.flatMap((k) => row.gear[k] ?? []);
    return `<div class="phero">
      ${portraitHtml({ ...row.gear }, row.cls, 'portrait')}
      <div class="col">
        <div class="h"><b style="color:${STATUES.label[place]}">${last ? '지난주 ' : ''}${place + 1}등</b> ${esc(row.name)} <span class="dim small">${CLASSES[row.cls].name} Lv.${row.lv}</span> <b>${fmtRiftRecord(row)}</b></div>
        <div class="say">“${esc(h.say)}”</div>
        <div class="pgear">${items.map((it) => `<div><img src="${itemIconUrl(it)}" alt=""><span style="color:${GRADES[it.grade].color}">${esc(it.name)}${it.enhance ? ` +${it.enhance}` : ''}</span></div>`).join('')}</div>
        <div class="btns"><button data-a="rank">순위 보기</button></div>
      </div>
    </div>`;
  }

  private renderRift(): string {
    const c = this.c;
    const keys = riftKeyCount(c);
    const ready = riftKeyReady(c);
    const go = !riftOpen(c) ? '5장 보스를 잡으면 열려요' : !riftKeyNeeded(c) ? '균열 열기' : ready ? '열쇠 1개로 열기' : '열쇠가 필요해요';
    const now = Date.now(); // [ONLINE] 서버 시간으로
    const mod = riftMod(riftWeek(now));
    const floors = floorsIn(c.difficulty);
    const time = (t: RiftTime | null | undefined) => (t ? `<b>${fmtRiftRecord(floors ? { floor: 1, ...t } : t)}</b>` : '<span class="dim">없음</span>');
    return `<div class="rift"><div class="glow"></div>
      <div class="gate"><div class="hole"><div><img src="${riftArtUrl('rift_swirl')}" alt=""></div></div><img class="g" src="${riftArtUrl('rift_gate')}" alt=""></div>
      ${floors ? this.floorPick() : ''}
      <div class="rule"><b>${mod.name}</b>${mod.desc} · ${riftWeekDaysLeft(now)}일 남음</div>
      <div class="side l"><h4>기록</h4>
        <div class="row"><span>이번 주</span>${time(weekTime(c.riftRecords, c.difficulty, riftWeek(now)))}</div>
        <div class="row"><span>최고</span>${time(c.riftRecords?.best?.[c.difficulty])}</div>
        <button class="mini" data-a="rank" style="margin-top:8px">순위</button>${floors ? this.floorPrize() : ''}</div>
      <div class="side r">${floors ? this.keyInfo() : c.riftGift ? '' : '<h4>첫 클리어 보상</h4><div style="color:#d08a3a">내 스킬 유니크 무기</div>'}</div>
      ${floors ? `<div class="keys"><div class="ks ${keys ? 'on' : ''}"><img src="${miscIconUrl('essence')}" alt=""></div><b>${keys}<small>/${RIFT_KEY.maxKeys}</small></b></div>` : ''}
      <button class="main go" data-a="openRift" ${ready ? '' : 'disabled'}>${go}</button>
    </div>`;
  }

  /** 열쇠를 어디에 쓰고 어디서 얻는지 (어려움) */
  private keyInfo(): string {
    const by = new Map<number, number[]>();
    RIFT_KEY.bossKeys.forEach((n, i) => by.set(n, [...(by.get(n) ?? []), i + 1]));
    const rows = [...by].map(([n, acts]) => `<div class="row"><span>${acts.join('·')}장 보스</span><b>${n}개</b></div>`).join('');
    return `<h4>열쇠</h4><div class="dim" style="margin-bottom:6px">깬 층을 다시 돌 때 1개</div>${rows}`;
  }

  /** 들어갈 층 고르기 (문 한가운데) */
  private floorPick(): string {
    const f = pickedFloor(this.c);
    const step = (d: number, on: boolean) => `<button data-a="floor" data-v="${f + d}" ${on ? '' : 'disabled'} aria-label="${d < 0 ? '한 층 위' : '한 층 아래'}">${d < 0 ? '◀\uFE0E' : '▶\uFE0E'}</button>`;
    const more = Math.round((floorMul(f).reward - 1) * 100);
    return `<div class="floor ${isLordFloor(f) ? 'lord' : ''}">${step(-1, f > 1)}<div><b>${f}층</b>${isLordFloor(f) ? '<span>균열의 군주</span>' : ''}${more ? `<small>보상 +${more}%</small>` : ''}</div>${step(1, f < openFloor(this.c))}</div>`;
  }

  /** 아직 안 깬 층이면 처음 깨는 보상 */
  private floorPrize(): string {
    const f = pickedFloor(this.c);
    if (f < openFloor(this.c)) return '';
    const p = firstPrize(f);
    const it = (icon: MiscIcon, n: number) => (n ? `<span><img src="${miscIconUrl(icon)}" alt="">${n.toLocaleString()}</span>` : '');
    return `<h4 class="fp">첫 클리어 보상</h4><div class="prizes">${it('goldstone', p.goldStones)}${it('protect', p.protect)}${it('stone', p.stones)}${it('gold', p.gold)}</div>`;
  }

  /** 균열 문 창의 두 쪽. 이번 주 보상이 남아 있으면 주간 보스에 ! */
  private gateTabs(): string {
    if (!this.w.isTown) return '';
    const left = this.c.difficulty === WEEKLY_BOSS.difficulty && weeklyState(this.c.weekly, riftWeek(Date.now())) !== 'done';
    const tab = (k: 'rift' | 'weekly', name: string, mark = '') => `<button class="tab ${this.kind === k ? 'on' : ''}" data-a="gateTab" data-v="${k}">${name}${mark}</button>`;
    return `<span class="gtabs">${tab('rift', '균열')}${tab('weekly', '주간 보스', left ? '<i class="hot">!</i>' : '')}</span>`;
  }

  /** 주간 보스: 이번 주 보스와 보상. 이기고 나면 보상 고르기 (결투장에서 바로 뜨고, 안 골랐으면 여기서도) */
  private renderWeekly(): string {
    const R = WEEKLY_BOSS.reward;
    const now = Date.now(); // [ONLINE] 서버 시간으로
    const week = riftWeek(now);
    const state = weeklyState(this.c.weekly, week);
    const pick = state === 'pick';
    const b = weeklyBoss(pick ? this.c.weekly!.won! : week);
    const name = MONSTERS[b.id].name;
    const prizes: { id: WeeklyPick; icon: MiscIcon; it: { name: string; color: string }; n: string; does: string }[] = [
      { id: 'protect', icon: 'protect', it: PROTECT_SCROLL, n: `${R.protect}장`, does: '강화 깨짐을 막아요' },
      { id: 'gold', icon: 'goldstone', it: GOLD_STONE, n: `${R.gold}개`, does: '강화 하락을 막아요' },
    ];
    const card = (p: (typeof prizes)[0], side: string) => `<button class="card ${side} ${this.prize === p.id ? 'on' : ''}" style="--p:${p.it.color}" data-a="prize" data-v="${p.id}"><img src="${miscIconUrl(p.icon)}" alt=""><b>${p.it.name}</b><span>${p.n}</span><small>${p.does}</small></button>`;
    const row = (p: (typeof prizes)[0]) => `<div class="prize"><img src="${miscIconUrl(p.icon)}" alt=""><span>${p.it.name} <b>${p.n}</b></span></div>`;
    const sides = pick
      ? card(prizes[0], 'l') + card(prizes[1], 'r')
      : `<div class="side l"><h4>훔친 기술</h4><div>${RIFT_BOSS.steal[b.steal]}</div><h4>다음 주</h4><div>${MONSTERS[weeklyBoss(week + 1).id].name}</div></div>
      <div class="side r ${state}"><h4>보상 · 주 1회</h4>${prizes.map(row).join('<div class="or">또는</div>')}${state === 'done' ? '<div class="got">✓ 이번 주는 받았어요</div>' : ''}</div>`;
    const go = pick ? `<button class="main go" data-a="prizeTake" ${this.prize ? '' : 'disabled'}>받기</button>`
      : this.w.isArena ? '<button class="main go" data-a="leaveArena">마을로</button>'
      : this.c.difficulty !== WEEKLY_BOSS.difficulty ? `<button class="main go" disabled>${DIFFICULTY[WEEKLY_BOSS.difficulty].name}에서 도전할 수 있어요</button>`
      : `<button class="main go" data-a="weeklyGo">${state === 'done' ? '다시 도전' : '도전하기'}</button>`;
    return `<div class="rift weekly ${state}" style="--g:${WEEKLY_BOSS.glow[b.id]}"><div class="glow"></div>
      <img class="boss" src="${bossCardUrl(b.id)}" alt="">
      <div class="rule"><b>${name}${pick ? ' 처치!' : ''}</b>${this.lastResult || (pick ? '보상을 하나 고르세요' : `이번 주 보스 · ${riftWeekDaysLeft(now)}일 남음`)}</div>
      ${sides}${go}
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
    // 가방·장비 칸은 그대로 둠 (유저: 강화할 때 오른쪽 칸이 회색으로 사라짐). 누르는 건 onClick 이 busy 로 막음
    this.root.querySelectorAll('button:not(.cell)').forEach((b) => ((b as HTMLButtonElement).disabled = true));
  }

  private async doEnhance(): Promise<void> {
    const item = this.itemAt(this.work);
    if (!item || this.busy) return;
    const c = this.c;
    if (applyFirstEnhance(c, item)) {
      this.busy = true;
      this.setButtonsDisabled();
      await Game.persist();
      const look = this.outcomeLook('success', item, 0);
      await this.showOutcome(item, { from: 0, to: item.enhance, result: 'success', text: look.text, textColor: look.color }, look, `<div class="result up">${look.text}</div>`, 'big');
      this.busy = false;
      return;
    }
    const cost = enhanceCost(item);
    if (!cost || !canPayEnhance(c, cost)) return;
    const on = this.guardOf(item);
    const golden = item.enhance === GOLD_ENHANCE.from;
    if (golden && !(await this.goldReady())) return;
    // 화면은 그대로 둔 채(결과가 미리 보이지 않게) 결과를 계산하고 즉시 저장한다
    // [ONLINE] 이 판정과 저장은 서버에서
    this.busy = true;
    this.setButtonsDisabled();
    c.stones -= cost.stones;
    c.gold -= cost.gold;
    const before = item.enhance;
    const fullBefore = fullSetOf(fullSetLevel(Object.values(c.equipment)));
    // 실패해도 단계가 안 내려가는 구간은 연출 없이 바로 (유저 결정: 쪼는 맛은 하락 구간부터)
    const quick = !ENHANCE_TABLE[before].drop && ENHANCE_TABLE[before].destroy === 0;
    const outcome: EnhanceOutcome = tryEnhance(item, mathRng, on);
    // 유저 결정: 켜고 강화하면 결과와 상관없이 하나씩 소모. 다 쓰면 꺼 둔다 (다음에 얻은 것이 모르게 쓰이지 않게)
    if (on.protect && --c.protectScrolls <= 0) this.guard.protect = false;
    if (on.hold) {
      c.goldStones = (c.goldStones ?? 0) - 1;
      if (c.goldStones <= 0) this.guard.hold = false;
    }
    if (outcome === 'destroy') this.removeAt(this.work);
    await Game.persist();
    // 높은 강화는 결과를 바로 서버에도 (되돌리기 막기, 유저 결정). +10 은 서버에 닿은 뒤에 결과를 보여 준다
    const sent = before >= CLOUD.enhanceFrom ? Cloud.push() : null;
    if (golden) await sent;

    if (outcome === 'destroy') this.work = null;
    const look = this.outcomeLook(outcome, item, before);
    let msg = `<div class="result ${look.cls}" style="${look.cls ? '' : `color:${look.color}`}">${esc(look.text)}</div>`;
    // 이 강화로 풀세트 효과가 새로 켜지거나 올랐으면 알림
    const full = fullSetOf(fullSetLevel(Object.values(c.equipment)));
    if (full && full.from > (fullBefore?.from ?? 0)) msg += `<div class="result" style="color:${full.color}">★ 풀세트 +${full.from}! 최종 피해 +${full.finalDmg}% · 받는 최종 피해 -${full.finalTaken}%</div>`;
    await this.showOutcome(item, { from: before, to: item.enhance, result: outcome, text: look.text, textColor: look.color }, look, msg, quick ? 'quick' : before + 1 >= FORGE_SHOW.bigFrom ? 'big' : 'small');
    this.busy = false;
  }

  /** 결과를 보여 주고 창을 새로 그림. big = 화면 전체 연출 (그림을 못 불러오면 small), small = 작은 모루 칸에서 망치질, quick = 바로 결과 (안전 구간) */
  private async showOutcome(item: Item, play: ForgePlay, look: OutcomeLook, msg: string, size: 'big' | 'small' | 'quick'): Promise<void> {
    const reveal = () => {
      this.lastResult = msg;
      this.render();
    };
    if (size === 'big' && (await playForge(item, play, reveal))) return;
    if (size === 'quick') sfx.hammer();
    else await this.animateForge(ENHANCE_FX.hammerHits);
    look.sound();
    const forge = this.root.querySelector<HTMLElement>('#forge');
    forge?.style.setProperty('--g', look.color);
    forge?.classList.add(look.box);
    await wait(size === 'quick' ? 250 : look.box === 'golden' ? 2200 : 900);
    reveal();
  }

  private outcomeLook(outcome: EnhanceOutcome, item: Item, before: number): OutcomeLook {
    const now = item.enhance;
    switch (outcome) {
      case 'success':
        if (now >= ENHANCE_MAX) return { text: `★ 황금 강화 성공! +${now} ★`, color: '#ffd860', cls: 'gold10', box: 'golden', sound: () => { sfx.enhanceSuccess(); sfx.rareDrop(true); } };
        return { text: `강화 성공! +${before} → +${now}`, color: '#9ff0a0', cls: 'up', box: 'success', sound: () => sfx.enhanceSuccess() };
      case 'fail':
        return { text: '강화 실패 (변화 없음)', color: '#ff9a88', cls: 'bad', box: 'fail', sound: () => sfx.enhanceFail() };
      case 'drop':
        return { text: `강화 실패… +${before} → +${now}`, color: '#ff9a88', cls: 'bad', box: 'fail', sound: () => sfx.enhanceDrop() };
      case 'destroy':
        return { text: josa(`${item.name}이(가) 산산조각 났다…`), color: '#ff8070', cls: 'bad', box: 'destroy', sound: () => sfx.enhanceDestroy() };
      case 'protected':
      case 'held': {
        // 막음: 그 물건의 빛이 감쌌다가 사라진다
        const by = outcome === 'protected' ? PROTECT_SCROLL : GOLD_STONE;
        return { text: josa(`${outcome === 'protected' ? '깨질' : '떨어질'} 뻔했지만 ${by.name}이(가) 막았다! +${now} 그대로`), color: by.color, cls: '', box: 'guard', sound: () => sfx.enhanceProtected() };
      }
    }
  }

  /** +10 도전 전: 로그인돼 있고 서버에 닿아야 함 (되돌리기 막기, 유저 결정). 안 되면 이유를 보여 주고 아무것도 안 씀 */
  private async goldReady(): Promise<boolean> {
    if (!CAN_LOGIN) return true;
    let why = '';
    if (!Cloud.link) why = '+10 도전은 구글로 로그인해야 할 수 있어요.';
    else {
      this.busy = true;
      this.setButtonsDisabled();
      if (!(await Cloud.push(true))) why = `${cloudStatus() || '서버에 연결되지 않았어요'}. 재료는 그대로예요.`;
      this.busy = false;
    }
    if (!why) return true;
    this.lastResult = `<div class="result bad">${why}</div>`;
    this.render();
    // 폰에서는 결과 칸이 화면 아래에 있어서 보이게 올려 줌
    this.root.querySelector('.result')?.scrollIntoView({ block: 'center' });
    return false;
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
    // 상인을 누른 그 손가락이 막 뜬 선택창까지 누르지 않게
    if (this.kind === 'talk' && performance.now() - this.openedAt < 200) return;
    const a = el.dataset.a!;
    const v = el.dataset.v ?? '';
    const c = this.c;
    if (a === 'noop') return;
    sfx.click();
    if (a !== 'guard') this.lastResult = '';
    if (a !== 'bulkDo') this.bulk.confirm = false;
    if (a !== 'respec' && a !== 'respecSkill') this.respecConfirm = null;
    switch (a) {
      case 'stashBox':
        this.stashBox = v as 'mine' | 'all';
        this.stashTab = 0;
        this.sel = null;
        break;
      case 'go':
        this.go(v);
        break;
      case 'say':
        this.line++;
        break;
      case 'backTalk':
        if (!this.npc) return;
        this.kind = 'talk';
        this.talkPage = 'menu';
        this.sel = null;
        this.fresh = true;
        break;
      case 'donor':
        this.donor = this.donor === v ? null : v;
        break;
      case 'moveGo':
        void this.doMove();
        return;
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
        sortItems(this.box());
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
        this.newSel = true;
        const s: Sel = a === 'inv' ? { where: 'inv', index: Number(v) } : { where: 'eq', key: v as EquipSlotKey };
        if (!this.itemAt(s)) break;
        if (this.kind === 'smith') {
          this.pickWork(s);
          this.donor = null;
        } else this.sel = s;
        break;
      }
      case 'shop':
      case 'shelf':
        this.newSel = true;
        this.sel = { where: a, index: Number(v) };
        break;
      case 'holdShelf':
        if (this.sel?.where === 'shelf' && c.shelf) holdShelf(c.shelf, this.sel.index);
        break;
      case 'stash':
        this.newSel = true;
        if (this.box()[Number(v)]) this.sel = { where: 'stash', index: Number(v) };
        break;
      case 'buyGood': {
        const [id, n] = v.split(':');
        const good = GENERAL_GOODS.find((g) => g.id === id)!;
        const cost = good.price(c.level);
        let bought = 0;
        for (let i = 0; i < Number(n); i++) {
          if (c.gold < cost || c.belt[good.id] >= this.goodMax(good.id)) break;
          c.gold -= cost;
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
      case 'claimQuest': {
        const item = claimQuest(c, this.w.area.act, mathRng);
        if (!item) {
          sfx.denied();
          this.lastResult = '<div class="result bad">가방에 빈칸이 없어요</div>';
          break;
        }
        if (item.grade === 'unique' || item.grade === 'set') sfx.rareDrop(true);
        else sfx.gold();
        this.lastResult = `<div class="result up">의뢰 보상: <b style="color:${GRADES[item.grade].color}">${esc(item.name)}</b></div>`;
        this.w.refreshQuestMark();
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
        if (this.sel?.where === 'shelf') {
          if (buyShelf(c, this.sel.index)) {
            this.sel = null;
            sfx.gold();
          } else sfx.denied();
          break;
        }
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
        const item = this.box()[this.sel.index];
        if (item && addToInventory(c, item)) {
          this.box()[this.sel.index] = null;
          this.sel = null;
          sfx.pickup();
        } else sfx.denied();
        break;
      }
      case 'swapStash': {
        // 개인창고 ↔ 계정창고 바로 옮기기
        if (this.sel?.where !== 'stash') break;
        const from = this.box();
        const to = this.box(this.stashBox === 'mine' ? 'all' : 'mine');
        const item = from[this.sel.index];
        const slot = to.indexOf(null);
        if (item && slot >= 0) {
          to[slot] = item;
          from[this.sel.index] = null;
          this.sel = null;
          sfx.pickup();
        } else sfx.denied();
        break;
      }
      case 'putStash': {
        if (this.sel?.where !== 'inv') break;
        const item = c.inventory[this.sel.index];
        // 보고 있는 탭에 먼저, 꽉 찼으면 다른 탭에
        const st = this.box();
        let slot = st.findIndex((x, i) => !x && i >= this.stashTab * STASH_TAB_SIZE && i < (this.stashTab + 1) * STASH_TAB_SIZE);
        if (slot < 0) slot = st.indexOf(null);
        if (item && slot >= 0) {
          st[slot] = item;
          c.inventory[this.sel.index] = null;
          this.sel = null;
          sfx.pickup();
        } else sfx.denied();
        break;
      }
      case 'guard': {
        const on = (el as HTMLInputElement).checked;
        if (v === 'hold') this.guard.hold = on;
        else if (this.itemAt(this.work)?.enhance === ENHANCE_GUARD.autoProtectAt) this.protectOff = !on;
        else this.guard.protect = on;
        break;
      }
      case 'enhance':
        void this.doEnhance();
        return;
      case 'preview9': {
        // 진짜 강화가 아니라 몇 초 동안 +10 처럼 보여 주기만 (아이콘 + 필드 캐릭터)
        // 유저: 대장간에 머물면 반짝이는 게 안 보임 → 창을 닫고 필드 캐릭터가 빛나게
        this.close();
        this.getWorld().previewNine();
        return;
      }
      case 'rank':
        this.open('rank');
        return;
      case 'floor':
        c.riftPick = Number(v);
        break;
      case 'gateTab':
        this.kind = v as 'rift' | 'weekly';
        this.prize = null;
        break;
      case 'prize':
        this.prize = v as WeeklyPick;
        break;
      case 'prizeTake': {
        // [ONLINE] 보상 지급은 서버가 확정
        const p = this.prize;
        if (!p || !weeklyTake(c, p)) break;
        this.prize = null;
        sfx.rareDrop(true);
        const it = p === 'protect' ? PROTECT_SCROLL : GOLD_STONE;
        this.lastResult = `<span style="color:${it.color}">${josa(`${it.name} ${WEEKLY_BOSS.reward[p]}${p === 'protect' ? '장' : '개'}을(를) 받았어요`)}</span>`;
        break;
      }
      case 'weeklyGo':
      case 'leaveArena':
        this.openFlag = false;
        this.root.style.display = 'none';
        this.done();
        this.w.paused = false;
        if (a === 'weeklyGo') this.w.enterWeekly();
        else this.w.leaveArena();
        return;
      case 'openRift':
        this.openFlag = false;
        this.root.style.display = 'none';
        this.done();
        this.w.paused = false;
        if (!this.w.openRift()) sfx.denied();
        return;
      case 'travel':
        this.openFlag = false;
        this.root.style.display = 'none';
        this.done();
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
