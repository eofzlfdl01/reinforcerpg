// 타격감 수치 (히트스톱, 넉백, 흔들림 등)

export const FEEL = {
  /** 히트스톱 (초): 맞는 순간 화면이 잠깐 멈춤 */
  hitstop: { basic: 0.045, heavy: 0.1, whirl: 0.02, kill: 0.06 },
  /** 넉백 (칸/초 초기 속도) */
  knockback: { basic: 3, heavy: 11, whirl: 0.6 },
  /** 넉백 감속 (초당 감소 비율, 클수록 빨리 멈춤) */
  knockbackFriction: 10,
  /** 피격 시 하얗게 번쩍이는 시간 (초) */
  flashTime: 0.05,
  /** 피격 번쩍임 사이 최소 간격 (초): 다단히트로 계속 하얗게 보이지 않게 (유저) */
  flashCooldown: 0.22,
  /** 화면 흔들림 (지속 ms, 강도) */
  shake: {
    heavy: { duration: 110, intensity: 0.006 },
    crushing: { duration: 90, intensity: 0.005 },
    playerHurt: { duration: 80, intensity: 0.003 },
  },
  /** 데미지 숫자 */
  damageText: {
    riseSpeed: 70, // 픽셀/초
    life: 0.75,
    normalColor: '#f2ece0',
    crushingColor: '#ff8a1f',
    playerHurtColor: '#ff3b30',
    /** 처치 시 바로 들어온 골드 숫자 */
    goldColor: '#e0b850',
    normalSize: 22,
    crushingSize: 32,
    heavySize: 28,
  },
  /** 시체가 남아있는 시간 (초) */
  corpseLife: 5,
  /** 핏자국이 남아있는 시간 (초) */
  bloodLife: 16,
};
