// 그림 파일 (public/art). 코드로 그린 임시 그림 대신 쓰는 진짜 그림.
// 시험해 봤지만 코드 그림과 그림체가 안 맞아 지금은 안 씀 (ART_SOURCES.md)

export interface ArtSheet {
  /** Phaser 텍스처 키 */
  key: string;
  file: string;
  frameW: number;
  frameH: number;
  /** 바닥에 닿는 점 (프레임 안 픽셀) */
  pivotX: number;
  pivotY: number;
  /** 쓸 프레임 번호들 (무작위로 고른다) */
  frames: number[];
  /** 크기 배수 (우리 타일 72px ÷ 팩 타일 64px = 1.125) */
  scale: number;
  /** 어둡게 물들이기 (주변 어둠과 맞추기) */
  tint?: number;
}

/** 지금은 비어 있음 (유저 결정: 그림체 통일 전까지 코드 그림만). 그림 팩을 사면 여기에 추가 */
export const ART_SHEETS: Record<string, ArtSheet> = {};

/**
 * 지역(테마)별로 코드 그림 대신 쓸 그림. 없으면 예전 코드 그림.
 * - deadTree: 마른 나무 대신
 * - scatter: 길 위 바위·그루터기 중 일부(chance)를 이 그림들로
 */
export const THEME_ART: Partial<Record<string, { deadTree?: string[]; tree?: string[]; scatter?: { sheets: string[]; chance: number } }>> = {};
