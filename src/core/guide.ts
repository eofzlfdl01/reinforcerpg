// 첫 걸음 안내 판정 (data/guide.ts). 순수 로직.
// [ONLINE] 보상 지급은 서버가 확정

import { GUIDE_STEPS, type GuideId } from '../data/guide';
import type { Character } from './character';

export function guideDone(c: Character, id: GuideId): boolean {
  const eq = Object.values(c.equipment);
  switch (id) {
    case 'equip':
      return eq.filter(Boolean).length >= 4; // 시작 무기 + 갑옷·바지·신발
    case 'skill':
      return c.slots.some(Boolean);
    case 'enhance':
      return [...eq, ...c.inventory].some((it) => (it?.enhance ?? 0) >= 1);
    case 'preview9':
      // 이미 한참 진행한 캐릭터는 건너뜀
      return !!c.sawNine || (c.guide ?? []).includes('waypoint') || !!c.progress['normal:1']?.bossKilled;
    case 'waypoint':
      return c.waypoints.length >= 2;
    case 'portal':
      return !!c.fieldPortal;
    case 'boss':
      return !!c.progress['normal:1']?.bossKilled;
    case 'rift':
      return !!c.riftKeys?.normal || !!c.riftKeys?.hard;
  }
}

/** 아직 안 받은 첫 안내 (없으면 null = 다 끝남) */
export function nextGuide(c: Character): (typeof GUIDE_STEPS)[number] | null {
  const got = c.guide ?? [];
  return GUIDE_STEPS.find((s) => !got.includes(s.id)) ?? null;
}

/** 다음 안내를 해냈으면 보상을 주고 그 안내를 돌려준다 (한 번에 하나씩) */
export function claimGuide(c: Character): (typeof GUIDE_STEPS)[number] | null {
  const s = nextGuide(c);
  if (!s || !guideDone(c, s.id)) return null;
  (c.guide ??= []).push(s.id);
  c.gold += s.reward.gold ?? 0;
  c.stones += s.reward.stones ?? 0;
  return s;
}
