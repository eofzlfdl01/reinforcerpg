import type { StatKey } from './affixes';
import type { EquipSlot } from './items';
// 강화 (설계서 10장). 재료: 강화석 + 골드. 최대 +10 (황금).

export interface EnhanceStep {
  /** 성공 확률 0~1 */
  success: number;
  /** 깨질 확률 0~1 (성공과 따로, 전체에서) */
  destroy: number;
  /** 성공도 깨짐도 아니면: true = 1단계 하락, false = 그대로 */
  drop: boolean;
  stones: number;
}

/** index 0 = +1 시도, index 8 = +9 시도, index 9 = +10 시도 */
export const ENHANCE_TABLE: EnhanceStep[] = [
  { success: 1.0, destroy: 0, drop: false, stones: 1 },
  { success: 0.95, destroy: 0, drop: false, stones: 1 },
  { success: 0.9, destroy: 0, drop: false, stones: 1 },
  { success: 0.75, destroy: 0, drop: true, stones: 2 },
  { success: 0.65, destroy: 0, drop: true, stones: 2 },
  { success: 0.55, destroy: 0, drop: true, stones: 3 },
  // +7~+10 (유저 결정 2026-12-29: +8 이 너무 쉽고 +9 면 끝이던 것). +8 도전부터 깨질 수 있고, +10 도전도 깨지거나 떨어진다. 하락은 모두 55%
  { success: 0.45, destroy: 0, drop: true, stones: 4 },
  { success: 0.35, destroy: 0.1, drop: true, stones: 6 },
  { success: 0.25, destroy: 0.2, drop: true, stones: 8 },
  { success: 0.15, destroy: 0.3, drop: true, stones: 20 },
];

export const ENHANCE_MAX = 10;

/** +10 도전: 황금빛 연출 + 결과가 서버에 닿은 뒤에 보여 줌 */
export const GOLD_ENHANCE = { from: 9 };
/**
 * 막아 주는 물건 둘 (유저 결정 2026-12-29). 막으면 그 단계 그대로. 둘을 같이 써도 되고, 켜고 누르면 결과와 상관없이 하나씩 없어진다.
 * 둘 다 어려움에서만 나온다: 보호 주문서 = 난입 보스 (riftWeek.ts RIFT_INTRUDER), 황금 강화석 = 균열 보스 (spawn.ts RIFT.bossGoldStoneChance), 일주일에 한 번 둘 중 하나 = 주간 보스 (weeklyBoss.ts)
 */
export const ENHANCE_GUARD = {
  /** 이 단계에서 누를 때부터 쓸 수 있음 (7 = +8 도전: 깨질 수 있는 첫 단계) */
  from: 7,
  /** 이 단계(+10 도전)에서는 주문서가 있으면 저절로 켜짐 (끌 수 있음) */
  autoProtectAt: 9,
};
/** 깨지는 것만 막음 */
export const PROTECT_SCROLL = { name: '보호 주문서', color: '#9ad0ff' };
/** 떨어지는 것만 막음 (예전에는 +10 도전 재료) */
export const GOLD_STONE = { name: '황금 강화석', color: '#ffd040' };

/** 첫 강화 선물 (유저 결정: 처음 강화는 바로 +4 — 빛나는 맛을 먼저 보게). 무기 하나, 공짜·무조건 성공, 캐릭터마다 한 번 */
export const FIRST_ENHANCE_TO = 4;

/**
 * 유니크·세트 강화 골드 추가 배율 = base + perStep × 목표 단계 (유저 결정: 좋은 아이템일수록 고강 효율이 크니 더 비싸게)
 * 예: +1 1.3배 · +5 1.7배 · +9 2.1배. 노말·레어는 1배. 강화석 수는 같음.
 */
export const ENHANCE_GRADE_GOLD = { grades: ['unique', 'set'] as string[], base: 1.2, perStep: 0.1 };

/** 강화 단계별 기본 수치 배율 (무기 피해 / 방어구 방어력). 높을수록 증가폭 큼 */
export const ENHANCE_MULTIPLIER = [1, 1.06, 1.12, 1.19, 1.28, 1.38, 1.5, 1.65, 1.84, 2.1, 2.5];
/** 무기 강화 단계별 몹 방어 무시 % (유저 결정 12-28: 피해 배율처럼 처음엔 조금, 뒤로 갈수록 크게. 예전 9강 36%) */
export const ENHANCE_ARMOR_PEN = [0, 1, 2, 3, 4, 6, 8, 11, 15, 20, 26];
/** 방어구(갑옷·투구·장갑·신발·허리띠·방패) 방어력 배율: 무기보다 크게 (시뮬레이션에서 갑옷 강화 효과가 약해서) */
export const ARMOR_ENHANCE_MULTIPLIER = [1, 1.1, 1.2, 1.32, 1.46, 1.62, 1.8, 2.0, 2.25, 2.6, 3.05];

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
 * 사람 모델 방어구 강화 빛 (유저 12-29: 위에서 아래로 훑는 것은 별로, 원래대로 부위별로 반짝): 부위마다 제 때에, 제 강화 색의 비스듬한 빛 띠가
 * 왼쪽 위 → 오른쪽 아래로 스쳐 지나간다. 간격과 밝기는 그 부위의 강화 단계를 따른다
 */
export const ARMOR_SHINE = {
  /**
   * 단계마다 (유저 12-29: 너무 느리고 흐려서 고강인 티가 안 남): every = 몇 초마다 한 번, alpha = 띠 밝기,
   * hot = 띠 한가운데가 흰빛에 가까운 정도, rest = 띠가 안 지나갈 때도 그 부위에 은은히 깔려 숨쉬는 빛 (+8부터)
   */
  levels: [
    { from: 4, every: 3.2, alpha: 0.75, hot: 0, rest: 0 },
    { from: 6, every: 2.7, alpha: 1, hot: 0.25, rest: 0 },
    { from: 8, every: 2.3, alpha: 1, hot: 0.4, rest: 0.32 },
    { from: 9, every: 2, alpha: 1, hot: 0.45, rest: 0.43 },
    { from: 10, every: 1.7, alpha: 1, hot: 0.5, rest: 0.55 },
  ],
  /** 간격 중에 띠가 지나가는 몫 (나머지는 쉼) */
  pass: 0.6,
  /** 부위마다 엇갈리는 시작 (간격의 몇 배) */
  phase: { helm: 0, armor: 0.37, gloves: 0.71, boots: 0.19, pants: 0.55 },
  /** 깔린 빛이 숨쉬는 폭과 한 번 숨쉬는 시간 (초). 바탕이라 모든 부위가 같이 */
  breath: { amp: 0.3, sec: 2 },
  /** 띠 기울기, 겹치는 띠들의 반 두께와 세기 (픽셀, 키 100px 기준. 여러 겹이라 가장자리가 부드러움) */
  slant: 40,
  soft: [{ w: 3, a: 0.55 }, { w: 7, a: 0.45 }, { w: 12, a: 0.3 }],
  softLow: [{ w: 7, a: 0.8 }],
  /** 투구는 그림을 그대로 물들여 어두우니 이만큼 세게 */
  helmMul: 1.3,
  /** 흰빛은 살짝 푸르스름한 회색으로 (순백은 너무 튐) */
  whiteColor: 0xb8c4d8,
};
/**
 * 부위마다 하나씩, 강화하면 방어력·피해 말고 함께 오르는 것 (유저 결정 12-28: 방어구가 조잡하고 복잡하다 →
 * 방어구 기본 옵션과 +8·+9 완성 옵션을 없애고 이것 하나로. 1강부터 조금씩, 뒤로 갈수록 크게. 강화가 내려가면 같이 내려감).
 * 투구·갑옷·바지 = 버티는 부위 (방어력은 물리만 막아서, 받는 최종 피해가 불·독까지 막아줌) / 장갑 = 때리는 부위 / 신발 = 움직이는 부위.
 * values[강화 단계] (0~10)
 */
const TOUGH = [0, 0.5, 1, 1.5, 2, 3, 4, 5.5, 8, 11, 15];
export const ENHANCE_BONUS: Partial<Record<EquipSlot, { stat: StatKey; label: string; sign: '+' | '-'; values: number[] }>> = {
  // 무기 (유저 결정): 피해 % 는 힘 보너스와 같은 바구니라 체감이 약함 → 최종 피해 (마지막에 곱함)
  weapon: { stat: 'finalDmg', label: '최종 피해', sign: '+', values: [0, 0, 0, 0, 0, 0, 0, 0, 3, 10, 10] },
  helm: { stat: 'finalTaken', label: '받는 최종 피해', sign: '-', values: TOUGH },
  armor: { stat: 'finalTaken', label: '받는 최종 피해', sign: '-', values: TOUGH },
  pants: { stat: 'finalTaken', label: '받는 최종 피해', sign: '-', values: TOUGH },
  gloves: { stat: 'crushing', label: '강타 확률', sign: '+', values: [0, 1, 2, 3, 4, 5, 7, 9, 12, 16, 21] },
  boots: { stat: 'moveSpd', label: '이동 속도', sign: '+', values: [0, 1, 2, 3, 4, 5, 6, 8, 10, 13, 17] },
  offhand: { stat: 'dmgReduce', label: '받는 피해', sign: '-', values: [0, 0, 0, 0, 0, 0, 0, 0, 2, 5, 5] },
};
/** 화살통 강화 1단계마다 공격 속도 +% (유저 결정 2027-01-02: 기본 옵션이 공격 속도. 전에는 +7까지 강화해도 아무 효과가 없었다) */
export const QUIVER_SPEED = 0.5;
/** 받는 최종 피해 감소 한계 % (투구·갑옷·바지 10강 45 + 풀세트 10 = 딱 55) */
export const FINAL_TAKEN_CAP = 55;
/**
 * 풀세트 강화 효과 (유저 결정 2026-12-23): 여섯 부위 중 가장 낮은 강화 단계 기준 → 다 +8 이고 한두 개만 +9 면 +8 효과.
 * 최종 피해·받는 최종 피해라 무기·방어구 강화 효과(ENHANCE_BONUS)와 더해진 뒤 맨 끝에 곱함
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
