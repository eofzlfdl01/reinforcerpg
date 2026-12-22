// 오류 기록 + 멈춤 살리기.
// Phaser 는 한 프레임에서 오류가 나면 다음 프레임을 부르지 않아 화면이 영영 멈춘다 → 다시 돌리고, 계속 나면 다시 시작 창을 띄운다.
// 기록은 이 기기에만 남는다. [ONLINE] 앱에서는 오류 모으는 서비스로 자동 전송하는 자리.

import type Phaser from 'phaser';

const KEY = 'darkreinforce_errors';
const KEEP = 20;
/** 이 시간(초) 안에 이만큼 넘게 멈추면 살리기를 포기하고 다시 시작 창 */
const REVIVE = { windowSec: 10, max: 5, checkMs: 400 };

export interface ErrorEntry {
  at: string;
  version: string;
  where: string;
  msg: string;
  stack: string;
  /** 같은 오류가 이어서 난 횟수 */
  n: number;
}

export function readErrors(): ErrorEntry[] {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}

/** 목록에 넣기: 바로 앞과 같은 오류면 횟수만, 오래된 것은 버림 */
export function addError(list: ErrorEntry[], e: Omit<ErrorEntry, 'n'>): ErrorEntry[] {
  const last = list[list.length - 1];
  if (last && last.msg === e.msg && last.version === e.version && last.where === e.where) return [...list.slice(0, -1), { ...last, at: e.at, n: last.n + 1 }];
  return [...list, { ...e, n: 1 }].slice(-KEEP);
}

/** 붙여 넣어 보낼 글 (이름 같은 개인 정보는 안 들어감) */
export function errorReport(): string {
  const list = readErrors();
  if (!list.length) return '오류 없음';
  return [navigator.userAgent, `${innerWidth}×${innerHeight}`, ...list.map((e) => `[${e.at}] ${e.version} ${e.where} ×${e.n}\n${e.msg}\n${e.stack}`)].join('\n\n');
}

export function installErrorLog(game: Phaser.Game, where: () => string): void {
  let checking = false;
  /** 확인하는 동안 또 오류가 났는지 (살리자마자 다시 멈춘 것을 놓치지 않게) */
  let again = false;
  let revived: number[] = [];

  const record = (err: unknown, fallback: string) => {
    try {
      const e = err instanceof Error ? err : null;
      const entry = { at: new Date().toISOString().slice(0, 19), version: __ASSET_V__, where: where(), msg: String(e?.message ?? err ?? fallback).slice(0, 300), stack: (e?.stack ?? '').split('\n').slice(0, 6).join('\n').slice(0, 900) };
      localStorage.setItem(KEY, JSON.stringify(addError(readErrors(), entry)));
    } catch {
      /* 기록을 못 해도 게임은 계속 */
    }
  };

  const check = () => {
    if (checking) {
      again = true;
      return;
    }
    checking = true;
    again = false;
    const frame = game.loop.frame;
    window.setTimeout(() => {
      checking = false;
      if (again) return check();
      if (document.hidden || game.loop.frame !== frame) return;
      const now = Date.now();
      revived = revived.filter((t) => now - t < REVIVE.windowSec * 1000);
      if (revived.length >= REVIVE.max) return showCrash();
      revived.push(now);
      game.loop.sleep();
      game.loop.wake();
    }, REVIVE.checkMs);
  };

  window.addEventListener('error', (e) => {
    // 그림·소리를 못 받은 것은 여기로 안 옴 (window 까지 올라오지 않음)
    record(e.error, e.message);
    check();
  });
  window.addEventListener('unhandledrejection', (e) => record(e.reason, '약속 실패'));
}

function showCrash(): void {
  if (document.getElementById('crash')) return;
  const el = document.createElement('div');
  el.id = 'crash';
  el.style.cssText = 'position:fixed;inset:0;z-index:50;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:rgba(6,4,4,0.93);color:#e8d8b8;font:17px serif;text-align:center;padding:20px';
  const btn = 'padding:10px 24px;font:17px serif;color:#fff0dc;background:#4a2016;border:1px solid #a06a40;border-radius:8px';
  el.innerHTML = `<div style="font-size:22px;color:#f0c890">문제가 생겨서 게임이 멈췄어요</div><div>마지막으로 저장된 곳부터 이어서 할 수 있어요.</div>
    <button data-c="again" style="${btn}">다시 시작</button><button data-c="copy" style="${btn};font-size:13px;padding:6px 14px;background:#1c1613">오류 내용 복사</button>`;
  el.onclick = (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (b?.dataset.c === 'again') location.reload();
    else if (b?.dataset.c === 'copy') void navigator.clipboard?.writeText(errorReport()).then(() => (b.textContent = '복사했어요'), () => undefined);
  };
  document.body.appendChild(el);
}
