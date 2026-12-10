// 조작 입력 상태. UI 장면(터치)이 쓰고, 필드 장면(게임)이 읽는다.

export interface InputState {
  /** 조이스틱: 화면 기준 방향 (-1~1), 세기 0~1 */
  moveX: number;
  moveY: number;
  moveStrength: number;
  /** 기본공격 버튼을 누르고 있는지 */
  attackHeld: boolean;
  /** 스킬 버튼 4칸을 누르고 있는지 */
  skillHeld: boolean[];
  /** 이번 프레임에 새로 누른 스킬 칸 (한 번 쓰면 비움) */
  skillPressed: boolean[];
  attackPressed: boolean;
}

export function createInputState(): InputState {
  return {
    moveX: 0,
    moveY: 0,
    moveStrength: 0,
    attackHeld: false,
    skillHeld: [false, false, false, false],
    skillPressed: [false, false, false, false],
    attackPressed: false,
  };
}

/** PC에서 테스트할 때를 위한 키보드 조작 (WASD 이동, J 공격, K/L 스킬) */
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
