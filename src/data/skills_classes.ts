// 수호기사·마법사·궁수 스킬 트리 (설계서 6-2 ~ 6-4). 모든 수치는 여기서 조정.
// 수치 표기는 skills.ts와 같다: { base, perLevel, at: {5/10/15/20 보너스} }
//
// 피해 종류
//  - 무기 기반(damage = 무기 피해 배율): 수호기사·궁수. 강타 적용.
//  - 마법(magMin~magMax): 아래 수치는 옛 고정 피해 기준이고, skills.ts SKILL_BALANCE.spellWeapon 이 "무기 피해의 %"로 바꾼다.
//    지능·마법 옵션으로 강해지고, 몹 방어는 일부만(combat.ts magicDefenseWeight). 강타도 터짐.

import type { SkillDef } from './skills';

export const PALADIN_SKILLS: Record<string, SkillDef> = {
  // ───────── 방패술 ─────────
  shieldBash: {
    id: 'shieldBash', cls: 'paladin', name: '방패치기', tree: 'pShield', tier: 0, prereq: null, reqLevel: 1,
    kind: 'melee', aim: false,
    desc: '방패로 후려쳐 적을 기절시킨다. 방패가 없으면 무기로 친다.',
    mana: { base: 3, perLevel: 0.2 },
    params: {
      damage: { base: 1.3, perLevel: 0.1 },
      stun: { base: 0.8, perLevel: 0.03, at: { 10: 0.4, 20: 0.4 } },
      reach: { base: 2.0 }, // 유저: 잘 안 맞음 (예전 1.5 / 110°)
      arcDeg: { base: 150 },
      windup: { base: 0.12 },
      swingTime: { base: 0.38 },
    },
    milestones: { 10: '기절 시간 증가', 20: '기절 시간 크게 증가' },
  },
  shieldCharge: {
    id: 'shieldCharge', cls: 'paladin', name: '방패 돌진', tree: 'pShield', tier: 2, prereq: 'holyShield', reqLevel: 30, // 유저(12-28): 신성 방패와 자리 바꿈 (천벌과 돌진 중 하나를 고르게)
    kind: 'dash', aim: false,
    desc: '방패를 앞세워 돌진하며 부딪힌 적을 밀쳐내고 피해를 준다.',
    mana: { base: 6, perLevel: 0.3 },
    params: {
      damage: { base: 2.4, perLevel: 0.2 }, // 마지막 기술이라 세게 (예전 1.2 / 0.1) + 재사용 2.5초
      range: { base: 4.5, perLevel: 0.05, at: { 10: 0.5 } }, // 유저: 너무 멀리 돌진함 (예전 6 / 0.1 / +1.5)
      speed: { base: 16 },
      radius: { base: 1.1 },
      stun: { base: 0.8 },
    },
    milestones: { 10: '돌진 거리 증가' },
  },
  holyShield: {
    id: 'holyShield', cls: 'paladin', name: '신성 방패', tree: 'pShield', tier: 1, prereq: 'shieldBash', reqLevel: 6,
    kind: 'buff', aim: false,
    desc: '켜두는 동안 방어력과 막기 확률이 크게 오른다. 켜둔 동안 초당 마나가 닳는다.',
    mana: { base: 0 },
    params: {
      upkeepPct: { base: 1.0 },
      defPct: { base: 40, perLevel: 4 },
      blockPct: { base: 15, perLevel: 1, at: { 10: 5, 20: 5 } },
    },
    milestones: { 10: '막기 +5%', 20: '막기 +5%' },
  },
  // ───────── 오라 (한 번에 하나, 켜두면 마나가 계속 줄어듦) ─────────
  thornsAura: {
    id: 'thornsAura', cls: 'paladin', name: '응징의 오라', tree: 'pAura', tier: 0, prereq: null, reqLevel: 1,
    kind: 'aura', aim: false,
    desc: '공격을 받으면 빛의 방패가 나타나 때린 적에게 내 방어력에 비례한 피해를 되돌려준다. 원거리 공격은 조금 약하게 되돌린다. 방어력이 높을수록 강하다 (준보스·보스에게는 절반). 오라는 하나만 켤 수 있다.',
    mana: { base: 1, perLevel: 0.05 },
    params: {
      // 유저 결정 B: 받은 피해가 아니라 내 방어력 기준 (보스가 세게 때릴수록 자해하던 문제, 방어를 올릴수록 약해지는 문제 둘 다 없앰)
      // 방어력 ≈ 같은 레벨 일반몹 체력 × 1.3 → 10레벨 76% ≈ 일반몹 한 대에 거의 죽음, 20레벨 141%
      defReflectPct: { base: 25, perLevel: 4, at: { 10: 15, 20: 25 } },
      bossMul: { base: 0.5 },
      /** 원거리 공격 반사 배율 (유저: 원거리 몹이 많으면 사냥이 안 됨) */
      rangedMul: { base: 0.6 },
      damageReducePct: { base: 5, perLevel: 0.5 },
    },
    milestones: { 10: '반사 피해 크게 증가', 20: '반사 피해 크게 증가' },
  },
  holyFireAura: {
    id: 'holyFireAura', cls: 'paladin', name: '신성 화염 오라', tree: 'pAura', tier: 1, prereq: 'thornsAura', reqLevel: 12,
    kind: 'aura', aim: false,
    desc: '주변의 적에게 1초마다 신성한 불꽃 피해를 준다. 힘과 지능 중 높은 쪽으로 강해지고, 몹의 방어를 많이 무시한다.',
    mana: { base: 2, perLevel: 0.1 },
    params: {
      magMin: { base: 4, perLevel: 2 },
      magMax: { base: 8, perLevel: 3 },
      /** 몹 방어 무시 % (유저: 초반에 2~5 피해밖에 안 남 — 약한 무기는 방어에 거의 다 막혔음) */
      defIgnorePct: { base: 60 },
      radius: { base: 3, perLevel: 0.05, at: { 10: 0.8, 20: 0.8 } },
    },
    milestones: { 10: '범위 확대', 20: '범위 크게 확대' },
  },
  blessingAura: {
    id: 'blessingAura', cls: 'paladin', name: '축복 오라', tree: 'pAura', tier: 2, prereq: 'holyFireAura', reqLevel: 24,
    kind: 'aura', aim: false,
    desc: '초당 최대 체력의 일부를 회복한다.',
    mana: { base: 1.5, perLevel: 0.08 },
    params: {
      healPct: { base: 1.5, perLevel: 0.15, at: { 10: 0.5, 20: 1 } },
    },
    milestones: { 10: '회복 증가', 20: '회복 크게 증가' },
  },
  // ───────── 심판 ─────────
  justiceStrike: {
    id: 'justiceStrike', cls: 'paladin', name: '정의의 일격', tree: 'pJudge', tier: 0, prereq: null, reqLevel: 6,
    kind: 'melee', aim: false,
    desc: '빛을 실은 일격으로 한 적에게 큰 피해. 강한 적일수록 더 아프다.',
    mana: { base: 5, perLevel: 0.3 },
    params: {
      damage: { base: 2.8, perLevel: 0.2 },
      reach: { base: 1.6 },
      arcDeg: { base: 0 },
      windup: { base: 0.18 },
      swingTime: { base: 0.45 },
      stun: { base: 0.2 },
      bossMul: { base: 1.5 }, // 유저(12-28): 수호기사가 보스를 잡기 힘듦
    },
  },
  judgmentHammer: {
    id: 'judgmentHammer', cls: 'paladin', name: '심판의 망치', tree: 'pJudge', tier: 1, prereq: 'justiceStrike', reqLevel: 18,
    kind: 'hammers', aim: false,
    desc: '주위를 나선으로 돌며 퍼져나가는 망치를 불러낸다. 광역 마법 피해.',
    mana: { base: 10, perLevel: 0.5 },
    params: {
      magMin: { base: 10, perLevel: 4 },
      magMax: { base: 16, perLevel: 6 },
      count: { base: 2, at: { 10: 1, 20: 1 } },
      duration: { base: 2.6 },
      radius: { base: 4.5, at: { 15: 1 } },
    },
    milestones: { 10: '망치 +1', 15: '나선 범위 확대', 20: '망치 +1' },
  },
  divineWrath: {
    id: 'divineWrath', cls: 'paladin', name: '천벌', tree: 'pJudge', tier: 2, prereq: 'judgmentHammer', reqLevel: 30,
    kind: 'storm', aim: false,
    desc: '자기 주변에 신성한 폭발을 연속으로 일으킨다. 둘러싼 적을 한꺼번에 태운다.',
    mana: { base: 18, perLevel: 0.8 },
    params: {
      magMin: { base: 30, perLevel: 7 },
      magMax: { base: 50, perLevel: 11 },
      count: { base: 3, at: { 10: 1, 20: 1 } },
      radius: { base: 3.2, perLevel: 0.05 },
      interval: { base: 0.35 },
    },
    milestones: { 10: '폭발 +1회', 20: '폭발 +1회' },
  },
};

export const MAGE_SKILLS: Record<string, SkillDef> = {
  // ───────── 화염 ─────────
  fireBolt: {
    id: 'fireBolt', cls: 'mage', name: '파이어볼트', tree: 'mFire', tier: 0, prereq: null, reqLevel: 1,
    kind: 'projectile', aim: false, element: 'fire',
    desc: '불꽃 화살을 날린다. 맞으면 작게 폭발한다. 누르고 있으면 계속 쏜다.',
    mana: { base: 2.5, perLevel: 0.15 },
    params: {
      magMin: { base: 5, perLevel: 2.2 },
      magMax: { base: 9, perLevel: 3.2 },
      speed: { base: 15 },
      count: { base: 1, at: { 10: 1, 20: 1 } },
      spreadDeg: { base: 12 },
      castTime: { base: 0.34 },
      /** 맞으면 작은 불 폭발 (유저 결정: 1레벨 스킬도 여럿을 맞추게) */
      explodeRadius: { base: 0.8 },
    },
    milestones: { 10: '불꽃 화살 2발', 20: '불꽃 화살 3발' },
  },
  fireball: {
    id: 'fireball', cls: 'mage', name: '파이어볼', tree: 'mFire', tier: 1, prereq: 'fireBolt', reqLevel: 6,
    kind: 'projectile', aim: false, element: 'fire',
    desc: '부딪히면 폭발하는 불덩이. 폭발 범위의 모든 적에게 피해.',
    mana: { base: 6, perLevel: 0.35 },
    params: {
      magMin: { base: 10, perLevel: 4 },
      magMax: { base: 16, perLevel: 5.5 },
      speed: { base: 11 },
      explodeRadius: { base: 1.6, perLevel: 0.03, at: { 10: 0.5, 20: 0.6 } },
      castTime: { base: 0.42 },
    },
    milestones: { 10: '폭발 범위 확대', 20: '폭발 범위 크게 확대' },
  },
  fireWall: {
    id: 'fireWall', cls: 'mage', name: '화염벽', tree: 'mFire', tier: 2, prereq: 'fireball', reqLevel: 18,
    kind: 'area', aim: true, element: 'fire',
    desc: '앞쪽에 불의 벽을 세운다. 지나가는 적은 계속 불탄다. (끌어서 방향 지정)',
    mana: { base: 14, perLevel: 0.6 },
    params: {
      magMin: { base: 6, perLevel: 2.5 },
      magMax: { base: 10, perLevel: 3.5 },
      length: { base: 6, at: { 10: 2, 20: 2 } },
      duration: { base: 4, perLevel: 0.1 },
      tickRate: { base: 3 },
      range: { base: 6 },
    },
    milestones: { 10: '벽 길이 증가', 20: '벽 길이 크게 증가' },
  },
  meteor: {
    id: 'meteor', cls: 'mage', name: '메테오', tree: 'mFire', tier: 3, prereq: 'fireWall', reqLevel: 30,
    kind: 'area', aim: true, element: 'fire',
    desc: '하늘에서 거대한 운석을 떨어뜨린다. 잠시 뒤 대폭발 + 불타는 땅. (끌어서 위치 지정)',
    mana: { base: 22, perLevel: 1 },
    params: {
      magMin: { base: 50, perLevel: 12 },
      magMax: { base: 80, perLevel: 18 },
      radius: { base: 3.4, perLevel: 0.04, at: { 10: 0.6, 20: 0.8 } }, // 유저: 다른 장판보다 작아 보임 + 쿨타임 4초 → 크게 (예전 2.6)
      delay: { base: 0.7 },
      burnDuration: { base: 3 },
      range: { base: 9 },
    },
    milestones: { 10: '폭발 범위 확대', 20: '폭발 범위 크게 확대' },
  },
  // ───────── 냉기 ─────────
  frostBolt: {
    id: 'frostBolt', cls: 'mage', name: '서리 화살', tree: 'mCold', tier: 0, prereq: null, reqLevel: 1,
    kind: 'projectile', aim: false, element: 'cold',
    desc: '얼음 화살로 적을 느리게 만든다.',
    mana: { base: 2.5, perLevel: 0.15 },
    params: {
      magMin: { base: 4, perLevel: 2 },
      magMax: { base: 8, perLevel: 2.8 },
      speed: { base: 14 },
      slowPct: { base: 40, at: { 10: 10, 20: 10 } },
      slowDur: { base: 2 },
      castTime: { base: 0.34 },
    },
    milestones: { 10: '감속 강화', 20: '감속 크게 강화' },
  },
  iceShard: {
    id: 'iceShard', cls: 'mage', name: '얼음 파편', tree: 'mCold', tier: 1, prereq: 'frostBolt', reqLevel: 6,
    kind: 'projectile', aim: false, element: 'cold',
    desc: '적을 꿰뚫고 날아가는 얼음 파편.',
    mana: { base: 5, perLevel: 0.3 },
    params: {
      magMin: { base: 8, perLevel: 3.2 },
      magMax: { base: 13, perLevel: 4.4 },
      speed: { base: 17 },
      pierce: { base: 3, at: { 10: 3, 20: 99 } },
      slowPct: { base: 30 },
      slowDur: { base: 1.5 },
      castTime: { base: 0.38 },
    },
    milestones: { 10: '관통 +3', 20: '끝없이 관통' },
  },
  frostArmor: {
    id: 'frostArmor', cls: 'mage', name: '냉기 갑옷', tree: 'mCold', tier: 2, prereq: 'iceShard', reqLevel: 12,
    kind: 'buff', aim: false,
    desc: '켜두는 동안 방어력이 오르고, 나를 때린 적은 느려진다. 켜둔 동안 초당 마나가 닳는다.',
    mana: { base: 0 },
    params: {
      upkeepPct: { base: 0.8 },
      defPct: { base: 50, perLevel: 5 },
      chillPct: { base: 50 },
    },
  },
  blizzard: {
    id: 'blizzard', cls: 'mage', name: '블리자드', tree: 'mCold', tier: 3, prereq: 'frostArmor', reqLevel: 24,
    kind: 'area', aim: true, element: 'cold',
    desc: '지정한 곳에 얼음 폭풍을 일으켜 계속 피해를 주고 느리게 만든다. (끌어서 위치 지정)',
    mana: { base: 18, perLevel: 0.8 },
    params: {
      magMin: { base: 10, perLevel: 3.5 },
      magMax: { base: 16, perLevel: 5 },
      radius: { base: 2.8, at: { 10: 0.7, 20: 0.8 } },
      duration: { base: 3.5, perLevel: 0.1 },
      tickRate: { base: 3 },
      slowPct: { base: 40 },
      range: { base: 9 },
    },
    milestones: { 10: '범위 확대', 20: '범위 크게 확대' },
  },
  // ───────── 번개 ─────────
  chargedBolt: {
    id: 'chargedBolt', cls: 'mage', name: '전격', tree: 'mLight', tier: 0, prereq: null, reqLevel: 1,
    kind: 'projectile', aim: false, element: 'light',
    desc: '번개 구슬 여러 개를 부채꼴로 뿌린다. 가까울수록 여러 개가 한 적에게 맞는다.',
    mana: { base: 3, perLevel: 0.15 },
    params: {
      magMin: { base: 2, perLevel: 1 },
      magMax: { base: 9, perLevel: 3 },
      speed: { base: 10 },
      count: { base: 4, perLevel: 0.2, at: { 10: 2, 20: 3 } },
      spreadDeg: { base: 70 },
      range: { base: 7 },
      castTime: { base: 0.36 },
    },
    milestones: { 10: '구슬 +2', 20: '구슬 +3' },
  },
  arcanePower: {
    id: 'arcanePower', cls: 'mage', name: '마력 증폭', tree: 'mLight', tier: 1, prereq: 'chargedBolt', reqLevel: 6,
    kind: 'buff', aim: false,
    desc: '켜두면 모든 마법 피해가 늘어난다. 켜둔 동안 초당 마나가 닳는다.',
    mana: { base: 0 },
    params: {
      upkeepPct: { base: 1.2 },
      magPct: { base: 15, perLevel: 2.5, at: { 10: 5, 20: 10 } },
    },
    milestones: { 10: '마법 피해 +5%p', 20: '마법 피해 +10%p' },
  },
  chainLightning: {
    id: 'chainLightning', cls: 'mage', name: '체인 라이트닝', tree: 'mLight', tier: 1, prereq: 'chargedBolt', reqLevel: 12,
    kind: 'chain', aim: false, element: 'light',
    desc: '적과 적 사이를 튀어 다니는 번개. 레벨이 오를수록 튕기는 횟수가 늘어난다.',
    mana: { base: 7, perLevel: 0.4 },
    params: {
      magMin: { base: 4, perLevel: 2.5 },
      magMax: { base: 22, perLevel: 6 },
      bounces: { base: 3, perLevel: 0.2, at: { 5: 1, 10: 1, 15: 1, 20: 2 } },
      range: { base: 8 },
      jump: { base: 4.5 },
      castTime: { base: 0.4 },
    },
    milestones: { 5: '튕김 +1', 10: '튕김 +1', 15: '튕김 +1', 20: '튕김 +2' },
  },
  teleport: {
    id: 'teleport', cls: 'mage', name: '순간이동', tree: 'mLight', tier: 2, prereq: 'chainLightning', reqLevel: 18,
    kind: 'blink', aim: true,
    desc: '지정한 곳으로 순간이동한다. (끌어서 위치 지정, 톡 누르면 바라보는 쪽으로)',
    mana: { base: 12, perLevel: -0.3 },
    params: {
      range: { base: 7, perLevel: 0.2, at: { 10: 2 } },
    },
    milestones: { 10: '거리 증가' },
  },
  thunderStorm: {
    id: 'thunderStorm', cls: 'mage', name: '번개 폭풍', tree: 'mLight', tier: 3, prereq: 'teleport', reqLevel: 30,
    kind: 'storm', aim: false, element: 'light',
    desc: '주변 적들에게 연달아 벼락을 내리꽂는다.',
    mana: { base: 20, perLevel: 0.9 },
    params: {
      magMin: { base: 8, perLevel: 5 },
      magMax: { base: 60, perLevel: 12 },
      count: { base: 12, perLevel: 0.36, at: { 10: 5, 20: 7 } }, // 유저(12-25): 너무 많은 것 같음 → 0.6배, 한 발 피해는 그만큼 세게
      radius: { base: 8 },
      interval: { base: 0.1 },
    },
    milestones: { 10: '벼락 +5', 20: '벼락 +7' },
  },
};

export const ARCHER_SKILLS: Record<string, SkillDef> = {
  // ───────── 사격술 ─────────
  aimedShot: {
    id: 'aimedShot', cls: 'archer', name: '정조준', tree: 'aShoot', tier: 0, prereq: null, reqLevel: 1,
    kind: 'projectile', aim: false,
    desc: '한 발에 힘을 실어 쏜다. 한 마리를 꿰뚫고 지나간다.',
    mana: { base: 3, perLevel: 0.2 },
    params: {
      damage: { base: 2.2, perLevel: 0.17 },
      speed: { base: 22 },
      castTime: { base: 0.45 },
      /** 한 마리 관통 (유저 결정: 1레벨 스킬도 여럿을 맞추게) */
      pierce: { base: 1 },
    },
  },
  multishot: {
    id: 'multishot', cls: 'archer', name: '멀티샷', tree: 'aShoot', tier: 1, prereq: 'aimedShot', reqLevel: 6,
    kind: 'projectile', aim: false,
    desc: '부채꼴로 여러 발을 동시에 쏜다. 레벨에 따라 화살 수 3→5→7→9→11, 화살이 늘수록 넓게 퍼진다.',
    mana: { base: 4, perLevel: 0.3 },
    params: {
      damage: { base: 0.75, perLevel: 0.04 },
      count: { base: 3, at: { 5: 2, 10: 2, 15: 2, 20: 2 } },
      spreadDeg: { base: 50, at: { 10: 15, 20: 15 } },
      speed: { base: 17 },
      castTime: { base: 0.42 },
    },
    milestones: { 5: '화살 5발', 10: '화살 7발', 15: '화살 9발', 20: '화살 11발' },
  },
  pierceShot: {
    id: 'pierceShot', cls: 'archer', name: '관통 사격', tree: 'aShoot', tier: 2, prereq: 'multishot', reqLevel: 18,
    kind: 'projectile', aim: false,
    desc: '적을 모두 꿰뚫고 지나가는 화살.',
    mana: { base: 6, perLevel: 0.35 },
    params: {
      damage: { base: 1.6, perLevel: 0.12 },
      pierce: { base: 99 },
      speed: { base: 24 },
      castTime: { base: 0.42 },
    },
  },
  arrowRain: {
    id: 'arrowRain', cls: 'archer', name: '화살비', tree: 'aShoot', tier: 3, prereq: 'pierceShot', reqLevel: 30,
    kind: 'area', aim: true,
    desc: '지정한 곳에 화살비를 쏟아붓는다. (끌어서 위치 지정)',
    mana: { base: 16, perLevel: 0.8 },
    params: {
      damage: { base: 0.6, perLevel: 0.05 },
      radius: { base: 3, at: { 10: 0.8, 20: 0.8 } },
      duration: { base: 2.2 },
      tickRate: { base: 5 },
      range: { base: 10 },
    },
    milestones: { 10: '범위 확대', 20: '범위 크게 확대' },
  },
  // ───────── 원소 화살 ─────────
  fireArrow: {
    id: 'fireArrow', cls: 'archer', name: '불화살', tree: 'aElem', tier: 0, prereq: null, reqLevel: 1,
    kind: 'projectile', aim: false, element: 'fire',
    desc: '화살에 불을 붙여 무기 피해에 화염 피해를 더한다. 맞으면 폭발해 주변 적까지 태운다.',
    mana: { base: 3, perLevel: 0.2 },
    params: {
      // 1레벨은 예전의 1.5배, 10레벨은 2배 (피해 배율 2는 SKILL_BALANCE.damageMul). 1레벨이 정조준보다 세지지 않게
      damage: { base: 0.75, perLevel: 0.0685 },
      magMin: { base: 4, perLevel: 2 },
      magMax: { base: 8, perLevel: 3 },
      speed: { base: 18 },
      castTime: { base: 0.4 },
      /** 맞으면 불 폭발 (유저: 여럿을 못 맞힘 → 0.7칸에서 넓힘) */
      explodeRadius: { base: 1.3 },
    },
  },
  coldArrow: {
    id: 'coldArrow', cls: 'archer', name: '냉기 화살', tree: 'aElem', tier: 1, prereq: 'fireArrow', reqLevel: 12,
    kind: 'projectile', aim: false, element: 'cold',
    desc: '맞으면 냉기가 터져 주변 적까지 크게 느리게 만든다.',
    mana: { base: 4, perLevel: 0.25 },
    params: {
      damage: { base: 1.2, perLevel: 0.06 },
      magMin: { base: 5, perLevel: 2.2 },
      magMax: { base: 9, perLevel: 3 },
      slowPct: { base: 50, at: { 10: 10 } },
      slowDur: { base: 2.5 },
      speed: { base: 18 },
      castTime: { base: 0.4 },
      /** 맞으면 냉기 폭발: 범위 안 모두 피해 + 감속 (유저: 여럿을 못 맞힘) */
      explodeRadius: { base: 1.2 },
    },
  },
  explosiveArrow: {
    id: 'explosiveArrow', cls: 'archer', name: '폭발 화살', tree: 'aElem', tier: 2, prereq: 'coldArrow', reqLevel: 24,
    kind: 'projectile', aim: false, element: 'fire',
    desc: '맞는 순간 폭발해 주변 적들까지 날려버린다.',
    mana: { base: 7, perLevel: 0.4 },
    params: {
      damage: { base: 1.4, perLevel: 0.1 },
      magMin: { base: 10, perLevel: 4 },
      magMax: { base: 18, perLevel: 5 },
      explodeRadius: { base: 1.8, at: { 10: 0.5, 20: 0.6 } },
      speed: { base: 17 },
      castTime: { base: 0.42 },
    },
    milestones: { 10: '폭발 범위 확대', 20: '폭발 범위 크게 확대' },
  },
  // ───────── 기교 ─────────
  roll: {
    id: 'roll', cls: 'archer', name: '구르기', tree: 'aSkill', tier: 0, prereq: null, reqLevel: 6,
    kind: 'dash', aim: false,
    desc: '조이스틱 방향(없으면 뒤쪽)으로 재빠르게 구른다. 구르는 동안 맞지 않는다.',
    mana: { base: 4 },
    params: {
      range: { base: 4, perLevel: 0.05, at: { 10: 1 } },
      speed: { base: 18 },
      damage: { base: 0 },
      radius: { base: 0 },
    },
    milestones: { 10: '거리 증가' },
  },
  focus: {
    id: 'focus', cls: 'archer', name: '집중', tree: 'aSkill', tier: 1, prereq: 'roll', reqLevel: 12,
    kind: 'buff', aim: false,
    desc: '켜두는 동안 공격 속도와 강타 확률이 오른다. 켜둔 동안 초당 마나가 닳는다.',
    mana: { base: 0 },
    params: {
      upkeepPct: { base: 1.0 },
      atkSpd: { base: 20, perLevel: 1.6 },
      moveSpd: { base: 10, perLevel: 0.8 },
      crushing: { base: 3, perLevel: 0.4 },
    },
  },
  trap: {
    id: 'trap', cls: 'archer', name: '덫 설치', tree: 'aSkill', tier: 2, prereq: 'focus', reqLevel: 24,
    kind: 'trap', aim: true,
    desc: '지정한 곳에 덫을 놓는다. 적이 다가오면 터져 주변에 큰 피해. (최대 3개)',
    mana: { base: 9, perLevel: 0.4 },
    params: {
      damage: { base: 3, perLevel: 0.25 },
      radius: { base: 2.2, at: { 10: 0.6, 20: 0.6 } },
      trigger: { base: 1.4 },
      range: { base: 7 },
      max: { base: 3 },
    },
    milestones: { 10: '폭발 범위 확대', 20: '폭발 범위 크게 확대' },
  },
};

// ───────────────────────── 강령술사 (유저 요청: 새 직업) ─────────────────────────
// 소환수(해골·해골 마법사·뼈 골렘)가 싸우고 몸으로 막아준다. 뼈 마법, 저주와 시체 폭발.
// 소환수 기본 능력치는 data/minions.ts, 스킬 레벨에 따른 수치는 여기.
export const NECRO_SKILLS: Record<string, SkillDef> = {
  // ───────── 소환 ─────────
  raiseSkeleton: {
    id: 'raiseSkeleton', cls: 'necromancer', name: '해골 소환', tree: 'nSummon', tier: 0, prereq: null, reqLevel: 1,
    kind: 'shout', aim: false,
    desc: '해골 전사를 불러낸다. 나를 따라다니며 싸우고, 몹의 공격을 대신 맞아준다. 한 번에 2마리씩, 최대 수까지.',
    mana: { base: 24, perLevel: 0.8 }, // 소환은 비싸게 (유저 결정: 부르면 계속 남아 싸우니까, 예전 6)
    params: {
      count: { base: 2, at: { 5: 1, 10: 1, 15: 1, 20: 1 } },
      hp: { base: 60, perLevel: 20 }, // 유저: 너무 빨리 죽음 → 약 2.4배 (예전 40 + 10)
      dmgMin: { base: 63, perLevel: 3 },
      dmgMax: { base: 95, perLevel: 4.5 },
    },
    milestones: { 5: '해골 +1', 10: '해골 +1', 15: '해골 +1', 20: '해골 +1' },
  },
  skeletonMage: {
    id: 'skeletonMage', cls: 'necromancer', name: '해골 마법사', tree: 'nSummon', tier: 1, prereq: 'raiseSkeleton', reqLevel: 12,
    kind: 'shout', aim: false, element: 'cold',
    desc: '멀리서 냉기 화살을 쏘는 해골 마법사를 불러낸다. 맞은 적은 느려진다.',
    mana: { base: 32, perLevel: 1.0 }, // 소환은 비싸게 (예전 9)
    params: {
      count: { base: 1, at: { 5: 1, 10: 1, 15: 1, 20: 1 } },
      hp: { base: 45, perLevel: 14 }, // 예전 30 + 7
      dmgMin: { base: 75, perLevel: 3.6 },
      dmgMax: { base: 112, perLevel: 5.4 },
      slowPct: { base: 25 },
    },
    milestones: { 5: '마법사 +1', 10: '마법사 +1', 15: '마법사 +1', 20: '마법사 +1' },
  },
  boneGolem: {
    id: 'boneGolem', cls: 'necromancer', name: '뼈 골렘', tree: 'nSummon', tier: 2, prereq: 'skeletonMage', reqLevel: 24,
    kind: 'shout', aim: false,
    desc: '거대한 뼈 골렘을 하나 불러낸다. 주변 몹을 끌어당겨 대신 맞고, 묵직하게 내려친다.',
    mana: { base: 54, perLevel: 1.4 }, // 소환은 비싸게 (예전 30)
    params: {
      count: { base: 1 },
      hp: { base: 400, perLevel: 100 }, // 예전 260 + 60
      dmgMin: { base: 148, perLevel: 7.1 },
      dmgMax: { base: 223, perLevel: 10.6 },
      taunt: { base: 5, at: { 10: 1, 20: 1 } },
    },
    milestones: { 10: '끌어당기는 범위 증가', 20: '끌어당기는 범위 크게 증가' },
  },
  // ───────── 뼈 ─────────
  boneSpear: {
    id: 'boneSpear', cls: 'necromancer', name: '뼈 창', tree: 'nBone', tier: 0, prereq: null, reqLevel: 1,
    kind: 'projectile', aim: false,
    desc: '뼈 창을 날려 앞의 적들을 꿰뚫는다. 누르고 있으면 계속 쏜다.',
    mana: { base: 3, perLevel: 0.18 },
    params: {
      magMin: { base: 5, perLevel: 2.1 },
      magMax: { base: 9, perLevel: 3.1 },
      speed: { base: 16 },
      pierce: { base: 2, at: { 10: 1, 20: 2 } },
      castTime: { base: 0.38 },
    },
    milestones: { 10: '관통 +1', 20: '관통 +2' },
  },
  boneArmor: {
    id: 'boneArmor', cls: 'necromancer', name: '뼈 갑옷', tree: 'nBone', tier: 1, prereq: 'boneSpear', reqLevel: 6,
    kind: 'buff', aim: false,
    desc: '뼈로 몸을 감싸 방어력이 크게 오른다. 켜둔 동안 초당 마나가 닳는다.',
    mana: { base: 0 },
    params: {
      upkeepPct: { base: 0.8 },
      defPct: { base: 60, perLevel: 6 },
    },
  },
  boneStorm: {
    id: 'boneStorm', cls: 'necromancer', name: '뼈 폭풍', tree: 'nBone', tier: 2, prereq: 'boneArmor', reqLevel: 18,
    kind: 'storm', aim: false,
    desc: '뼈 조각이 내 둘레를 돌며 가까운 적들을 계속 벤다. 도는 동안 움직일 수 있다.',
    mana: { base: 18, perLevel: 0.8 },
    params: {
      magMin: { base: 8, perLevel: 4.5 },
      magMax: { base: 40, perLevel: 6 },
      // 적 하나가 맞는 횟수. 보스가 맞는 합계는 예전(가시 40%)과 같게 맞춤
      count: { base: 6, perLevel: 0.25, at: { 10: 2, 20: 3 } },
      radius: { base: 4.2, perLevel: 0.03 },
      interval: { base: 0.24 },
      bossMul: { base: 1.45 },
    },
    milestones: { 10: '베는 횟수 +2', 20: '베는 횟수 +3' },
  },
  // ───────── 저주·시체 ─────────
  weaken: {
    id: 'weaken', cls: 'necromancer', name: '쇠약 저주', tree: 'nCurse', tier: 0, prereq: null, reqLevel: 1,
    kind: 'area', aim: true,
    desc: '지정한 곳의 적들을 저주한다. 저주받은 적은 피해를 더 받고, 주는 피해는 줄어든다. (끌어서 위치 지정)',
    mana: { base: 6, perLevel: 0.25 },
    params: {
      radius: { base: 2.6, at: { 10: 0.6, 20: 0.8 } },
      duration: { base: 8, perLevel: 0.3 },
      dmgTakenPct: { base: 20, perLevel: 1.5 },
      weakPct: { base: 15, perLevel: 0.8 },
      range: { base: 9 },
    },
    milestones: { 10: '범위 확대', 20: '범위 크게 확대' },
  },
  corpseExplosion: {
    id: 'corpseExplosion', cls: 'necromancer', name: '시체 폭발', tree: 'nCurse', tier: 1, prereq: 'weaken', reqLevel: 6,
    kind: 'area', aim: true, element: 'fire',
    desc: '지정한 곳 근처의 시체들을 터뜨린다. 시체의 최대 체력에 비례해 주변 적에게 큰 피해. (끌어서 위치 지정)',
    mana: { base: 10, perLevel: 0.4 },
    params: {
      corpseRadius: { base: 2.5 },
      blastRadius: { base: 2.2, at: { 10: 0.4, 20: 0.6 } },
      hpPct: { base: 35, perLevel: 2 },
      maxCorpses: { base: 3, at: { 10: 1, 20: 2 } },
      range: { base: 9 },
    },
    milestones: { 10: '폭발 범위 증가·시체 +1', 20: '폭발 범위 크게 증가·시체 +2' },
  },
  lifeSiphon: {
    id: 'lifeSiphon', cls: 'necromancer', name: '생명 흡수 저주', tree: 'nCurse', tier: 2, prereq: 'corpseExplosion', reqLevel: 18,
    kind: 'area', aim: true,
    desc: '지정한 곳의 적들을 저주한다. 저주받은 적을 때리면 준 피해의 일부만큼 내 체력이 찬다. (끌어서 위치 지정)',
    mana: { base: 12, perLevel: 0.5 },
    params: {
      radius: { base: 2.8, at: { 10: 0.6, 20: 0.8 } },
      duration: { base: 8, perLevel: 0.3 },
      siphonPct: { base: 6, perLevel: 0.5 },
      range: { base: 9 },
    },
    milestones: { 10: '범위 확대', 20: '범위 크게 확대' },
  },
};
