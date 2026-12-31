// 첫 걸음 안내 (유저 결정: 콘텐츠가 복잡하니 한 번씩은 해 보게 — 이야기 퀘스트 대신 짧은 할 일 목록).
// 화면 왼쪽 위에 "다음 할 일" 한 줄, 해내면 작은 보상. 캐릭터마다 한 번만.

export type GuideId = 'equip' | 'skill' | 'enhance' | 'preview9' | 'waypoint' | 'portal' | 'boss' | 'rift';

export const GUIDE_STEPS: { id: GuideId; text: string; reward: { gold?: number; stones?: number } }[] = [
  { id: 'equip', text: '가방에 있는 갑옷·바지·신발을 껴 보세요 (메뉴 → 가방)', reward: { gold: 300 } },
  { id: 'skill', text: '스킬을 배우고 버튼 칸에 등록해 보세요 (메뉴 → 스킬)', reward: { stones: 1, gold: 300 } },
  { id: 'enhance', text: '마을 대장장이에게서 무기를 강화해 보세요. <b>첫 강화는 공짜로 바로 +4!</b>', reward: { stones: 3, gold: 500 } },
  // 유저: +9 미리 보기도 순서에 넣어서 끝까지 강화한 모습을 처음에 한 번 보게
  { id: 'preview9', text: '대장간에서 <b>✨ +10 미리 보기</b>를 눌러 보세요. 끝까지 강화하면 이렇게 빛나요!', reward: { gold: 500 } },
  { id: 'waypoint', text: '필드에서 웨이포인트를 찾아 보세요', reward: { gold: 800 } },
  // 유저: 웨이포인트와 포탈의 차이(맵이 그대로냐 새로냐)를 한 번 알려주기
  { id: 'portal', text: '필드에서 마을 귀환 주문서(포탈)를 써 보세요 (벨트 칸). 포탈로 다시 나가면 떠날 때 그대로(몬스터·맵 그대로), 웨이포인트·출구로 가면 맵이 새로 만들어져요', reward: { gold: 500 } },
  { id: 'boss', text: '1장 보스를 쓰러뜨려 보세요 (필드 끝 제단)', reward: { stones: 3, gold: 2000 } },
  { id: 'rift', text: '5장 보스를 잡으면 5장 마을 균열 문이 열려요. 균열을 처음 깨면 <b>유니크 무기</b>를 받아요', reward: { stones: 2, gold: 1500 } },
];

/** 안내를 확인하는 간격 (초) */
export const GUIDE_CHECK_SEC = 1;
