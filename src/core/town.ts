// 마을에서 걸어 지나갈 수 없는 자리. 순수 로직.

import { PODIUM, type TownAreaData } from '../data/areas';
import { COMMON_TOWN_ART, TOWN_ART } from '../data/townArt';
import type { Vec2 } from './vec';

/** 그림이 덮는 칸 (칸 가운데가 그 안에 들면) */
function cells(art: string | undefined, x: number, y: number): Vec2[] {
  const b = art ? TOWN_ART[art]?.block : undefined;
  if (!b) return [];
  const out: Vec2[] = [];
  for (let cy = Math.floor(y - b[1] / 2) + 0.5; cy < y + b[1] / 2; cy++)
    for (let cx = Math.floor(x - b[0] / 2) + 0.5; cx < x + b[0] / 2; cx++) if (cx > x - b[0] / 2 && cy > y - b[1] / 2) out.push({ x: cx, y: cy });
  return out;
}

/** 마을 사람·시설·단상·큰 물건이 서 있는 칸 (마을 좌표) */
export function townBlocks(a: TownAreaData): Vec2[] {
  const inside = (p: Vec2) => p.x > 0 && p.y > 0 && p.x < a.width && p.y < a.height;
  return [
    ...a.npcs.filter((n) => n.id !== 'gate' && n.id !== 'waypoint').map((n) => ({ x: n.x, y: n.y })),
    ...a.npcs.flatMap((n) => (n.id === 'riftAltar' ? cells('rift_gate', n.x, n.y) : [])),
    ...PODIUM,
    ...a.decos.flatMap((d) => cells(d.art, d.x, d.y)),
  ].filter(inside);
}

/** 이 마을에 쓰는 그림 (public/art/town/<이름>.png) */
export function townArtOf(a: TownAreaData): string[] {
  return [
    ...new Set([
      ...COMMON_TOWN_ART,
      a.hearth,
      ...a.decos.flatMap((d) => d.art ?? []),
      ...(a.fence ? [`${a.fence}_fence_0`, `${a.fence}_fence_1`] : []),
      ...(a.npcs.some((n) => n.id === 'riftAltar') ? ['rift_gate', 'rift_swirl'] : []),
    ]),
  ];
}
