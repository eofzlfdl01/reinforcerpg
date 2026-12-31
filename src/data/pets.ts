// 펫: 바닥에 떨어진 장비를 물어다 준다. 모습만 다르고 하는 일과 빠르기는 똑같다 (싸우지 않고 능력도 없음).
// 결제가 생기기 전까지는 셋 다 골라 써 볼 수 있다 (설정).
// [ONLINE] 어떤 펫을 가졌는지는 서버가 확정, 줍기 판정은 GroundItems 와 같은 자리에서

export type PetId = 'crow' | 'skull' | 'dragon';

export interface PetLook {
  name: string;
  /** 설정 단추에 쓰는 짧은 이름 */
  short: string;
  /** public/art/pets/<file>.webp + .json (장면 이름 <동작>_<번호>, 그림 한가운데 = 몸 가운데, 게임 크기의 2배) */
  file: string;
  frames: { fly: number; dive: number; grab: number; carry: number };
  /** 물건을 드는 자리: 몸 가운데에서 바라보는 쪽으로·아래로 (화면 픽셀) */
  hold: { x: number; y: number };
  /** 입에 문 물건은 얼굴 앞에 그린다 (발로 쥔 것은 몸 뒤) */
  front?: boolean;
  /** 집을 때 몸 가운데 높이 */
  low: number;
  /** 움직임 한 바퀴 (초): 맴돌 때 / 들고 올 때 (날갯짓, 해골은 불꽃) */
  beat: number;
  beatLoad: number;
}

export const PETS: Record<PetId, PetLook> = {
  crow: { name: '까마귀', short: '까마귀', file: 'pet_crow', frames: { fly: 12, dive: 4, grab: 4, carry: 12 }, hold: { x: 0, y: 25 }, low: 27, beat: 0.64, beatLoad: 0.54 },
  skull: { name: '불타는 해골', short: '해골', file: 'pet_skull', frames: { fly: 16, dive: 4, grab: 4, carry: 16 }, hold: { x: 6, y: 34 }, front: true, low: 36, beat: 1.0, beatLoad: 0.8 },
  dragon: { name: '새끼 용', short: '새끼 용', file: 'pet_dragon', frames: { fly: 12, dive: 4, grab: 4, carry: 12 }, hold: { x: 2, y: 24 }, low: 26, beat: 0.74, beatLoad: 0.62 },
};

export const PET_IDS = Object.keys(PETS) as PetId[];

/** 가방의 마지막 빈칸 몇 개는 유니크·세트만 넣는다 (레어로 꽉 차서 유니크를 못 줍지 않게) */
export const PET_SPARE = 5;

/** 움직임 (화면 픽셀·초) */
export const PET_MOVE = {
  /** 머무는 자리: 캐릭터 등 뒤쪽 옆으로 / 땅에서 몸 가운데까지 높이 / 오르내림 */
  side: 44, height: 88, bob: 4,
  /** 따라가는 힘과 버티는 힘 (용수철). 살짝 늦게 따라와야 살아 있는 것처럼 보인다 */
  pull: 26, drag: 8.6,
  /** 내려가기 시작하면 하던 날갯짓을 이만큼 빨리 마치고, 날개를 접는 데 걸리는 시간 (초) */
  finish: 3.4, tuck: 0.16,
  /** 내려가는 빠르기와 가장 짧은·긴 시간, 움켜쥐는 시간, 돌아오는 빠르기와 시간 */
  downSpeed: 330, downMin: 0.42, downMax: 1.05, grab: 0.26, backSpeed: 300, backMin: 0.5, backMax: 1.2,
  /** 건네줄 때 높이, 건넨 물건이 몸에 닿는 시간 */
  give: 80, toss: 0.2,
  /** 발에 닿는 시간: 바로 밑의 것 / 옆에 있던 것 */
  clutch: 0.1, pullIn: 0.36,
  /**
   * 떨어지고 이만큼 지나야 집는다 (무엇이 나왔는지 볼 틈), 찾는 거리 (칸), 한 번에 드는 수와 그 둘레 (칸).
   * 화살·마법이 10~11칸 날아가고 폰 화면 가로 끝이 약 11칸이라, 멀리서 잡은 것도 다 가져오게 14칸.
   * far = 한 번 본 것은 걸어서 지나쳐도 이만큼까지는 가지러 간다
   */
  wait: 0.7, range: 14, far: 24, hands: 3, near: 1.6,
};
