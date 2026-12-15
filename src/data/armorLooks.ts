// 방어구 겉모습 (유저 결정): 액트·단계와 상관없이 디자인과 색이 무작위.
// 세트 아이템만 세트마다 정해진 디자인 → 다 맞춰 입으면 한 벌처럼 보인다.
// 유니크는 같은 무작위 디자인 + 주황 금테·룬 장식(공통 덧칠).
// item.look = 디자인 + 디자인수 × 색 번호 (부위마다 디자인 수가 다르다)

export type LookPart = 'helm' | 'armor' | 'gloves' | 'boots';

/** 부위별 디자인 이름 (그림은 render/armorArt.ts). 순서 = 디자인 번호 */
export const ARMOR_DESIGNS: Record<LookPart, { name: string; mat: 'metal' | 'cloth'; setOnly?: boolean }[]> = {
  armor: [
    { name: '가죽 조끼', mat: 'cloth' },
    { name: '사슬 갑옷', mat: 'metal' },
    { name: '판금 흉갑', mat: 'metal' },
    { name: '비늘 갑옷', mat: 'metal' },
    { name: '뼈 갑옷', mat: 'cloth' },
    { name: '로브', mat: 'cloth' },
    { name: '고딕 판금', mat: 'metal' },
    { name: '털가죽', mat: 'cloth' },
  ],
  helm: [
    { name: '두건', mat: 'cloth' },
    { name: '가죽 모자', mat: 'cloth' },
    { name: '코가리개 투구', mat: 'metal' },
    { name: '대투구', mat: 'metal' },
    { name: '뿔 투구', mat: 'metal' },
    { name: '해골 가면', mat: 'cloth' },
    { name: '서클릿', mat: 'metal' },
    { name: '고딕 투구', mat: 'metal' },
    { name: '부리 가면', mat: 'cloth', setOnly: true },
  ],
  gloves: [
    { name: '가죽 감개', mat: 'cloth' },
    { name: '판금 건틀릿', mat: 'metal' },
    { name: '사슬 장갑', mat: 'metal' },
    { name: '뼈 발톱', mat: 'cloth' },
    { name: '붕대', mat: 'cloth' },
  ],
  boots: [
    { name: '가죽 장화', mat: 'cloth' },
    { name: '판금 각반', mat: 'metal' },
    { name: '감은 샌들', mat: 'cloth' },
    { name: '털 장화', mat: 'cloth' },
    { name: '가시 각반', mat: 'metal' },
  ],
};

/** 무작위로 나올 수 있는 디자인 수 (세트 전용 제외) */
export function randomDesignCount(part: LookPart): number {
  return ARMOR_DESIGNS[part].filter((d) => !d.setOnly).length;
}

/** 색 6가지: 금속 / 천·가죽 (색 번호가 같아도 재질에 따라 다른 표) */
export const ARMOR_COLORS = {
  metal: [0x7a5a48, 0x6a6e78, 0x34383f, 0x8a6a3a, 0x5a1a1e, 0x9aa0ac], // 녹슨 쇠·쇠·검은 강철·청동·핏빛 강철·은
  cloth: [0x5a3a24, 0x24201e, 0x5a1e1a, 0x3a4228, 0x262e4a, 0x8a8070], // 갈색·검정·적갈색·이끼·짙은 청색·뼈색
};
export const ARMOR_COLOR_COUNT = 6;

/** 세트별 고정 디자인 [디자인 번호, 색 번호] */
export const SET_LOOKS: Record<string, Partial<Record<LookPart, [number, number]>>> = {
  bloodlord: { armor: [6, 4], helm: [7, 4], gloves: [1, 4], boots: [4, 4] },
  knight: { armor: [2, 5], helm: [3, 5], gloves: [1, 5], boots: [1, 5] },
  hunter: { armor: [0, 3], helm: [0, 3], gloves: [0, 0], boots: [0, 3] },
  plague: { armor: [5, 1], helm: [8, 1], gloves: [0, 1], boots: [0, 1] },
  storm: { armor: [5, 4], helm: [6, 3], gloves: [2, 3], boots: [1, 3] },
  shroud: { armor: [4, 5], helm: [5, 5], gloves: [3, 5], boots: [2, 5] },
  bear: { armor: [7, 0], helm: [4, 1], gloves: [0, 0], boots: [3, 0] },
  pilgrim: { armor: [5, 0], helm: [6, 5], gloves: [4, 5], boots: [2, 0] },
  // 강령술사: 뼈 갑옷·해골 가면·뼈 발톱, 검정·뼈색
  bonelord: { armor: [4, 5], helm: [5, 1], gloves: [3, 5], boots: [4, 1] },
};

export interface ArmorLook {
  design: number;
  color: number;
  unique: boolean;
}

/** 아이템 → 겉모습 (방어구 부위가 아니면 null) */
export function armorLookOf(item: { look?: number; grade?: string; setId?: string } | null, part: LookPart): ArmorLook | null {
  if (!item) return null;
  const set = item.setId ? SET_LOOKS[item.setId]?.[part] : undefined;
  if (set) return { design: set[0], color: set[1], unique: false };
  const n = randomDesignCount(part);
  const look = item.look ?? 0;
  return { design: look % n, color: Math.floor(look / n) % ARMOR_COLOR_COUNT, unique: item.grade === 'unique' };
}

export function isLookPart(slot: string): slot is LookPart {
  return slot === 'helm' || slot === 'armor' || slot === 'gloves' || slot === 'boots';
}
