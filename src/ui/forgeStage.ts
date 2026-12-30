// 강화 연출을 화면 전체에 띄우기: 그림을 미리 불러 두고, 끝나면 걷힌다. 움직임은 forgeShow.ts, 숫자는 data/forgeShow.ts.
// 결과는 부르기 전에 이미 저장돼 있다 (연출 도중 꺼도 결과는 그대로).

import { sfx } from '../audio/sfx';
import type { Item } from '../core/items';
import { FORGE_SHOW } from '../data/forgeShow';
import { Settings } from '../game/settings';
import { itemBigUrl, itemIconUrl, miscIconUrl } from '../render/icons';
import { ForgeShow, type ForgeArt, type ForgeInput } from './forgeShow';

const pics = new Map<string, Promise<HTMLImageElement>>();

function pic(url: string): Promise<HTMLImageElement> {
  let p = pics.get(url);
  if (!p) {
    const img = new Image();
    img.src = url;
    p = img.decode().then(() => img);
    pics.set(url, p);
    // 못 불러왔으면 다음에 다시 시도
    p.catch(() => pics.delete(url));
  }
  return p;
}

async function loadArt(): Promise<ForgeArt> {
  const at = (n: string) => pic(`${import.meta.env.BASE_URL}art/forge/${n}.webp?v=${__ASSET_V__}`);
  const [anvil, anvilGlow, hammer, hammerGlow, scroll, gold] = await Promise.all([at('anvil_base'), at('anvil_glow'), at('hammer_base'), at('hammer_glow'), pic(miscIconUrl('protect')), pic(miscIconUrl('goldstone'))]);
  return { anvil, anvilGlow, hammer, hammerGlow, scroll, gold };
}

const loadItem = (item: Item): Promise<HTMLImageElement> => pic(itemBigUrl(item) ?? itemIconUrl(item));

/** 대장간을 열 때 · 아이템을 올릴 때 미리 불러 두기 */
export function warmForge(item?: Item | null): void {
  loadArt().catch(() => {});
  if (item) loadItem(item).catch(() => {});
}

export type ForgePlay = Pick<ForgeInput, 'from' | 'to' | 'result' | 'text' | 'textColor'>;

/**
 * 연출을 보여 주고 끝나면 true. 그림을 제때 못 불러오면 아무것도 안 하고 false.
 * reveal: 어둠이 걷히기 직전에 한 번 (뒤의 창을 새 결과로 바꿔 두기)
 */
export async function playForge(item: Item, o: ForgePlay, reveal: () => void): Promise<boolean> {
  let art: ForgeArt;
  let icon: HTMLImageElement;
  try {
    [art, icon] = await Promise.race([
      Promise.all([loadArt(), loadItem(item)]),
      new Promise<never>((_, no) => window.setTimeout(() => no(new Error('late')), FORGE_SHOW.loadMs)),
    ]);
  } catch {
    return false;
  }
  const low = Settings.quality === 'low';
  const cv = document.createElement('canvas');
  cv.id = 'forgeshow';
  const show = new ForgeShow(cv, window.innerWidth, window.innerHeight, low ? 1 : Math.min(2, window.devicePixelRatio || 1), { ...o, icon, art, sound: sfx, low, shake: Settings.shake });
  cv.addEventListener('pointerdown', () => show.tap());
  document.body.appendChild(cv);
  await new Promise<void>((done) => {
    let last = performance.now();
    let told = false;
    const tick = (now: number) => {
      show.step(Math.min(0.05, Math.max(0, now - last) / 1000));
      last = now;
      if (!told && show.t >= show.endAt) {
        told = true;
        reveal();
      }
      if (show.over) return done();
      show.draw();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  cv.remove();
  return true;
}
