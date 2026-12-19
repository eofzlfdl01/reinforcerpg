// 첫 걸음 안내 (유저 결정: 콘텐츠가 복잡하니 한 번씩은 해 보게 — 이야기 퀘스트 대신 짧은 할 일 목록).
// 화면 왼쪽 위에 "다음 할 일" 한 줄, 해내면 작은 보상. 캐릭터마다 한 번만.

export type GuideId = 'equip' | 'skill' | 'enhance' | 'waypoint' | 'boss' | 'rift';

export const GUIDE_STEPS: { id: GuideId; text: string; reward: { gold?: number; stones?: number } }[] = [
  { id: 'equip', text: '가방에서 주운 장비를 껴 보기', reward: { gold: 200 } },
  { id: 'skill', text: '스킬을 배우고 버튼 칸에 등록하기', reward: { stones: 1 } },
  { id: 'enhance', text: '마을 대장간에서 장비 강화해 보기 (+9 미리 보기도 있어요)', reward: { stones: 3 } },
  { id: 'waypoint', text: '필드에서 웨이포인트 찾기', reward: { gold: 500 } },
  { id: 'boss', text: '1장 보스 쓰러뜨리기', reward: { stones: 3, gold: 1000 } },
  { id: 'rift', text: '5장 마을 균열 제단에서 균열 열쇠 조건 보기', reward: { stones: 2 } },
];

/** 안내를 확인하는 간격 (초) */
export const GUIDE_CHECK_SEC = 1;
