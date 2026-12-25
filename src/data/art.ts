// 그림 파일 (public/art). 코드로 그린 임시 그림 대신 쓰는 진짜 그림.
// 시험해 봤지만 코드 그림과 그림체가 안 맞아 지금은 안 씀 (ART_SOURCES.md)

export interface ArtSheet {
  /** Phaser 텍스처 키 */
  key: string;
  file: string;
  frameW: number;
  frameH: number;
  /** 바닥에 닿는 점 (프레임 안 픽셀) */
  pivotX: number;
  pivotY: number;
  /** 쓸 프레임 번호들 (무작위로 고른다) */
  frames: number[];
  /** 크기 배수 (우리 타일 72px ÷ 팩 타일 64px = 1.125) */
  scale: number;
  /** 어둡게 물들이기 (주변 어둠과 맞추기) */
  tint?: number;
}

/** 지금은 비어 있음 (유저 결정: 그림체 통일 전까지 코드 그림만). 그림 팩을 사면 여기에 추가 */
export const ART_SHEETS: Record<string, ArtSheet> = {};

/**
 * Blender로 찍은 배경 물체 그림 (유저 결정: 그림체 B = 입체감 + 외곽선). public/art/props/<키>.png
 * 코드 그림(canvasTex)과 키·크기·발 위치가 같아서, 있으면 그 자리에 바꿔 끼운다 (render/bossArt.ts canvasTex).
 * 만들기: tools/blender/props_all.py (Blender 백그라운드 실행)
 */
export const BLENDER_PROPS: string[] = [
  ...[0, 1, 2, 3].flatMap((v) => [`tree_${v}`, `deadtree_${v}`, `rock_${v}`, `cactus_${v}`, `pine_${v}`]),
  'stump', 'tomb', 'spike', 'tent_0', 'tent_1', 'fence_0', 'fence_1', 'crate', 'chest', 'treasure_closed', 'treasure_open', 'anvil', 'campfire', 'gate_arch', 'act_gate_open', 'act_gate_closed', 'torch', 'altar', 'waypoint',
  // 보스 기술 (tools/blender/boss_props.py)
  'fx_coffin', 'fx_icewall_0', 'fx_icewall_1', 'fx_hand', 'fx_hook',
];
/**
 * Blender로 찍은 몹·보스 그림 (유저 결정). public/art/mobs/<키>.png
 * 키·크기가 코드 그림(monsterArt.ts·bossArt.ts)과 같아서 있으면 바꿔 끼운다. 새 몹(까마귀·거머리·자칼 전사·얼음 정령·지옥견)은 Blender 그림만 있다.
 * 만들기: tools/blender/bestiary.py
 */
export const BLENDER_MOBS: string[] = [
  'art_ghoul_forest', 'art_ghoul_swamp', 'art_ghoul_snow', 'art_wolf_forest', 'art_wolf_snow', 'art_skeleton_forest',
  'art_archer_forest', 'art_archer_desert', 'art_archer_snow', 'art_archer_hell', 'art_cultist_forest', 'art_cultist_hell',
  ...['forest', 'swamp', 'desert', 'snow', 'hell', 'rift'].map((s) => `art_bloater_${s}`),
  'art_troll_forest', ...['forest', 'swamp', 'desert', 'snow', 'hell'].map((s) => `art_shaman_${s}`),
  'art_insect_swamp', 'art_toad_swamp', 'art_hag_swamp', 'art_bogbeast_swamp', 'art_mummy_desert', 'art_scarab_desert', 'art_jackal_desert',
  'art_golem_desert', 'art_wraith_snow', 'art_yeti_snow', 'art_imp_hell', 'art_hound_hell', 'art_demon_hell', 'art_eye_rift',
  'art_crow_forest', 'art_leech_swamp', 'art_jackalw_desert', 'art_spirit_snow', 'art_hellhound_hell',
  // 강령술사 소환수: 서기 + 공격 자세 (tools/blender/necro_minions.py)
  ...['skelwarrior', 'skelmage', 'bonegolem'].flatMap((k) => [`art_${k}_necro`, `art_${k}_necro_atk`]),
  'boss_butcher', 'boss_wolfLord', 'boss_witch', 'boss_forestHorror', 'boss_giantToad', 'boss_plagueLord', 'boss_swampQueen', 'boss_rotMother',
  'boss_mummyKing', 'boss_giantScarab', 'boss_sandWitch', 'boss_tombLord', 'boss_yetiKing', 'boss_frostWolf', 'boss_frostQueen', 'boss_iceHeart',
  'boss_gatekeeper', 'boss_fireLord', 'boss_demonWitch', 'boss_fallenKing', 'boss_riftLord',
];
/** Blender로 찍은 마을 NPC (public/art/npcs/npc_<장>_<역할>.png). 없으면 기본 NPC 그림에 색만 입힘 */
export const BLENDER_NPCS: string[] = [1, 2, 3, 4, 5].flatMap((a) => ['general', 'weapon', 'armor', 'smith'].map((r) => `npc_${a}_${r}`));
/** Blender로 찍은 화면 UI (public/art/ui). 없으면 코드로 그린 UI. 만들기: tools/blender/ui.py */
export const BLENDER_UI: string[] = ['ui_orb_frame', 'ui_orb_hp', 'ui_orb_mp', 'ui_ring', 'ui_slot', 'ui_bar', 'ui_panel', 'ui_icon_bag', 'ui_icon_stats', 'ui_icon_skills', 'ui_icon_menu', 'ui_btn_sq', 'ui_potion_hp', 'ui_potion_mp', 'ui_rift_key', 'ui_town_scroll', 'ui_gold', 'ui_stone', 'ui_goldstone', 'ui_protect'];
/** 바닥에 떨어진 골드·강화석·주문서·정수 그림과 긴 변 크기(px). 그림이 없으면 코드 그림 */
export const GROUND_ART: Partial<Record<string, { key: string; size: number }>> = {
  gold: { key: 'ui_gold', size: 20 },
  stone: { key: 'ui_stone', size: 23 },
  goldStone: { key: 'ui_goldstone', size: 29 },
  protect: { key: 'ui_protect', size: 26 },
  essence: { key: 'ui_rift_key', size: 32 },
  hp: { key: 'ui_potion_hp', size: 22 },
  mp: { key: 'ui_potion_mp', size: 22 },
};
/** 바닥에 떨어진 장비 = 가방 아이콘 그대로 (public/art/items). 종류별 긴 변 크기(px) */
export const GROUND_ITEM_SIZE: Partial<Record<string, number>> & { other: number } = { weapon: 40, offhand: 32, ring: 20, amulet: 24, other: 31 };
/** 바닥 물건 밝기 (그림에 곱하는 색)와 이름표 (유저 12-25: 너무 크고 밝음). auto = 저절로 주워지는 것: 배경 없이 작은 글자 */
export const GROUND_LOOK = { tint: 0xc4c0bc, label: { size: 14, back: 'rgba(8,6,6,0.55)', padX: 6, padY: 2 }, auto: { size: 12 } };
/**
 * UI 그림 안의 비율. 구슬·고리·칸·아래 띠는 유저가 AI로 만든 그림 (원본 art_src/ui, 다듬기 tools/blender/cutout.py — 구멍 크기를 출력함)
 * orbFrameDiv = 구슬 테두리 그림 크기 ÷ 구슬 반지름 (그림 폭 ÷ 구멍 반지름 3.047 × 구멍이 액체 가장자리를 살짝 덮게 0.95)
 * ringDiv = 스킬 고리 그림 크기 ÷ (버튼 반지름 + 3) (그림 폭 ÷ 구멍 반지름 2.786)
 * slotFrame = 칸 그림 크기 ÷ 구멍 폭 (1.675). 액체 공 위·아래 여백은 ui.py 그대로
 */
export const UI_ART = {
  orbFrameDiv: 2.9, orbFillDiv: 2.04, orbFillMargin: 3 / 300, ringDiv: 2.72, slotFrame: 1.675,
  /** 9조각 그림 모서리 (그림 픽셀): 창 테두리 256px 중 44 (Blender), 아래 띠 1400×263 양 끝 200 (AI) */
  panelSlice: 44, btnSlice: 28, barCap: 200, barH: 263,
  /** 아래 HUD 살짝 누르기 (유저: 어두운 화면에서 구슬·뼈 테두리가 튐) — 구슬 액체 / 뼈 테두리·띠·칸에 곱하는 색 */
  orbTint: 0xd2cccc, boneTint: 0xbdb3a6,
};
/**
 * 플레이어 캐릭터 그림 (유저 결정: 캐릭터도 사람 모델로, 무기를 손에 쥔 채 움직이게). 만들기: tools/blender/hero.py
 * (Quaternius CC0 몸 + Universal Animation Library 1·2 동작). 없으면 예전 코드 그림.
 * 층: 몸 = <atlas>_body, 무기 단계 t = <atlas>_w<t> (몸에 가려지는 부분은 이미 빠져 있어서 몸 위에 그대로 겹침).
 * 장면 이름 = <동작>_<방향>_<번호>, 방향 f = 오른쪽 아래 앞모습, b = 오른쪽 위 뒷모습 (왼쪽은 좌우 뒤집기). 회전베기는 spin_f_<번호> (한 바퀴).
 * 2배 해상도 그림을 절반 크기로 표시. 빈 곳은 아틀라스에서 잘라냈지만 원래 칸 크기(frameW×frameH)·발 위치는 그대로
 */
/** 장면 묶음. idle·walk·attack·hit·death 는 모든 직업, 나머지는 있는 직업만 (없으면 attack 으로) — cast = 주문·함성 (없으면 attack) */
export type HeroAnim = 'idle' | 'walk' | 'attack' | 'smash' | 'leap' | 'hit' | 'death' | 'spin' | 'cast';
export interface HeroSheet {
  atlas: string;
  frameW: number;
  frameH: number;
  /** 발 위치: 칸 아래에서 몇 px 위 (2배 그림 기준) */
  foot: number;
  /** 무기 단계 수 (아이템 기본 단계 1~5와 같음) */
  tiers: number;
  /** 서 있을 때 쓰는 장면 하나 (없으면 서기 0번). 숨쉬기는 render/heroBreath.ts 가 모든 층에 똑같이 */
  idleFrom?: string;
  /** 장면 순서를 다시 짠 동작: '<동작>_<번호>' 를 처음부터 끝까지 같은 간격으로 */
  order?: Partial<Record<HeroAnim, readonly string[]>>;
  anims: Record<'idle' | 'walk' | 'attack' | 'hit' | 'death', { n: number; fps?: number }> & Partial<Record<HeroAnim, { n: number; fps?: number }>>;
  /** 보조(방패·구슬·해골·화살통) 그림 층 <atlas>_off (직업마다 한 가지 모습, 끼고 있을 때만 보임) */
  offhand?: boolean;
  /** 정면 초상화용 부위 지도 (p_mask1..3) 가 있음 → 선택창·가방 캐릭터에도 강화 빛 */
  pmask?: boolean;
  /** 보조 그림 단계 수 (유저: 보조도 무기처럼 5단계 → off1..off5). 없으면 한 가지 모습 (off) */
  offTiers?: number;
  /** 방어구 모습 수: 몸 그림 body1..N (유저 결정: 방어구 단계 1·2 → 1, 3·4 → 2, 5 → 3). 없으면 예전 한 벌 (body) */
  looks?: number;
  /** 투구 그림 층 helm1..N (looks 와 같은 수, 투구 단계로 고름) */
  helms?: boolean;
  /** 부위 지도 층 mask1..N (강화 빛: 빨강 = 갑옷·허리띠, 초록 = 장갑, 파랑 = 신발) */
  mask?: boolean;
  /** 정면 초상화 (선택창·상태창): <atlas>_p_body / _p_w<t>, 장면 idle_p_0 (서기)·attack_p_<n> (attack = 장 수) */
  portrait?: { frameW: number; frameH: number; foot: number; attack: number };
}
/** 서 있을 때 숨쉬기 (모든 층이 한 덩어리로): 한 번 쉬는 시간(초), 위아래로 늘어나는 비율, 좌우로 기우는 각도(라디안, 두 번 쉴 때 한 번) */
export const HERO_BREATH = { sec: 2.6, stretch: 0.006, sway: 0.0035 };
export const HERO_SHEETS: Partial<Record<string, HeroSheet>> = {
  berserker: {
    atlas: 'heroes/hero_berserker', frameW: 320, frameH: 340, foot: 92, tiers: 5, looks: 3, helms: true, mask: true, pmask: true,
    // 유저: 서 있을 때 왼팔이 등 뒤로 돌아감. idle·smash·hit·leap 끝 장면은 모두 왼손이 등 뒤에 붙어 있어서 쓰면 안 됨
    // → 유저: 편안해 보이는 자세로. 쓰러지기 직전 장면(death 0번) = 왼팔은 옆에 내리고 오른손에만 도끼를 든 편한 서기
    idleFrom: 'death_0',
    // 내려찍기 원래 장면은 도끼가 이미 땅에 박힌 데서 시작함 → 머리 위로 든 장면(도약 3번)을 앞에 붙임. 도약은 땅에 닿을 때 찍히게
    order: {
      smash: ['leap_3', 'leap_3', 'leap_3', 'smash_0', 'smash_1', 'smash_2', 'smash_3', 'smash_4'],
      leap: ['leap_1', 'leap_2', 'leap_2', 'leap_2', 'leap_3', 'leap_3', 'leap_4', 'leap_5'],
    },
    anims: { idle: { n: 6, fps: 6 }, walk: { n: 8, fps: 14 }, attack: { n: 8 }, smash: { n: 8 }, leap: { n: 8 }, hit: { n: 3 }, death: { n: 6 }, spin: { n: 8 } },
    portrait: { frameW: 400, frameH: 480, foot: 48, attack: 12 },
  },
  // 성기사 (철퇴 + 방패): 휘두르기·주문(오라·망치)·서기는 칼 서기 자세
  paladin: {
    atlas: 'heroes/hero_paladin', frameW: 320, frameH: 340, foot: 92, tiers: 5, offhand: true, offTiers: 5, looks: 3, helms: true, mask: true, pmask: true,
    anims: { idle: { n: 6, fps: 6 }, walk: { n: 8, fps: 14 }, attack: { n: 8 }, cast: { n: 6 }, hit: { n: 3 }, death: { n: 6 } },
    portrait: { frameW: 400, frameH: 480, foot: 48, attack: 12 },
  },
  // 강령술사 (뼈 단검 + 해골): 찌르기·주문(소환·저주)
  necromancer: {
    atlas: 'heroes/hero_necromancer', frameW: 320, frameH: 340, foot: 92, tiers: 5, offhand: true, offTiers: 5, looks: 3, helms: true, mask: true, pmask: true,
    anims: { idle: { n: 6, fps: 6 }, walk: { n: 8, fps: 11 }, attack: { n: 6 }, cast: { n: 6 }, hit: { n: 3 }, death: { n: 6 } },
    portrait: { frameW: 400, frameH: 480, foot: 48, attack: 12 },
  },
  // 마법사 (지팡이 + 구슬): 공격 = 주문 쏘기 (원거리라 주문 동작 하나로)
  mage: {
    atlas: 'heroes/hero_mage', frameW: 320, frameH: 340, foot: 92, tiers: 5, offhand: true, offTiers: 5, looks: 3, helms: true, mask: true, pmask: true,
    anims: { idle: { n: 6, fps: 6 }, walk: { n: 8, fps: 11 }, attack: { n: 6 }, hit: { n: 3 }, death: { n: 6 } },
    portrait: { frameW: 400, frameH: 480, foot: 48, attack: 12 },
  },
  // 궁수 (활 + 화살통): 공격 = 시위 당겼다 놓기
  archer: {
    atlas: 'heroes/hero_archer', frameW: 320, frameH: 340, foot: 92, tiers: 5, offhand: true, offTiers: 5, looks: 3, helms: true, mask: true, pmask: true,
    // 화살은 누르자마자 나가므로: 다 당긴 자세 → 놓음 → 다음 화살 당기기 (attack_0 은 손이 활 앞으로 튀어나와 안 씀)
    order: { attack: ['attack_3', 'attack_4', 'attack_5', 'attack_5', 'attack_1', 'attack_2'] },
    anims: { idle: { n: 6, fps: 6 }, walk: { n: 8, fps: 14 }, attack: { n: 6 }, hit: { n: 3 }, death: { n: 6 } },
    portrait: { frameW: 400, frameH: 480, foot: 48, attack: 12 },
  },
};
/** 방어구 기본 아이템 → 몸 모습 번호 (1·2 → 1, 3·4 → 2, 5 → 3).
 *  안 입으면 0 = 갑옷 없는 모습 (유저: 남캐는 웃통 벗고, 여캐는 기본 천옷 — 갑옷을 입으면 외형이 바뀌는 걸 처음부터 보여주기) */
export function heroLookOf(baseId: string | null | undefined): number {
  if (!baseId) return 0;
  const t = weaponTierOf(baseId);
  return t <= 2 ? 1 : t <= 4 ? 2 : 3;
}
/** 투구 기본 아이템 → 투구 모습 번호 (안 쓰면 0 = 투구 없음) */
export function heroHelmOf(baseId: string | null | undefined): number {
  return baseId ? heroLookOf(baseId) : 0;
}
/** 부위 지도에서 발(신발) 높이: 발끝~머리 꼭대기의 이 비율 아래쪽 = 신발, 위 = 바지 */
export const MASK_FEET_FRAC = 0.13;
/** 정면 초상화 부위 지도는 절반 크기로 저장 (평평한 색이라 티 안 남, 폰 메모리 아낌) → 그릴 때 2배 */
export const PMASK_SCALE = 0.5;
/** 보조 그림 텍스처 키 (단계 1~5, 0 = 없음 → null) */
export function heroOffKey(cls: string, tier: number, portrait = false): string | null {
  const h = HERO_SHEETS[cls];
  if (!h?.offhand || tier <= 0) return null;
  return `hero_${cls}_${portrait ? 'p_' : ''}off${h.offTiers ? Math.min(h.offTiers, Math.max(1, tier)) : ''}`;
}
/** 몸 그림 텍스처 키 (모습 여러 벌이면 body<n>, 아니면 body) */
export function heroBodyKey(cls: string, look: number, portrait = false): string {
  const h = HERO_SHEETS[cls];
  return `hero_${cls}_${portrait ? 'p_' : ''}body${h?.looks ? Math.min(h.looks, Math.max(0, look)) : ''}`;
}
/** 무기 기본 아이템 → 그림 단계 (기본 아이템 id 끝 숫자 = 단계 1~5) */
export function weaponTierOf(baseId: string): number {
  return Math.max(1, Math.min(5, Number(/(\d)$/.exec(baseId)?.[1] ?? 1)));
}
/** Blender 그림 텍스처 키 앞에 붙는 말 */
export const BLENDER_PREFIX = 'bl_';

/**
 * 지역(테마)별로 코드 그림 대신 쓸 그림. 없으면 예전 코드 그림.
 * - deadTree: 마른 나무 대신
 * - scatter: 길 위 바위·그루터기 중 일부(chance)를 이 그림들로
 */
export const THEME_ART: Partial<Record<string, { deadTree?: string[]; tree?: string[]; scatter?: { sheets: string[]; chance: number } }>> = {};
