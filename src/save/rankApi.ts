// 순위 읽고 쓰기 (Firestore REST): ranks/{몇째 주}/hard/{uid}. 규칙은 firestore.rules

import { call, NAME, URL_BASE } from './cloudApi';
import { RANK } from '../data/rank';
import type { RankEntry } from '../core/rank';

export type RawRow = { uid: string; name?: unknown; cls?: unknown; lv?: unknown; sec?: unknown; gear?: unknown };
/** 규칙에 막힘 (더 느린 기록, 너무 빨리 또 올림, 막힌 사람 …) */
export class RankDenied extends Error {}

export interface RankApi {
  /** 빠른 순서로 n명 */
  top(week: number, n: number, token: string): Promise<RawRow[]>;
  /** 내 기록 (없으면 null) */
  mine(week: number, uid: string, token: string): Promise<number | null>;
  submit(week: number, uid: string, e: RankEntry, token: string): Promise<void>;
}

type Val = { stringValue?: string; integerValue?: string; doubleValue?: number };
const plain = (v?: Val): unknown => (v?.stringValue !== undefined ? v.stringValue : v?.integerValue !== undefined ? Number(v.integerValue) : v?.doubleValue);

export const firestoreRank: RankApi = {
  async top(week, n, token) {
    const body = JSON.stringify({ structuredQuery: { from: [{ collectionId: 'hard' }], orderBy: [{ field: { fieldPath: 'sec' }, direction: 'ASCENDING' }], limit: n } });
    const r = await call(`${URL_BASE}/ranks/${week}:runQuery`, token, { method: 'POST', body });
    if (!r.ok) throw new Error(`순위 읽기 ${r.status}`);
    const list = (await r.json()) as { document?: { name: string; fields: Record<string, Val> } }[];
    return list.flatMap(({ document: d }) => (d ? [{ uid: d.name.split('/').pop()!, name: plain(d.fields.name), cls: plain(d.fields.cls), lv: plain(d.fields.lv), sec: plain(d.fields.sec), gear: plain(d.fields.gear) }] : []));
  },

  async mine(week, uid, token) {
    const r = await call(`${URL_BASE}/ranks/${week}/hard/${uid}`, token);
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`순위 읽기 ${r.status}`);
    const sec = plain(((await r.json()) as { fields: Record<string, Val> }).fields.sec);
    return typeof sec === 'number' ? sec : null;
  },

  async submit(week, uid, e, token) {
    const fields: Record<string, Val> = {
      name: { stringValue: e.name },
      cls: { stringValue: e.cls },
      lv: { integerValue: String(e.lv) },
      sec: { doubleValue: e.sec },
      gear: { stringValue: e.gear },
      v: { integerValue: String(RANK.version) },
    };
    const body = JSON.stringify({ writes: [{ update: { name: `${NAME}/ranks/${week}/hard/${uid}`, fields }, updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }] }] });
    const r = await call(`${URL_BASE}:commit`, token, { method: 'POST', body });
    if (r.status === 403) throw new RankDenied('막힘');
    if (!r.ok) throw new Error(`순위 쓰기 ${r.status}`);
  },
};
