// 스킬 데이터. 스킬 배율·범위·연출 수치는 전부 여기서 조정.
// Phase 1: 광전사 기본공격, 내려찍기, 회전베기(휠윈드)

export type SkillId = 'basicAttack' | 'smash' | 'whirlwind';

export interface MeleeSkillData {
  id: SkillId;
  name: string;
  kind: 'melee';
  /** 스킬 배율 (전투 공식의 "스킬 배율") */
  damageMul: number;
  /** 사거리 (칸) */
  reach: number;
  /** 타격 부채꼴 각도 (도). 0이면 대상 하나만 */
  arcDeg: number;
  /** 동작 시간: 휘두르기 전 준비(초), 전체 동작(초) */
  windup: number;
  duration: number;
  /** 소프트 타겟팅: 이 거리 안의 적을 자동 조준 (칸) */
  acquireRange: number;
  hitstop: 'basic' | 'heavy';
  knockback: 'basic' | 'heavy';
  /** 마나 소모 (Phase 2부터 적용) */
  manaCost: number;
}

export interface ChannelSkillData {
  id: SkillId;
  name: string;
  kind: 'channel';
  damageMul: number;
  /** 회전 반경 (칸) */
  radius: number;
  /** 타격 주기 (초) */
  tickInterval: number;
  /** 채널링 중 이동 속도 배율 */
  moveSpeedMul: number;
  /** 초당 회전 수 (연출) */
  spinsPerSec: number;
  /** 초당 마나 소모 (Phase 2부터 적용) */
  manaPerSec: number;
}

export type SkillData = MeleeSkillData | ChannelSkillData;

export const SKILLS: Record<SkillId, SkillData> = {
  basicAttack: {
    id: 'basicAttack',
    name: '기본 공격',
    kind: 'melee',
    damageMul: 1.0,
    reach: 1.55,
    arcDeg: 100,
    windup: 0.08,
    duration: 0.26,
    acquireRange: 6,
    hitstop: 'basic',
    knockback: 'basic',
    manaCost: 0,
  },
  smash: {
    id: 'smash',
    name: '내려찍기',
    kind: 'melee',
    damageMul: 2.8,
    reach: 1.75,
    arcDeg: 0,
    windup: 0.16,
    duration: 0.42,
    acquireRange: 6,
    hitstop: 'heavy',
    knockback: 'heavy',
    manaCost: 4,
  },
  whirlwind: {
    id: 'whirlwind',
    name: '회전베기',
    kind: 'channel',
    damageMul: 0.75,
    radius: 1.9,
    tickInterval: 0.22,
    moveSpeedMul: 0.85,
    spinsPerSec: 3.2,
    manaPerSec: 8,
  },
};

/** 화면 오른쪽 스킬 버튼 4칸에 배치할 스킬 (null = 빈 칸) */
export const DEFAULT_SKILL_SLOTS: (SkillId | null)[] = ['smash', 'whirlwind', null, null];
