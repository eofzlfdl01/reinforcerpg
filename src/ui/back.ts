// 뒤로 가기 (안드로이드 버튼·밀기): 지금 열린 창 하나를 닫아 바로 전 화면으로 (유저 결정).
// 닫을 게 없으면 한 번 알려 주고, 한 번 더 누르면 나간다.
// 웹 = 방문 기록에 발판을 몇 개 쌓아 두고 되돌아올 때 처리 / 앱 = MainActivity 가 window.__onBack() 을 부름.

/** 장면마다 창 말고 더 닫을 것 (큰 지도, 새 캐릭터 창 …). 닫았으면 true */
let sceneBack: (() => boolean) | null = null;
/** 나가기 직전에 할 일 (저장) */
let onLeave: () => void = () => undefined;

const LEAVE_MS = 2500;
const STEPS = 4;

export function setSceneBack(fn: (() => boolean) | null): void {
  sceneBack = fn;
}

function shown(id: string): HTMLElement | null {
  const el = document.getElementById(id);
  return el && el.style.display !== 'none' ? el : null;
}

/** 맨 위 창 하나를 닫는다. 닫을 것마다 이미 있는 '닫기' 단추를 대신 눌러서, 직접 누른 것과 똑같이 동작 */
export function closeTop(): boolean {
  const WINDOWS: [id: string, buttons: string[]][] = [
    ['lordvisit', ['[data-t="skip"]', '[data-t="later"]', '[data-t="ok"]']],
    ['guidepop', ['[data-t="later"]', '[data-t="ok"]']],
    ['tutorial', ['[data-t="next"]']],
    ['townpanel', ['button[data-a="closePopup"]', 'button[data-a="backTalk"]', '[data-a="close"]']],
    ['menu', ['button[data-a="closePopup"]', '[data-a="close"]']],
  ];
  for (const [id, buttons] of WINDOWS) {
    const win = shown(id);
    if (!win) continue;
    for (const b of buttons) {
      const el = win.querySelector<HTMLElement>(b);
      if (!el) continue;
      el.click();
      return true;
    }
    return true;
  }
  return sceneBack?.() ?? false;
}

let hintEl: HTMLDivElement | null = null;
let hintTimer = 0;
function showHint(): void {
  if (!hintEl) {
    hintEl = document.createElement('div');
    hintEl.id = 'backhint';
    hintEl.style.cssText = 'position:fixed;left:50%;bottom:16%;transform:translateX(-50%);z-index:30;padding:8px 18px;border:1px solid #5a4430;border-radius:8px;background:rgba(12,9,8,0.92);color:#e8d8b8;font:16px serif;pointer-events:none;white-space:nowrap';
    hintEl.textContent = '한 번 더 누르면 게임을 나가요 (저장됨)';
    document.body.appendChild(hintEl);
  }
  hintEl.style.display = 'block';
  window.clearTimeout(hintTimer);
  hintTimer = window.setTimeout(() => hintEl && (hintEl.style.display = 'none'), LEAVE_MS);
}

let lastRootBack = -1e9;
/** 앱에서 부름: 'exit' 이면 앱을 내린다 */
function onAppBack(): 'stay' | 'exit' {
  if (closeTop()) return 'stay';
  const now = Date.now();
  if (now - lastRootBack < LEAVE_MS) return 'exit';
  lastRootBack = now;
  onLeave();
  showHint();
  return 'stay';
}

const depthOfState = (): number => (history.state as { back?: number } | null)?.back ?? 0;

export function installBack(leave: () => void): void {
  onLeave = leave;
  (window as unknown as { __onBack: () => string }).__onBack = onAppBack;

  // 웹: 화면을 누를 때마다 발판을 채운다 (브라우저는 누른 적 없는 발판을 건너뛴다)
  document.addEventListener('pointerup', () => {
    const d = depthOfState();
    if (d < STEPS) history.pushState({ back: d + 1 }, '');
  }, { capture: true, passive: true });

  let ignore = false;
  window.addEventListener('popstate', () => {
    if (ignore) {
      ignore = false;
      return;
    }
    if (closeTop()) return;
    onLeave();
    showHint();
    // 남은 발판을 치워서, 다음에 누르면 정말 나가게
    const d = depthOfState();
    if (d > 0) {
      ignore = true;
      history.go(-d);
    }
  });

  // 전체화면이면 첫 뒤로 가기는 전체화면만 끈다 → 그때도 열린 창을 닫는다 (다음 터치에 다시 전체화면)
  document.addEventListener('fullscreenchange', () => {
    // 첫 화면은 빼고: 파일 고르기·글자판이 전체화면을 끄기도 해서 쓰던 창이 닫히면 안 됨
    if (!document.fullscreenElement && !document.hidden && !shown('title')) closeTop();
  });
}
