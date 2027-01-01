// 군주가 마을에 온 장면의 창과 글자: 눌리지 않는 클리어 창 → 금 → 두 쪽으로 찢김 → 대사 → 큰 글자 → 진짜 창.
// 그림(군주·틈·땅)은 게임 화면(scenes/lordVisit.ts)이 그리고, 여기는 그 위에 얹히는 것만.

import { GRADES } from '../data/items';
import { VISIT_TEXT as T } from '../data/lordVisit';
import type { Item } from '../core/items';
import { Settings } from '../game/settings';
import { itemIconUrl } from '../render/icons';
import { esc, makeOverlay } from './common';

/** 창이 갈라지는 선 (창 크기의 %), 위에서 아래로 */
const SEAM: [number, number][] = [[53, -9], [50, 4], [55, 15], [47, 27], [52, 40], [45, 52], [53, 63], [47, 76], [51, 90], [47, 109]];
/** 확인을 누를 때마다 번지는 금 (창 크기의 %). 단추에서 시작한다 */
const CRACKS: [number, number][][][] = [
  [[[50, 86], [44, 74], [47, 63], [40, 52]], [[50, 86], [57, 77], [55, 69]]],
  [[[40, 52], [29, 46], [25, 33], [14, 27]], [[55, 69], [66, 62], [71, 49], [83, 44]], [[44, 74], [33, 78], [27, 90]]],
  [[[14, 27], [6, 20], [-2, 22]], [[83, 44], [91, 35], [102, 33]], [[71, 49], [68, 31], [75, 14], [72, -3]], [[66, 62], [78, 74], [86, 92]]],
];
const clip = (left: boolean): string => `polygon(${[...(left ? [[-12, -14]] : [[112, -14]]), ...SEAM, ...(left ? [[-12, 114]] : [[112, 114]])].map(([x, y]) => `${x}% ${y}%`).join(',')})`;
/** 금 하나: 번지는 빛(굵고 옅은 줄 둘, 아이폰은 선에 빛 번짐 효과를 못 준다) + 어두운 틈 + 새어 나오는 빛. W·H = 창 크기 (픽셀) */
const line = (p: [number, number][], W: number, H: number): string => ['h', 'h2', 'd', 'g', 'c'].map((k) => `<polyline class="${k}" pathLength="1" points="${p.map(([x, y]) => `${((x * W) / 100).toFixed(1)},${((y * H) / 100).toFixed(1)}`).join(' ')}"/>`).join('');

export class LordStage {
  private root = makeOverlay('lordvisit');
  private win: HTMLElement | null = null;
  private halves: HTMLElement[] = [];
  private stage = 0;
  private sayT = 0;

  /** 맨 처음의 창. press = 확인을 눌렀을 때 (닫히지 않는다) */
  clear(gift: Item | null, weaponIcon: string, press: () => void): void {
    const g = gift ? `<img src="${itemIconUrl(gift)}" alt=""><span style="color:${GRADES[gift.grade].color}">${esc(gift.name)}</span>` : `<img src="${weaponIcon}" alt=""><span style="color:${GRADES.unique.color}">${T.clear.giftAny}</span>`;
    const gp = `<div class="gp"><div class="gt">${T.clear.title}</div><div class="ln">${T.clear.line}</div>
      <div class="ln gifts"><small>${T.clear.gift}</small><span class="gift">${g}</span></div>
      <div class="ln">${T.clear.next}</div><div class="btns"><button class="main" data-t="ok">확인</button></div></div>`;
    this.root.innerHTML = `<div class="shade"></div><div class="win">${gp}<svg class="cracks"></svg></div>`;
    this.root.style.display = 'flex';
    const w = (this.win = this.root.querySelector<HTMLElement>('.win')!);
    const [W, H] = [w.offsetWidth, w.offsetHeight];
    w.querySelector('svg')!.innerHTML = CRACKS.map((c, i) => `<g class="s${i + 1}">${c.map((p) => line(p, W, H)).join('')}</g>`).join('') + `<g class="seam">${line(SEAM, W, H)}</g>`;
    this.halves = [];
    this.stage = 0;
    this.root.onclick = (e) => {
      if ((e.target as HTMLElement).closest('[data-t="ok"]')) press();
    };
  }

  /** 금이 한 단계 더 번지며 창이 덜컥인다 */
  crack(): void {
    const w = this.win;
    if (!w) return;
    this.stage = Math.min(CRACKS.length, this.stage + 1);
    w.classList.add(`c${this.stage}`);
    if (Settings.shake) w.animate([{ transform: 'none' }, { transform: 'translate(-7px,2px) rotate(-0.5deg)' }, { transform: 'translate(6px,-2px) rotate(0.4deg)' }, { transform: 'translate(-3px,1px)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
  }

  /** 틈이 위에서 아래로 그어지는 만큼 (0~1) 창에도 금이 그어진다 */
  cut(k: number): void {
    this.win?.style.setProperty('--cut', String(Math.max(0, 1 - k)));
  }

  /** 두 쪽으로 갈라짐: 지금 창을 그대로 둘로 나눈다 */
  split(): void {
    const w = this.win;
    const gp = w?.querySelector('.gp');
    if (!w || !gp) return;
    while (this.stage < CRACKS.length) w.classList.add(`c${++this.stage}`);
    const cracks = w.querySelector('.cracks')!.outerHTML;
    this.root.querySelector('.shade')?.classList.add('off');
    w.innerHTML = [true, false].map((l) => `<div class="half"><div class="cut" style="clip-path:${clip(l)}">${gp.outerHTML}${cracks}</div><svg class="edge">${line(SEAM, w.offsetWidth, w.offsetHeight)}</svg></div>`).join('');
    this.halves = [...w.querySelectorAll<HTMLElement>('.half')];
  }

  /** 갈라진 뒤 t초: 벌어졌다가 기울며 떨어진다. 다 떨어졌으면 치운다 */
  fall(t: number): void {
    if (!this.halves.length) return;
    const pop = 1 - (1 - Math.min(1, t / 0.22)) ** 3;
    const g = Math.max(0, t - 0.34);
    this.halves.forEach((h, i) => {
      const s = i ? 1 : -1;
      h.style.transform = `translate(${s * (13 * pop + g * 150)}px, ${g * g * 1150 - 4 * pop + i * 14 * g}px) rotate(${s * (1.6 * pop + g * (i ? 31 : 38))}deg)`;
      h.style.opacity = String(Math.max(0, 1 - Math.max(0, g - 0.5) * 3));
    });
    if (g > 0.9) {
      this.win?.remove();
      this.win = null;
      this.halves = [];
    }
  }

  /** 여기부터 영화처럼: 위아래 검은 띠, 대사 자리, 건너뛰기 */
  cinema(skip: () => void): void {
    this.root.insertAdjacentHTML('beforeend', `<div class="bar t"></div><div class="bar b"></div><div class="say"></div><button class="skip" data-t="skip">건너뛰기</button>`);
    void this.root.offsetWidth;
    this.root.classList.add('cine');
    const was = this.root.onclick;
    this.root.onclick = (e) => {
      if ((e.target as HTMLElement).closest('[data-t="skip"]')) skip();
      else was?.call(this.root, e as PointerEvent);
    };
  }

  say(lines: string[], sec: number): void {
    const el = this.root.querySelector<HTMLElement>('.say');
    if (!el) return;
    el.innerHTML = `<small>${T.who}</small>${lines.map((l, i) => `<p style="animation-delay:${i * 1.1}s">${l}</p>`).join('')}`;
    el.classList.add('on');
    window.clearTimeout(this.sayT);
    this.sayT = window.setTimeout(() => el.classList.remove('on'), sec * 1000);
  }

  title(): void {
    this.root.querySelector('.skip')?.remove();
    this.root.querySelector('.say')?.remove();
    this.root.insertAdjacentHTML('beforeend', `<div class="big"><small>${T.title[0]}</small><i></i><b>${T.title[1]}</b></div>`);
  }

  /** 마지막 창: 이번에는 단추가 눌린다 */
  hard(done: (start: boolean) => void): void {
    window.clearTimeout(this.sayT);
    const H = T.hard;
    this.win = null;
    this.halves = [];
    this.root.classList.remove('cine');
    this.root.innerHTML = `<div class="shade"></div><div class="win in"><div class="gp"><div class="gt">${H.title}</div>${H.lines.map((l) => `<div class="ln">${l}</div>`).join('')}
      <div class="ln small dim">${H.small}</div><div class="btns"><button data-t="later">나중에</button><button class="main" data-t="ok">바로 시작</button></div></div></div>`;
    this.root.onclick = (e) => {
      const t = (e.target as HTMLElement).closest('button')?.dataset.t;
      if (t) done(t === 'ok');
    };
    this.root.style.display = 'flex';
  }

  destroy(): void {
    window.clearTimeout(this.sayT);
    this.root.remove();
  }
}

/** 창 모양 (menuStyle 의 안내창과 같은 쇠 테두리를 쓴다) */
export const LORD_STAGE_CSS = `
#lordvisit { z-index: 8; background: none; align-items: center; justify-content: center; overflow: hidden; }
#lordvisit .shade { position: absolute; inset: 0; background: rgba(3,2,3,0.72); animation: lvfade 0.5s ease both; transition: opacity 0.35s; }
#lordvisit .shade.off { opacity: 0; animation: none; }
#lordvisit .win { position: relative; width: min(560px, 94%); --cut: 1; animation: lvwin 0.35s ease-out both; }
#lordvisit .win .gp { width: 100%; }
#lordvisit .win svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
#lordvisit polyline { fill: none; stroke-linejoin: round; stroke-linecap: round; stroke-dasharray: 1; stroke-dashoffset: 1; transition: stroke-dashoffset 0.28s ease-out; }
#lordvisit .d { stroke: #07020d; stroke-width: 5; }
#lordvisit .h { stroke: rgba(122,52,216,0.16); stroke-width: 20; }
#lordvisit .h2 { stroke: rgba(138,60,240,0.3); stroke-width: 10; }
#lordvisit .g { stroke: #7a34d8; stroke-width: 2.6; }
#lordvisit .c { stroke: #e2c8ff; stroke-width: 0.9; }
#lordvisit .c1 .s1 polyline, #lordvisit .c2 .s2 polyline, #lordvisit .c3 .s3 polyline { stroke-dashoffset: 0; }
#lordvisit .seam polyline { transition: none; stroke-dashoffset: var(--cut); }
#lordvisit .seam .h { stroke-width: 34; }
#lordvisit .seam .h2 { stroke-width: 18; }
#lordvisit .seam .d { stroke-width: 9; }
#lordvisit .seam .g { stroke-width: 5; }
#lordvisit .seam .c { stroke-width: 2; }
#lordvisit .half { position: absolute; left: 0; top: 0; width: 100%; will-change: transform; }
#lordvisit .half .cut { position: relative; }
#lordvisit .half .cut .seam { display: none; }
#lordvisit .half .edge polyline { stroke-dashoffset: 0; transition: none; }
#lordvisit .half .edge .d { display: none; }
#lordvisit .half:last-child { position: relative; }
#lordvisit .bar { position: absolute; left: 0; right: 0; height: 8%; background: #000; transition: transform 0.7s ease; }
#lordvisit .bar.t { top: 0; transform: translateY(-100%); }
#lordvisit .bar.b { bottom: 0; transform: translateY(100%); }
#lordvisit.cine .bar { transform: none; }
#lordvisit .say { position: absolute; left: 0; right: 0; bottom: 8%; padding: 26px 6% 8px; text-align: center; background: linear-gradient(transparent, rgba(4,1,8,0.72) 45%); opacity: 0; transition: opacity 0.45s; text-shadow: 0 2px 6px #000, 0 0 12px #000; }
#lordvisit .say.on { opacity: 1; }
#lordvisit .say small { display: block; font-size: 15px; color: #b48af0; letter-spacing: 2px; }
#lordvisit .say p { margin: 2px 0 0; font-size: clamp(20px, 5.8vh, 32px); line-height: 1.3; color: #f0e6ff; opacity: 0; animation: lvsay 0.7s ease both; }
#lordvisit .skip { position: absolute; right: max(16px, env(safe-area-inset-right)); bottom: calc(8% + 10px); font-size: 15px; min-height: 40px; padding: 4px 14px; opacity: 0.75; }
#lordvisit .big { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; background: radial-gradient(ellipse 62% 42% at 50% 50%, rgba(6,2,12,0.82), rgba(6,2,12,0)); animation: lvfade 0.5s ease both; }
#lordvisit .big small { font-size: clamp(16px, 4.6vh, 24px); color: #c9a8f4; letter-spacing: 3px; text-shadow: 0 2px 6px #000; animation: lvfade 0.8s ease both; }
#lordvisit .big i { width: min(460px, 70%); height: 2px; margin: 10px 0 6px; background: linear-gradient(90deg, transparent, #a860ff 25%, #f0dcff 50%, #a860ff 75%, transparent); box-shadow: 0 0 14px #8a3cf0; animation: lvslit 0.45s 0.25s ease-out both; }
#lordvisit .big b { font-size: clamp(44px, 15vh, 84px); line-height: 1.15; letter-spacing: 4px; color: #efe2ff; text-shadow: 0 0 4px #2a0a50, 0 4px 0 #1a0530, 0 0 26px rgba(138,60,240,0.85); animation: lvbig 0.55s 0.45s cubic-bezier(0.2,0.9,0.3,1) both; }
@keyframes lvfade { from { opacity: 0; } }
@keyframes lvwin { from { opacity: 0; transform: scale(0.94); } }
@keyframes lvsay { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; } }
@keyframes lvslit { from { transform: scaleX(0); } }
@keyframes lvbig { from { opacity: 0; transform: scale(1.5); } }
`;
