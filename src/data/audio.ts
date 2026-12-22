// 소리 볼륨 (0~1)과 소리 파일 목록. 파일이 없는 소리는 코드로 합성한다.

export const AUDIO = {
  master: 0.55,
  /** 배경음악 */
  music: 0.22,
  hit: 0.5,
  heavyHit: 0.8,
  whirl: 0.25,
  swing: 0.25,
  gold: 0.35,
  stone: 0.5,
  itemDrop: 0.35,
  pickup: 0.4,
  playerHurt: 0.5,
  monsterDeath: 0.4,
  levelUp: 0.35,
  shout: 0.6,
  potion: 0.35,
  portal: 0.4,
  bossRoar: 0.8,
  howl: 0.12,
  hammer: 0.6,
  enhance: 0.6,
  footstep: 0.12,
  click: 0.2,
  equip: 0.4,
  menu: 0.3,
  monsterVoice: 0.3,
};

/** 발소리 간격 (초, 이동속도 100% 기준) */
export const FOOTSTEP_INTERVAL = 0.32;
/** 지역별 발소리 종류 */
export const FOOTSTEP_BY_THEME: Record<string, string> = { town: 'footStone', forest: 'footGrass', swamp: 'footGrass', desert: 'footSand', snow: 'footSnow', hell: 'footStone', rift: 'footStone' };

/**
 * 소리 파일 (public/audio/sfx). 여러 개면 무작위로 하나. '파일#시작-끝'(초)은 긴 파일의 일부만 튼다. 파일이 없거나 못 불러오면 코드로 만든 소리가 대신 난다.
 * 출처·라이선스: AUDIO_SOURCES.md (전부 CC0)
 */
export const SFX_FILES: Record<string, string[]> = {
  hit: ['impactPunch_medium_000.ogg', 'impactPunch_medium_001.ogg', 'impactPunch_medium_002.ogg', 'impactPunch_medium_003.ogg'],
  heavyHit: ['impactPunch_heavy_000.ogg', 'impactPunch_heavy_001.ogg', 'impactPunch_heavy_002.ogg'],
  castFire: ['fire1.wav', 'fire2.wav'],
  castCold: ['ice1.wav', 'ice2.wav', 'ice3.wav'],
  castLight: ['bolt1.wav', 'bolt2.wav'],
  gold: ['handleCoins.ogg', 'handleCoins2.ogg'],
  stone: ['impactBell_heavy_002.ogg', 'impactBell_heavy_003.ogg'],
  itemDrop: ['dropLeather.ogg', 'impactWood_light_000.ogg'],
  pickup: ['handleSmallLeather.ogg', 'handleSmallLeather2.ogg'],
  playerHurt: ['impactPlate_light_000.ogg', 'impactPlate_light_001.ogg', 'impactPlate_light_002.ogg'],
  gore: ['impactSoft_heavy_000.ogg', 'impactSoft_heavy_001.ogg', 'impactSoft_heavy_002.ogg'],
  denied: ['impactSoft_heavy_000.ogg'],
  portal: ['spell_02.ogg'],
  shout: ['roar_04.ogg'],
  /** 대장간 망치: 실제 망치로 모루를 친 녹음 */
  hammer: ['anvil1.wav', 'anvil3.ogg#0.06-0.38', 'anvil3.ogg#0.36-0.66'],
  /** 강화 성공: 모루가 길게 울리는 마지막 타격 */
  anvilRing: ['anvil3.ogg#0.66-1.7'],
  enhanceSuccess: ['impactBell_heavy_002.ogg', 'impactBell_heavy_003.ogg'],
  enhanceFail: ['impactPlate_heavy_000.ogg', 'impactPlate_heavy_001.ogg', 'impactPlate_heavy_002.ogg'],
  enhanceDestroy: ['impactGlass_heavy_000.ogg'],
  swing: ['knifeSlice.ogg', 'knifeSlice2.ogg'],
  footGrass: ['footstep_grass_000.ogg', 'footstep_grass_001.ogg', 'footstep_grass_002.ogg', 'footstep_grass_003.ogg'],
  footSnow: ['footstep_snow_000.ogg', 'footstep_snow_001.ogg', 'footstep_snow_002.ogg', 'footstep_snow_003.ogg'],
  footStone: ['footstep_concrete_000.ogg', 'footstep_concrete_001.ogg', 'footstep_concrete_002.ogg', 'footstep_concrete_003.ogg'],
  footSand: ['footstep_carpet_000.ogg', 'footstep_carpet_001.ogg', 'footstep_carpet_002.ogg', 'footstep_carpet_003.ogg'],
  equip: ['cloth1.ogg', 'cloth2.ogg', 'beltHandle1.ogg', 'beltHandle2.ogg', 'metalLatch.ogg'],
  menuOpen: ['bookOpen.ogg'],
  menuClose: ['bookClose.ogg'],
  scroll: ['bookFlip1.ogg', 'bookFlip2.ogg'],
  click: ['impactWood_light_000.ogg'],
  levelUp: ['impactBell_heavy_003.ogg'],
  learn: ['impactBell_heavy_002.ogg'],
  potion: ['drink1.flac', 'drink2.flac', 'drink3.flac'],
  bow: ['bow.wav'],
  whirl: ['swish1.wav', 'swish2.wav', 'swish3.wav', 'swish4.wav'],
  monsterDeath: ['die_01.ogg', 'die_02.ogg', 'die_03.ogg', 'die_04.ogg', 'creature_die_01.ogg'],
  bossRoar: ['troll_roar.ogg#0-1.1', 'troll_roar.ogg#1.8-3', 'troll_roar.ogg#3.55-4.5', 'troll_roar.ogg#5.3-6.4', 'troll_roar.ogg#7-8.8', 'troll_roar.ogg#9.3-10.2', 'roar_04.ogg', 'roar_05.ogg'],
  howl: ['wolf.mp3'],
  windAmb: ['wind_loop.ogg', 'wind_short.wav'],
  bubbleAmb: ['bubble_01.ogg', 'bubble_02.ogg', 'bubble_03.ogg'],
  rareBig: ['bell_big.wav'],
  rareSmall: ['bell_small.wav'],
  block: ['impactMetal_light_000.ogg', 'impactMetal_light_001.ogg', 'impactMetal_light_002.ogg'],
  monsterAttack: ['attack_01.ogg', 'attack_02.ogg', 'attack_03.ogg', 'attack_04.ogg', 'attack_05.ogg'],
  growl: ['monster_08.ogg', 'monster_10.ogg', 'monster_12.ogg', 'monster_14.ogg', 'monster_16.ogg', 'monster_18.ogg'],
  playerDeath: ['human_01.ogg', 'human_03.ogg', 'human_05.ogg'],
  waypoint: ['spell_02.ogg'],
  /** 순간이동 (몹·플레이어): 낮은 휙 소리 */
  teleport: ['swish1.wav', 'swish2.wav', 'swish3.wav', 'swish4.wav'],
  /** 준보스·보스 패턴 시작: 낮은 포효 */
  monsterCast: ['roar_04.ogg', 'roar_06.ogg', 'monster_16.ogg', 'monster_18.ogg'],
  castDark: ['spell_02.ogg'],
  castPoison: ['creature_slime_01.ogg', 'creature_slime_02.ogg'],
  hellAmb: ['troll_idle.ogg#0.95-3.5', 'troll_idle.ogg#4-5.8', 'troll_idle.ogg#6.9-8.45', 'troll_idle.ogg#8.75-12.2', 'troll_idle.ogg#14.1-16.4', 'troll_idle.ogg#16.9-18.75', 'roar_06.ogg'],
  /** 균열 전용 분위기 소리: 멀리서 들리는 신음·바람 (느리고 먹먹하게 틀음) */
  riftAmb: ['human_01.ogg', 'human_03.ogg', 'human_05.ogg', 'wind_short.wav'],
  bossDeath: ['roar_05.ogg', 'troll_roar.ogg#7-8.8'],
  /** 버프·오라 켜기 (어둡고 낮게) */
  buff: ['spell_02.ogg'],
};

/**
 * 어두운 톤 (유저 피드백: 효과음이 너무 밝고 높다)
 * - filePitch: 소리 파일 기본 재생 속도 (1 미만 = 낮고 무겁게)
 * - synthPitch: 코드로 만든 소리의 음높이 배수
 * - lowpassHz: 전체 효과음에서 이 주파수 위의 높은 소리를 깎는다 (작을수록 둔하고 어둡게)
 */
export const SFX_TONE = { filePitch: 0.85, synthPitch: 0.6, lowpassHz: 3200 };
/** 대장간(강화·재련) 소리만 고음을 더 깎는 주파수 (작을수록 둔하고 낮게) */
export const FORGE_LOWPASS = 1400;
/** 소리별 재생 속도 (특히 밝게 들리는 것들은 더 낮게). 없으면 filePitch */
export const SFX_PITCH: Record<string, number> = {
  menuOpen: 0.8, menuClose: 0.8, scroll: 0.8, equip: 0.8,
  levelUp: 0.4, learn: 0.45, denied: 0.7,
  enhanceSuccess: 0.45, enhanceFail: 0.5, enhanceDestroy: 0.5,
  stone: 0.55, rareBig: 0.5, waypoint: 0.5, portal: 0.55, shout: 0.75, buff: 0.6,
  teleport: 0.5, monsterCast: 0.7, click: 0.9,
  hammer: 0.65, anvilRing: 0.6,
  gold: 0.8, pickup: 0.8, castLight: 0.8, castCold: 0.85,
  footGrass: 0.95, footSnow: 0.95, footStone: 0.95, footSand: 0.95,
};

/** 소리 파일 볼륨 배수 (코드 소리 볼륨 × 이 값) */
export const SFX_FILE_VOLUME = 1.6;

/** 배경음악 파일 (public/audio/music). 못 불러오면 코드로 만든 음악이 대신 나온다. */
export const MUSIC_FILES: Record<string, string> = {
  town: 'town.mp3',
  forest: 'forest.ogg',
  swamp: 'swamp.mp3',
  desert: 'desert.mp3',
  snow: 'snow.ogg',
  hell: 'hell.mp3',
  rift: 'rift.ogg',
  // [임시] 균열 음악 고르기 (유저가 고르면 하나만 남기고 지움)
  rift1: 'rift1.mp3',
  rift2: 'rift2.ogg',
  rift3: 'rift3.mp3',
  /** 보스전 (1~4장) */
  boss: 'boss.ogg',
  /** 보스전 (지옥·균열) */
  boss2: 'boss2.ogg',
  /** 타이틀 (캐릭터 선택) */
  title: 'title.mp3',
};
/** 음악 파일 볼륨 (0~1, 설정의 배경음악 크기를 곱한다) */
export const MUSIC_FILE_VOLUME = 0.45;
/** 원래 소리가 작은 곡을 다른 곡과 비슷한 크기로 (평균 크기를 재서 맞춤) */
export const MUSIC_GAIN: Record<string, number> = { rift1: 2.4, rift2: 2.6, rift3: 2.8 };
