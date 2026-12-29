// 처음 안내 "따라 하기" (유저 결정: 초반 안내가 눈에 안 띔 → 누를 곳만 깜빡이고 다른 곳은 못 누르게).
// 새 캐릭터가 마을에서 갑옷 입기 → 스킬 배우기 → 첫 강화까지 하는 동안만. '건너뛰기'를 누르면 그 캐릭터에서는 다시 안 나옴.
// 상태를 따로 기억하지 않고, 지금 화면을 보고 다음에 누를 곳 하나를 고른다.

import type { WorldScene } from '../scenes/WorldScene';
import { Game } from '../game/state';
import { guideDone, nextGuide } from '../core/guide';
import { upgradeMark } from '../core/compare';
import { canLearn } from '../core/character';
import { firstEnhanceReady } from '../core/enhance';

/** 누를 곳을 다시 찾는 간격 (ms) */
const TICK_MS = 120;
/** 대장장이 선택창의 '강화' */
const ENHANCE_OPT = '[data-a="go"][data-v="enhance"]';
/** 구멍 둘레 여유 (px) */
const PAD = 6;

export interface CoachHud {
  /** 필드 화면의 바로가기 버튼 자리 (화면 px) */
  quickRect(tab: 'bag' | 'skills'): DOMRect | null;
  /** 마을 사람 이름표 자리 (화면 px). 화면 밖이면 null */
  npcRect(kind: string): DOMRect | null;
}

interface Step {
  rect: DOMRect | null;
  text: string;
  /** 누를 곳이 화면 밖이면 대신 보여 줄 버튼 */
  btn?: { label: string; run: () => void };
}

let root: HTMLDivElement | null = null;
let timer = 0;

let world: WorldScene | null = null;

function finish(): void {
  if (world) world.character.coachOff = true;
  void Game.persist();
  stopCoach();
}

export function stopCoach(): void {
  window.clearInterval(timer);
  timer = 0;
  root?.remove();
  root = null;
}

const shown = (id: string): HTMLElement | null => {
  const el = document.getElementById(id);
  return el && el.style.display !== 'none' ? el : null;
};

/** 창 안에서 누를 것: 화면 밖에 있으면 보이게 스크롤 */
function inside(el: HTMLElement, sel: string): DOMRect | null {
  const b = el.querySelector<HTMLElement>(sel);
  if (!b) return null;
  let r = b.getBoundingClientRect();
  if (r.top < 0 || r.bottom > window.innerHeight) {
    b.scrollIntoView({ block: 'center' });
    r = b.getBoundingClientRect();
  }
  return r.width ? r : null;
}

function findStep(w: WorldScene, hud: CoachHud): Step | null {
  const c = w.character;
  const g = nextGuide(c);
  if (!g || (g.id !== 'equip' && g.id !== 'skill' && g.id !== 'enhance' && g.id !== 'preview9')) return null;
  const menu = shown('menu');
  const panel = shown('townpanel');
  const close = (el: HTMLElement): Step => ({ rect: inside(el, '[data-a="close"]'), text: '잘했어요! 창을 닫아요' });
  // 강화 연출이 끝나고 결과가 나올 때까지는 가리지 않기
  if (g.id === 'enhance' && panel && guideDone(c, g.id) && !panel.querySelector('.result')) return null;
  if (guideDone(c, g.id)) return menu ? close(menu) : panel ? close(panel) : null;

  if (g.id === 'equip') {
    if (panel) return close(panel);
    if (!menu) return { rect: hud.quickRect('bag'), text: '<b>가방</b>을 열어 갑옷을 입어요' };
    if (!menu.querySelector('.bag')) return { rect: inside(menu, '[data-a="tab"][data-v="bag"]'), text: '<b>가방</b> 탭을 눌러요' };
    const wear = inside(menu, 'button.main[data-a="equip"]');
    if (wear) return { rect: wear, text: '<b>착용</b>을 눌러 입어요' };
    const i = c.inventory.findIndex((it) => it && upgradeMark(c, it));
    return i < 0 ? null : { rect: inside(menu, `[data-a="inv"][data-v="${i}"]`), text: '<b>새 장비</b>를 눌러요 (▲ = 지금보다 좋음)' };
  }

  if (g.id === 'skill') {
    if (panel) return close(panel);
    if (!menu) return { rect: hud.quickRect('skills'), text: '<b>스킬</b>을 배울 차례예요' };
    if (!menu.querySelector('.skills')) return { rect: inside(menu, '[data-a="tab"][data-v="skills"]'), text: '<b>스킬</b> 탭을 눌러요' };
    const slot = inside(menu, '[data-a="slot"]');
    if (slot) return { rect: slot, text: '<b>버튼 칸</b>에 넣어야 싸울 때 쓸 수 있어요' };
    const learn = inside(menu, 'button.learnbtn.main');
    if (learn) return { rect: learn, text: '<b>배우기</b>를 눌러요' };
    // 버튼 칸에 넣을 수 있는(켜두기가 아닌) 배울 수 있는 스킬
    const id = w.coachSkill((x) => canLearn(c, x).ok || (c.skills[x] ?? 0) > 0);
    return id ? { rect: inside(menu, `[data-a="skill"][data-v="${id}"]`), text: '<b>첫 스킬</b>을 눌러요' } : null;
  }

  // +10 미리 보기: 강화 첫 화면(아이템을 고르기 전)의 단추를 누르면 창이 닫히고 캐릭터가 빛남
  if (g.id === 'preview9') {
    if (w.previewingNine) return null;
    if (menu) return close(menu);
    if (panel) {
      const go = inside(panel, '[data-a="preview9"]');
      if (go) return { rect: go, text: '<b>+10까지 강화하면</b> 어떤 모습일까요?' };
      const menuBtn = inside(panel, ENHANCE_OPT);
      if (menuBtn) return { rect: menuBtn, text: '<b>강화</b>를 눌러요' };
      // 이미 아이템을 골라 둔 화면이면 선택창으로 돌아가기
      const back = panel.querySelector('.smith') ? inside(panel, '[data-a="backTalk"]') : null;
      return back ? { rect: back, text: '<b>뒤로</b>를 눌러요' } : close(panel);
    }
    if (w.player.isWalkingTo) return null;
    const smith = hud.npcRect('smith');
    if (smith) return { rect: smith, text: '<b>대장장이</b>에게 한 번 더 가 봐요' };
    return { rect: null, text: '<b>대장장이</b>에게 한 번 더 가 봐요', btn: { label: '대장장이에게 가기', run: () => w.walkToNpc('smith') } };
  }

  // 첫 강화
  if (!c.equipment.weapon || !firstEnhanceReady(c, c.equipment.weapon)) return null;
  if (menu) return close(menu);
  if (panel) {
    const go = inside(panel, '[data-a="enhance"]');
    if (go) return { rect: go, text: '<b>공짜로 +4!</b> 무기가 빛나기 시작해요' };
    const menuBtn = inside(panel, ENHANCE_OPT);
    if (menuBtn) return { rect: menuBtn, text: '<b>강화</b>를 눌러요' };
    const cell = inside(panel, '[data-a="eq"][data-v="weapon"]');
    return cell ? { rect: cell, text: '<b>내 무기</b>를 눌러요' } : close(panel);
  }
  if (w.player.isWalkingTo) return null;
  const npc = hud.npcRect('smith');
  if (npc) return { rect: npc, text: '<b>대장장이</b>를 눌러 찾아가요' };
  return { rect: null, text: '이제 <b>대장장이</b>에게 무기를 맡겨 봐요', btn: { label: '대장장이에게 가기', run: () => w.walkToNpc('smith') } };
}

function draw(st: Step): void {
  if (!root) {
    root = document.createElement('div');
    root.id = 'coach';
    root.innerHTML = '<i></i><i></i><i></i><i></i><div class="ring"></div><div class="say"><div class="tx"></div><button class="go"></button><button class="skip">건너뛰기</button></div>';
    for (const ev of ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click']) {
      root.addEventListener(ev, (e) => {
        e.stopPropagation();
        if (ev === 'click' && (e.target as HTMLElement).classList.contains('skip')) finish();
      });
    }
    document.body.appendChild(root);
  }
  const W = window.innerWidth;
  const H = window.innerHeight;
  const r = st.rect;
  const x0 = r ? Math.max(0, r.left - PAD) : 0;
  const y0 = r ? Math.max(0, r.top - PAD) : 0;
  const x1 = r ? Math.min(W, r.right + PAD) : 0;
  const y1 = r ? Math.min(H, r.bottom + PAD) : 0;
  const key = [x0, y0, x1, y1, W, H, st.text].map((v) => (typeof v === 'number' ? Math.round(v) : v)).join();
  if (root.dataset.key === key) return;
  root.dataset.key = key;
  // 구멍 둘레 네 조각이 다른 곳을 못 누르게 막음 (구멍은 비어 있어서 그대로 눌림)
  const box = (el: HTMLElement, l: number, t: number, w: number, h: number) => {
    el.style.cssText = `left:${l}px;top:${t}px;width:${Math.max(0, w)}px;height:${Math.max(0, h)}px`;
  };
  const b = root.querySelectorAll<HTMLElement>('i');
  box(b[0], 0, 0, W, r ? y0 : H);
  box(b[1], 0, y1, W, r ? H - y1 : 0);
  box(b[2], 0, y0, x0, y1 - y0);
  box(b[3], x1, y0, W - x1, y1 - y0);
  const ring = root.querySelector<HTMLElement>('.ring')!;
  box(ring, x0, y0, x1 - x0, y1 - y0);
  ring.style.display = r ? 'block' : 'none';
  root.querySelector('.tx')!.innerHTML = st.text;
  const go = root.querySelector<HTMLButtonElement>('.go')!;
  go.style.display = st.btn ? 'block' : 'none';
  go.textContent = st.btn?.label ?? '';
  go.onclick = () => st.btn?.run();
  // 말풍선: 구멍 아래, 자리가 없으면 위, 그것도 없으면 옆
  const say = root.querySelector<HTMLElement>('.say')!;
  const s = say.getBoundingClientRect();
  let sx = r ? (x0 + x1) / 2 - s.width / 2 : (W - s.width) / 2;
  let sy = r ? y1 + 12 : (H - s.height) / 2;
  if (r && sy + s.height > H - 6) sy = y0 - 12 - s.height;
  if (r && sy < 6) {
    sy = Math.min(H - s.height - 6, Math.max(6, (y0 + y1) / 2 - s.height / 2));
    sx = x0 > W - x1 ? x0 - 12 - s.width : x1 + 12;
  }
  say.style.left = `${Math.min(W - s.width - 6, Math.max(6, sx))}px`;
  say.style.top = `${sy}px`;
}

/** 지역에 들어올 때마다 부름. 마을이 아니거나 이미 끝냈으면 아무것도 안 함 */
export function startCoach(w: WorldScene, hud: CoachHud): void {
  stopCoach();
  if (w.character.coachOff || !w.isTown) return;
  world = w;
  timer = window.setInterval(() => {
    if (!w.scene.isActive() || !w.isTown) return stopCoach();
    // 팝업(안내·보상)이 떠 있으면 그것부터
    const st = shown('guidepop') || shown('tutorial') || !w.player?.alive ? null : findStep(w, hud);
    if (st && (st.rect || st.btn)) draw(st);
    else {
      root?.remove();
      root = null;
      const g = nextGuide(w.character);
      if (!g || !['equip', 'skill', 'enhance', 'preview9'].includes(g.id)) stopCoach();
    }
  }, TICK_MS);
}
