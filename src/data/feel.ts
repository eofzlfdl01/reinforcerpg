// 타격감 수치 (히트스톱, 넉백, 흔들림 등)

export const FEEL = {
  /** 히트스톱 (초): 맞는 순간 화면이 잠깐 멈춤 */
  hitstop: { basic: 0.045, heavy: 0.1, whirl: 0.02, kill: 0.06, crush: 0.07 },
  /** 준보스·보스를 때릴 때는 화면 멈춤을 줄임 (유저: 1장 나무 보스가 버벅거리고 가끔 멈춤 — 오래 때리는 상대라 계속 끊겨 보였음) */
  hitstopBossMul: 0.4,
  /** 화면 멈춤 뒤 이만큼(초)은 다시 안 멈춤 (유저: 회전베기로 많이 때리면 버벅거림 — 강타·처치마다 계속 멈춰서) */
  hitstopGap: 0.3,
  /** 한 프레임에 보여 줄 타격 효과 수 / 회전베기 한 대가 쓰는 몫 */
  hitFx: { perFrame: 24, whirlCost: 2 },
  /**
   * 준보스·보스 몸 기울이기: 키가 커서 조금만 기울어도 꼭대기가 크게 튐 → 키(px)에 맞춰 작게 + 부드럽게 따라가게.
   * tipPx = 기울 때 꼭대기가 움직이는 최대 거리, follow = 따라가는 빠르기 (클수록 빠름)
   */
  bossLean: { tipPx: 26, follow: 9 },
  /** 넉백 (칸/초 초기 속도) */
  knockback: { basic: 4, heavy: 12, whirl: 0.8 }, // 타격감 (유저): 맞은 몹이 조금 더 밀려나게
  /** 넉백 감속 (초당 감소 비율, 클수록 빨리 멈춤) */
  knockbackFriction: 10,
  /** 피격 번쩍임 시간 (초) */
  flashTime: 0.06,
  /** 피격 번쩍임 색 (유저: 하얗게 대신 짧은 붉은 번쩍임 — 그림 무늬는 살아 있게 곱하기 색) */
  flashColor: 0xff5a48,
  /** 죽을 때 튕겨 나감: 맞은 방향으로 최소 이 속도 (칸/초), 보스급은 없음 */
  deathFling: { minSpeed: 7, mul: 1.6 },
  /** 피격 번쩍임 사이 최소 간격 (초): 다단히트로 계속 하얗게 보이지 않게 (유저) */
  flashCooldown: 0.22,
  /** 화면 흔들림 (지속 ms, 강도) */
  shake: {
    heavy: { duration: 110, intensity: 0.006 },
    crushing: { duration: 90, intensity: 0.005 },
    /** 내가 맞을 때 (유저: 근접 직업은 계속 맞아서 멀미남 → 큰 한 방(최대 체력 20% 이상)만 살짝) */
    playerHurt: { duration: 70, intensity: 0.0015, minHpPct: 0.2 },
    /** 내가 때릴 때 (유저: 너무 흔들려서 어지러움 → 작게). 강타·지진 폭발 / 내려찍기·도약 강타·포효 같은 큰 스킬. 보스 등장·패턴은 heavy 그대로.
     * 유저(12-22): 이제 안 흔들리는 것 같음, 강타·강력한 스킬은 조금씩 → 약 2배. myGapMs = 연달아 흔들리지 않게 쉬는 시간 (멀미 방지) */
    // 유저(12-24): 강타 때 많이 떨려 어지러움 → 강타는 약하고 드물게, 회전베기 강타·지진 두 번째 폭발부터는 안 흔들림
    myHit: { duration: 60, intensity: 0.0014 },
    critGapMs: 700,
    mySkill: { duration: 120, intensity: 0.0042 },
    myBig: { duration: 180, intensity: 0.0065 },
    myGapMs: 170,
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
    crushingSize: 30,
    /** 강타 숫자가 처음에 이만큼 크게 튀어나왔다 줄어듦 */
    crushingPop: 1.45,
    heavySize: 26,
    /** 숫자가 겹치면 위로 비켜 놓기: 이 거리 안이면 겹친 것, 한 칸 높이, 최대 칸 수 */
    stack: { x: 58, y: 20, step: 22, max: 4 },
  },
  /** 시체가 남아있는 시간 (초) */
  corpseLife: 5,
  /** 핏자국이 남아있는 시간 (초) */
  bloodLife: 16,
};
