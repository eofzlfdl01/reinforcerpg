import { describe, expect, it, vi } from 'vitest';
import { createCharacter } from '../src/core/character';
import { decideSync, type CloudLink } from '../src/core/cloudSync';
import { generateItem } from '../src/core/items';
import { mathRng } from '../src/core/rng';
import { SAVE_VERSION, createEmptySave, exportSave, importSave, normalizeSave, type SaveData } from '../src/core/save';
import { sealSave } from '../src/core/saveSeal';
import { CloudSync } from '../src/save/cloud';
import { CloudConflict, firestoreApi, pack, unpack, type CloudApi, type CloudDoc } from '../src/save/cloudApi';
import type { CloudAuth } from '../src/save/cloudAuth';

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** 가짜 서버: 진짜처럼 '본 뒤로 안 바뀌었을 때만' 쓰기 */
class FakeServer implements CloudApi {
  docs = new Map<string, CloudDoc>();
  writes = 0;
  down = false;
  /** 쓰기는 됐는데 답이 안 옴 */
  loseReply = false;
  async read(uid: string) {
    if (this.down) throw new Error('끊김');
    return this.docs.get(uid) ?? null;
  }
  async write(uid: string, _t: string, json: string, version: number, rev: string | null) {
    if (this.down) throw new Error('끊김');
    if ((this.docs.get(uid)?.rev ?? null) !== rev) throw new CloudConflict('x');
    const next = `r${++this.writes}`;
    this.docs.set(uid, { rev: next, json, version, at: 1000 });
    if (this.loseReply) throw new Error('답 없음');
    return next;
  }
}

/** 폰 한 대 */
class Phone {
  save: SaveData = createEmptySave();
  mem = new Map<string, string>();
  account: string | null = null;
  time = 0;
  cloud!: CloudSync;
  constructor(public server: FakeServer) {
    this.boot();
  }
  /** 게임을 껐다 켬 (저장은 다시 읽음) */
  boot() {
    this.save = normalizeSave(copy(sealSave(this.save)));
    const auth: CloudAuth = {
      current: async () => (this.account ? { uid: this.account, label: this.account } : null),
      login: async () => ({ uid: (this.account ??= 'me'), label: this.account }),
      logout: async () => void (this.account = null),
      token: async () => 't',
    };
    const mem = { getItem: (k: string) => this.mem.get(k) ?? null, setItem: (k: string, v: string) => void this.mem.set(k, v), removeItem: (k: string) => void this.mem.delete(k) };
    this.cloud = new CloudSync(this.server, auth, { get: () => this.save, replace: async (s) => void (this.save = s), before: () => undefined }, mem, () => this.time);
  }
  play(level: number) {
    this.save.characters[0] ??= createCharacter('용사', 'a', 'mage');
    this.save.characters[0].level = level;
    this.cloud.onPersist();
  }
  get level() {
    return this.save.characters[0]?.level ?? 0;
  }
}

describe('서버 저장: 어느 쪽을 쓸지', () => {
  it('폰 하나로만 하면 한 번도 묻지 않는다', async () => {
    const p = new Phone(new FakeServer());
    p.play(5);
    expect(await p.cloud.login()).toBe('upload');
    for (let lv = 6; lv < 12; lv++) {
      p.play(lv);
      if (lv % 2) await p.cloud.push();
      p.boot();
      expect(['same', 'upload']).toContain(await p.cloud.start());
      expect([p.level, p.cloud.ask]).toEqual([lv, null]);
    }
  });

  it('폰을 번갈아 써도 다 올렸으면 알아서 이어진다', async () => {
    const sv = new FakeServer();
    const a = new Phone(sv);
    const b = new Phone(sv);
    a.play(5);
    await a.cloud.login();
    expect(await b.cloud.login()).toBe('download');
    expect(b.level).toBe(5);
    b.play(9);
    await b.cloud.push();
    // 올린 뒤 내용은 같은데 저장만 한 번 더 불린 경우 (나갈 때 저장이 겹침)
    a.cloud.onPersist();
    a.boot();
    expect(await a.cloud.start()).toBe('download');
    expect(a.level).toBe(9);
  });

  it('두 폰에서 따로 진행했을 때만 묻고, 고른 쪽만 남는다', async () => {
    for (const pick of ['server', 'local'] as const) {
      const sv = new FakeServer();
      const a = new Phone(sv);
      const b = new Phone(sv);
      a.play(5);
      await a.cloud.login();
      await b.cloud.login();
      a.play(20);
      await a.cloud.push();
      b.play(8);
      // 플레이 중에는 덮어쓰지 않고 알리기만
      const note = vi.fn();
      b.cloud.notice = note;
      expect(await b.cloud.push()).toBe(false);
      expect([note.mock.calls.length, b.level, JSON.parse(sv.docs.get('me')!.json).characters[0].level]).toEqual([1, 8, 20]);
      b.boot();
      expect(await b.cloud.start()).toBe('ask');
      expect(b.cloud.ask!.server!.characters[0]!.level).toBe(20);
      expect(await b.cloud.resolve(pick)).toBe(true);
      const want = pick === 'server' ? 20 : 8;
      expect([b.level, JSON.parse(sv.docs.get('me')!.json).characters[0].level]).toEqual([want, want]);
      b.boot();
      expect(await b.cloud.start()).toBe('same');
    }
  });

  it('보냈는데 답을 못 받았어도 내가 올린 것인 줄 안다', async () => {
    const sv = new FakeServer();
    const p = new Phone(sv);
    p.play(5);
    await p.cloud.login();
    p.play(6);
    sv.loseReply = true;
    expect(await p.cloud.push()).toBe(false);
    sv.loseReply = false;
    p.play(7);
    expect(await p.cloud.push()).toBe(true);
    // 껐다 켠 경우도
    p.play(8);
    sv.loseReply = true;
    await p.cloud.push();
    sv.loseReply = false;
    p.play(9);
    p.boot();
    expect(await p.cloud.start()).toBe('upload');
    expect(JSON.parse(sv.docs.get('me')!.json).characters[0].level).toBe(9);
  });

  it('인터넷이 안 되면 이 기기 저장으로 하고, 되면 올린다', async () => {
    const sv = new FakeServer();
    const p = new Phone(sv);
    p.play(5);
    await p.cloud.login();
    sv.down = true;
    p.boot();
    expect([await p.cloud.start(), p.cloud.state, p.level]).toEqual([null, 'offline', 5]);
    p.play(6);
    expect(await p.cloud.push(true)).toBe(false);
    sv.down = false;
    p.cloud.tick();
    expect(await p.cloud.push()).toBe(true);
    expect(JSON.parse(sv.docs.get('me')!.json).characters[0].level).toBe(6);
  });

  it('늦게 온 서버 답이 하던 저장을 바꾸지 않는다', async () => {
    const sv = new FakeServer();
    const a = new Phone(sv);
    const b = new Phone(sv);
    a.play(5);
    await a.cloud.login();
    await b.cloud.login();
    a.play(9);
    await a.cloud.push();
    let go: () => void = () => undefined;
    const real = sv.read.bind(sv);
    sv.read = async (u) => {
      await new Promise<void>((r) => (go = r));
      return real(u);
    };
    b.boot();
    expect(await b.cloud.start(10)).toBeNull();
    go();
    await new Promise((r) => setTimeout(r, 5));
    expect(b.level).toBe(5);
  });

  it('이 기기 저장이 지워졌으면 빈 저장을 올리지 않고 받는다', async () => {
    const p = new Phone(new FakeServer());
    p.play(5);
    await p.cloud.login();
    p.cloud.onPersist();
    p.save = createEmptySave();
    p.boot();
    expect(await p.cloud.start()).toBe('download');
    expect(p.level).toBe(5);
  });

  it('더 새로운 게임이 올린 저장은 건드리지 않는다', async () => {
    const sv = new FakeServer();
    const p = new Phone(sv);
    p.play(5);
    await p.cloud.login();
    sv.docs.set('me', { rev: 'z', json: '{"새모양":1}', version: SAVE_VERSION + 1, at: 0 });
    p.play(6);
    p.boot();
    expect(await p.cloud.start()).toBe('newer');
    expect(await p.cloud.push(true)).toBe(false);
    expect(sv.docs.get('me')!.rev).toBe('z');
  });

  it('다른 계정으로 하던 캐릭터는 말없이 옮기지 않는다', () => {
    const link: CloudLink = { uid: 'a', rev: 'r1', dirty: true, seal: 's' };
    expect(decideSync('b', link, { has: true, seal: 'x' }, null, 7)).toBe('ask');
    expect(decideSync('b', null, { has: true, seal: 'x' }, null, 7)).toBe('upload');
    expect(decideSync('b', link, { has: true, seal: 'x' }, { rev: 'r9', seal: 'q', version: 7 }, 7)).toBe('ask');
  });
});

describe('서버 저장: 되돌리기 막기 · 아껴 쓰기', () => {
  it('파일로 불러온 옛 저장은 서버 저장을 덮지 못한다', async () => {
    const sv = new FakeServer();
    const p = new Phone(sv);
    p.play(5);
    const file = exportSave(p.save);
    await p.cloud.login();
    p.play(6);
    expect(await p.cloud.logout()).toBe(true);
    expect([p.level, p.cloud.link]).toEqual([0, null]);
    const r = importSave(file);
    if (!r.ok) throw new Error(r.reason);
    p.save = r.data;
    p.boot(); // 껐다 켜도 표시가 남음
    expect(await p.cloud.login()).toBe('ask');
    expect(p.cloud.canKeepLocal).toBe(false);
    expect(await p.cloud.resolve('local')).toBe(false);
    expect(await p.cloud.resolve('server')).toBe(true);
    expect(p.level).toBe(6);
  });

  it('서버에 닿지 않으면 로그아웃하지 않는다 (저장을 잃지 않게)', async () => {
    const sv = new FakeServer();
    const p = new Phone(sv);
    p.play(5);
    await p.cloud.login();
    p.play(6);
    sv.down = true;
    expect(await p.cloud.logout()).toBe(false);
    expect(p.level).toBe(6);
  });

  it('바뀐 게 없으면 서버에 쓰지 않고, 나갈 때는 간격을 지킨다', async () => {
    const sv = new FakeServer();
    const p = new Phone(sv);
    p.play(5);
    await p.cloud.login();
    const n = sv.writes;
    p.cloud.onPersist();
    await p.cloud.push(true);
    await p.cloud.push(true);
    expect(sv.writes).toBe(n);
    p.play(6);
    p.cloud.hide();
    await new Promise((r) => setTimeout(r, 5));
    expect(sv.writes).toBe(n);
    p.time = 60000;
    p.cloud.hide();
    await new Promise((r) => setTimeout(r, 5));
    expect(sv.writes).toBe(n + 1);
    p.play(7);
    p.time += 29 * 60000;
    p.cloud.tick();
    await new Promise((r) => setTimeout(r, 5));
    expect(sv.writes).toBe(n + 1);
    p.time += 60000;
    p.cloud.tick();
    await new Promise((r) => setTimeout(r, 5));
    expect(sv.writes).toBe(n + 2);
  });
});

describe('서버 저장: 담는 모양', () => {
  const full = () => {
    const s = createEmptySave();
    const mk = () => generateItem(50, 'rare', mathRng);
    s.stash = new Array(200).fill(null).map(mk);
    for (let i = 0; i < 3; i++) {
      const c = createCharacter('용사' + i, String(i), 'mage');
      c.inventory = c.inventory.map(mk);
      c.stash = c.stash.map(mk);
      s.characters[i] = c;
    }
    return s;
  };

  it('가득 찬 저장도 줄여서 담으면 규칙 크기 안이고 그대로 돌아온다', async () => {
    const s = full();
    const json = JSON.stringify(sealSave(s));
    const packed = await pack(json);
    // 나가는 순간에도 보내지려면 6만 글자 안 (넘어도 저장은 되지만 끄는 순간엔 못 보낼 수 있음)
    console.log('가득 찬 저장', json.length, '→', packed.length);
    expect(packed.length).toBeLessThan(900000);
    expect(await unpack(packed)).toBe(json);
    expect(await unpack(json)).toBe(json);
  });

  it('껐다 켜도 같은 저장이면 도장이 같다 (괜히 묻지 않게)', () => {
    const a = normalizeSave(copy(sealSave(full())));
    const b = normalizeSave(copy(sealSave(a)));
    expect(sealSave(b).seal).toBe(sealSave(a).seal);
  });

  it('서버에 보내는 모양: 조건·시간 도장·오류 구분', async () => {
    const calls: { url: string; body: { writes: { currentDocument: object; updateTransforms: object[]; update: { fields: object } }[] } }[] = [];
    let reply = new Response(JSON.stringify({ writeResults: [{ updateTime: 'T2' }] }));
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(init.body as string) });
      return reply;
    });
    expect(await firestoreApi.write('u', 't', '{}', 7, 'T1')).toBe('T2');
    const w = calls[0].body.writes[0];
    expect([w.currentDocument, w.updateTransforms, Object.keys(w.update.fields)]).toEqual([{ updateTime: 'T1' }, [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }], ['save', 'version']]);
    reply = new Response(JSON.stringify({ error: { status: 'FAILED_PRECONDITION' } }), { status: 400 });
    await expect(firestoreApi.write('u', 't', '{}', 7, null)).rejects.toBeInstanceOf(CloudConflict);
    reply = new Response(JSON.stringify({ error: { status: 'PERMISSION_DENIED' } }), { status: 403 });
    await expect(firestoreApi.write('u', 't', '{}', 7, null)).rejects.not.toBeInstanceOf(CloudConflict);
    vi.unstubAllGlobals();
  });
});
