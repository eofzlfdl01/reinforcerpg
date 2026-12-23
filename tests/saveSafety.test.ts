import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCharacter } from '../src/core/character';
import { SAVE_VERSION, createEmptySave } from '../src/core/save';
import { LocalSaveStore, SaveLoadError, type Kv } from '../src/save/localStore';

class FakeKv implements Kv {
  data = new Map<string, unknown>();
  failGets = 0;
  async get(k: string) {
    if (this.failGets > 0) {
      this.failGets--;
      throw new Error('바쁨');
    }
    return this.data.get(k);
  }
  async put(k: string, v: unknown) {
    this.data.set(k, structuredClone(v));
  }
}

const mySave = () => {
  const s = createEmptySave();
  s.characters[1] = { ...createCharacter('용사', 'a', 'mage'), level: 42 };
  s.stashGold = 777;
  return s;
};

describe('저장 안전장치', () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('처음이면 새 게임, 저장하면 그대로 읽는다', async () => {
    const st = new LocalSaveStore(new FakeKv(), 0);
    expect(await st.load()).toBeNull();
    await st.save(mySave());
    expect((await st.load())!.characters[1]!.level).toBe(42);
  });

  it('잠깐 못 읽으면 다시 해 보고, 계속 못 읽으면 새 게임 대신 오류', async () => {
    const kv = new FakeKv();
    const st = new LocalSaveStore(kv, 0);
    await st.save(mySave());
    kv.failGets = 2;
    expect((await st.load())!.characters[1]!.name).toBe('용사');
    kv.failGets = 99;
    await expect(st.load()).rejects.toBeInstanceOf(SaveLoadError);
  });

  it('저장이 망가졌거나 사라졌으면 지난번 것으로 되살린다', async () => {
    const kv = new FakeKv();
    const st = new LocalSaveStore(kv, 0);
    await st.save(mySave());
    await st.load();
    for (const bad of [undefined, '깨짐', { version: SAVE_VERSION, characters: [{ inventory: 5 }] }]) {
      kv.data.set('main', bad);
      expect((await st.load())!.characters[1]!.level).toBe(42);
    }
  });

  it('못 읽었을 때는 저장하지 않아서 원래 것이 남는다', async () => {
    const { Game } = await import('../src/game/state');
    const kv = new FakeKv();
    Game.store = new LocalSaveStore(kv, 0);
    await Game.store.save(mySave());
    kv.failGets = 99;
    await Game.load();
    expect(Game.loadFailed).toBe(true);
    await Game.persist();
    expect((kv.data.get('main') as { stashGold: number }).stashGold).toBe(777);
  });
});
