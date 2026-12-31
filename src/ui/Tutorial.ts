// 안내 팝업과 처음 조작 설명.
// 조작 설명은 진짜 버튼에 하나씩 테두리를 치고 한마디씩 (유저: 글만 다섯 장이라 무슨 말인지 모르겠음).

import type { WorldScene } from '../scenes/WorldScene';
import { makeOverlay } from './common';
import { placeSpot, SPOT_HTML } from './spot';

let guideRoot: HTMLDivElement | null = null;

const ICON = (file: string) => `<img src="${import.meta.env.BASE_URL}art/ui/${file}.png?v=${__ASSET_V__}" alt="">`;
/** 보상을 그림과 큰 숫자로. label = 앞에 붙는 작은 말 */
export function giftHtml(r: { gold?: number; stones?: number }, label = ''): string {
  const one = (icon: string, name: string, n: number) => `<span class="gift">${ICON(icon)}${name} <b>+${n.toLocaleString()}</b></span>`;
  return `<div class="gifts">${label ? `<small>${label}</small>` : ''}${r.stones ? one('ui_stone', '강화석', r.stones) : ''}${r.gold ? one('ui_gold', '골드', r.gold) : ''}</div>`;
}
/** 다음에 할 일: 창에서 가장 눈에 띄는 칸 */
export function todoHtml(text: string): string {
  return `<div class="todo"><small>다음 할 일</small>${text}</div>`;
}

/** 첫 걸음 안내 팝업: 할 일·보상을 한눈에 (확인을 누를 때까지 게임 멈춤). later = 그냥 닫는 두 번째 버튼, onOk = 확인을 누르면 할 일 */
export function showGuidePopup(w: WorldScene, title: string, lines: string[], opts: { ok?: string; later?: string; onOk?: () => void; onLater?: () => void } = {}): void {
  if (!guideRoot) guideRoot = makeOverlay('guidepop');
  const el = guideRoot;
  w.paused = true;
  el.innerHTML = `<div class="gp"><div class="gt">${title}</div>
    ${lines.map((l) => `<div class="ln">${l}</div>`).join('')}
    <div class="btns">${opts.later ? `<button data-t="later">${opts.later}</button>` : ''}<button class="main" data-t="ok">${opts.ok ?? '확인'}</button></div></div>`;
  el.onclick = (e) => {
    const t = (e.target as HTMLElement).closest('button')?.dataset.t;
    if (!t) return;
    el.style.display = 'none';
    w.paused = false;
    if (t === 'ok') opts.onOk?.();
    else opts.onLater?.();
  };
  el.style.display = 'flex';
}

export interface Spot {
  /** 밝게 남길 곳 (화면 px) */
  rect: () => DOMRect;
  text: string;
  /** 손가락이 끄는 모습을 보여 줌 */
  drag?: boolean;
}

/** 바로 넘어가지 않게: 뜨고 나서 이만큼 지나야 눌림 (ms) */
const TAP_WAIT = 350;

/** 한 곳씩 짚어 주기. 아무 데나 누르면 다음, 다 보면 onDone (그동안 게임 멈춤) */
export function showSpots(w: WorldScene, list: Spot[], onDone: () => void): void {
  document.getElementById('tutorial')?.remove();
  const el = document.createElement('div');
  el.id = 'tutorial';
  el.className = 'spotlay';
  el.innerHTML = `${SPOT_HTML}<div class="cover"></div><div class="finger"></div><div class="say"><div class="tx"></div><button class="go" data-t="next"></button></div>`;
  document.body.appendChild(el);
  let k = 0;
  let at = 0;
  const draw = () => {
    const s = list[k];
    const r = s.rect();
    el.querySelector('.tx')!.innerHTML = s.text;
    el.querySelector('.go')!.textContent = k < list.length - 1 ? '다음' : '알겠어요';
    placeSpot(el, r);
    const f = el.querySelector<HTMLElement>('.finger')!;
    f.style.cssText = s.drag ? `left:${r.left + r.width * 0.3}px;top:${r.top + r.height * 0.5}px;--go:${r.width * 0.4}px` : 'display:none';
  };
  const show = () => {
    at = performance.now();
    draw();
  };
  w.paused = true;
  window.addEventListener('resize', draw);
  for (const ev of ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click']) {
    el.addEventListener(ev, (e) => {
      e.stopPropagation();
      if (ev !== 'click' || performance.now() - at < TAP_WAIT) return;
      k++;
      if (k < list.length) return show();
      window.removeEventListener('resize', draw);
      el.remove();
      w.paused = false;
      onDone();
    });
  }
  show();
}
