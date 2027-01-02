// 아이템 데이터: 등급, 기본 아이템(무기·방어구), 이름 (설계서 9장)

export type ItemGrade = 'normal' | 'rare' | 'unique' | 'set';

/**
 * 유니크 품질: 같은 유니크라도 옵션 수치가 min~max배로 다르다. 품질 = 무작위^curve 라서 대부분 낮고, 완벽(★)은 드물다.
 * 스킬 레벨·직업 스킬·스킬 강화(화살 +2 등) 옵션은 품질과 상관없이 그대로.
 */
/**
 * 착용 요구 스탯 (유저 결정)
 * - 무기는 종류별 스탯이 "꼭" 있어야 낀다: 도끼·검·철퇴·대도끼·대형 망치·활·화살통 = 힘, 지팡이·오브 = 지능
 * - 방어구(투구·갑옷·바지·장갑·신발·방패)는 활력. 허리띠는 장신구라 요구치 없음. 모자라도 낄 수 있지만 모자란 만큼 방어력이 줄고, 갑옷은 이동속도도 조금 준다
 * - 레벨 요구치는 언제나 필수
 */
export const REQUIREMENTS = {
  /** 방어구 단계별 요구 활력 (부위 배율을 곱함) */
  armorVitByTier: [0, 10, 25, 45, 70, 95],
  armorSlotMul: { armor: 1, helm: 0.8, pants: 0.8, gloves: 0.7, boots: 0.7, offhand: 0.9 } as Partial<Record<EquipSlot, number>>,
  /** 지팡이·오브(지능), 화살통(힘) 단계별 요구치 */
  casterByTier: [0, 8, 20, 34, 50, 66],
  /** 방어구 요구 활력은 아이템마다 무작위: 기본값 × (low~high). 요구치가 높게 나오면 방어력도 높다 (low → ×defLow, high → ×defHigh) */
  vitRoll: { low: 0.65, high: 1.35, defLow: 0.85, defHigh: 1.15 },
  /** 활력 1 모자랄 때마다 그 장비 방어력 -2%, 최대 -60% */
  softDefensePerPoint: 2,
  softDefenseMax: 60,
  /** 갑옷(몸통) 활력 1 모자랄 때마다 이동속도 -0.3%, 최대 -10% */
  softMovePerPoint: 0.3,
  softMoveMax: 10,
};

/** 아이템 디자인 종류 수: 장비는 3가지(쇠·청동·검은 강철 + 장식), 장신구는 보석 모양 5가지 */
export const ITEM_LOOKS = { gear: 3, jewel: 5 };

/** 등급별 기본 피해·방어력 배율 (유니크·세트는 기본부터 강하게) */
export const GRADE_BASE_MUL: Record<ItemGrade, number> = { normal: 1, rare: 1, unique: 1.3, set: 1.15 };
/** 하루 동안의 세트 방어력 배율 (저장 버전 11). 12-30: 레어 < 세트 < 유니크 → 다시 가운데 */
export const SET_BASE_MUL_V11 = 1.3;

/** 같은 기본 아이템이라도 아이템 레벨이 요구 레벨보다 높을수록 피해·방어력 +4%/레벨 (다음 단계 무기가 나오기 전까지도 조금씩 강해지게) */
export const ITEM_LEVEL_BASE_PCT = 4;

// 유니크와 세트의 옵션 배율. 세트는 단계가 언제나 Ⅱ 라서 최고가 유니크(Ⅲ)보다 낮다 (유저 12-30: 레어 < 세트 < 유니크).
// 유저 결정 (2026-12-22): 0.7 → 1.0배부터 (평균 0.9배라 레어보다 별로였음). 최고 1.3배는 그대로
export const UNIQUE_QUALITY = { min: 1.0, max: 1.3, curve: 2, perfectFrom: 0.95 };

export const GRADES: Record<ItemGrade, { name: string; color: string; colorNum: number }> = {
  normal: { name: '노말', color: '#e8e4da', colorNum: 0xe8e4da },
  rare: { name: '레어', color: '#f2d24b', colorNum: 0xf2d24b },
  unique: { name: '유니크', color: '#ff8a1e', colorNum: 0xff8a1e },
  set: { name: '세트', color: '#3fd16a', colorNum: 0x3fd16a },
};

/**
 * 등급별 추가 옵션 수 (유저 결정 12-29, 모든 장비 똑같이): 노말 0 · 레어 2 · 유니크 3 (무기·갑옷은 스킬 옵션 1개 더) · 세트 3(고정) + 세트 효과, 스킬 옵션 없음.
 * 옵션 수가 줄어든 만큼 옵션 하나하나의 수치는 1.5배 (data/affixes AFFIX_VALUE_MUL)
 */
export const GRADE_RULES: Record<ItemGrade, { options: { min: number; max: number } }> = {
  normal: { options: { min: 0, max: 0 } },
  rare: { options: { min: 2, max: 2 } },
  unique: { options: { min: 3, max: 3 } },
  set: { options: { min: 3, max: 3 } },
};
/** 유니크에 스킬 옵션이 1개 더 붙는 부위 (유저 결정 12-28: 갑옷 5종 + 무기만. 보조무기·장신구·세트는 없음) */
export const SKILL_OPTION_SLOTS: EquipSlot[] = ['weapon', 'helm', 'armor', 'pants', 'gloves', 'boots'];
/** 광전사 양손 무기 보정 (유저: 보조 칸이 없어서 손해) → 레어 이상이면 옵션 +1개 (기본 옵션도 따로 붙음) */
export const TWO_HAND_EXTRA_OPTIONS = 1;

export const ENHANCE_STONE = {
  name: '강화석',
  color: '#7fe8ff',
  colorNum: 0x7fe8ff,
};

export type EquipSlot = 'weapon' | 'offhand' | 'helm' | 'armor' | 'pants' | 'gloves' | 'belt' | 'boots' | 'amulet' | 'ring';

/** 캐릭터의 장비 칸 (반지는 2개) */
export type EquipSlotKey = Exclude<EquipSlot, 'ring'> | 'ring1' | 'ring2';

export const EQUIP_SLOT_KEYS: EquipSlotKey[] = ['weapon', 'offhand', 'helm', 'armor', 'pants', 'gloves', 'boots', 'belt', 'amulet', 'ring1', 'ring2'];
/** 장신구 (요구치·방어력 없음, 강화 안 됨): 허리띠는 장비 개편으로 장신구가 됨 (유저 결정) */
export const JEWEL_SLOTS: EquipSlot[] = ['amulet', 'ring', 'belt'];

export const SLOT_NAMES: Record<EquipSlot, string> = {
  weapon: '무기',
  offhand: '보조',
  helm: '투구',
  armor: '갑옷',
  pants: '바지',
  gloves: '장갑',
  belt: '허리띠',
  boots: '신발',
  amulet: '목걸이',
  ring: '반지',
};

import type { StatKey } from './affixes';

export interface ItemBase {
  id: string;
  name: string;
  slot: EquipSlot;
  /** 이 아이템이 드랍되기 시작하는 아이템 레벨 (착용 요구 레벨은 core/gearLevel.ts 의 5 단위 단계) */
  levelReq: number;
  strReq: number;
  /** 무기 기본 피해 */
  damage?: { min: number; max: number };
  /** 방어구 기본 방어력 */
  defense?: number;
  /** 양손 무기: 보조(방패)를 낄 수 없다 */
  twoHanded?: boolean;
  /** 기본으로 붙어 있는 능력 (지팡이 = 마법공격력 등) */
  implicit?: { stat: StatKey; value: number; text: string };
  /** 예전 무기 (직업당 한 종류로 정리하면서 빠짐): 더 이상 떨어지지 않고, 불러올 때 같은 단계 새 무기로 바뀜 */
  legacy?: boolean;
}

/** 둔기 기본 피해 배율 (유저 결정: 성기사가 한손 무기라 화력이 너무 낮음) */
export const MACE_DAMAGE_MUL = 1.35;
const w = (id: string, name: string, levelReq: number, min: number, max: number, strReq: number): ItemBase => {
  const k = id.startsWith('mace') ? MACE_DAMAGE_MUL : 1;
  return { id, name, slot: 'weapon', levelReq, strReq, damage: { min: Math.round(min * k), max: Math.round(max * k) } };
};
const w2 = (id: string, name: string, levelReq: number, min: number, max: number, strReq: number): ItemBase => ({
  id, name, slot: 'weapon', levelReq, strReq, damage: { min, max }, twoHanded: true,
});
/** 활 기본 피해 배율 (유저 결정: 궁수 한 방이 약해서 방어에 많이 막힘 → 활 자체를 강하게) */
export const BOW_DAMAGE_MUL = 1.3;
// 활·지팡이는 보조 손에 화살통·구슬을 낄 수 있게 양손이 아님 (유저 결정: 직업당 무기 + 보조 한 짝)
const bow = (id: string, name: string, levelReq: number, min: number, max: number, strReq: number): ItemBase => ({
  id, name, slot: 'weapon', levelReq, strReq, damage: { min: Math.round(min * BOW_DAMAGE_MUL), max: Math.round(max * BOW_DAMAGE_MUL) },
});
const staff = (id: string, name: string, levelReq: number, min: number, max: number, mag: number): ItemBase => ({
  id, name, slot: 'weapon', levelReq, strReq: 0, damage: { min, max },
  implicit: { stat: 'magFlat', value: mag, text: `마법공격력 +${mag}` },
});
/** 강령술사 뼈 단검: 지팡이처럼 마법공격력이 붙지만, 보조 손 해골이 있으니 피해·마법공격력은 지팡이의 80% */
const DAGGER_OF_STAFF = 0.8;
const dagger = (id: string, name: string, levelReq: number, min: number, max: number, mag: number): ItemBase => {
  const v = Math.round(mag * DAGGER_OF_STAFF);
  return {
    id, name, slot: 'weapon', levelReq, strReq: 0, damage: { min: Math.round(min * DAGGER_OF_STAFF), max: Math.round(max * DAGGER_OF_STAFF) },
    implicit: { stat: 'magFlat', value: v, text: `마법공격력 +${v}` },
  };
};
const offImp = (id: string, name: string, levelReq: number, stat: StatKey, value: number, text: string): ItemBase => ({
  id, name, slot: 'offhand', levelReq, strReq: 0, implicit: { stat, value, text },
});
/** 방어구 본체 방어 배율 (고정 방어 옵션을 줄인 만큼 본체와 강화가 더 값지게) */
export const ARMOR_BASE_MUL = 1.35;
const a = (id: string, name: string, slot: EquipSlot, levelReq: number, defense: number, strReq: number): ItemBase => ({
  id, name, slot, levelReq, strReq, defense: Math.round(defense * ARMOR_BASE_MUL),
});

/** 기본 아이템 목록. 아이템 레벨이 높을수록 위 단계 아이템이 나온다. */
export const ITEM_BASES: ItemBase[] = [
  // 도끼
  w('axe1', '손도끼', 1, 4, 8, 12),
  w('axe2', '전투 도끼', 11, 9, 16, 25),
  w('axe3', '양날 도끼', 21, 16, 28, 45),
  w('axe4', '처형인의 도끼', 31, 26, 44, 70),
  w('axe5', '고대의 도끼', 41, 38, 64, 95),
  // 검
  w('sword1', '짧은 검', 1, 3, 9, 10),
  w('sword2', '장검', 11, 8, 17, 22),
  w('sword3', '바스타드 소드', 21, 14, 30, 40),
  w('sword4', '룬 검', 31, 24, 46, 62),
  w('sword5', '심연의 검', 41, 35, 66, 88),
  // 둔기
  w('mace1', '곤봉', 1, 5, 7, 14),
  w('mace2', '철퇴', 11, 11, 15, 28),
  w('mace3', '모닝스타', 21, 19, 26, 50),
  w('mace4', '전쟁 망치', 31, 31, 40, 78),
  w('mace5', '파멸의 망치', 41, 45, 58, 105),
  // 양손 도끼 (피해가 크지만 방패를 못 낀다)
  w2('greataxe1', '벌목 도끼', 1, 9, 15, 22),
  w2('greataxe2', '거대 도끼', 11, 18, 30, 40),
  w2('greataxe3', '학살자의 도끼', 21, 30, 52, 65),
  w2('greataxe4', '거인 살해자', 31, 48, 80, 95),
  w2('greataxe5', '종말의 도끼', 41, 70, 115, 125),
  // 양손 망치
  w2('maul1', '나무 망치', 1, 10, 14, 25),
  w2('maul2', '대형 망치', 11, 20, 28, 45),
  w2('maul3', '전쟁 마울', 21, 34, 46, 70),
  w2('maul4', '지진 망치', 31, 54, 72, 100),
  w2('maul5', '신의 철퇴', 41, 80, 104, 130),
  // 활 (궁수 화살 피해의 바탕)
  bow('bow1', '짧은 활', 1, 4, 10, 10),
  bow('bow2', '사냥 활', 11, 9, 20, 20),
  bow('bow3', '장궁', 21, 16, 34, 32),
  bow('bow4', '뼈 활', 31, 26, 54, 48),
  bow('bow5', '악마의 활', 41, 38, 80, 64),
  // 지팡이 (마법공격력이 붙어 있음)
  // 지팡이 피해 = 마법 공격력: 평균 1당 마법 스킬 피해 +1% (강화 배율이 곱해짐). 유저 결정: 마법사도 무기 단계·강화로 성장
  staff('staff1', '참나무 지팡이', 1, 4, 10, 3),
  staff('staff2', '해골 지팡이', 11, 10, 20, 8),
  staff('staff3', '룬 지팡이', 21, 18, 36, 16),
  staff('staff4', '별의 지팡이', 31, 30, 58, 28),
  staff('staff5', '공허의 지팡이', 41, 45, 95, 42),
  // 뼈 단검 (강령술사)
  dagger('bonedagger1', '뼈 단검', 1, 4, 10, 3),
  dagger('bonedagger2', '갈비뼈 단검', 11, 10, 20, 8),
  dagger('bonedagger3', '저주받은 비수', 21, 18, 36, 16),
  dagger('bonedagger4', '영혼 도려내개', 31, 30, 58, 28),
  dagger('bonedagger5', '죽음의 송곳니', 41, 45, 95, 42),
  // 해골 (강령술사 보조): 마법·소환수 피해
  offImp('skull1', '마른 해골', 1, 'magPct', 8, '마법공격력 +8%'),
  offImp('skull2', '그을린 해골', 11, 'magPct', 15, '마법공격력 +15%'),
  offImp('skull3', '속삭이는 해골', 21, 'magPct', 22, '마법공격력 +22%'),
  offImp('skull4', '왕의 해골', 31, 'magPct', 30, '마법공격력 +30%'),
  offImp('skull5', '공허의 두개골', 41, 'magPct', 40, '마법공격력 +40%'),
  // 구슬 (마법사 보조)
  offImp('orb1', '흐린 구슬', 1, 'magPct', 8, '마법공격력 +8%'),
  offImp('orb2', '수정 구슬', 11, 'magPct', 15, '마법공격력 +15%'),
  offImp('orb3', '영혼 구슬', 21, 'magPct', 22, '마법공격력 +22%'),
  offImp('orb4', '심연의 구슬', 31, 'magPct', 30, '마법공격력 +30%'),
  offImp('orb5', '공허의 눈', 41, 'magPct', 40, '마법공격력 +40%'),
  // 화살통 (궁수 보조)
  offImp('quiver1', '가죽 화살통', 1, 'atkSpd', 5, '공격 속도 +5%'),
  offImp('quiver2', '사냥꾼의 화살통', 11, 'atkSpd', 7, '공격 속도 +7%'),
  offImp('quiver3', '뼈 화살통', 21, 'atkSpd', 9, '공격 속도 +9%'),
  offImp('quiver4', '그림자 화살통', 31, 'atkSpd', 12, '공격 속도 +12%'),
  offImp('quiver5', '악마의 화살통', 41, 'atkSpd', 15, '공격 속도 +15%'),
  // 방패
  a('shield1', '버클러', 'offhand', 1, 5, 10),
  a('shield2', '원형 방패', 'offhand', 11, 12, 25),
  a('shield3', '카이트 방패', 'offhand', 21, 22, 45),
  a('shield4', '탑 방패', 'offhand', 31, 36, 70),
  a('shield5', '악마의 방패', 'offhand', 41, 52, 95),
  // 투구
  a('helm1', '가죽 모자', 'helm', 1, 3, 0),
  a('helm2', '철 투구', 'helm', 11, 8, 20),
  a('helm3', '뿔 투구', 'helm', 21, 15, 35),
  a('helm4', '해골 투구', 'helm', 31, 26, 55),
  a('helm5', '악마의 투구', 'helm', 41, 38, 75),
  // 갑옷
  a('armor1', '누빈 갑옷', 'armor', 1, 8, 0),
  a('armor2', '사슬 갑옷', 'armor', 11, 18, 25),
  a('armor3', '판금 갑옷', 'armor', 21, 32, 45),
  a('armor4', '고딕 판금', 'armor', 31, 52, 70),
  a('armor5', '지옥 판금', 'armor', 41, 75, 100),
  // 장갑
  a('gloves1', '가죽 장갑', 'gloves', 1, 2, 0),
  a('gloves2', '사슬 장갑', 'gloves', 11, 5, 15),
  a('gloves3', '건틀릿', 'gloves', 21, 9, 30),
  a('gloves4', '전쟁 건틀릿', 'gloves', 31, 15, 50),
  a('gloves5', '악마의 손아귀', 'gloves', 41, 22, 70),
  // 바지 (장비 개편: 허리띠 자리 → 바지. 방어는 갑옷의 약 2/3)
  a('pants1', '누빈 바지', 'pants', 1, 5, 0),
  a('pants2', '사슬 각반', 'pants', 11, 12, 20),
  a('pants3', '판금 각반', 'pants', 21, 21, 35),
  a('pants4', '고딕 각반', 'pants', 31, 34, 55),
  a('pants5', '지옥 각반', 'pants', 41, 49, 80),
  // 허리띠 (장신구: 방어력·요구치 없음, 기본 옵션 = 물약 회복량)
  { id: 'belt1', name: '천 띠', slot: 'belt', levelReq: 1, strReq: 0 },
  { id: 'belt2', name: '가죽 허리띠', slot: 'belt', levelReq: 11, strReq: 0 },
  { id: 'belt3', name: '사슬 허리띠', slot: 'belt', levelReq: 21, strReq: 0 },
  { id: 'belt4', name: '전쟁 허리띠', slot: 'belt', levelReq: 31, strReq: 0 },
  { id: 'belt5', name: '악마의 허리띠', slot: 'belt', levelReq: 41, strReq: 0 },
  // 신발
  a('boots1', '가죽 장화', 'boots', 1, 2, 0),
  a('boots2', '사슬 장화', 'boots', 11, 5, 15),
  a('boots3', '강철 장화', 'boots', 21, 9, 30),
  a('boots4', '전쟁 장화', 'boots', 31, 15, 50),
  a('boots5', '악마의 장화', 'boots', 41, 22, 70),
  // 장신구 (기본 수치 없음, 옵션이 전부)
  // 예전 저장 호환용 (새로 드랍되지 않음)
  { id: 'amulet', name: '목걸이', slot: 'amulet', levelReq: 999, strReq: 0 },
  { id: 'ring', name: '반지', slot: 'ring', levelReq: 999, strReq: 0 },
  // 장신구 5단계: 기본 옵션은 단계가 아니라 등급·품질로 (아래 JEWEL_BASE)
  { id: 'amulet1', name: '구리 목걸이', slot: 'amulet', levelReq: 1, strReq: 0 },
  { id: 'amulet2', name: '은 목걸이', slot: 'amulet', levelReq: 10, strReq: 0 },
  { id: 'amulet3', name: '금 목걸이', slot: 'amulet', levelReq: 20, strReq: 0 },
  { id: 'amulet4', name: '미스릴 목걸이', slot: 'amulet', levelReq: 32, strReq: 0 },
  { id: 'amulet5', name: '악마의 목걸이', slot: 'amulet', levelReq: 44, strReq: 0 },
  { id: 'ring1', name: '구리 반지', slot: 'ring', levelReq: 1, strReq: 0 },
  { id: 'ring2', name: '은 반지', slot: 'ring', levelReq: 10, strReq: 0 },
  { id: 'ring3', name: '금 반지', slot: 'ring', levelReq: 20, strReq: 0 },
  { id: 'ring4', name: '미스릴 반지', slot: 'ring', levelReq: 32, strReq: 0 },
  { id: 'ring5', name: '악마의 반지', slot: 'ring', levelReq: 44, strReq: 0 },
];

/**
 * 부위별 기본 옵션. 방어구(투구·갑옷·바지·장갑·신발)는 없음 (유저 결정 12-28: 같은 단계면 다 똑같고 랜덤 옵션과 겹쳐 복잡하기만 함
 * → 강화 효과 하나로, data/enhance ENHANCE_BONUS). 값 = 단계 1~5. 광전사 양손 도끼는 보조 칸 몫으로 공격력 %.
 */
export const KIND_IMPLICITS: Record<string, { stat: StatKey; values: number[]; text: string }> = {
  shield: { stat: 'dmgReduce', values: [2, 3, 4, 5, 6], text: '받는 피해 -{v}%' },
  greataxe: { stat: 'atkPct', values: [6, 10, 15, 20, 26], text: '공격력 +{v}%' },
};

type JewelSlot = 'belt' | 'amulet' | 'ring';
/**
 * 장신구 기본 옵션 (유저 결정 12-29: 레벨 1부터 좋은 것을 주울 수 있는 득템의 맛). 단계와 상관없이 등급이 범위를, 품질이 그 안의 값을 정한다.
 * range = [최하, 최고] %. 보스·정예 피해는 목걸이에서만 나온다.
 */
export const JEWEL_BASE: Record<JewelSlot, { stat: StatKey; text: string; range: Record<ItemGrade, [number, number]> }> = {
  belt: { stat: 'allRes', text: '모든 저항 +{v}%', range: { normal: [5, 10], rare: [5, 20], set: [8, 25], unique: [10, 30] } },
  amulet: { stat: 'bossDmg', text: '보스·정예에게 주는 피해 +{v}%', range: { normal: [5, 10], rare: [5, 20], set: [8, 35], unique: [10, 50] } },
  // 허리띠와 같은 숫자 (유저 결정 2027-01-02: 7~20 은 최고로 바꿔도 보스 60초 → 56초라 티가 안 남)
  ring: { stat: 'dmgPct', text: '피해 +{v}%', range: { normal: [5, 10], rare: [5, 20], set: [8, 25], unique: [10, 30] } },
};
/** 올리기 전 반지 기본 옵션 (저장 버전 19까지): 가지고 있던 반지를 같은 운으로 옮길 때만 씀 */
export const OLD_RING_V19: Record<ItemGrade, [number, number]> = { normal: [3, 6], rare: [3, 13], set: [5, 17], unique: [7, 20] };
/** 12-29 전에 얻은 장신구의 기본 옵션 (단계 1~5). 이미 가진 것은 그대로 둔다 */
export const OLD_JEWEL_BASE: Record<JewelSlot, { stat: StatKey; values: number[]; text: string }> = {
  belt: { stat: 'potionBoost', values: [8, 12, 16, 20, 25], text: '물약 회복량 +{v}%' },
  ring: { stat: 'allRes', values: [2, 4, 6, 8, 10], text: '모든 저항 +{v}%' },
  amulet: { stat: 'regenBoth', values: [0.5, 1, 1.5, 2, 2.5], text: '체력·마나 회복 +{v}/초' },
};
for (const b of ITEM_BASES) {
  const imp = KIND_IMPLICITS[baseKind(b.id)];
  const tier = Number(/(\d)$/.exec(b.id)?.[1] ?? 0);
  if (imp && tier) {
    const v = imp.values[tier - 1];
    b.implicit = { stat: imp.stat, value: v, text: imp.text.replace('{v}', String(v)) };
  }
}

/** 무기 없이 맨손일 때 피해 */
export const FIST_DAMAGE = { min: 1, max: 3 };

// 예전 무기 (한손 도끼·검·양손 망치): 떨어지지 않음. 불러올 때 LEGACY_TO 로 바뀜
for (const b of ITEM_BASES) if (/^(axe|sword|maul)\d$/.test(b.id)) b.legacy = true;
/** 예전 무기 종류 → 새 종류 (같은 단계): 한손 → 철퇴(수호기사), 양손 → 양손 도끼(광전사) */
export const LEGACY_TO: Record<string, string> = { axe: 'mace', sword: 'mace', maul: 'greataxe' };

/**
 * 직업별로 쓸 수 있는 무기·보조 종류 (유저 결정: 직업당 무기 한 종류, 나중에 장궁·단궁처럼 하나씩 늘림).
 * 종류 = 기본 아이템 id 에서 끝 숫자(단계)를 뺀 것. 광전사는 양손 도끼라 보조 없음
 */
export const CLASS_GEAR: Record<string, { weapon: string[]; offhand: string[] }> = {
  berserker: { weapon: ['greataxe'], offhand: [] },
  paladin: { weapon: ['mace'], offhand: ['shield'] },
  mage: { weapon: ['staff'], offhand: ['orb'] },
  archer: { weapon: ['bow'], offhand: ['quiver'] },
  necromancer: { weapon: ['bonedagger'], offhand: ['skull'] },
};
/** 무기·보조가 떨어질 때 내 직업 것일 확률 (나머지는 다른 직업 것 = 창고에 모아 부캐에게) */
export const CLASS_GEAR_DROP_FAVOR = 0.5; // 유저: 75%면 내 무기가 너무 많이 떨어짐
export function baseKind(baseId: string): string {
  return baseId.replace(/\d$/, '');
}

/** 레어 아이템 이름 앞말 */
export const RARE_PREFIXES = ['피에 굶주린', '잿빛', '저주받은', '뒤틀린', '망자의', '썩어가는', '울부짖는', '그림자', '부서진', '검게 탄', '굶주린', '창백한'];

/** 보조무기는 종류마다 어울리는 이름 (유저 결정 2027-01-02: 화살통이 '무너진 성벽'이라고 나왔다). 종류마다 개수가 같아야 한다 (예전 이름 → 같은 순서의 새 이름) */
const OFFHAND_NAMES: Record<string, string[]> = {
  shield: ['무너진 성벽', '망자의 방패'],
  quiver: ['피 묻은 깃털', '돌아오지 않는 화살'],
  orb: ['얼어붙은 눈물', '삼켜진 달'],
  skull: ['웃는 사형수', '이름 없는 순교자'],
};

/** 유니크 고유 이름 (슬롯별). 랭킹이 순서 번호로 저장하니 중간에 끼워 넣지 말 것 */
export const UNIQUE_NAMES: Record<EquipSlot, string[]> = {
  weapon: ['피에 젖은 맹세', '굶주린 송곳니', '처형인의 탄식', '까마귀의 장례'],
  offhand: Object.values(OFFHAND_NAMES).flat(),
  helm: ['광인의 왕관', '뿔 달린 악몽'],
  armor: ['잿빛 서약', '살갗의 갑주'],
  gloves: ['망자의 손아귀', '피 묻은 손'],
  pants: ['시체를 꿰맨 각반', '고행자의 다리싸개'],
  belt: ['목매단 자의 밧줄', '내장 허리띠'],
  boots: ['무덤을 걷는 자', '재의 발자국'],
  amulet: ['검은 태양', '마녀의 눈'],
  ring: ['영원한 굶주림', '독사의 고리'],
};

/** 이 기본 아이템이 유니크일 때 가질 수 있는 이름 */
export const uniqueNames = (base: { id: string; slot: EquipSlot }): string[] => OFFHAND_NAMES[baseKind(base.id)] ?? UNIQUE_NAMES[base.slot];
/** 종류에 안 맞는 예전 이름 (구슬인데 '망자의 방패') → 같은 순서의 맞는 이름 */
export function fitUniqueName(base: { id: string; slot: EquipSlot }, name: string): string {
  const own = uniqueNames(base);
  return base.slot !== 'offhand' || own.includes(name) ? name : own[Math.max(0, UNIQUE_NAMES.offhand.indexOf(name)) % own.length];
}

/** 세트 이름 (세트 효과는 Phase 6) */
export const SET_NAMES = ['사냥꾼의 유산', '버림받은 기사단', '역병 의사의 도구'];
