// 쿼터뷰(아이소메트릭) 좌표 변환.
// 월드 좌표(x, y) = 바닥 평면의 칸 단위. 화면 좌표 = 픽셀.
// 화면 회전 없음: 월드 x축은 화면 오른쪽 아래, y축은 왼쪽 아래로 뻗는다.

import { ISO } from '../data/display';

const HW = ISO.tileWidth / 2;
const HH = ISO.tileHeight / 2;

export function isoX(x: number, y: number): number {
  return (x - y) * HW;
}

export function isoY(x: number, y: number): number {
  return (x + y) * HH;
}

/** 화면 픽셀 위치 → 월드 위치 */
export function screenToWorld(sx: number, sy: number): { x: number; y: number } {
  return { x: (sx / HW + sy / HH) / 2, y: (sy / HH - sx / HW) / 2 };
}

/** 화면에서의 방향(조이스틱) → 월드 방향 (정규화하지 않음) */
export function screenDirToWorld(dx: number, dy: number): { x: number; y: number } {
  return { x: dx / HW + dy / HH, y: dy / HH - dx / HW };
}

/** 월드 방향 → 화면 방향 */
export function worldDirToScreen(dx: number, dy: number): { x: number; y: number } {
  return { x: (dx - dy) * HW, y: (dx + dy) * HH };
}

/** 깊이 정렬 값: 화면 y가 클수록(아래쪽일수록) 앞에 그린다 */
export function depthOf(x: number, y: number): number {
  return isoY(x, y);
}

/** 월드 1칸이 화면에서 차지하는 "원형 반지름" 기준 픽셀 (이펙트 크기용) */
export const ISO_UNIT = HW * Math.SQRT2;
