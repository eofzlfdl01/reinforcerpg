// 아이템 등급·이름 (Phase 1: 이름만 있는 임시 아이템. 옵션은 Phase 2)

export type ItemGrade = 'normal' | 'rare' | 'unique' | 'set';

export const GRADES: Record<ItemGrade, { name: string; color: string; colorNum: number }> = {
  normal: { name: '노말', color: '#e8e4da', colorNum: 0xe8e4da },
  rare: { name: '레어', color: '#f2d24b', colorNum: 0xf2d24b },
  unique: { name: '유니크', color: '#c8973a', colorNum: 0xc8973a },
  set: { name: '세트', color: '#3fd16a', colorNum: 0x3fd16a },
};

export const ENHANCE_STONE = {
  name: '강화석',
  color: '#7fe8ff',
  colorNum: 0x7fe8ff,
};

export type EquipSlot = 'weapon' | 'offhand' | 'helm' | 'armor' | 'gloves' | 'belt' | 'boots' | 'amulet' | 'ring';

/** 임시 기본 아이템 이름 목록 (Phase 2에서 실제 아이템 데이터로 교체) */
export const BASE_ITEMS: { name: string; slot: EquipSlot }[] = [
  { name: '녹슨 도끼', slot: 'weapon' },
  { name: '이 빠진 장검', slot: 'weapon' },
  { name: '무거운 철퇴', slot: 'weapon' },
  { name: '썩은 나무 방패', slot: 'offhand' },
  { name: '찌그러진 투구', slot: 'helm' },
  { name: '해진 가죽 갑옷', slot: 'armor' },
  { name: '사슬 장갑', slot: 'gloves' },
  { name: '낡은 가죽 허리띠', slot: 'belt' },
  { name: '진흙 묻은 장화', slot: 'boots' },
  { name: '뼈 목걸이', slot: 'amulet' },
  { name: '녹슨 반지', slot: 'ring' },
];

/** 유니크·세트 임시 고유 이름 */
export const UNIQUE_NAMES = ['피에 젖은 맹세', '망자의 손아귀', '까마귀의 장례', '굶주린 송곳니', '잿빛 서약'];
export const SET_NAMES = ['사냥꾼의 유산', '버림받은 기사단', '역병 의사의 도구'];
