// 물약 (설계서 13장): 수 초에 걸쳐 회복. 같은 종류를 연달아 마시면 겹치지 않고 남은 시간만 갱신.

export type PotionKind = 'hp' | 'mp';

export const POTIONS: Record<PotionKind, { name: string; color: string; colorNum: number; restore: number; perLevel: number; duration: number }> = {
  /** 회복량 = restore + perLevel × 캐릭터 레벨, duration초 동안 나눠서 회복 */
  hp: { name: '체력 물약', color: '#e04848', colorNum: 0xe04848, restore: 60, perLevel: 8, duration: 4 },
  mp: { name: '마나 물약', color: '#5878f0', colorNum: 0x5878f0, restore: 40, perLevel: 5, duration: 4 },
};
