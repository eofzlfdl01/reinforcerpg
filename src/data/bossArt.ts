// 움직이는 보스 그림 묶음 (필드 보스 5종 + 균열의 군주 + 준보스 15종).
// 만들기: tools/blender/mobs.py → public/art/bosses/boss_<id>.json + _<쪽>.webp. 장 수(n)는 만드는 파일의 anims 와 같아야 한다.
// 장면 이름 = <동작>_<방향>_<번호>, f = 오른쪽 아래 앞모습, b = 오른쪽 위 뒷모습 (왼쪽은 뒤집기). death 는 f 만.

import type { BossPatternId } from './monsters';
import { RIFT_BOSS } from './riftWeek';

export type BossAnim = 'idle' | 'walk' | 'a1' | 'a2' | 's1' | 's2' | 'reach' | 'land' | 'tired' | 'death';

export interface BossAnimDef {
  n: number;
  /** 되풀이 동작의 빠르기 */
  fps?: number;
  /** 기술이 동작보다 길면 이 장면부터 끝까지를 fps 빠르기로 되풀이 (폭풍을 부르는 동안) */
  from?: number;
  /** 때리는 순간이 동작의 몇 %인가 (0~1): 공격 준비 시간에 맞춰 이 장면이 나온다 */
  hit?: number;
  /** 힘을 모으며 버티는 자세가 동작의 몇 %인가 (안 적으면 BRACE.up) */
  up?: number;
}

/** 준보스가 오래 끄는 기술: 버티는 자세(동작의 몇 %), 때린 뒤 버티는 자리(hit 에 더함), 버티기 앞뒤 동작의 길이(초), 버티는 동안 떨리는 빠르기(장/초) */
export const BRACE = { up: 0.42, after: 0.06, move: 1, fps: 5 };

export interface BossSheet {
  /** 화면에 그리는 배율 */
  scale: number;
  /** 서 있을 때 키 (그림 px, 이름표·피해 숫자 자리) */
  tall: number;
  /** 칸 크기·발 위치가 다르면 (장검이 긴 왕) */
  frame?: { w: number; h: number; foot: number };
  /** 뒷모습 없이 앞모습만 (장면 이름은 모두 f). 사람 모습이 아닌 필드 보스 */
  oneSide?: boolean;
  /** 몸 너비의 절반 (px): 이 안에 플레이어가 가려지면 비쳐 보인다 */
  half?: number;
  /** 발 아래로 나온 몸 (그림 px, 앞쪽 뿌리): 땅속으로 들어갈 때 갑자기 잘리지 않게 */
  skirt?: number;
  /** 기술이 끝나도 하던 동작을 마저 하고, 그동안은 걷지 않는다 (장면이 많아 끊기면 눈에 띔) */
  settle?: boolean;
  /** 쓰러지는 시간 (초) */
  fall?: number;
  /** 무너지는 덩어리가 땅에 닿는 때 (쓰러지는 시간의 몇 %): 먼지와 흔들림 */
  crash?: number[];
  /** 전리품이 튀어나오는 때 (쓰러지는 시간의 몇 %). 안 적으면 마지막 덩어리가 땅에 닿을 때, 그것도 없으면 바로 */
  loot?: number;
  /** 갈고리로 끌어온 뒤 내려치는 동작 (안 적으면 s2) */
  chop?: BossAnim;
  /** 몸이 어두워 얼굴까지 비춰야 하는 보스: 빛의 높이(키의 몇 배)와 반지름 (px) */
  light?: { up: number; r: number };
  /** 발밑 기운과 화났을 때의 색 (안 적으면 붉은색) */
  hue?: { aura: number; rage: number };
  /** 여러 보스가 같이 쓰는 기술마다 어떤 동작으로 할지 (준보스) */
  skill?: Partial<Record<BossPatternId, BossAnim>>;
  /** 이 동작 대신 쓸 동작 (다른 보스와 같이 쓰는 기술) */
  alias?: Partial<Record<BossAnim, BossAnim>>;
  anims: Partial<Record<BossAnim, BossAnimDef>>;
}

/** 칸 크기와 발 위치 (그림 px, frame 을 따로 적지 않은 보스) */
export const BOSS_FRAME = { w: 620, h: 500, foot: 150 };

/** 준보스 한 벌: 모두 앞모습만, 칸이 같다 (tools/blender/mobs_sub_moves.py 의 장 수와 같아야 한다. 배율 = 1 / 1.5) */
const sub = (tall: number, half: number, walk: number, anims: BossSheet['anims'], more: Partial<BossSheet> = {}): BossSheet => ({
  scale: 1 / 1.5, tall, frame: { w: 660, h: 570, foot: 180 }, oneSide: true, settle: true, half, skirt: 40, fall: 1.4, ...more,
  anims: { idle: { n: 12, fps: 6 }, ...(walk ? { walk: { n: 12, fps: walk } } : {}), a1: { n: 12, hit: 0.74 }, ...anims, death: { n: 14 } },
});
/** 무거운 준보스는 쓰러질 때 땅이 울린다. 전리품은 기다리지 않고 바로 */
const heavy = { crash: [0.76], loot: 0.3 };
/** 균열에서 훔친 기술을 쓸 때의 몸짓: ground 땅을 치기 (가라앉기·얼어붙는 땅), storm 힘을 모았다 터뜨리기, sky 솟구쳤다 내리꽂기, hook 던지기, chop 찍기 */
const steal = (ground: BossAnim, storm: BossAnim, sky: BossAnim, hook: BossAnim = 'a1', chop: BossAnim = 'a1') => ({
  sink: ground, freezeGround: ground, sandstorm: storm, skyDrop: sky, hook, tripleChop: chop, judgment: 'a1' as BossAnim,
});

export const BOSS_SHEETS: Partial<Record<string, BossSheet>> = {
  // 나무는 만드는 곳이 다르다: tools/blender/mobs_boss1.py horror → mobs.py packonly. 배율 = 1 / out(1.5)
  forestHorror: {
    scale: 1 / 1.5, tall: 322, frame: { w: 690, h: 600, foot: 165 }, oneSide: true, settle: true, half: 92, skirt: 75, fall: 1.65, crash: [0.58, 0.77], alias: { s1: 'a2', s2: 'a2', land: 'a2' }, skill: { rotFruit: 'a2', bind: 'a2' },
    anims: { idle: { n: 24, fps: 8 }, walk: { n: 16, fps: 11 }, a1: { n: 16, hit: 0.58 }, a2: { n: 24, hit: 0.6 }, death: { n: 20 } },
  },
  // 늪의 여왕: tools/blender/mobs_boss2.py queen (배율 = 1 / 1.5)
  swampQueen: {
    scale: 1 / 1.5, tall: 333, frame: { w: 690, h: 600, foot: 165 }, oneSide: true, settle: true, half: 80, skirt: 60, fall: 2, loot: 0.72,
    anims: { idle: { n: 24, fps: 9 }, walk: { n: 16, fps: 13 }, a1: { n: 16, hit: 0.58 }, a2: { n: 20, hit: 0.6 }, s1: { n: 20, hit: 0.7 }, tired: { n: 12, fps: 8 }, death: { n: 20 } },
  },
  // 무덤의 군주: tools/blender/mobs_boss3.py. s1 은 폭풍을 부르는 동안 8번째 장면부터 되풀이
  tombLord: {
    scale: 1 / 1.5, tall: 322, frame: { w: 720, h: 630, foot: 172 }, oneSide: true, settle: true, half: 70, skirt: 40, fall: 2.2, crash: [0.27, 0.84],
    anims: { idle: { n: 20, fps: 8 }, walk: { n: 16, fps: 11 }, a1: { n: 14, hit: 0.58 }, a2: { n: 18, hit: 0.6 }, s1: { n: 24, from: 8, fps: 14, hit: 0.33 }, s2: { n: 14, hit: 0.6 }, tired: { n: 10, fps: 7 }, death: { n: 20 } },
  },
  // 서리 여왕: tools/blender/mobs_boss4.py. s1 은 창을 꽂고 땅을 얼리는 동안 8번째 장면부터 되풀이
  frostQueen: {
    scale: 1 / 1.5, tall: 314, frame: { w: 840, h: 690, foot: 201 }, oneSide: true, settle: true, half: 80, skirt: 60, fall: 2.2, crash: [0.64, 0.76], light: { up: 0.58, r: 195 },
    anims: { idle: { n: 20, fps: 8 }, walk: { n: 16, fps: 11 }, a1: { n: 14, hit: 0.58 }, a2: { n: 18, hit: 0.6 }, s1: { n: 24, from: 8, fps: 14, hit: 0.33 }, s2: { n: 14, hit: 0.6 }, tired: { n: 10, fps: 7 }, death: { n: 20 } },
  },
  // 타락의 왕: tools/blender/mobs_boss5.py. 날개를 펴면 칸이 커서 배율을 낮춰 구움 (1 / 1.2). land = 하늘에서 내려꽂히는 순간
  fallenKing: {
    scale: 1 / 1.2, tall: 290, frame: { w: 984, h: 804, foot: 204 }, oneSide: true, settle: true, half: 80, skirt: 40, fall: 2.4, crash: [0.3], loot: 0.92,
    anims: { idle: { n: 20, fps: 8 }, walk: { n: 16, fps: 11 }, a1: { n: 16, hit: 0.58 }, a2: { n: 16, hit: 0.6 }, s1: { n: 14, hit: 0.5 }, land: { n: 10, hit: 0.16 }, s2: { n: 20, hit: 0.72 }, tired: { n: 10, fps: 7 }, death: { n: 22 } },
  },
  // 균열의 군주: tools/blender/mobs_boss6.py. s2 = 대검을 치켜들어 조각을 벌리며 힘을 모으다 땅에 꽂는다 (공간 붕괴)
  riftLord: {
    scale: 1 / 1.2, tall: 348, frame: { w: 1092, h: 972, foot: 288 }, oneSide: true, settle: true, half: 80, skirt: 50, fall: 2.4, crash: [0.26, 0.6], loot: 0.86, chop: 'a2', light: { up: 0.62, r: 230 }, hue: { aura: 0x7a30e0, rage: 0xe6c4ff },
    anims: { idle: { n: 20, fps: 8 }, walk: { n: 16, fps: 11 }, a1: { n: 14, hit: 0.58 }, a2: { n: 18, hit: 0.6 }, s1: { n: 14, hit: 0.6 }, s2: { n: 28, hit: 0.97 }, reach: { n: 20, from: 8, fps: 12 }, tired: { n: 10, fps: 7 }, death: { n: 24 } },
  },
};

// ───────── 준보스 15종. a1 = 때리기, a2 = 기술, s1·s2 = 그 준보스만의 기술 ─────────
Object.assign(BOSS_SHEETS, {
  butcher: sub(204, 62, 13, { a2: { n: 12, hit: 0.66 }, s1: { n: 12, hit: 0.6 }, tired: { n: 8, fps: 6 } }, { ...heavy, alias: { s2: 'a1' }, skill: { sink: 'a1', freezeGround: 'a1', sandstorm: 'a1', skyDrop: 'a1', judgment: 'a2' } }),
  wolfLord: sub(132, 66, 22, { a2: { n: 14, hit: 0.6, up: 0.7 }, s1: { n: 12, hit: 0.66 } }, { skill: { ...steal('a2', 'a2', 's1'), slam: 'a1', leapAt: 's1', summon: 'a2' } }),
  witch: sub(168, 40, 13, { a2: { n: 12, hit: 0.64 } }, { skill: { ...steal('a2', 'a2', 'a1'), summon: 'a2', blink: 'a2', pools: 'a1', volley: 'a1' } }),
  giantToad: sub(138, 66, 13, { a2: { n: 12, hit: 0.72 }, s1: { n: 12, hit: 0.66 }, s2: { n: 12, hit: 0.75 } }, { ...heavy, skill: { ...steal('a1', 'a1', 's1'), pull: 'a2', leapAt: 's1', pools: 'a1' } }),
  plagueLord: sub(189, 46, 14, { a2: { n: 12, hit: 0.62 } }, { skill: { ...steal('a1', 'a1', 'a1', 'a2'), pools: 'a2', eggs: 'a2', plagueFog: 'a2' } }),
  rotMother: sub(146, 84, 0, { idle: { n: 16, fps: 8 }, a2: { n: 12, hit: 0.74 } }, { skill: { ...steal('a1', 'a1', 'a1'), eggs: 'a2', pools: 'a2', meteorRain: 'a1', venomSprings: 'a1' } }),
  mummyKing: sub(189, 42, 12, { a2: { n: 12, hit: 0.66, up: 0.5 } }, { skill: { ...steal('a2', 'a2', 'a2', 'a2', 'a2'), pull: 'a2', slam: 'a2', summon: 'a2', bandageNet: 'a2' } }),
  giantScarab: sub(117, 80, 20, { s1: { n: 12, hit: 0.66 } }, { skill: { ...steal('a1', 'a1', 's1'), sink: 'walk', leapAt: 's1', burrow: 'walk', summon: 'a1', sandBall: 'a1' } }),
  sandWitch: sub(177, 42, 12, { a1: { n: 12, hit: 0.68 }, a2: { n: 12, hit: 0.74 } }, { skill: { ...steal('a2', 'a2', 'a2'), ring: 'a2', volley: 'a1', meteorRain: 'a2', blink: 'a1', dustDevils: 'a2' } }),
  yetiKing: sub(186, 72, 13, { a2: { n: 12, hit: 0.68 } }, { ...heavy, skill: { ...steal('a1', 'a1', 'a1', 'a2'), slam: 'a1', volley: 'a2', meteorRain: 'a2' } }),
  frostWolf: sub(126, 66, 22, { a2: { n: 14, hit: 0.72 }, s1: { n: 12, hit: 0.66 }, s2: { n: 14, hit: 0.6, up: 0.7 } }, { skill: { ...steal('s2', 's2', 's1'), breath: 'a2', leapAt: 's1', summon: 's2', frostDash: 's2' } }),
  iceHeart: sub(177, 60, 0, { idle: { n: 16, fps: 13 }, a2: { n: 12, hit: 0.74 } }, { skill: { ...steal('a2', 'a2', 'a1'), rootLine: 'a2', breath: 'a2', pull: 'a2', slam: 'a1', heartBeat: 'a1' } }),
  gatekeeper: sub(183, 84, 13, { a2: { n: 12, hit: 0.74 } }, { ...heavy, skill: { ...steal('a1', 'a1', 'a1', 'a2'), slam: 'a1', charge: 'a2', pull: 'a2', pools: 'a1', hellGates: 'a1' } }),
  fireLord: sub(210, 66, 18, { a2: { n: 12, hit: 0.62 }, s1: { n: 12, hit: 0.66 } }, { ...heavy, skill: { ...steal('s1', 'a2', 's1', 'a1', 's1'), meteorRain: 'a2', ring: 'a2', leapAt: 's1', fireTriangle: 'a2' } }),
  demonWitch: sub(213, 50, 13, { a1: { n: 12, hit: 0.68 }, a2: { n: 12, hit: 0.74 } }, { skill: { ...steal('a2', 'a2', 'a2'), ring: 'a2', volley: 'a1', summon: 'a2', pools: 'a2', blink: 'a1', soulPull: 'a2' } }),
} satisfies Partial<Record<string, BossSheet>>);

// 균열에 삼켜진 준보스: 동작은 같고 그림만 다르다 (tools/blender/mobs_riftsub.py → art/bosses/boss_<id>Rift). 발밑 기운과 화난 빛은 균열의 군주처럼 보라
for (const id of RIFT_BOSS.pool) BOSS_SHEETS[`${id}Rift`] = { ...BOSS_SHEETS[id]!, hue: BOSS_SHEETS.riftLord!.hue };

/** 그 동작이 없는 보스는 이걸로 (훔친 기술을 쓸 때) */
export const BOSS_ANIM_FALLBACK: Partial<Record<BossAnim, BossAnim>> = { s2: 's1', reach: 's1', land: 'a2', a2: 'a1', s1: 'a1', tired: 'idle' };

/** 이 보스가 실제로 가진 동작 (없으면 비슷한 것으로) */
export function bossAnim(s: BossSheet, name: BossAnim): BossAnim {
  let k = s.alias?.[name] ?? name;
  while (!s.anims[k] && BOSS_ANIM_FALLBACK[k]) k = BOSS_ANIM_FALLBACK[k]!;
  return k;
}

export const bossSheetKey = (id: string): string => `bossa_${id}`;
