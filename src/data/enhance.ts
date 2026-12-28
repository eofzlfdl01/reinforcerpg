import type { StatKey } from './affixes';
import type { EquipSlot } from './items';
// 강화 (설계서 10장). 재료: 강화석 + 골드. 최대 +10 (황금).

export interface EnhanceStep {
  /** 성공 확률 0~1 */
  success: number;
  /** 실패 시 1단계 하락 */
  dropOnFail: boolean;
  /** 실패 시 파괴 확률 (하락 대신) 0~1 */
  destroyOnFail: number;
  stones: number;
  /** 황금 강화석 (+10 만) */
  goldStones?: number;
}

/** index 0 = +1 시도, index 8 = +9 시도, index 9 = +10 시도 */
export const ENHANCE_TABLE: EnhanceStep[] = [
  { success: 1.0, dropOnFail: false, destroyOnFail: 0, stones: 1 },
  { success: 0.95, dropOnFail: false, destroyOnFail: 0, stones: 1 },
  { success: 0.9, dropOnFail: false, destroyOnFail: 0, stones: 1 },
  { success: 0.75, dropOnFail: true, destroyOnFail: 0, stones: 2 },
  { success: 0.65, dropOnFail: true, destroyOnFail: 0, stones: 2 },
  { success: 0.55, dropOnFail: true, destroyOnFail: 0, stones: 3 },
  // +7~+9 (유저 결정): 확률↑·파괴↓ 대신 강화석↑ → +8 평균 강화석 약 87개·파괴 0.55번 (예전 102개·1.26번)
  { success: 0.5, dropOnFail: true, destroyOnFail: 0.1, stones: 4 },
  { success: 0.4, dropOnFail: true, destroyOnFail: 0.2, stones: 6 },
  { success: 0.3, dropOnFail: true, destroyOnFail: 0.3, stones: 8 },
  // +10 황금 (유저 결정 2026-12-23): +9 에 닿으면 그 뒤로는 안전. 실패해도 +9 그대로, 실패할 때마다 확률이 쌓임 (GOLD_ENHANCE.failBonus)
  { success: 0.2, dropOnFail: false, destroyOnFail: 0, stones: 20, goldStones: 1 },
];

export const ENHANCE_MAX = 10;

/** +10 도전: 실패할 때마다 다음 성공 확률이 이만큼 오름 (아이템에 계속 남음) */
export const GOLD_ENHANCE = { from: 9, failBonus: 0.05 };
/** 황금 강화석: 어려움 균열에서만. 균열의 주인이 가끔 (spawn.ts RIFT.lordGoldStoneChance), 난입 보스는 꼭 (riftWeek.ts RIFT_INTRUDER) */
export const GOLD_STONE = { name: '황금 강화석', color: '#ffd040' };

/** 첫 강화 선물 (유저 결정: 처음 강화는 바로 +4 — 빛나는 맛을 먼저 보게). 무기 하나, 공짜·무조건 성공, 캐릭터마다 한 번 */
export const FIRST_ENHANCE_TO = 4;

/**
 * 유니크·세트 강화 골드 추가 배율 = base + perStep × 목표 단계 (유저 결정: 좋은 아이템일수록 고강 효율이 크니 더 비싸게)
 * 예: +1 1.3배 · +5 1.7배 · +9 2.1배. 노말·레어는 1배. 강화석 수는 같음.
 */
export const ENHANCE_GRADE_GOLD = { grades: ['unique', 'set'] as string[], base: 1.2, perStep: 0.1 };

/** 강화 단계별 기본 수치 배율 (무기 피해 / 방어구 방어력). 높을수록 증가폭 큼 */
export const ENHANCE_MULTIPLIER = [1, 1.06, 1.12, 1.19, 1.28, 1.38, 1.5, 1.65, 1.84, 2.1, 2.25];
/** 무기 강화 단계별 몹 방어 무시 % (유저 결정: 강화해야 방어를 뚫는다. +1~+6 단계당 3%, +7~+9 단계당 6%) */
export const ENHANCE_ARMOR_PEN = [0, 3, 6, 9, 12, 15, 18, 24, 30, 36, 36];
/** 방어구(갑옷·투구·장갑·신발·허리띠·방패) 방어력 배율: 무기보다 크게 (시뮬레이션에서 갑옷 강화 효과가 약해서) */
export const ARMOR_ENHANCE_MULTIPLIER = [1, 1.1, 1.2, 1.32, 1.46, 1.62, 1.8, 2.0, 2.25, 2.6, 2.8];

/** 강화 골드 비용 = goldBase × (단계)^goldExp × (1 + 아이템레벨 × goldPerItemLevel) */
export const ENHANCE_COST = { goldBase: 60, goldExp: 1.6, goldPerItemLevel: 0.05 };

/** 무기 강화 빛 두께 배수: 몸 앞에 세워 드는 긴 지팡이는 얇게 (유저: 법사 무기 빛에 갑옷이 안 보임) */
export const WEAPON_GLOW_MUL: Record<string, number> = { mage: 0.5 };

/** 강화 빛 효과 (설계서 10장 강화 빛 효과) */
export const ENHANCE_GLOW = [
  // 무기: 외곽선 발광 색, 세기, 맥동 (유저 결정: 무기 위로 튀는 빛 알갱이는 없음, 반짝임만)
  { from: 4, to: 5, weapon: { color: 0xdde8ff, strength: 2, pulse: false }, armorShineEvery: 2.2 },
  { from: 6, to: 7, weapon: { color: 0x5aa0ff, strength: 4, pulse: false }, armorShineEvery: 1.5 },
  { from: 8, to: 8, weapon: { color: 0xb050ff, strength: 6, pulse: true }, armorShineEvery: 1.0 },
  // +9 붉은빛, +10 황금빛
  { from: 9, to: 9, weapon: { color: 0xff3050, strength: 6, pulse: true }, armorShineEvery: 1.0 },
  { from: 10, to: 10, weapon: { color: 0xffc030, strength: 7, pulse: true }, armorShineEvery: 0.9 },
];
/**
 * 사람 모델 방어구 강화 빛 (유저: 부위마다 따로 번쩍여 정신없음 → 빛 한 줄기가 이따금 머리에서 발끝까지 온몸을 한 번 훑는다).
 * 지나가는 부위마다 그 부위 강화 색으로 빛나고, 강화 안 한 부위는 그냥 지나간다
 */
export const ARMOR_SHINE = {
  /** 머리에서 발끝까지 내려가는 시간 (초) */
  sweep: 1.5,
  /** 몇 초마다 한 번 */
  every: 5.5,
  /** 띠 기울기, 겹치는 띠들의 반 두께와 세기 (픽셀, 키 100px 기준. 여러 겹이라 가장자리가 부드러움) */
  slant: 12,
  soft: [{ w: 3, a: 0.34 }, { w: 7, a: 0.3 }, { w: 12, a: 0.22 }, { w: 18, a: 0.14 }],
  softLow: [{ w: 5, a: 0.55 }, { w: 13, a: 0.4 }],
  /** 투구는 그림을 그대로 물들여 어두우니 이만큼 세게 */
  helmMul: 1.6,
  /** 띠 가장 밝을 때 투명도 / 흰빛(+4·+5)일 때 */
  alpha: 0.95,
  whiteAlpha: 0.6,
  /** 흰빛은 살짝 푸르스름한 회색으로 (순백은 너무 튐) */
  whiteColor: 0xb8c4d8,
};
/**
 * 강화 완성 옵션 (유저 결정: +9 는 너무 어려워서 보상이 있어야 함. +8 은 맛보기로 약간, +9 는 확실하게).
 * 그 단계에 닿으면 부위마다 정해진 옵션이 하나 더 붙는다 (강화가 내려가면 같이 사라짐)
 */
export const ENHANCE_BONUS: Partial<Record<EquipSlot, { stat: StatKey; at8: number; at9: number; text: string }>> = {
  // 무기 (유저 결정): 피해 % 는 힘 보너스와 같은 바구니라 체감이 약함 → 최종 피해 (마지막에 곱함). +9 무기 = 기본 피해 ×2.1 · 방어 무시 36% 위에 ×1.1
  weapon: { stat: 'finalDmg', at8: 3, at9: 10, text: '최종 피해 +{v}%' },
  // 갑옷 = 방어구의 무기 (유저 결정): 받는 최종 피해 (모든 계산 끝에 곱함, 받는 피해 % 상한 30 과 따로)
  armor: { stat: 'finalTaken', at8: 3, at9: 8, text: '받는 최종 피해 -{v}%' },
  helm: { stat: 'allRes', at8: 4, at9: 12, text: '모든 저항 +{v}%' },
  gloves: { stat: 'atkSpd', at8: 2, at9: 6, text: '공격 속도 +{v}%' },
  boots: { stat: 'moveSpd', at8: 2, at9: 6, text: '이동 속도 +{v}%' },
  pants: { stat: 'defPct', at8: 4, at9: 10, text: '방어력 +{v}%' },
  offhand: { stat: 'dmgReduce', at8: 2, at9: 5, text: '받는 피해 -{v}%' },
};
/**
 * 풀세트 강화 효과 (유저 결정 2026-12-23): 여섯 부위 중 가장 낮은 강화 단계 기준 → 다 +8 이고 한두 개만 +9 면 +8 효과.
 * 최종 피해·받는 최종 피해라 무기·갑옷 완성 옵션과 더해진 뒤 맨 끝에 곱함
 */
export const FULL_SET_SLOTS: EquipSlot[] = ['weapon', 'helm', 'armor', 'pants', 'gloves', 'boots'];
export const FULL_SET: { from: number; finalDmg: number; finalTaken: number; aura: number; auraMul: number; color: string }[] = [
  { from: 10, finalDmg: 10, finalTaken: 10, aura: 0xc08010, auraMul: 1, color: '#ffd860' },
  { from: 9, finalDmg: 6, finalTaken: 6, aura: 0xc02010, auraMul: 1, color: '#ff7080' },
  { from: 8, finalDmg: 3, finalTaken: 3, aura: 0x7030c0, auraMul: 0.75, color: '#c890ff' },
];
/**
 * +9 자랑 효과 (유저 결정: 안 촌스럽게 — 작고, 어둡고, 가끔만).
 * 무기 +9 = 무기 쪽에서 작은 불씨가 가끔 떠올라 사라짐 (모닥불 불티처럼)
 * 장비 전부 +8 이상 = 발밑에 옅은 기운이 (+8 보라 · +9 붉은 · +10 황금) 숨 쉬듯 밝아졌다 어두워짐 (또렷한 원·문양 없음)
 */
export const NINE_FX = {
  emberEveryMs: 380,
  emberLifeMs: { min: 800, max: 1300 },
  emberRise: { min: 10, max: 22 },
  emberSize: 0.8,
  emberColors: [0xff6a2a, 0xd84018, 0xffa040],
  /** 불씨가 나오는 곳: 캐릭터 발 기준 (화면 픽셀) */
  emberZone: { x: -32, y: -70, w: 64, h: 50 },
  /** +10: 불씨가 황금색 (발밑 기운 색은 FULL_SET) */
  goldEmberColors: [0xffc030, 0xffe080, 0xd89018],
  auraAlpha: { min: 0.18, max: 0.45 },
  auraPeriod: 2.6,
  auraW: 140,
  auraH: 52,
};
/** 연출 시간 (초) */
export const ENHANCE_FX = { hammerHits: 3, hammerInterval: 0.35, silence: 0.7 };

/** 대장간 "+10 미리 보기" 가 빛나는 시간 (초) */
export const NINE_PREVIEW_SEC = 10; // 유저: 5초는 너무 짧음
