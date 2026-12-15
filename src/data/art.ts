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
 * Blender로 찍은 배경 물체 그림 (유저 결정: 그림체 B = 입체감 + 외곽선). public/art/props/<키>.png
 * 코드 그림(canvasTex)과 키·크기·발 위치가 같아서, 있으면 그 자리에 바꿔 끼운다 (render/bossArt.ts canvasTex).
 * 만들기: tools/blender/props_all.py (Blender 백그라운드 실행)
 */
export const BLENDER_PROPS: string[] = [
  ...[0, 1, 2, 3].flatMap((v) => [`tree_${v}`, `deadtree_${v}`, `rock_${v}`, `cactus_${v}`, `pine_${v}`]),
  'stump', 'tomb', 'spike', 'tent_0', 'tent_1', 'fence_0', 'fence_1', 'crate', 'chest', 'anvil', 'campfire', 'gate_arch', 'torch', 'altar', 'waypoint',
];
/** Blender 그림 텍스처 키 앞에 붙는 말 */
export const BLENDER_PREFIX = 'bl_';

/**
 * 지역(테마)별로 코드 그림 대신 쓸 그림. 없으면 예전 코드 그림.
 * - deadTree: 마른 나무 대신
 * - scatter: 길 위 바위·그루터기 중 일부(chance)를 이 그림들로
 */
export const THEME_ART: Partial<Record<string, { deadTree?: string[]; tree?: string[]; scatter?: { sheets: string[]; chance: number } }>> = {};
