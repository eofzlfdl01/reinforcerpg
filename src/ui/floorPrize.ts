// 처음 깬 층 보상을 화면 가운데에 잠깐 보여 줌 (글자 알림은 '강화석 획득' 줄에 밀려 금방 사라져서)

import type { FloorPrize } from '../core/riftFloor';
import { miscIconUrl, type MiscIcon } from '../render/icons';

export function showFloorPrize(floor: number, p: FloorPrize): void {
  document.getElementById('floorprize')?.remove();
  const el = document.createElement('div');
  el.id = 'floorprize';
  const it = (icon: MiscIcon, n: number) => (n ? `<span><img src="${miscIconUrl(icon)}" alt="">${n.toLocaleString()}</span>` : '');
  el.innerHTML = `<div>${floor}층 첫 클리어 보상</div><p>${it('goldstone', p.goldStones)}${it('protect', p.protect)}${it('stone', p.stones)}${it('gold', p.gold)}</p><small>${floor + 1}층이 열렸다</small>`;
  el.addEventListener('animationend', () => el.remove());
  document.body.appendChild(el);
}
