// 게임 전체 상태: 저장 데이터, 지금 플레이 중인 캐릭터, 상점 목록.
// 장면(마을↔필드)이 바뀌어도 유지된다.
// [ONLINE] 온라인화 시 store를 서버 저장 구현으로 바꾸고, persist()는 서버에 변경을 보낸다.

import type { Character } from '../core/character';
import { generateShopStock } from '../core/economy';
import type { Item } from '../core/items';
import { mathRng } from '../core/rng';
import { createEmptySave, type SaveData, type SaveStore } from '../core/save';
import { SHOP } from '../data/economy';
import { LocalSaveStore } from '../save/localStore';
import { music } from '../audio/music';

class GameState {
  store: SaveStore = new LocalSaveStore();
  save: SaveData = createEmptySave();
  slot = 0;
  shop: { weapon: Item[]; armor: Item[]; refreshedAt: number; act: number } | null = null;
  private saving: Promise<void> = Promise.resolve();
  /** 배경음악 켜짐 (기기에 기억) */
  musicOn = (() => {
    try {
      return localStorage.getItem('darkreinforce_music') !== 'off';
    } catch {
      return true;
    }
  })();

  setMusic(on: boolean): void {
    this.musicOn = on;
    music.setEnabled(on);
    try {
      localStorage.setItem('darkreinforce_music', on ? 'on' : 'off');
    } catch {
      /* 저장 안 됨 */
    }
  }
  private dirty = false;

  get char(): Character {
    const c = this.save.characters[this.slot];
    if (!c) throw new Error('선택된 캐릭터가 없습니다');
    return c;
  }

  async load(): Promise<void> {
    const loaded = await this.store.load();
    if (loaded) this.save = loaded;
  }

  /** 저장 (겹쳐서 불러도 순서대로 한 번씩) */
  persist(): Promise<void> {
    this.dirty = true;
    this.saving = this.saving.then(async () => {
      if (!this.dirty) return;
      this.dirty = false;
      this.save.lastSlot = this.slot;
      await this.store.save(this.save);
    });
    return this.saving;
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
