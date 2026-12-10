// 몬스터 데이터 (Phase 1: 1액트 일반 몹 2종)

export type MonsterId = 'ghoul' | 'wolf';
export type MonsterArchetype = 'melee' | 'fast';

export interface MonsterData {
  id: MonsterId;
  name: string;
  archetype: MonsterArchetype;
  level: number;
  hp: number;
  defense: number;
  damage: { min: number; max: number };
  /** 이동 속도 (칸/초) */
  moveSpeed: number;
  /** 배회 속도 배율 */
  wanderSpeedMul: number;
  /** 공격 사거리 (칸), 공격 간격 (초), 공격 준비 시간 (초) */
  attackRange: number;
  attackInterval: number;
  attackWindup: number;
  /** 플레이어 인식 거리 (칸) */
  aggroRange: number;
  /** 추격 포기 거리: 스폰 지점에서 이만큼 멀어지면 포기 (칸) */
  leashRange: number;
  radius: number;
  /** 넉백 저항 (0=그대로 밀림, 1=안 밀림) */
  knockbackResist: number;
  /** 한 무리 크기 */
  packSize: { min: number; max: number };
  /** 처치 경험치 (Phase 2부터 적용) */
  exp: number;
}

export const MONSTERS: Record<MonsterId, MonsterData> = {
  ghoul: {
    id: 'ghoul',
    name: '구울',
    archetype: 'melee',
    level: 2,
    hp: 32,
    defense: 6,
    damage: { min: 4, max: 7 },
    moveSpeed: 2.3,
    wanderSpeedMul: 0.4,
    attackRange: 0.95,
    attackInterval: 1.3,
    attackWindup: 0.35,
    aggroRange: 8,
    leashRange: 26,
    radius: 0.34,
    knockbackResist: 0.2,
    packSize: { min: 3, max: 5 },
    exp: 12,
  },
  wolf: {
    id: 'wolf',
    name: '굶주린 늑대',
    archetype: 'fast',
    level: 1,
    hp: 16,
    defense: 2,
    damage: { min: 2, max: 4 },
    moveSpeed: 4.4,
    wanderSpeedMul: 0.35,
    attackRange: 0.85,
    attackInterval: 0.9,
    attackWindup: 0.2,
    aggroRange: 10,
    leashRange: 30,
    radius: 0.3,
    knockbackResist: 0,
    packSize: { min: 4, max: 7 },
    exp: 6,
  },
};
