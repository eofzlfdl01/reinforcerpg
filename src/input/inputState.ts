// 조작 입력 상태. UI 장면(터치)이 쓰고, 필드 장면(게임)이 읽는다.

export interface AimState {
  /** 끌어서 조준 중인지 */
  active: boolean;
  /** 화면 기준 방향 (정규화) */
  dx: number;
  dy: number;
  /** 사거리 대비 비율 0~1 */
  amount: number;
}

export interface InputState {
  /** 조이스틱: 화면 기준 방향 (-1~1), 세기 0~1 */
  moveX: number;
  moveY: number;
  moveStrength: number;
  /** 기본공격 버튼을 누르고 있는지 */
  attackHeld: boolean;
  attackPressed: boolean;
  /** 스킬 버튼 4칸을 누르고 있는지 */
  skillHeld: boolean[];
  /** 이번 프레임에 새로 누른 스킬 칸 (게임이 읽고 비움) */
  skillPressed: boolean[];
  /** 이번 프레임에 손을 뗀 스킬 칸 (위치 지정 스킬 발동) */
  skillReleased: boolean[];
  /** 위치 지정 스킬의 조준 상태 (손을 뗀 순간의 값이 발동에 쓰임) */
  aim: AimState[];
}

export function createInputState(): InputState {
  return {
    moveX: 0,
    moveY: 0,
    moveStrength: 0,
    attackHeld: false,
    attackPressed: false,
    skillHeld: [false, false, false, false],
    skillPressed: [false, false, false, false],
    skillReleased: [false, false, false, false],
    aim: [0, 1, 2, 3].map(() => ({ active: false, dx: 0, dy: 0, amount: 0 })),
  };
}

/** PC에서 테스트할 때를 위한 키보드 이동 (WASD / 방향키) */
export function applyKeyboard(state: InputState, keys: Record<string, boolean>): boolean {
  let x = 0;
  let y = 0;
  if (keys.KeyA || keys.ArrowLeft) x -= 1;
  if (keys.KeyD || keys.ArrowRight) x += 1;
  if (keys.KeyW || keys.ArrowUp) y -= 1;
  if (keys.KeyS || keys.ArrowDown) y += 1;
  if (x === 0 && y === 0) return false;
  const l = Math.hypot(x, y);
  state.moveX = x / l;
  state.moveY = y / l;
  state.moveStrength = 1;
  return true;
}
