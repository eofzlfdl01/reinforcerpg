// 균열 주간 순위 받아 오기·올리기. 서버를 아끼려고 한 번 받은 것은 잠시 다시 쓴다 (data/rank.ts).
// 로그인한 사람만 (게스트는 서버를 안 씀, 유저 결정)

import { rankEntry, rankScore, readRow, type RankRow } from '../core/rank';
import { riftWeek } from '../core/riftWeek';
import type { SaveData } from '../core/save';
import { RANK, STATUES } from '../data/rank';
import { RankDenied, type RankApi, type RawRow } from './rankApi';

const CACHE = 'darkreinforce_rank';
interface Got {
  week: number;
  at: number;
  rows: RawRow[];
}

export interface RankHost {
  save(): SaveData;
  persist(): void;
  /** 로그인한 사람 (아니면 null) */
  who(): Promise<{ uid: string; token: string } | null>;
}

export class RankBoard {
  private busy = false;
  /** 이번에 켠 동안 규칙에 막힌 횟수 (자꾸 두드리지 않게) */
  private denied = 0;
  private running = new Map<string, Promise<RankRow[]>>();

  constructor(private api: RankApi, private host: RankHost, private mem: { getItem(k: string): string | null; setItem(k: string, v: string): void }, private now: () => number = Date.now) {}

  private cache(): Record<string, Got | undefined> {
    try {
      return (JSON.parse(this.mem.getItem(CACHE) ?? '{}') as Record<string, Got> | null) ?? {};
    } catch {
      return {};
    }
  }

  private keep(key: string, g: Got | undefined): void {
    this.mem.setItem(CACHE, JSON.stringify({ ...this.cache(), [key]: g }));
  }

  private rows(raw: RawRow[]): RankRow[] {
    return raw.flatMap((r) => readRow(r.uid, r) ?? []).sort((a, b) => rankScore(b) - rankScore(a));
  }

  /** key 칸에 받아 둔 게 아직 새것이면 그것을, 아니면 서버에서. 같은 걸 겹쳐 부르면 한 번만 감 */
  private load(key: string, week: number, n: number, ttl: number): Promise<RankRow[]> {
    const c = this.cache()[key];
    const age = c ? this.now() - c.at : 0;
    if (c && c.week === week && age >= 0 && age < ttl * 1000 && Array.isArray(c.rows)) return Promise.resolve(this.rows(c.rows));
    const id = `${key}:${week}`;
    const old = this.running.get(id);
    if (old) return old;
    const run = (async () => {
      const me = await this.host.who();
      if (!me) throw new Error('로그인 안 됨');
      const rows = await this.api.top(week, n, me.token);
      this.keep(key, { week, at: this.now(), rows });
      return this.rows(rows);
    })().finally(() => this.running.delete(id));
    this.running.set(id, run);
    return run;
  }

  /** 순위판: 이번 주 위에서부터 */
  board(): Promise<RankRow[]> {
    return this.load('board', riftWeek(this.now()), RANK.top, RANK.boardCache);
  }

  /** 단상: 이번 주 1·2·3등. 아직 아무도 없으면 지난주 */
  async statues(): Promise<{ rows: RankRow[]; last: boolean }> {
    const week = riftWeek(this.now());
    const rows = await this.load('statue', week, STATUES.count, RANK.statueCache);
    if (rows.length) return { rows, last: false };
    return { rows: await this.load('last', week - 1, STATUES.count, RANK.lastWeekCache), last: true };
  }

  /** 올릴 기록이 있으면 올린다. 올렸으면 몇 등인지 (순위판 밖이면 0), 안 올렸으면 null */
  async submit(): Promise<number | null> {
    const week = riftWeek(this.now());
    if (this.busy || this.denied >= 3 || !rankEntry(this.host.save(), week)) return null;
    this.busy = true;
    try {
      const me = await this.host.who();
      const save = this.host.save();
      const e = me && rankEntry(save, week);
      if (!me || !e) return null;
      try {
        await this.api.submit(week, me.uid, e, me.token);
      } catch (err) {
        if (!(err instanceof RankDenied)) return null; // 인터넷: 다음에 다시
        this.denied++;
        // 다른 기기에서 더 좋은 기록을 이미 올렸으면 그걸로 끝
        const had = await this.api.mine(week, me.uid, me.token);
        if (had !== null && had >= rankScore(e)) this.sent(save, week, had);
        return null;
      }
      this.sent(save, week, rankScore(e));
      this.keep('board', undefined);
      this.keep('statue', undefined);
      return (await this.board()).findIndex((r) => r.uid === me.uid) + 1;
    } catch {
      return null;
    } finally {
      this.busy = false;
    }
  }

  private sent(save: SaveData, week: number, score: number): void {
    save.rankSent = { week, score };
    this.host.persist();
  }
}
