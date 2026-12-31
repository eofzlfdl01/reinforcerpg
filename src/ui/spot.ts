// 화면 한 곳만 밝게 남기고 노란 테두리와 말풍선을 붙인다 (따라 하기 Coach.ts, 버튼 설명 Tutorial.ts 가 같이 씀).

/** 구멍 둘레 여유 (px) */
const PAD = 6;

/** 구멍 둘레 네 조각 + 테두리. 겉은 class="spotlay", 말풍선은 class="say" */
export const SPOT_HTML = '<i></i><i></i><i></i><i></i><div class="ring"></div>';

/** r = 밝게 남길 곳 (화면 px). null = 다 어둡게, 말풍선은 가운데 */
export function placeSpot(root: HTMLElement, r: DOMRect | null): void {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const x0 = r ? Math.max(0, r.left - PAD) : 0;
  const y0 = r ? Math.max(0, r.top - PAD) : 0;
  const x1 = r ? Math.min(W, r.right + PAD) : 0;
  const y1 = r ? Math.min(H, r.bottom + PAD) : 0;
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
