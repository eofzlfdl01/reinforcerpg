// 움직이는 필드 몹 그림 (public/art/mobs/mob_<이름>.webp + .json, 만들기: tools/blender/mobs.py).
// 필드 몹은 모두 여기 있다. 준보스는 아직 예전 그림 한 장. 발 자리·키는 그림 묶음(json meta)에 적혀 있다.

export interface MobSheet {
  /** 걷기 한 바퀴(8장) 동안 가는 거리 (칸) — 실제로 움직인 만큼 다리가 나아가서 미끄러지지 않는다 */
  cycle: number;
  /** 떠다니는 몹: 가만히 있어도 이 시간(초)에 한 바퀴씩 계속 움직인다 (날갯짓·일렁임) */
  loop?: number;
}

/** 키 = 몹 그림 이름 (monsters.ts texture) */
export const MOB_SHEETS: Partial<Record<string, MobSheet>> = {
  // 1장 숲
  art_ghoul_forest: { cycle: 0.95 },
  art_wolf_forest: { cycle: 1.5 },
  art_skeleton_forest: { cycle: 0.9 },
  art_troll_forest: { cycle: 1.05 },
  art_archer_forest: { cycle: 0.95 },
  art_cultist_forest: { cycle: 0.95 },
  art_bloater_forest: { cycle: 0.8 },
  art_shaman_forest: { cycle: 1 },
  art_crow_forest: { cycle: 2.2, loop: 0.42 },
  // 2장 늪
  art_ghoul_swamp: { cycle: 0.95 },
  art_rat_swamp: { cycle: 1.6 },
  art_insect_swamp: { cycle: 1.6 },
  art_toad_swamp: { cycle: 1.2 },
  art_hag_swamp: { cycle: 0.95 },
  art_bloater_swamp: { cycle: 0.8 },
  art_bogbeast_swamp: { cycle: 0.85 },
  art_shaman_swamp: { cycle: 1 },
  art_leech_swamp: { cycle: 1 },
  // 3장 사막
  art_mummy_desert: { cycle: 0.85 },
  art_scarab_desert: { cycle: 1.6 },
  art_archer_desert: { cycle: 0.95 },
  art_jackal_desert: { cycle: 0.95 },
  art_bloater_desert: { cycle: 0.8 },
  art_golem_desert: { cycle: 0.9 },
  art_shaman_desert: { cycle: 1 },
  art_jackalw_desert: { cycle: 1.35 },
  // 4장 설원
  art_ghoul_snow: { cycle: 0.95 },
  art_wolf_snow: { cycle: 1.5 },
  art_archer_snow: { cycle: 0.95 },
  art_wraith_snow: { cycle: 9, loop: 2.2 },
  art_bloater_snow: { cycle: 0.8 },
  art_yeti_snow: { cycle: 1.2 },
  art_shaman_snow: { cycle: 1 },
  art_spirit_snow: { cycle: 9, loop: 2.4 },
  // 5장 지옥
  art_imp_hell: { cycle: 1.6 },
  art_ghoul_hell: { cycle: 1.15 },
  art_archer_hell: { cycle: 0.95 },
  art_cultist_hell: { cycle: 0.95 },
  art_bloater_hell: { cycle: 0.8 },
  art_demon_hell: { cycle: 0.9 },
  art_shaman_hell: { cycle: 1 },
  art_hellhound_hell: { cycle: 1.7 },
  // 균열
  art_bloater_rift: { cycle: 1 },
  art_ripper_rift: { cycle: 1.1 },
  art_stalker_rift: { cycle: 1.5 },
  art_hulk_rift: { cycle: 0.95 },
  art_eye_rift: { cycle: 9, loop: 2.6 },
  // 여러 곳
  art_egg_swamp: { cycle: 9, loop: 1.5 },
  /** 파일 없음: 임프 그림을 금빛으로 칠해 만든다 (render/goldThief.ts) */
  art_thief: { cycle: 1.6 },
};

export const mobSheetKey = (texture: string): string => texture.replace(/^art_/, 'mob_');

export const MOB_ANIM = {
  walk: 8,
  /** 걷기 그림이 바뀌는 가장 빠른 속도 (장/초) — 더 빠르면 파닥거려 보임 */
  maxFps: 22,
  /** 때리기 5장: 준비 동안 앞 두 장 → 끝나 갈 때 셋째(휘두르는 중) → 맞는 순간부터 넷째·다섯째 */
  swingAt: 0.72,
  hitHold: 0.16,
  hitTotal: 0.28,
  /** 쓰러지는 시간 (초), 장 수 */
  fall: 0.36,
  fallN: 4,
  /** 쓰러진 뒤 그늘진 색 */
  corpseTint: 0x8f8a84,
  /** 숨쉬기: 서 있을 때 위아래로 늘어나는 정도, 빠르기 */
  breath: { amp: 0.018, speed: 2.4 },
};
