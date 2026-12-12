// 강령술사 소환수 기본 능력치 (스킬 레벨에 따른 체력·피해는 skills_classes.ts NECRO_SKILLS).
// 캐릭터 레벨이 오를수록 조금씩 강해진다 (perCharLevel).

export type MinionKind = 'skeleton' | 'skeletonMage' | 'boneGolem';

export interface MinionData {
  /** 그림 (render/monsterArt.ts의 기본 몹 그림 + 강령술 피부) */
  art: string;
  /** 크기 배수 (그림은 2배 해상도라 0.5가 원래 크기) */
  scale: number;
  radius: number;
  moveSpeed: number;
  /** 공격 사거리 (칸) */
  range: number;
  /** 공격 간격 (초) */
  interval: number;
  /** 몹 피해를 이만큼 줄여 받는다 (0~1) */
  armor: number;
  hpPerCharLevel: number;
  dmgPerCharLevel: number;
  /** 몹이 이 거리 안이면 나 대신 이 소환수를 노린다 (골렘은 스킬 수치 taunt) */
  aggro: number;
}

export const MINIONS: Record<MinionKind, MinionData> = {
  skeleton: { art: 'art_skeleton_necro', scale: 0.5, radius: 0.32, moveSpeed: 4.6, range: 1.2, interval: 1.0, armor: 0.2, hpPerCharLevel: 5, dmgPerCharLevel: 0.6, aggro: 2.4 },
  skeletonMage: { art: 'art_shaman_necro', scale: 0.5, radius: 0.32, moveSpeed: 4.4, range: 6.5, interval: 1.4, armor: 0.1, hpPerCharLevel: 3, dmgPerCharLevel: 0.7, aggro: 1.6 },
  boneGolem: { art: 'art_golem_necro', scale: 0.62, radius: 0.55, moveSpeed: 4.0, range: 1.5, interval: 1.6, armor: 0.45, hpPerCharLevel: 18, dmgPerCharLevel: 1.4, aggro: 5 },
};

/** 소환수가 나에게서 이만큼 멀어지면 내 옆으로 순간이동 (칸) */
export const MINION_LEASH = 12;
/** 싸울 적을 찾는 거리 (칸) */
export const MINION_SEEK = 8;
