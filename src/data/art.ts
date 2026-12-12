// 그림 파일 (public/art). 코드로 그린 임시 그림 대신 쓰는 진짜 그림.
// 시험 중: Mythryl Studio "2D Pixel Dark Fantasy" 무료판 (상업 이용 가능, 출처 표기 의무 없음)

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

const S = 1.125;
// 비석류: 프레임 = 4 × 나이(새것·기울어짐·이끼·부서짐) + 방향
const ALL16 = Array.from({ length: 16 }, (_, i) => i);

export const ART_SHEETS: Record<string, ArtSheet> = {
  gnarledTree: { key: 'art_gnarledTree', file: 'mythryl/gnarled-tree-a.png', frameW: 225, frameH: 306, pivotX: 128, pivotY: 256, frames: [0, 1, 2, 3, 4, 5, 6, 7], scale: S * 0.95, tint: 0x8c8496 },
  tabletRound: { key: 'art_tabletRound', file: 'mythryl/tablet-round.png', frameW: 84, frameH: 75, pivotX: 64, pivotY: 64, frames: ALL16, scale: S * 1.5 },
  tabletGothic: { key: 'art_tabletGothic', file: 'mythryl/tablet-gothic.png', frameW: 84, frameH: 75, pivotX: 64, pivotY: 64, frames: ALL16, scale: S * 1.5 },
  crossLatin: { key: 'art_crossLatin', file: 'mythryl/cross-latin.png', frameW: 84, frameH: 75, pivotX: 64, pivotY: 64, frames: ALL16, scale: S * 1.5 },
  crossCeltic: { key: 'art_crossCeltic', file: 'mythryl/cross-celtic.png', frameW: 84, frameH: 75, pivotX: 64, pivotY: 64, frames: ALL16, scale: S * 1.5 },
  obelisk: { key: 'art_obelisk', file: 'mythryl/obelisk.png', frameW: 84, frameH: 139, pivotX: 64, pivotY: 128, frames: ALL16, scale: S * 1.4 },
  lantern: { key: 'art_lantern', file: 'mythryl/lantern-post.png', frameW: 74, frameH: 134, pivotX: 64, pivotY: 128, frames: [4, 5, 6, 7], scale: S * 1.3 },
  chapel: { key: 'art_chapel', file: 'mythryl/mausoleum-chapel.png', frameW: 333, frameH: 328, pivotX: 192, pivotY: 256, frames: [4, 5, 6, 7, 8, 9, 10, 11], scale: S },
};

/**
 * 지역(테마)별로 코드 그림 대신 쓸 그림. 없으면 예전 코드 그림.
 * - deadTree: 마른 나무 대신
 * - scatter: 길 위 바위·그루터기 중 일부(chance)를 이 그림들로
 */
export const THEME_ART: Partial<Record<string, { deadTree?: string[]; tree?: string[]; scatter?: { sheets: string[]; chance: number } }>> = {
  forest: {
    deadTree: ['gnarledTree'],
    scatter: { sheets: ['tabletRound', 'tabletGothic', 'crossLatin', 'crossCeltic', 'obelisk', 'lantern'], chance: 0.6 },
  },
};
