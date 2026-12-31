// 처음 깬 보상을 화면 가운데에 잠깐 보여 줌 (글자 알림은 '강화석 획득' 줄에 밀려 금방 사라져서)

import { GRADES } from '../data/items';
import type { FloorPrize } from '../core/riftFloor';
import type { Item } from '../core/items';
import { itemIconUrl, miscIconUrl, type MiscIcon } from '../render/icons';

function show(title: string, body: string): void {
  document.getElementById('floorprize')?.remove();
  const el = document.createElement('div');
  el.id = 'floorprize';
  el.innerHTML = `<div>${title}</div><p>${body}</p>`;
  el.addEventListener('animationend', () => el.remove());
  document.body.appendChild(el);
}

export function showFloorPrize(floor: number, p: FloorPrize): void {
  const it = (icon: MiscIcon, n: number) => (n ? `<span><img src="${miscIconUrl(icon)}" alt="">${n.toLocaleString()}</span>` : '');
  show(`${floor}층 첫 클리어 보상`, it('goldstone', p.goldStones) + it('protect', p.protect) + it('stone', p.stones) + it('gold', p.gold));
}

/** 일반 균열을 처음 깬 선물 (core/riftGift.ts) */
export function showGift(item: Item): void {
  show('균열 첫 클리어 보상', `<span style="color:${GRADES[item.grade].color}"><img src="${itemIconUrl(item)}" alt="">${item.name}</span>`);
}
