// 강령술사 소환수 기본 능력치 (스킬 레벨에 따른 체력·피해는 skills_classes.ts NECRO_SKILLS).
// 체력은 캐릭터 레벨에 따라 늘고, 피해는 내 무기 피해의 % (스킬 수치 dmgMin~dmgMax).

export type MinionKind = 'skeleton' | 'skeletonMage' | 'boneGolem';

export interface MinionData {
  /** 움직이는 그림 (public/art/mobs/mob_<이름>.webp + .json). 만들기: tools/blender/mobs_minion.py */
  art: string;
  /** 크기 배수 (해골 그림은 2배 해상도, 골렘은 1.6배) */
  scale: number;
  /** 걷기 한 바퀴(8장) 동안 가는 거리 (칸) */
  cycle: number;
  /** 때리기 전에 팔을 드는 시간 (초). 공격 간격 안에 들어 있어 때리는 빠르기는 그대로 */
  swing: number;
  radius: number;
  moveSpeed: number;
  /** 공격 사거리 (칸) */
  range: number;
  /** 공격 간격 (초) */
  interval: number;
  /** 몹 피해를 이만큼 줄여 받는다 (0~1) */
  armor: number;
  hpPerCharLevel: number;
  /** 몹이 이 거리 안이면 나 대신 이 소환수를 노린다 (골렘은 스킬 수치 taunt) */
  aggro: number;
}

/**
 * 내 편 표시: 청록빛은 내 소환수만 쓴다 (필드 해골과 헷갈리지 않게, 유저 2026-12-25).
 * 발밑 원 (색, 테두리·속 진하기, 테두리 굵기, 반지름 px / 몸 반지름 1칸) + 뼈를 창백하게 물들이는 색
 */
export const ALLY_LOOK = { ring: 0x4fe0c8, line: 0.42, fill: 0.09, width: 1.5, px: 52, tint: 0xd2ecec };

export const MINIONS: Record<MinionKind, MinionData> = {
  skeleton: { art: 'art_skelwarrior_necro', scale: 0.5, cycle: 1.6, swing: 0.24, radius: 0.32, moveSpeed: 4.6, range: 1.2, interval: 1.0, armor: 0.2, hpPerCharLevel: 14, aggro: 2.4 },
  skeletonMage: { art: 'art_skelmage_necro', scale: 0.5, cycle: 1.4, swing: 0.3, radius: 0.32, moveSpeed: 4.4, range: 6.5, interval: 1.4, armor: 0.1, hpPerCharLevel: 9, aggro: 1.6 },
  boneGolem: { art: 'art_bonegolem_necro', scale: 0.625, cycle: 1.9, swing: 0.4, radius: 0.55, moveSpeed: 4.0, range: 1.5, interval: 1.6, armor: 0.45, hpPerCharLevel: 36, aggro: 5 },
};

/** 불러낼 때 뼈가 모여 일어서는 시간, 쓰러진 뒤 누워 있는 시간, 사라지는 시간 (초) */
export const MINION_RISE = 0.4;
export const MINION_LIE = 0.9;
export const MINION_FADE = 0.5;

/** 소환수가 나에게서 이만큼 멀어지면 내 옆으로 순간이동 (칸) */
export const MINION_LEASH = 12;
/** 싸울 적을 찾는 거리 (칸) */
export const MINION_SEEK = 8;
/** 소환수끼리 이 거리보다 가까우면 서로 밀어낸다 (반지름 합 × 배수) */
export const MINION_SPACING = 1.25;
/** 따라올 때 내 주변 자리 (칸): 첫 줄 반지름, 한 줄에 몇 마리, 줄 간격 */
export const MINION_FORMATION = { radius: 1.6, perRing: 6, ringGap: 0.9 };
