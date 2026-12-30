// 타격감 수치 (히트스톱, 넉백, 흔들림 등)

export const FEEL = {
  /** 히트스톱 (초): 맞는 순간 화면이 잠깐 멈춤 */
  hitstop: { basic: 0.055, heavy: 0.1, whirl: 0.02, kill: 0.07, crush: 0.085 },
  /** 준보스·보스를 때릴 때는 화면 멈춤을 줄임 (유저: 1장 나무 보스가 버벅거리고 가끔 멈춤 — 오래 때리는 상대라 계속 끊겨 보였음) */
  hitstopBossMul: 0.4,
  /** 화면 멈춤 뒤 이만큼(초)은 다시 안 멈춤 (유저: 회전베기로 많이 때리면 버벅거림 — 강타·처치마다 계속 멈춰서) */
  hitstopGap: 0.2,
  /**
   * 회전베기 손맛 (유저 12-29: 타격감이 없어지고 맥아리가 없음). 화면은 안 멈추고(버벅거림·멀미) 날이 살에 박히는 느낌으로:
   * bite = 맞을 때마다 회전만 잠깐 멈칫하는 시간(초), catchUp = 그 뒤 따라잡는 빠르기, side = 몹과 튀는 것이 날이 도는 쪽으로 쓸리는 정도,
   * flinch = 움찔 크기 배수, cuts = 한 번에 베인 자국이 보이는 몹 수 (낮은 화질), cutLen·cutLife = 자국 길이(px)·시간
   */
  whirl: { bite: 0.035, catchUp: 1.5, side: 1.7, flinch: 1.5, cuts: 4, cutsLow: 2, cutLen: 80, cutLife: 0.15, cutColor: 0xd8240e, cutCore: 0xff9a78 },
  /** 스킬 강타의 진동·묵직한 소리는 이만큼(초) 쉰다 (블리자드·메테오가 여러 마리를 한꺼번에 때려도 계속 울리지 않게) */
  crushThumpGap: 0.15,
  /** 한 프레임에 보여 줄 타격 효과 수 / 회전베기 한 대가 쓰는 몫 */
  hitFx: { perFrame: 24, whirlCost: 2 },
  /**
   * 준보스·보스 몸 기울이기: 키가 커서 조금만 기울어도 꼭대기가 크게 튐 → 키(px)에 맞춰 작게 + 부드럽게 따라가게.
   * tipPx = 기울 때 꼭대기가 움직이는 최대 거리, follow = 따라가는 빠르기 (클수록 빠름)
   */
  bossLean: { tipPx: 26, follow: 9 },
  /** 광전사 평타가 맞은 자리의 베인 자국: 길이(px)·시간. 색은 회전베기와 같음 */
  basicCut: { len: 118, life: 0.18 },
  /** 넉백 (칸/초 초기 속도) */
  knockback: { basic: 4, heavy: 12, whirl: 0.8 }, // 타격감 (유저): 맞은 몹이 조금 더 밀려나게
  /** 넉백 감속 (초당 감소 비율, 클수록 빨리 멈춤) */
  knockbackFriction: 10,
  /** 피격 번쩍임 시간 (초) */
  flashTime: 0.06,
  /** 피격 번쩍임 색 (유저: 하얗게 대신 짧은 붉은 번쩍임 — 그림 무늬는 살아 있게 곱하기 색) */
  flashColor: 0xff5a48,
  /** 죽을 때 튕겨 나감: 맞은 방향으로 최소 이 속도 (칸/초), 보스급은 없음 */
  /** stop = 미끄러짐이 멎는 빠르기, max = 가장 빠른 속도 (움직이는 몹 그림: 최대 max ÷ stop 칸 밀려남) */
  deathFling: { minSpeed: 7, mul: 1.6, stop: 11, max: 8 },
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
    // 유저(12-24): 강타 때 많이 떨려 어지러움 → 강타는 떨지 않고 한쪽으로 툭 (아래 nudge), 지진은 첫 폭발만
    mySkill: { duration: 120, intensity: 0.0042 },
    myBig: { duration: 180, intensity: 0.0065 },
    myGapMs: 170,
  },
  /**
   * 화면 툭 (유저 12-25: 회전베기에 타격감이 없음): 근접 공격 강타·처치 때 때린 쪽으로 한 번 밀렸다 돌아옴. 떨림이 아니라서 덜 어지러움.
   * px = 밀리는 거리(월드 픽셀), kill = 처치면 곱하기, out/back = 나가고 돌아오는 시간(초), gap = 다시 밀리기까지(초)
   */
  nudge: { px: 4, kill: 1.3, out: 0.03, back: 0.17, gap: 0.4 },
  /**
   * 화면 출렁 (유저 12-30: 광전사 스킬에 화면이 하나도 안 흔들림): 마구 떠는 대신 땅이 쿵 하고 내려앉았다 잦아드는 움직임이라 무겁고 덜 어지러움.
   * 예전 떨림(shake.mySkill)은 0.12초뿐이고 타격 순간 멈춘 사이에 끝나서 안 보였다. px = 처음 크기(월드 픽셀), time = 잦아드는 시간(초), hz = 1초에 출렁이는 횟수.
   * 회전베기는 몹을 벨 때만, 한 바퀴에 한 번(gap) 날이 도는 쪽으로
   */
  thump: {
    hz: 9,
    roar: { px: 10, time: 0.5 },
    leap: { px: 9, time: 0.42 },
    quake: { px: 9, time: 0.42 },
    aftershock: { px: 4, time: 0.26 },
    smash: { px: 7, time: 0.32 },
    double: { px: 3, time: 0.18 },
    whirl: { px: 3.2, time: 0.24, gap: 0.31 },
    whirlCrowd: { px: 4.5, time: 0.26 },
  },
  /**
   * 몹 움찔: 맞은 쪽으로 그림만 젖혀졌다 돌아옴 (자리는 그대로 — 밀려나면 평타가 안 닿음).
   * px = 옆으로 밀리는 그림 거리, lean = 젖혀지는 각도(라디안), squash = 눌리는 비율, time = 돌아오는 시간, gap = 다시 움찔하기까지.
   * light = 투사체·장판, boss = 준보스·보스 (자주 떨리면 버벅여 보임, tipPx = 머리가 움직이는 최대 거리), windup = 공격 준비 중 (준비 동작이 보이게 작게)
   */
  flinch: { px: 6.5, lean: 0.19, squash: 0.09, time: 0.17, gap: 0.16, crit: 1.4, heavy: 1.4, light: { mul: 0.6, gap: 0.35 }, boss: { mul: 0.3, gap: 0.5, tipPx: 5 }, windup: 0.4 },
  /** 맞을 때 튀는 것의 수 (무엇이 튀는지는 data/hitLook.ts). 처치 = kill, 내가 맞을 때 = player. 많으면 몹이 덮여 안 보이고 이용 등급도 올라감 */
  blood: { basic: 7, heavy: 12, crit: 15, whirl: 5, whirlCrit: 9, kill: 16, player: 3 }, // 12-25에 줄였더니 때리는 맛이 없어져(유저 12-29) 가운데쯤으로
  /** 한 번에 여러 마리를 때리면 더 묵직하게: 몇 마리부터, 바닥 얼룩 확률 (보통 / 여러 마리) + 낮은 소리 (sfx.crowdHit·whirlHit) */
  crowd: { from: 4, decal: [0.26, 0.16] },
  /** 데미지 숫자 */
  damageText: {
    riseSpeed: 70, // 픽셀/초
    life: 0.75,
    normalColor: '#f2ece0',
    crushingColor: '#ff8a1f',
    playerHurtColor: '#ff3b30',
    /** 한꺼번에 차오른 체력 (불멸의 광기 끝) */
    healColor: '#9fdc78',
    /** 처치 시 바로 들어온 골드 숫자 */
    goldColor: '#e0b850',
    /** 화상(작게)·방전 숫자 */
    burnColor: '#ff9a50',
    burnSize: 17,
    shockColor: '#a8d4ff',
    normalSize: 22,
    crushingSize: 31,
    /** 회전베기 숫자: 작게 (초당 여섯 번 × 여러 마리라 숫자가 캐릭터와 몹을 다 덮음). 보통 / 강타와 튀어나오는 크기 */
    whirlSize: 17,
    whirlCritSize: 24,
    whirlCritPop: 1.35,
    /** 강타 숫자가 처음에 이만큼 크게 튀어나왔다 줄어듦 */
    crushingPop: 1.55,
    heavySize: 26,
    /** 숫자가 겹치면 위로 비켜 놓기: 이 거리 안이면 겹친 것, 한 칸 높이, 최대 칸 수 */
    stack: { x: 58, y: 20, step: 22, max: 4 },
  },
  /** 시체가 남아있는 시간 (초) */
  corpseLife: 5,
  /** 바닥 얼룩이 남아있는 시간 (초) */
  bloodLife: 5,
};
