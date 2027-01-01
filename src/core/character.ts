// 캐릭터 상태: 레벨·경험치·스탯·스킬·인벤토리·장비·벨트. 순수 로직.
// [ONLINE] 캐릭터 데이터는 서버 DB에 저장하고, 장착·스킬 배우기 같은 변경은 서버가 검증한다.

import { josa } from './josa';
import { CLASS_GEAR, EQUIP_SLOT_KEYS, baseKind, type EquipSlotKey } from '../data/items';
import { PERSONAL_STASH_SIZE } from '../data/economy';
import { INVENTORY, PROGRESSION } from '../data/player';
import { SKILL_MAX_LEVEL, SKILLS, hasOwnButton, skillClass, type LearnableSkillId } from '../data/skills';
import { awakenBlock, isAwakening } from './awaken';
import type { Difficulty } from '../data/difficulty';
import { CLASSES, type ClassId } from '../data/classes';
import { itemRequirement, makeBaseItem, reqStatName, type Item } from './items';
import { mathRng } from './rng';

export type BaseStat = 'str' | 'dex' | 'int' | 'vit';

export interface ActProgress {
  /** 보스를 마지막으로 잡은 뒤에 처치한 준보스 id (core/altar.ts) */
  subbossKills: string[];
  bossKilled: boolean;
  bossKills: number;
  /** 이 장에서 보낸 시간 (초, 그 장 마을 포함). 보스를 처음 잡으면 멈춤 = 클리어 시간 */
  playSec?: number;
  /** 시간 기록 기능이 생기기 전부터 하던 장 (처음부터 잰 게 아님) */
  playPartial?: boolean;
}

export interface Character {
  id: string;
  name: string;
  createdAt: number;
  className: ClassId;
  level: number;
  /** 현재 레벨에서 쌓은 경험치 */
  exp: number;
  statPoints: number;
  skillPoints: number;
  /** 분배한 스탯 (기본 스탯 + 분배) */
  stats: Record<BaseStat, number>;
  /** 배운 스킬 레벨 */
  skills: Partial<Record<LearnableSkillId, number>>;
  /** 스킬 버튼 4칸 */
  slots: (LearnableSkillId | null)[];
  inventory: (Item | null)[];
  /** 개인창고 (이 캐릭터만) */
  stash: (Item | null)[];
  equipment: Record<EquipSlotKey, Item | null>;
  belt: { hp: number; mp: number; town: number };
  gold: number;
  stones: number;
  kills: number;
  /** 보호 주문서 (강화할 때 깨짐을 막음) */
  protectScrolls: number;
  /** 황금 강화석 (강화할 때 하락을 막음) */
  goldStones?: number;
  /** 보스의 정수 (종류별 개수) */
  essences: Record<string, number>;
  /** 스탯 초기화 무료 1회 남았는지 */
  freeRespec: boolean;
  /** 스킬 초기화 1회 무료 (없으면 무료) */
  freeSkillRespec?: boolean;
  /** 스킬 레벨 체계 (10 = 최대 10레벨). 예전 저장은 불러올 때 스킬 포인트를 돌려준다 */
  skillScale?: number;
  /** 활성화한 웨이포인트 id */
  waypoints: string[];
  /** 난이도별 액트 진행 (키: "normal:1") */
  progress: Record<string, ActProgress>;
  /** 첫 걸음 안내: 보상까지 받은 안내 id (data/guide.ts) */
  guide?: string[];
  /** 걷는 법을 봤는지 / 사냥터에서 버튼 설명을 봤는지 / 따라 하기 안내를 건너뛰었는지 (유저: 새 캐릭터를 만들어도 안 나옴 → 폰이 아니라 캐릭터마다) */
  tutorialDone?: boolean;
  fieldTips?: boolean;
  coachOff?: boolean;
  /** 대장간 +9 미리 보기를 해 봄 (안내) */
  sawNine?: boolean;
  /** 첫 강화 선물(+4)을 받았는지 — core/enhance.ts */
  firstEnhance?: boolean;
  /** 일반 균열을 처음 깬 선물을 받았는지 — core/riftGift.ts */
  riftGift?: boolean;
  /** '균열이 열렸습니다' 창을 봤는지 — core/riftKey.ts */
  riftCalled?: boolean;
  /** 균열의 군주가 마을에 다녀갔는지 (어려움이 열린 장면) — core/lordVisit.ts */
  lordCame?: boolean;
  /** 모아 둔 균열 열쇠 수 (난이도마다, core/riftKey.ts) */
  riftKeyCount?: Partial<Record<Difficulty, number>>;
  /** 오늘의 유니크 세 칸과 찜 — core/shelf.ts */
  shelf?: import('./shelf').Shelf;
  /** 하던 균열 (앱을 껐다 켜면 이어서) — core/riftRun.ts */
  riftRun?: import('./riftRun').RiftRun | null;
  /** 테스트 도구를 쓴 적 있음 (순위에 못 올림) */
  tested?: boolean;
  /** 균열 시간 기록 (최고·이번 주) — core/riftWeek.ts */
  riftRecords?: import('./riftWeek').RiftRecords;
  /** 어려움 균열에서 깬 가장 깊은 층 / 균열 문에서 고른 층 — core/riftFloor.ts */
  riftCleared?: number;
  riftPick?: number;
  /** 주간 보스를 이긴 주와 보상을 받은 주 (유저 결정 12-31: 부캐도 키울 맛이 나게 캐릭터마다) — core/weeklyBoss.ts */
  weekly?: import('./weeklyBoss').WeeklyDone;
  /** 장별 의뢰 상태 (키: "normal:1", 없으면 받은 상태) — core/quests.ts */
  quests?: Record<string, 'ready' | 'done'>;
  difficulty: Difficulty;
  /** 어려움을 고를 수 있는지: 일반 균열을 깨고 마을에 온 군주를 만나면 열린다 (core/lordVisit.ts) */
  hardUnlocked: boolean;
  /** 마을 귀환 포탈 위치 (마을에서 이 위치로 돌아감) */
  fieldPortal: { area: string; x: number; y: number } | null;
  /** 마지막으로 있던 지역 */
  lastArea: string;
  /** 장비 세트 (아이템 uid). 없으면 저장 안 함 */
  loadouts?: (Partial<Record<EquipSlotKey, string>> | null)[];
}

/** 새 캐릭터 가방에 넣어 주는 시작 장비 */
const STARTER_ITEMS = ['armor1', 'pants1', 'boots1'];

export function createCharacter(name = '방랑자', id = `c${Date.now().toString(36)}`, cls: ClassId = 'berserker'): Character {
  const equipment = {} as Record<EquipSlotKey, Item | null>;
  for (const k of EQUIP_SLOT_KEYS) equipment[k] = null;
  // 직업 시작 무기 (궁수는 활, 마법사는 지팡이)
  equipment.weapon = makeBaseItem(CLASSES[cls].defaultWeapon, mathRng);
  return {
    id,
    name,
    createdAt: Date.now(),
    className: cls,
    level: 1,
    exp: 0,
    statPoints: 0,
    skillPoints: PROGRESSION.startingSkillPoints,
    stats: { ...CLASSES[cls].stats },
    skills: {},
    slots: [null, null, null, null],
    // 시작 장비 (유저: 첫 안내 '주운 장비 끼기'를 바로 해 보게) — 갑옷·바지·신발을 가방에 넣어 줌
    inventory: [...STARTER_ITEMS.map((id) => makeBaseItem(id, mathRng)), ...new Array(INVENTORY.size - STARTER_ITEMS.length).fill(null)],
    stash: new Array(PERSONAL_STASH_SIZE).fill(null),
    equipment,
    belt: { hp: INVENTORY.startingPotions.hp, mp: INVENTORY.startingPotions.mp, town: INVENTORY.startingPotions.town },
    gold: 0,
    stones: 0,
    kills: 0,
    protectScrolls: 0,
    essences: {},
    freeRespec: true,
    skillScale: 10,
    waypoints: [],
    progress: {},
    difficulty: 'normal',
    hardUnlocked: false,
    fieldPortal: null,
    lastArea: 'act1Town',
  };
}

export function actProgress(c: Character, act: number, difficulty: Difficulty = c.difficulty): ActProgress {
  return (c.progress[`${difficulty}:${act}`] ??= { subbossKills: [], bossKilled: false, bossKills: 0 });
}

/** 장별 시간 재기 (유저: 1장이 몇 분 걸렸는지 기록). 보스를 처음 잡으면 멈춘다. 메뉴·대장간에 있는 시간도 포함 */
export function tickActTime(c: Character, act: number, sec: number): void {
  const p = actProgress(c, act);
  if (p.bossKilled) return;
  if (p.playSec === undefined) {
    p.playSec = 0;
    // 이 기능이 생기기 전부터 하던 장이면 표시해 둠
    if (p.subbossKills.length || [`wp_act${act}Field`, `wp_act${act}Field_2`, `wp_act${act}Field_3`].some((id) => c.waypoints.includes(wpKey(c, id))) || (act === 1 && c.difficulty === 'normal' && c.kills > 0)) p.playPartial = true;
  }
  p.playSec += sec;
}

export function fmtPlayTime(sec: number): string {
  const m = Math.floor(sec / 60);
  if (m < 1) return `${Math.floor(sec)}초`;
  return m < 60 ? `${m}분` : `${Math.floor(m / 60)}시간 ${m % 60}분`;
}

/** 장별 시간 글: '58분' · '12분째' · '기록 없음' */
export function actTimeText(p: ActProgress | undefined): string {
  if (!p || (p.playSec === undefined && !p.bossKilled)) return '-';
  if (p.playSec === undefined) return '기록 없음';
  return `${fmtPlayTime(p.playSec)}${p.bossKilled ? '' : '째'}${p.playPartial ? ' (중간부터 잼)' : ''}`;
}

/** 웨이포인트는 난이도마다 따로 활성화 */
export function wpKey(c: Character, id: string): string {
  return c.difficulty === 'hard' ? `hard:${id}` : id;
}

/** 스탯 초기화: 분배한 포인트를 모두 돌려받는다 */
export function respecStats(c: Character): void {
  let refund = 0;
  const base = CLASSES[c.className].stats;
  for (const k of Object.keys(base) as BaseStat[]) {
    refund += c.stats[k] - base[k];
    c.stats[k] = base[k];
  }
  c.statPoints += refund;
}

/** 스킬 초기화: 배운 스킬 포인트를 모두 돌려받고 버튼 칸도 비운다 */
export function respecSkills(c: Character): number {
  let refund = 0;
  for (const v of Object.values(c.skills)) refund += v ?? 0;
  c.skills = {};
  c.skillPoints += refund;
  c.slots = c.slots.map(() => null);
  return refund;
}

// ───────── 레벨·경험치 ─────────

export function expToNext(level: number): number {
  const c = PROGRESSION.expCurve;
  const L = PROGRESSION.expLate;
  const late = level < L.from ? 1 : L.first + L.perLevel * (level - L.from);
  return Math.round(c.base * Math.pow(level, c.exponent) * late);
}

/** 몹 처치 경험치에 레벨 차이 패널티 적용 */
export function expPenaltyMul(playerLevel: number, monsterLevel: number): number {
  const p = PROGRESSION.expPenalty;
  const over = playerLevel - monsterLevel - p.freeGap;
  if (over <= 0) return 1;
  return Math.max(p.floor, 1 - over * p.perLevel);
}

/** 경험치 획득. 오른 레벨 수를 돌려준다 */
export function addExp(c: Character, amount: number): number {
  let gained = 0;
  if (c.level >= PROGRESSION.maxLevel) return 0;
  c.exp += amount;
  while (c.level < PROGRESSION.maxLevel && c.exp >= expToNext(c.level)) {
    c.exp -= expToNext(c.level);
    levelUp(c);
    gained++;
  }
  if (c.level >= PROGRESSION.maxLevel) c.exp = 0;
  return gained;
}

export function levelUp(c: Character): void {
  if (c.level >= PROGRESSION.maxLevel) return;
  c.level++;
  c.statPoints += PROGRESSION.statPointsPerLevel;
  c.skillPoints += PROGRESSION.skillPointsPerLevel;
}

export function allocateStat(c: Character, stat: BaseStat, amount = 1): boolean {
  const n = Math.min(amount, c.statPoints);
  if (n <= 0) return false;
  c.stats[stat] += n;
  c.statPoints -= n;
  return true;
}

// ───────── 스킬 ─────────

export type LearnCheck = { ok: true } | { ok: false; reason: string };

export function canLearn(c: Character, id: LearnableSkillId): LearnCheck {
  const def = SKILLS[id];
  const cur = c.skills[id] ?? 0;
  if (skillClass(id) !== c.className) return { ok: false, reason: '다른 직업의 스킬' };
  if (cur >= SKILL_MAX_LEVEL) return { ok: false, reason: '최대 레벨' };
  if (cur + 1 > c.level - SKILLS[id].reqLevel + 1) return { ok: false, reason: `캐릭터 Lv ${SKILLS[id].reqLevel + cur} 필요` };
  const block = isAwakening(id) ? awakenBlock(c.className, c.skills) : null;
  if (block) return { ok: false, reason: block };
  if (c.skillPoints <= 0) return { ok: false, reason: '스킬 포인트 부족' };
  if (c.level < def.reqLevel) return { ok: false, reason: `캐릭터 Lv ${def.reqLevel} 필요` };
  if (def.prereq && (c.skills[def.prereq] ?? 0) < 1) return { ok: false, reason: `${SKILLS[def.prereq].name} 먼저 배우기` };
  return { ok: true };
}

export function learnSkill(c: Character, id: LearnableSkillId): boolean {
  if (!canLearn(c, id).ok) return false;
  const first = !c.skills[id];
  c.skills[id] = (c.skills[id] ?? 0) + 1;
  c.skillPoints--;
  // 처음 배우면 빈 버튼 칸에 자동 등록 (오라·각성기는 버튼이 따로 나옴)
  if (first && !c.slots.includes(id) && !hasOwnButton(id)) {
    const empty = c.slots.indexOf(null);
    if (empty >= 0) c.slots[empty] = id;
  }
  return true;
}

export function setSlot(c: Character, slot: number, id: LearnableSkillId | null): void {
  if (id && hasOwnButton(id)) return;
  if (id) {
    const existing = c.slots.indexOf(id);
    if (existing >= 0) c.slots[existing] = c.slots[slot]; // 자리 바꾸기
  }
  c.slots[slot] = id;
}

// ───────── 인벤토리·장비 ─────────

export function addToInventory(c: Character, item: Item): boolean {
  const i = c.inventory.indexOf(null);
  if (i < 0) return false;
  c.inventory[i] = item;
  return true;
}

export function inventoryFull(c: Character): boolean {
  return !c.inventory.includes(null);
}

/** 아이템이 들어갈 장비 칸. 반지는 빈 칸 우선 */
export function slotKeyFor(c: Character, item: Item): EquipSlotKey {
  if (item.slot === 'ring') {
    if (!c.equipment.ring1) return 'ring1';
    if (!c.equipment.ring2) return 'ring2';
    return 'ring1';
  }
  return item.slot;
}

export type EquipCheck = { ok: true } | { ok: false; reason: string };

export interface StatTotals {
  str: number;
  dex: number;
  int: number;
  vit: number;
}

/** 착용 요구치 확인. s = 장비 보너스를 포함한 현재 스탯 (레벨·무기 스탯은 필수, 방어구 활력은 부족해도 착용) */
export function canEquip(c: Character, item: Item, s: StatTotals): EquipCheck {
  // 직업당 무기 한 종류 (data/items.ts CLASS_GEAR)
  if ((item.slot === 'weapon' || item.slot === 'offhand') && !CLASS_GEAR[c.className]?.[item.slot].includes(baseKind(item.baseId))) {
    return { ok: false, reason: josa(`${CLASSES[c.className].name}은(는) 쓸 수 없어요`) };
  }
  if (item.slot === 'offhand' && c.equipment.weapon?.twoHanded) return { ok: false, reason: '양손 무기를 들고 있어요' };
  if (item.twoHanded && c.equipment.offhand && !c.inventory.includes(null)) return { ok: false, reason: '방패를 뺄 가방 칸이 없어요' };
  if (c.level < item.reqLevel) return { ok: false, reason: `레벨 ${item.reqLevel} 필요` };
  const r = itemRequirement(item);
  if (r && !r.soft && s[r.stat] < r.value) return { ok: false, reason: `${reqStatName(r.stat)} ${r.value} 필요` };
  return { ok: true };
}

/** 인벤토리의 아이템을 착용 (기존 장비는 그 자리로) */
export function equipFromInventory(c: Character, invIndex: number, slotKey?: EquipSlotKey): boolean {
  const item = c.inventory[invIndex];
  if (!item) return false;
  const key = slotKey ?? slotKeyFor(c, item);
  if (item.slot === 'offhand' && c.equipment.weapon?.twoHanded) return false;
  const prev = c.equipment[key];
  c.equipment[key] = item;
  c.inventory[invIndex] = prev;
  // 양손 무기를 들면 방패는 가방으로
  if (item.twoHanded && c.equipment.offhand) {
    const shield = c.equipment.offhand;
    c.equipment.offhand = null;
    if (!addToInventory(c, shield)) c.equipment.offhand = shield;
  }
  return true;
}

export function unequip(c: Character, key: EquipSlotKey): boolean {
  const item = c.equipment[key];
  if (!item) return false;
  if (!addToInventory(c, item)) return false;
  c.equipment[key] = null;
  return true;
}

export function discardFromInventory(c: Character, invIndex: number): Item | null {
  const item = c.inventory[invIndex];
  c.inventory[invIndex] = null;
  return item;
}
