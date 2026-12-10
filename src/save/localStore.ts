// 브라우저 안에 저장 (IndexedDB, 안 되면 localStorage).
// [ONLINE] 온라인화 시 이 파일 대신 서버 저장 구현(SaveStore)을 쓴다.

import { normalizeSave, type SaveData, type SaveStore } from '../core/save';

const DB_NAME = 'darkreinforce';
const STORE = 'save';
const KEY = 'main';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export class LocalSaveStore implements SaveStore {
  private db: Promise<IDBDatabase> | null = null;

  private getDb(): Promise<IDBDatabase> | null {
    if (typeof indexedDB === 'undefined') return null;
    if (!this.db) this.db = openDb().catch(() => (this.db = null) as never);
    return this.db;
  }

  async load(): Promise<SaveData | null> {
    try {
      const dbp = this.getDb();
      if (dbp) {
        const db = await dbp;
        const raw = await new Promise<unknown>((resolve, reject) => {
          const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(KEY);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
        if (raw) return normalizeSave(raw);
      }
    } catch {
      /* IndexedDB 실패 → localStorage */
    }
    try {
      const s = localStorage.getItem(`${DB_NAME}_${KEY}`);
      return s ? normalizeSave(JSON.parse(s)) : null;
    } catch {
      return null;
    }
  }

  async save(data: SaveData): Promise<void> {
    const json = JSON.parse(JSON.stringify(data));
    try {
      const dbp = this.getDb();
      if (dbp) {
        const db = await dbp;
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE, 'readwrite');
          tx.objectStore(STORE).put(json, KEY);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
        return;
      }
    } catch {
      /* 아래로 */
    }
    try {
      localStorage.setItem(`${DB_NAME}_${KEY}`, JSON.stringify(json));
    } catch {
      /* 저장 공간 없음 */
    }
  }
}
