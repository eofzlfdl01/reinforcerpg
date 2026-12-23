// 게임 전체 상태: 저장 데이터, 지금 플레이 중인 캐릭터, 상점 목록.
// 장면(마을↔필드)이 바뀌어도 유지된다.
// 저장은 언제나 이 기기에 먼저. 서버에는 game/cloud.ts 가 가끔 올린다 // [ONLINE]

import type { Character } from '../core/character';
import { generateShopStock } from '../core/economy';
import type { Item } from '../core/items';
import { mathRng } from '../core/rng';
import { createEmptySave, type SaveData, type SaveStore } from '../core/save';
import { SHOP } from '../data/economy';
import { LocalSaveStore } from '../save/localStore';

class GameState {
  store: SaveStore = new LocalSaveStore();
  save: SaveData = createEmptySave();
  slot = 0;
  shop: { weapon: Item[]; armor: Item[]; refreshedAt: number; act: number } | null = null;
  /** 저장하기 바로 전에 부르는 것 (하던 균열 상태 담기). 아이템을 주운 것과 바닥 상태가 언제나 같이 저장되게 */
  beforeSave: (() => void) | null = null;
  /** 저장할 때마다 알림 (서버 저장이 씀) */
  onPersist: (() => void) | null = null;
  private saving: Promise<void> = Promise.resolve();
  private dirty = false;
  /** 저장이 있는데 못 읽음: 이때는 저장하지 않는다 (빈 저장이 원래 것을 덮어쓰지 않게) */
  loadFailed = false;

  get char(): Character {
    const c = this.save.characters[this.slot];
    if (!c) throw new Error('선택된 캐릭터가 없습니다');
    return c;
  }

  async load(): Promise<void> {
    try {
      const loaded = await this.store.load();
      if (loaded) this.save = loaded;
    } catch {
      this.loadFailed = true;
    }
  }

  /** 저장 (겹쳐서 불러도 순서대로 한 번씩) */
  persist(): Promise<void> {
    if (this.loadFailed) return Promise.resolve();
    this.dirty = true;
    this.onPersist?.();
    this.saving = this.saving.then(async () => {
      if (!this.dirty) return;
      this.dirty = false;
      this.save.lastSlot = this.slot;
      this.beforeSave?.();
      await this.store.save(this.save);
    });
    return this.saving;
  }

  /** 저장을 통째로 바꿈 (서버 것을 받을 때·로그아웃). 지금 것은 따로 하나 남겨 둔다 */
  async replace(s: SaveData): Promise<void> {
    await this.saving;
    await this.store.keep?.(this.save);
    this.save = s;
    this.slot = s.lastSlot;
    await this.store.save(s);
  }

  /** 무기점·방어구점 목록 (일정 시간이 지나거나 액트를 옮기면 갱신) */
  shopStock(act: number): { weapon: Item[]; armor: Item[] } {
    const now = Date.now();
    if (!this.shop || this.shop.act !== act || now - this.shop.refreshedAt > SHOP.refreshSeconds * 1000) {
      const lv = this.char.level;
      this.shop = {
        weapon: generateShopStock('weapon', lv, mathRng),
        armor: generateShopStock('armor', lv, mathRng),
        refreshedAt: now,
        act,
      };
    }
    return this.shop;
  }

  /** 상점 갱신까지 남은 초 */
  shopRefreshIn(): number {
    if (!this.shop) return 0;
    return Math.max(0, Math.ceil(SHOP.refreshSeconds - (Date.now() - this.shop.refreshedAt) / 1000));
  }
}

export const Game = new GameState();
