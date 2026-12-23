// 서버 저장 맞추기. 평소 저장은 언제나 이 기기에 하고, 서버에는 가끔만 (data/online.ts CLOUD).
// 켤 때·로그인할 때 어느 쪽을 쓸지는 core/cloudSync.ts 가 정한다.

import { CLOUD } from '../data/online';
import { decideSync, type CloudLink, type SyncAct } from '../core/cloudSync';
import { createEmptySave, normalizeSave, SAVE_VERSION, type SaveData } from '../core/save';
import { sealSave } from '../core/saveSeal';
import { CloudConflict, type CloudApi } from './cloudApi';
import type { CloudAuth, CloudUser } from './cloudAuth';

const LINK = 'darkreinforce_cloud';
const AT = 'darkreinforce_at';

export interface CloudHost {
  get(): SaveData;
  /** 저장을 통째로 바꾸고 이 기기에 저장 (바뀌기 전 것은 하나 남겨 둠) */
  replace(s: SaveData): Promise<void>;
  /** 저장하기 바로 전에 할 일 (하던 균열 담기) */
  before(): void;
}

interface Mem {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

/** guest = 로그인 안 함 / ok / offline = 인터넷 안 됨 / expired = 다시 로그인해야 함 / conflict = 다른 기기에서 진행함 / newer = 게임이 옛 버전 */
export type CloudState = 'guest' | 'ok' | 'offline' | 'expired' | 'conflict' | 'newer';

const hasAny = (s: SaveData): boolean => s.characters.some(Boolean) || s.stash.some(Boolean) || s.stashGold > 0;

export class CloudSync {
  user: CloudUser | null = null;
  state: CloudState = 'guest';
  /** 골라야 하는 두 저장 (둘 다 진행했을 때) */
  ask: { server: SaveData | null; serverAt: number; localAt: number; rev: string | null; seal: string } | null = null;
  /** 마지막으로 서버와 맞은 때 */
  syncedAt = 0;
  /** 플레이 중 알려야 할 일 */
  notice: ((msg: string) => void) | null = null;
  private edits = 0;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private api: CloudApi, private auth: CloudAuth, private host: CloudHost, private mem: Mem, private now: () => number = Date.now) {
    if (this.link) this.state = 'offline';
  }

  // ───────── 이 기기의 기억 ─────────

  get link(): CloudLink | null {
    try {
      return JSON.parse(this.mem.getItem(LINK) ?? 'null') as CloudLink | null;
    } catch {
      return null;
    }
  }

  private setLink(l: CloudLink | null): void {
    try {
      if (l) this.mem.setItem(LINK, JSON.stringify(l));
      else this.mem.removeItem(LINK);
    } catch {
      /* 저장 공간 없음: 다음에 다시 비교 */
    }
  }

  /** 이 기기에 저장할 때마다 */
  onPersist(): void {
    this.edits++;
    try {
      this.mem.setItem(AT, String(this.now()));
    } catch {
      /* 없어도 됨 */
    }
    const l = this.link;
    if (l && !l.dirty) this.setLink({ ...l, dirty: true });
  }

  // ───────── 켤 때 · 로그인 ─────────

  /** 게임을 켤 때: 로그인해 둔 사람이면 서버와 맞춘다. 오래 걸리면 이 기기 저장으로 그냥 시작 */
  async start(waitMs = CLOUD.startWait * 1000): Promise<SyncAct | null> {
    if (!this.link) return null;
    const live = { on: true };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<null>((r) => (timer = setTimeout(() => r(null), waitMs)));
    const act = await Promise.race([this.open(live), late]);
    clearTimeout(timer);
    // 늦게 온 답이 플레이 중인 저장을 바꾸지 않게
    live.on = false;
    return act;
  }

  private async open(live: { on: boolean }): Promise<SyncAct | null> {
    try {
      this.user = await this.auth.current();
      if (!this.user) {
        this.state = 'expired';
        return null;
      }
      return await this.check(live);
    } catch {
      this.state = 'offline';
      return null;
    }
  }

  /** 로그인 창을 띄우고, 되면 서버와 맞춘다 */
  async login(): Promise<SyncAct | null> {
    this.user = await this.auth.login();
    try {
      return await this.check({ on: true });
    } catch {
      this.state = 'offline';
      return null;
    }
  }

  /** 로그인했지만 저장을 안 고르고 취소: 이 기기 저장은 그대로 두고 로그인만 푼다 */
  async cancelLogin(): Promise<void> {
    this.ask = null;
    await this.auth.logout().catch(() => undefined);
    this.user = null;
    this.state = this.link ? 'expired' : 'guest';
  }

  /** 로그아웃: 다 올린 뒤 이 기기에서는 비운다 (다른 사람이 이 폰을 써도 섞이지 않게). 못 올렸으면 안 함 */
  async logout(): Promise<boolean> {
    if (!(await this.push(true))) return false;
    await this.auth.logout();
    this.setLink(null);
    this.user = null;
    this.state = 'guest';
    await this.host.replace(createEmptySave());
    return true;
  }

  private async check(live: { on: boolean }): Promise<SyncAct> {
    const uid = this.user!.uid;
    const doc = await this.api.read(uid, await this.auth.token());
    const raw = doc && doc.version <= SAVE_VERSION ? (JSON.parse(doc.json) as { seal?: string }) : null;
    const seal = raw?.seal ?? '';
    const local = this.host.get();
    const act = decideSync(uid, this.link, { has: hasAny(local), seal: sealSave(local).seal }, doc && { rev: doc.rev, seal, version: doc.version }, SAVE_VERSION);
    if (!live.on) return act;
    this.ask = null;
    this.state = 'ok';
    if (act === 'newer') this.state = 'newer';
    else if (act === 'ask') {
      this.state = 'conflict';
      this.ask = { server: raw ? normalizeSave(raw) : null, serverAt: doc?.at ?? 0, localAt: Number(this.mem.getItem(AT) ?? 0), rev: doc?.rev ?? null, seal };
    } else if (act === 'download') {
      await this.host.replace(normalizeSave(raw));
      this.synced(uid, doc!.rev, seal, false);
    } else {
      // 올릴 것은 서버에 있는 것 위에 이어서
      this.synced(uid, doc?.rev ?? null, seal, act === 'upload');
      if (act === 'upload') await this.push(true);
    }
    return act;
  }

  private synced(uid: string, rev: string | null, seal: string, dirty: boolean): void {
    // 안 바뀐 채 끝난 보내기가 늦게 도착해도 내가 올린 것인 줄 알게 tried 는 남겨 둠
    const old = this.link;
    this.setLink({ uid, rev, seal, dirty, ...(dirty && old?.uid === uid && old.tried ? { tried: old.tried } : {}) });
    this.syncedAt = this.now();
  }

  /** 둘 중 하나를 고름. 서버 것을 고르면 게임을 다시 불러와야 함 */
  async resolve(pick: 'server' | 'local'): Promise<boolean> {
    const a = this.ask;
    if (!a || !this.user) return false;
    this.ask = null;
    this.state = 'ok';
    if (pick === 'server') {
      await this.host.replace(a.server ?? createEmptySave());
      this.synced(this.user.uid, a.rev, a.seal, false);
      return true;
    }
    this.synced(this.user.uid, a.rev, a.seal, true);
    return this.push(true);
  }

  // ───────── 올리기 ─────────

  /** 누구인지 알게 (켤 때 인터넷이 안 됐으면 이제 다시) */
  private async known(): Promise<boolean> {
    if (this.user) return true;
    if (!this.link) return false;
    try {
      this.user = await this.auth.current();
    } catch {
      this.state = 'offline';
      return false;
    }
    if (!this.user) this.state = 'expired';
    return !!this.user;
  }

  /** 순위에 쓰는 로그인 정보. 저장이 갈라졌거나(고르기 전) 로그인 안 했으면 null */
  async who(): Promise<{ uid: string; token: string } | null> {
    if (this.ask || !(await this.known()) || !this.user || this.link?.uid !== this.user.uid) return null;
    return { uid: this.user.uid, token: await this.auth.token() };
  }

  /** 서버에 올린다 (겹쳐 불러도 차례대로). 올렸거나 올릴 게 없으면 true. force = 안 바뀌었다고 해도 확인 */
  push(force = false): Promise<boolean> {
    const run = this.queue.then(() => this.send(force));
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async send(force: boolean, again = true): Promise<boolean> {
    const l = this.link;
    if (!l || !(await this.known()) || !this.user) return false;
    if (l.uid !== this.user.uid || this.ask || this.state === 'conflict' || this.state === 'newer') return false;
    if (!l.dirty && !force) return true;
    const mark = this.edits;
    this.host.before();
    const save = this.host.get();
    const sealed = sealSave(save);
    if (sealed.seal === l.seal && l.rev) {
      this.setLink({ ...l, dirty: this.edits !== mark });
      this.state = 'ok';
      return true;
    }
    this.setLink({ ...l, tried: sealed.seal });
    try {
      const rev = await this.api.write(l.uid, await this.auth.token(), JSON.stringify(sealed), SAVE_VERSION, l.rev);
      this.synced(l.uid, rev, sealed.seal, this.edits !== mark);
      this.state = 'ok';
      return true;
    } catch (e) {
      if (!(e instanceof CloudConflict)) {
        this.state = 'offline';
        return false;
      }
      // 지난번에 보낸 것이 사실은 도착해 있었으면 이어서 올린다
      const doc = await this.api.read(l.uid, await this.auth.token()).catch(() => undefined);
      if (doc === undefined) {
        this.state = 'offline';
        return false;
      }
      const seal = doc && doc.version <= SAVE_VERSION ? ((JSON.parse(doc.json) as { seal?: string }).seal ?? '') : '';
      if (again && (!doc || (seal && [l.tried, l.seal, sealed.seal].includes(seal)))) {
        this.setLink({ ...l, rev: doc?.rev ?? null, seal });
        return this.send(true, false);
      }
      this.state = 'conflict';
      this.notice?.('다른 기기에서도 이 계정으로 진행했어요. 게임을 껐다 켜면 고를 수 있어요');
      return false;
    }
  }

  /** 1분마다: 오래 안 올렸거나 지난번에 못 올렸으면 올림 */
  tick(): void {
    if (this.link?.dirty && (this.state === 'offline' || this.now() - this.syncedAt >= CLOUD.every * 1000)) void this.push();
  }

  /** 다른 앱으로 나가거나 끌 때 */
  hide(): void {
    if (this.link?.dirty && this.now() - this.syncedAt >= CLOUD.hideGap * 1000) void this.push();
  }
}
