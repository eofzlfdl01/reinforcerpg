// 서버 저장 칸 읽고 쓰기 (Firestore REST). 한 사람당 문서 하나 saves/{uid}. 규칙은 firestore.rules
// 쓸 때는 "내가 본 뒤로 안 바뀌었을 때만" 조건을 걸어서 다른 기기가 올린 것을 덮어쓰지 않는다.

import { CLOUD, FIREBASE } from '../data/online';

export interface CloudDoc {
  rev: string;
  /** 저장 글자 (JSON) */
  json: string;
  version: number;
  /** 올린 때 (ms) */
  at: number;
}

export interface CloudApi {
  read(uid: string, token: string): Promise<CloudDoc | null>;
  /** 새 rev 를 돌려줌. rev = null 이면 아직 없을 때만 */
  write(uid: string, token: string, json: string, version: number, rev: string | null): Promise<string>;
}

/** 다른 기기가 먼저 올렸음 */
export class CloudConflict extends Error {}

export const NAME = `projects/${FIREBASE.projectId}/databases/(default)/documents`;
export const URL_BASE = `https://firestore.googleapis.com/v1/${NAME}`;
const GZ = 'gz1:';

async function pipe(bytes: Uint8Array, t: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const body = new Blob([bytes as BlobPart]).stream().pipeThrough(t as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
  return new Uint8Array(await new Response(body).arrayBuffer());
}

/** 저장 글자를 줄여서 담음 (1/10 쯤: 데이터 요금·저장 공간을 아끼고, 나가는 순간에도 빨리 보내짐) */
export async function pack(json: string): Promise<string> {
  if (typeof CompressionStream === 'undefined') return json;
  const b = await pipe(new TextEncoder().encode(json), new CompressionStream('gzip'));
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return GZ + btoa(s);
}

export async function unpack(text: string): Promise<string> {
  if (!text.startsWith(GZ)) return text;
  const b = Uint8Array.from(atob(text.slice(GZ.length)), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(await pipe(b, new DecompressionStream('gzip')));
}

export async function call(url: string, token: string, init: RequestInit = {}): Promise<Response> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), CLOUD.timeout * 1000);
  try {
    return await fetch(url, { ...init, signal: stop.signal, cache: 'no-store', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } });
  } finally {
    clearTimeout(timer);
  }
}

export const firestoreApi: CloudApi = {
  async read(uid, token) {
    const r = await call(`${URL_BASE}/saves/${uid}`, token);
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`서버 읽기 ${r.status}`);
    const d = (await r.json()) as { updateTime: string; fields: { save: { stringValue: string }; version: { integerValue: string } } };
    return { rev: d.updateTime, json: await unpack(d.fields.save.stringValue), version: Number(d.fields.version.integerValue), at: Date.parse(d.updateTime) };
  },

  async write(uid, token, json, version, rev) {
    const body = JSON.stringify({
      writes: [
        {
          update: { name: `${NAME}/saves/${uid}`, fields: { save: { stringValue: await pack(json) }, version: { integerValue: String(version) } } },
          updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
          currentDocument: rev ? { updateTime: rev } : { exists: false },
        },
      ],
    });
    // 게임을 끄는 순간에도 끝까지 보내지게 (64KB 까지만 됨)
    const r = await call(`${URL_BASE}:commit`, token, { method: 'POST', body, keepalive: body.length < 60000 });
    if (r.ok) return ((await r.json()) as { writeResults: { updateTime: string }[] }).writeResults[0].updateTime;
    const err = ((await r.json().catch(() => null)) as { error?: { status?: string } } | null)?.error?.status;
    if (err === 'FAILED_PRECONDITION' || err === 'ALREADY_EXISTS' || err === 'NOT_FOUND') throw new CloudConflict(err);
    throw new Error(`서버 쓰기 ${r.status} ${err ?? ''}`);
  },
};
