// 바닥에 떨어진 골드·아이템·강화석.
// 골드는 가까이 가면 자동으로 빨려와 습득, 아이템·강화석은 이름 라벨을 눌러서 줍는다.
// [ONLINE] 파티 플레이 시 바닥 아이템 목록과 "누가 주웠는지"는 서버가 확정해야 한다.

import Phaser from 'phaser';
import { Settings } from '../game/settings';
import { LIGHTING } from '../data/display';
import { GROUND_ART, GROUND_ITEM_SIZE, GROUND_LOOK } from '../data/art';
import { itemArtFile } from '../render/icons';
import { DROPS } from '../data/drops';
import { GOLD_STONE, PROTECT_SCROLL } from '../data/enhance';
import { ENHANCE_STONE, GRADES, type ItemGrade } from '../data/items';
import type { DropResult } from '../core/drops';
import type { Item } from '../core/items';
import { isHidden } from '../core/inventory';
import { POTIONS, type PotionKind } from '../data/potions';
import { randRange, type Rng } from '../core/rng';
import { isoX, isoY } from '../render/iso';
import { LAYER } from '../render/layers';
import type { Lighting } from '../render/lighting';
import { TEX } from '../render/textures';

export interface GroundEntry {
  id: number;
  drop: DropResult;
  x: number;
  y: number;
  life: number;
  img: Phaser.GameObjects.Image;
  /** 그림 기본 크기 배율 */
  scale: number;
  label: Phaser.GameObjects.Text | null;
  /** 떨어지는 연출 */
  popT: number;
  magnet: boolean;
  /** 자동 습득 실패 (벨트 가득 등): 더는 끌어오지 않음 */
  noMagnet?: boolean;
  /** 아직 불러오는 중인 장비 그림 */
  wait?: string;
  /** 펫이 들고 있음: 자리는 펫이 잡는다 */
  held?: boolean;
  /** 펫이 한 번 본 것: 걸어서 지나쳐도 가지러 간다 */
  seen?: boolean;
  /** 가방에서 직접 버린 것: 펫이 도로 물어 오지 않음 */
  noFetch?: boolean;
}

/** 포탈로 다녀오는 동안 기억하는 바닥 아이템 */
export type GroundSnapshot = Pick<GroundEntry, 'drop' | 'x' | 'y' | 'life' | 'noFetch'>;

export interface PickupHandlers {
  onGold(amount: number): void;
  /** 가방이 가득 찼으면 false (바닥에 남는다) */
  onItem(item: Item): boolean;
  onStone(count: number): void;
  /** 벨트가 가득 찼으면 false */
  onPotion(kind: PotionKind): boolean;
  onProtect(count: number): void;
  onGoldStone(count: number): void;
  /** 이미 가지고 있으면 false (종류별 최대 1개) */
  onEssence(id: string, name: string): boolean;
}

/** 장비 그림을 불러오기 전에 잠깐 보이는 그림 */
function itemTexture(item: Item): string {
  if (item.slot === 'weapon') return TEX.itemWeapon;
  if (item.slot === 'amulet' || item.slot === 'ring') return TEX.itemJewel;
  return TEX.itemArmor;
}

function labelColor(d: DropResult): string {
  switch (d.kind) {
    case 'stone': return ENHANCE_STONE.color;
    case 'potion': return POTIONS[d.potion].color;
    case 'protect': return PROTECT_SCROLL.color;
    case 'goldStone': return GOLD_STONE.color;
    case 'essence': return '#40ff80';
    case 'item': return GRADES[d.item.grade].color;
    default: return '#ffffff';
  }
}

function labelText(d: DropResult): string {
  switch (d.kind) {
    case 'stone': return ENHANCE_STONE.name;
    case 'potion': return POTIONS[d.potion].name;
    case 'protect': return PROTECT_SCROLL.name;
    case 'goldStone': return GOLD_STONE.name;
    case 'essence': return d.name;
    case 'item': return d.item.name;
    default: return '';
  }
}

/** 이름표 흐리기: 캐릭터·몹 몸 크기 (화면 픽셀, 발 기준 위로) 와 가렸을 때 투명도 (유저: 0.22 는 너무 투명해서 안 보임) */
const LABEL_FADE = { playerW: 56, playerH: 120, monsterW: 60, monsterH: 90, coveredAlpha: 0.75 };

export class GroundItems {
  private entries: GroundEntry[] = [];
  private nextId = 1;

  constructor(private scene: Phaser.Scene, private rng: Rng) {}

  spawnDrops(drops: DropResult[], x: number, y: number, mine = false): void {
    // 드랍 필터 (설정): 숨긴 등급 아이템은 아예 안 떨어진 것처럼
    // mine = 가방에서 직접 버린 것 → 숨긴 등급이어도 그대로 (안 그러면 버리는 순간 사라짐)
    if (!mine) drops = drops.filter((d) => d.kind !== 'item' || !isHidden(d.item, Settings.lootHide, Settings.lootHideJewel));
    for (const d of drops) {
      const ox = x + randRange(this.rng, -0.7, 0.7);
      const oy = y + randRange(this.rng, -0.7, 0.7);
      this.add(d, ox, oy).noFetch = mine || undefined;
    }
    this.layoutLabels();
  }

  private add(d: DropResult, ox: number, oy: number, life: number = DROPS.groundItemLife): GroundEntry {
    let key: string = TEX.coin;
    if (d.kind === 'item') key = itemTexture(d.item);
    else if (d.kind === 'stone') key = TEX.stone;
    else if (d.kind === 'potion') key = TEX.potion;
    else if (d.kind === 'protect') key = TEX.scroll;
    else if (d.kind === 'goldStone') key = TEX.goldStone;
    else if (d.kind === 'essence') key = TEX.essence;
    const art = GROUND_ART[d.kind === 'potion' ? d.potion : d.kind];
    const useArt = !!art && this.scene.textures.exists(art.key);
    if (useArt) key = art.key;
    const img = this.scene.add.image(isoX(ox, oy), isoY(ox, oy), key).setOrigin(0.5, 0.8);
    const scale = useArt ? art.size / Math.max(img.width, img.height) : 1;
    img.setScale(scale).setTint(GROUND_LOOK.tint);
    img.setDepth(LAYER.drop); // 시체보다도 아래 (유저). 강화석·정수는 아래 update 의 빛으로 어둠 속에서도 보임
    if (d.kind === 'potion' && !useArt) img.setTint(POTIONS[d.potion].colorNum);
    let label: Phaser.GameObjects.Text | null = null;
    if (d.kind !== 'gold') {
      const color = labelColor(d);
      const text = labelText(d);
      const L = GROUND_LOOK.label;
      label = this.scene.add
        .text(0, 0, text, d.kind === 'item'
          ? { fontFamily: 'serif', fontSize: `${L.size}px`, color, backgroundColor: L.back, padding: { x: L.padX, y: L.padY } }
          : { fontFamily: 'serif', fontSize: `${GROUND_LOOK.auto.size}px`, color, stroke: '#000', strokeThickness: 3 })
        .setOrigin(0.5, 1)
        .setDepth(LAYER.label);
    }
    const e: GroundEntry = { id: this.nextId++, drop: d, x: ox, y: oy, life, img, scale, label, popT: 0, magnet: false };
    this.entries.push(e);
    if (d.kind === 'item') this.wantItemArt(e, d.item);
    return e;
  }

  /** 장비는 가방 아이콘 그대로 보인다. 처음 나온 종류만 그때 불러옴 */
  private wantItemArt(e: GroundEntry, item: Item): void {
    const file = itemArtFile(item);
    if (!file) return;
    e.wait = `gi_${item.baseId}`;
    if (this.scene.textures.exists(e.wait)) this.showItemArt(e, item);
    else {
      this.scene.load.image(e.wait, file);
      this.scene.load.start();
    }
  }

  private showItemArt(e: GroundEntry, item: Item): void {
    e.img.setTexture(e.wait!);
    e.wait = undefined;
    e.scale = (GROUND_ITEM_SIZE[item.slot] ?? GROUND_ITEM_SIZE.other) / Math.max(e.img.width, e.img.height);
    // 바닥에 아무렇게나 놓인 느낌
    e.img.setScale(e.scale).setOrigin(0.5, 0.62).setAngle(((e.id * 47) % 50) - 25);
  }

  /** 포탈로 떠날 때: 바닥에 남은 것들 (돌아오면 restore 로 그대로) */
  snapshot(): GroundSnapshot[] {
    return this.entries.map((e) => ({ drop: e.drop, x: e.x, y: e.y, life: e.life, ...(e.noFetch ? { noFetch: true } : {}) }));
  }

  restore(list: GroundSnapshot[]): void {
    for (const g of list) this.add(g.drop, g.x, g.y, g.life).noFetch = g.noFetch;
    this.layoutLabels();
  }

  /** 이 자리 둘레에 아직 안 주운 장비 수 */
  gearNear(x: number, y: number, r: number): number {
    return this.entries.filter((e) => e.drop.kind === 'item' && Math.hypot(e.x - x, e.y - y) <= r).length;
  }

  /** 펫 눈에 든 장비를 기억한다: (x, y) 둘레 r 칸 */
  notice(x: number, y: number, r: number): void {
    for (const e of this.entries) if (!e.seen && e.drop.kind === 'item' && Math.hypot(e.x - x, e.y - y) <= r) e.seen = true;
  }

  /** 펫이 물어 올 장비: 본 것 중 far 칸 안, 떨어진 지 wait 초 지난 것 */
  fetchable(x: number, y: number, far: number, wait: number, want: (item: Item) => boolean): GroundEntry[] {
    return this.entries.filter((e) => e.drop.kind === 'item' && e.seen && !e.held && !e.noFetch && e.popT >= wait && Math.hypot(e.x - x, e.y - y) <= far && want(e.drop.item));
  }

  /** 펫이 본 바닥 장비들의 등급 */
  seenGrades(): ItemGrade[] {
    return this.entries.flatMap((e) => (e.drop.kind === 'item' && e.seen && !e.held && !e.noFetch ? [e.drop.item.grade] : []));
  }

  /** 펫이 집어 들었다 */
  hold(e: GroundEntry): void {
    e.held = true;
    e.label?.setVisible(false);
  }

  /** 펫이 (x, y)에 도로 내려놓았다 */
  letGo(e: GroundEntry, x: number, y: number): void {
    e.held = false;
    e.x = x;
    e.y = y;
    e.popT = 0;
    e.img.setScale(e.scale).setDepth(LAYER.drop);
    e.label?.setVisible(true);
    this.layoutLabels();
  }

  /** 이름표가 캐릭터·몹 몸을 가리면 흐리게 (글자는 늘 맨 위에 그려져서 그대로 두면 싸우는 게 안 보임) */
  private fadeLabels(px: number, py: number, alive: boolean, others: { x: number; y: number }[]): void {
    const bodies: Phaser.Geom.Rectangle[] = [];
    const add = (x: number, y: number, w: number, h: number) => bodies.push(new Phaser.Geom.Rectangle(isoX(x, y) - w / 2, isoY(x, y) - h, w, h + 6));
    if (alive) add(px, py, LABEL_FADE.playerW, LABEL_FADE.playerH);
    for (const o of others) add(o.x, o.y, LABEL_FADE.monsterW, LABEL_FADE.monsterH);
    for (const e of this.entries) {
      const l = e.label;
      if (!l) continue;
      const r = l.getBounds();
      const hit = bodies.some((b) => Phaser.Geom.Intersects.RectangleToRectangle(b, r));
      const target = hit ? LABEL_FADE.coveredAlpha : 1;
      l.setAlpha(l.alpha + (target - l.alpha) * 0.25);
    }
  }

  /** 라벨이 겹치지 않게 위로 쌓기 */
  private layoutLabels(): void {
    const placed: Phaser.Geom.Rectangle[] = [];
    const withLabels = this.entries.filter((e) => e.label && !e.held).sort((a, b) => isoY(b.x, b.y) - isoY(a.x, a.y));
    for (const e of withLabels) {
      const l = e.label!;
      const sx = isoX(e.x, e.y);
      let sy = isoY(e.x, e.y) - 18;
      let rect = new Phaser.Geom.Rectangle(sx - l.width / 2, sy - l.height, l.width, l.height);
      for (let guard = 0; guard < 20 && placed.some((p) => Phaser.Geom.Intersects.RectangleToRectangle(p, rect)); guard++) {
        sy -= l.height + 2;
        rect = new Phaser.Geom.Rectangle(sx - l.width / 2, sy - l.height, l.width, l.height);
      }
      placed.push(rect);
      l.setPosition(sx, sy);
    }
  }

  /** 화면(월드 픽셀) 좌표로 라벨을 눌렀는지 확인 */
  labelAt(wx: number, wy: number): GroundEntry | null {
    // 약간 넉넉한 터치 영역
    const pad = 11;
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const e = this.entries[i];
      const l = e.label;
      if (!l || !l.visible) continue;
      const b = l.getBounds();
      if (wx >= b.x - pad && wx <= b.right + pad && wy >= b.y - pad && wy <= b.bottom + pad) return e;
    }
    return null;
  }

  has(entry: GroundEntry): boolean {
    return this.entries.includes(entry);
  }

  pickUp(entry: GroundEntry, h: PickupHandlers): void {
    const i = this.entries.indexOf(entry);
    if (i < 0) return;
    const d = entry.drop;
    if (d.kind === 'gold') h.onGold(d.amount);
    else if (d.kind === 'stone') h.onStone(d.count);
    else if (d.kind === 'potion') {
      if (!h.onPotion(d.potion)) return;
    } else if (d.kind === 'protect') h.onProtect(d.count);
    else if (d.kind === 'goldStone') h.onGoldStone(d.count);
    else if (d.kind === 'essence') {
      if (!h.onEssence(d.id, d.name)) return;
    }
    else if (!h.onItem(d.item)) return;
    this.remove(i);
  }

  private remove(i: number): void {
    const e = this.entries[i];
    e.img.destroy();
    e.label?.destroy();
    this.entries.splice(i, 1);
    this.layoutLabels();
  }

  update(dt: number, px: number, py: number, alive: boolean, lighting: Lighting, h: PickupHandlers, time: number, others: { x: number; y: number }[] = []): void {
    this.fadeLabels(px, py, alive, others);
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const e = this.entries[i];
      if (e.wait && e.drop.kind === 'item' && this.scene.textures.exists(e.wait)) this.showItemArt(e, e.drop.item);
      if (e.held) continue;
      e.life -= dt;
      if (e.life <= 0) {
        this.remove(i);
        continue;
      }
      // 자동 습득: 골드·강화석·보호 주문서·정수·물약 (장비만 직접 줍기). 못 줍는 것(벨트 가득 등)은 끌어오지 않음
      const auto = e.drop.kind === 'gold' || e.drop.kind === 'stone' || e.drop.kind === 'goldStone' || e.drop.kind === 'protect' || e.drop.kind === 'essence' || e.drop.kind === 'potion';
      if (auto && !e.noMagnet && alive && e.popT >= (e.drop.kind === 'gold' ? 0.3 : 0.6)) {
        const dx = px - e.x;
        const dy = py - e.y;
        const d = Math.hypot(dx, dy);
        if (d < DROPS.goldPickupRadius) e.magnet = true;
        if (e.magnet) {
          const step = Math.min(d, DROPS.goldMagnetSpeed * dt);
          e.x += (dx / (d || 1)) * step;
          e.y += (dy / (d || 1)) * step;
          if (d < 0.35) {
            const before = this.entries.length;
            this.pickUp(e, h);
            if (this.entries.length === before) {
              e.noMagnet = true;
              e.magnet = false;
            }
            continue;
          }
        }
      }
      // 떨어지는 연출: 살짝 튀어오름
      e.popT += dt;
      const hop = e.popT < 0.3 ? Math.sin((e.popT / 0.3) * Math.PI) * 26 : 0;
      const sx = isoX(e.x, e.y);
      const sy = isoY(e.x, e.y);
      e.img.setPosition(sx, sy - hop);
      if (e.drop.kind === 'essence') {
        lighting.addLight(sx, sy - 10, LIGHTING.stoneGlowRadius * 1.3, 0.9);
      } else if (e.drop.kind === 'stone') {
        // 맥동하는 빛
        const pulse = 0.75 + Math.sin(time * 4 + e.id) * 0.25;
        e.img.setScale(e.scale * (1 + Math.sin(time * 4 + e.id) * 0.06));
        lighting.addLight(sx, sy - 10, LIGHTING.stoneGlowRadius * pulse, 0.9);
      } else if (e.drop.kind === 'item') {
        lighting.addLight(sx, sy - 6, LIGHTING.itemGlowRadius, 0.5);
      }
    }
  }

  /** 걸어가서 줍기 위해 위치 확인 */
  positionOf(entry: GroundEntry): { x: number; y: number } {
    return { x: entry.x, y: entry.y };
  }
}
