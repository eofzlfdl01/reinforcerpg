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
};

/**
 * 소리 파일 (public/audio/sfx). 여러 개면 무작위로 하나. 파일이 없거나 못 불러오면 코드로 만든 소리가 대신 난다.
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
  denied: ['error_004.ogg'],
  portal: ['magic4.ogg'],
  shout: ['magic1.ogg'],
  hammer: ['impactMetal_heavy_000.ogg', 'impactMetal_heavy_001.ogg', 'impactMetal_heavy_002.ogg'],
  enhanceSuccess: ['magic7.ogg'],
  enhanceFail: ['glass_002.ogg'],
  enhanceDestroy: ['impactGlass_heavy_000.ogg'],
  swing: ['knifeSlice.ogg', 'knifeSlice2.ogg'],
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
  /** 보스전 (1~4장) */
  boss: 'boss.ogg',
  /** 보스전 (지옥·균열) */
  boss2: 'boss2.ogg',
};
/** 음악 파일 볼륨 (0~1, 설정의 배경음악 크기를 곱한다) */
export const MUSIC_FILE_VOLUME = 0.45;
