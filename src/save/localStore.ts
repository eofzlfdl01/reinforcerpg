// 브라우저 안에 저장 (IndexedDB, 안 되면 localStorage).
// 서버 저장(save/cloud.ts)을 켜도 평소에는 여기에 먼저 저장한다. // [ONLINE]
// 안전장치: ① 켤 때마다 지난 저장을 하나 더 남겨 둠(backup) — 저장이 망가졌으면 그걸로 되살림
//          ② 저장이 있는데 못 읽었으면 '새 게임'으로 넘어가지 않고 오류를 낸다 (빈 저장이 원래 캐릭터를 덮어쓰는 것 방지)

import { normalizeSave, type SaveData, type SaveStore } from '../core/save';
import { sealSave } from '../core/saveSeal';

const DB_NAME = 'darkreinforce';
const STORE = 'save';
const KEY = 'main';
const BACKUP = 'backup';
/** 서버 것으로 바뀌기 전의 저장 (만일을 위해) */
const REPLACED = 'replaced';
/** 이 기기에 저장한 적이 있다는 표시 */
const MARK = `${DB_NAME}_saved`;
const LS_KEY = `${DB_NAME}_${KEY}`;

/** 저장이 있는데 읽지 못함 (이때는 저장하면 안 됨) */
export class SaveLoadError extends Error {}

/** 이름표로 넣고 빼는 저장 칸 (테스트에서는 가짜로 바꿔 끼움) */
export interface Kv {
  get(key: string): Promise<unknown>;
  put(key: string, value: unknown): Promise<void>;
}

class IdbKv implements Kv {
  private db: Promise<IDBDatabase> | null = null;

  private open(): Promise<IDBDatabase> {
    this.db ??= new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => {
        // 폰이 연결을 끊으면 다음에 다시 연다
        req.result.onclose = () => (this.db = null);
        resolve(req.result);
      };
      req.onerror = () => reject(req.error);
    }).catch((e) => {
      this.db = null;
      throw e;
    });
    return this.db;
  }

  async get(key: string): Promise<unknown> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async put(key: string, value: unknown): Promise<void> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }
}

const ls = {
  get(k: string): string | null {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string): void {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* 저장 공간 없음 */
    }
  },
};

function tryNormalize(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  try {
    return normalizeSave(JSON.parse(JSON.stringify(raw)));
  } catch {
    return null;
  }
}

export class LocalSaveStore implements SaveStore {
  constructor(private kv: Kv | null = typeof indexedDB === 'undefined' ? null : new IdbKv(), private retryMs = 250) {}

  async load(): Promise<SaveData | null> {
    let failed = false;
    if (this.kv) {
      for (let i = 0; i < 4; i++) {
        try {
          const raw = await this.kv.get(KEY);
          const data = tryNormalize(raw);
          if (data) {
            // 이번에 잘 읽힌 저장을 하나 더 남겨 둔다
            await this.kv.put(BACKUP, raw).catch(() => undefined);
            return data;
          }
          // 없거나 망가짐 → 지난번에 남겨 둔 것
          const back = tryNormalize(await this.kv.get(BACKUP));
          if (back) return back;
          failed = !!raw;
          break;
        } catch {
          // 폰이 바쁘면 잠깐 못 읽을 수 있음 → 조금 뒤 다시
          failed = true;
          await new Promise((r) => setTimeout(r, this.retryMs));
        }
      }
    }
    const s = ls.get(LS_KEY);
    if (s) {
      try {
        return normalizeSave(JSON.parse(s));
      } catch {
        failed = true;
      }
    }
    if (failed && ls.get(MARK)) throw new SaveLoadError('저장을 읽지 못함');
    return null;
  }

  async keep(data: SaveData): Promise<void> {
    await this.kv?.put(REPLACED, sealSave(data)).catch(() => undefined);
  }

  async save(data: SaveData): Promise<void> {
    const json = sealSave(data);
    if (this.kv) {
      try {
        await this.kv.put(KEY, json);
        ls.set(MARK, '1');
        return;
      } catch {
        /* 아래로 */
      }
    }
    ls.set(LS_KEY, JSON.stringify(json));
  }
}
