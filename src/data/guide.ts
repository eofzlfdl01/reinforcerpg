// 첫 걸음 안내 (유저 결정: 콘텐츠가 복잡하니 한 번씩은 해 보게 — 이야기 퀘스트 대신 짧은 할 일 목록).
// 화면 왼쪽 위에 "다음 할 일" 한 줄, 해내면 작은 보상. 캐릭터마다 한 번만.

export type GuideId = 'equip' | 'skill' | 'enhance' | 'preview9' | 'waypoint' | 'portal' | 'boss' | 'rift';

export const GUIDE_STEPS: { id: GuideId; text: string; reward: { gold?: number; stones?: number } }[] = [
  { id: 'equip', text: '새 갑옷을 입어요', reward: { gold: 300 } },
  { id: 'skill', text: '첫 스킬을 배워요', reward: { stones: 1, gold: 300 } },
  { id: 'enhance', text: '무기를 강화해요. <b>첫 강화는 공짜로 +4!</b>', reward: { stones: 3, gold: 500 } },
  // 유저: +9 미리 보기도 순서에 넣어서 끝까지 강화한 모습을 처음에 한 번 보게
  { id: 'preview9', text: '대장간에서 <b>✨ +10 미리 보기</b>를 눌러 봐요', reward: { gold: 500 } },
  { id: 'waypoint', text: '이제 <b>타락한 숲</b>으로 나가 싸워요! 바닥에 빛나는 둥근 돌(<b>웨이포인트</b>)을 찾으면 다음부터 그곳으로 바로 갈 수 있어요', reward: { gold: 800 } },
  // 유저: 웨이포인트와 포탈의 차이(맵이 그대로냐 새로냐)를 한 번 알려주기
  { id: 'portal', text: '사냥터에서 물약 옆 <b>귀환 주문서</b>를 눌러 마을에 다녀와요. 포탈로 돌아오면 싸우던 그대로예요 (웨이포인트로 가면 몹이 새로 나와요)', reward: { gold: 500 } },
  { id: 'boss', text: '<b>1장 보스</b>를 잡아요. 준보스 셋을 먼저 잡으면 사냥터 끝의 제단이 깨어나요', reward: { stones: 3, gold: 2000 } },
  { id: 'rift', text: '5장 보스를 잡으면 <b>균열</b>이 열려요. 균열을 처음 깨면 <b>유니크 무기</b>를 받아요', reward: { stones: 2, gold: 1500 } },
];

/** 5장 보스를 잡고 마을에 오면 한 번 뜨는 창 (유저 결정 2027-01-02: 강제 대신 한마디). 어려움이 있다는 말은 하지 않는다 (data/lordVisit.ts 의 깜짝 장면) */
export const RIFT_CALL = {
  title: '균열이 열렸습니다!',
  lines: ['5장 마을의 <b>균열 문</b>에서 도전해 보세요.', '처음 깨면 <b>유니크 무기</b>를 받아요.'],
  /** 그 뒤로 접속할 때의 '다음 할 일' */
  todo: '5장 마을의 <b>균열 문</b>에서 균열에 도전해요. 처음 깨면 <b>유니크 무기</b>를 받아요',
};

/** 마을에서 누를 곳을 하나씩 짚어 주는 안내 (ui/Coach.ts) → 글 팝업은 따로 안 띄움 */
export const COACHED: GuideId[] = ['equip', 'skill', 'enhance', 'preview9'];

/** 안내를 확인하는 간격 (초) */
export const GUIDE_CHECK_SEC = 1;
