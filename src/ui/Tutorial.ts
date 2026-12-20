// 처음 안내: 첫 접속 때 한 번 보여준다 (메뉴 → 설정에서 다시 보기). 이 기기에만 "봤음"을 저장한다.

import type { WorldScene } from '../scenes/WorldScene';
import { makeOverlay } from './common';

const KEY = 'darkreinforce_tutorial_done';

const PAGES: { title: string; lines: string[] }[] = [
  {
    title: '움직이기와 공격',
    lines: ['화면 왼쪽 아무 곳이나 누르고 끌면 이동해요.', '오른쪽 아래 큰 버튼이 기본 공격이에요. 누르고 있으면 계속 때려요.', '가까운 적을 알아서 노려요.'],
  },
  {
    title: '스킬',
    lines: ['공격 버튼 주변이 스킬 칸이에요.', '스킬 버튼을 그냥 누르면 가까운 적에게 써요.', '스킬 버튼을 누른 채로 끌면 원하는 방향·위치로 조준해요.', '메뉴 → 스킬에서 포인트를 찍고 칸에 넣어요.'],
  },
  {
    title: '버프와 물약',
    lines: ['버프·오라는 따로 있는 버프 버튼으로 켜고 꺼요. 켜두는 동안 마나가 조금씩 들어요.', '빨간 물약 = 체력, 파란 물약 = 마나. 벨트 칸을 눌러 마셔요.', '자동 물약이 켜져 있어서 위험하면 알아서 마셔요 (메뉴 → 캐릭터에서 끌 수 있어요).'],
  },
  {
    title: '마을로 돌아가기',
    lines: ['귀환 주문서를 쓰면 그 자리에 포탈이 열리고 마을로 가요.', '마을에서 같은 포탈로 들어가면 아까 그 자리로 돌아와요. 잡던 몹도 그대로예요.', '웨이포인트를 찾으면 다음부터 바로 그 지역으로 갈 수 있어요.'],
  },
  {
    title: '강해지기',
    lines: ['마을 대장장이에서 강화석과 골드로 장비를 강화해요 (+4부터는 실패하면 단계가 내려가요).', '옵션 옆 Ⅰ·Ⅱ·Ⅲ은 옵션의 품질이에요. 좋은 품질이 붙은 아이템을 줍는 게 득템!', '창고는 모든 캐릭터가 같이 써요. 골드도 넣어두고 부캐가 꺼내 쓸 수 있어요.'],
  },
];

let guideRoot: HTMLDivElement | null = null;
/** 첫 걸음 안내 팝업: 할 일·보상을 한눈에 (확인을 누를 때까지 게임 멈춤). later = 그냥 닫는 두 번째 버튼, onOk = 확인을 누르면 할 일 */
export function showGuidePopup(w: WorldScene, title: string, lines: string[], opts: { ok?: string; later?: string; onOk?: () => void; onLater?: () => void } = {}): void {
  if (!guideRoot) guideRoot = makeOverlay('guidepop');
  const el = guideRoot;
  el.style.background = 'rgba(8,6,5,0.6)';
  el.style.zIndex = '7';
  w.paused = true;
  el.innerHTML = `<div style="margin:auto;max-width:460px;width:92%;background:var(--panel);border:1px solid #5a4430;border-radius:10px;padding:16px 18px">
    <div class="h" style="font-size:19px;color:var(--gold);margin:0 0 10px">${title}</div>
    ${lines.map((l) => `<div style="margin:6px 0;font-size:16px">${l}</div>`).join('')}
    <div class="btns" style="justify-content:flex-end;margin-top:12px">${opts.later ? `<button data-t="later">${opts.later}</button>` : ''}<button class="main" data-t="ok">${opts.ok ?? '확인'}</button></div></div>`;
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

export function tutorialSeen(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return true;
  }
}

let root: HTMLDivElement | null = null;

export function showTutorial(w: WorldScene): void {
  if (!root) root = makeOverlay('tutorial');
  const el = root;
  el.style.background = 'rgba(8,6,5,0.88)';
  el.style.zIndex = '7';
  let page = 0;
  w.paused = true;
  const finish = () => {
    el.style.display = 'none';
    w.paused = false;
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* 저장소 못 씀 */
    }
  };
  const render = () => {
    const p = PAGES[page];
    const last = page === PAGES.length - 1;
    el.innerHTML = `<div style="margin:auto;max-width:560px;width:100%;background:var(--panel);border:1px solid #5a4430;border-radius:10px;padding:16px 18px">
      <div class="dim small">안내 ${page + 1} / ${PAGES.length}</div>
      <div class="h" style="font-size:19px;color:var(--gold);margin:4px 0 10px">${p.title}</div>
      ${p.lines.map((l) => `<div style="margin:6px 0">· ${l}</div>`).join('')}
      <div class="btns" style="justify-content:flex-end;margin-top:12px">
        <button data-t="skip">건너뛰기</button>
        ${page > 0 ? '<button data-t="prev">이전</button>' : ''}
        <button class="main" data-t="${last ? 'skip' : 'next'}">${last ? '시작하기' : '다음'}</button>
      </div></div>`;
  };
  el.onclick = (e) => {
    const t = (e.target as HTMLElement).closest('button')?.dataset.t;
    if (t === 'next') page++;
    else if (t === 'prev') page--;
    else if (t === 'skip') return finish();
    else return;
    render();
  };
  render();
  el.style.display = 'flex';
}
