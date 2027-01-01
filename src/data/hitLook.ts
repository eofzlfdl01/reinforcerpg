// 때렸을 때 몹에게서 튀는 것. 전부 붉은 피였던 것을 몹 몸에 맞게 나눔:
// 붉은 피는 살아 있는 몸에서만, 짙은 색으로 조금 (이용 등급: 피가 많고 사실적일수록 등급이 올라감).

import { MONSTER_ART, type MonsterId } from './monsters';

export type HitStuff = 'blood' | 'ichor' | 'goo' | 'bone' | 'stone' | 'wood' | 'ice' | 'ember' | 'shadow';

export interface StuffLook {
  /** drop = 물방울 줄기, chip = 조각, ember = 불티, mote = 흩어지는 기운 */
  shape: 'drop' | 'chip' | 'ember' | 'mote';
  tints: number[];
  /** 바닥에 남는 얼룩 색 (없으면 안 남음) */
  stain?: number;
  /** 맞는 순간 흩어지는 먼지 색 */
  puff: number;
}

export const STUFF: Record<HitStuff, StuffLook> = {
  blood: { shape: 'drop', tints: [0x5e0f0c, 0x480a09, 0x741711], stain: 0x2c0a08, puff: 0x4a2420 },
  // 죽은 몸: 굳은 진액 (검은색은 어두운 바닥에서 안 보임)
  ichor: { shape: 'drop', tints: [0x6a5136, 0x544029, 0x7e6446], stain: 0x17120e, puff: 0x5a5344 },
  goo: { shape: 'drop', tints: [0x56701f, 0x425a18, 0x6d8430], stain: 0x222c0e, puff: 0x5c6a38 },
  bone: { shape: 'chip', tints: [0xc6baa0, 0x978b72, 0xaea288], puff: 0x8c8474 },
  stone: { shape: 'chip', tints: [0x8d7a58, 0x6a5a40, 0xa59270], puff: 0x8a7a5c },
  wood: { shape: 'chip', tints: [0x4c3826, 0x33271b, 0x5e4a30], puff: 0x4c4434 },
  ice: { shape: 'chip', tints: [0xb4d6ec, 0x86aecb, 0xdcecf6], puff: 0x9cb4c4 },
  ember: { shape: 'ember', tints: [], puff: 0x4a3a34 },
  shadow: { shape: 'mote', tints: [0x4a3268, 0x33244c, 0x6a4a92], puff: 0x3c3050 },
};

/** 몸 그림마다 (지역 피부 SKIN 이 먼저) */
const BODY: Record<string, HitStuff> = {
  ghoul: 'ichor', wolf: 'blood', skeleton: 'bone', archer: 'bone', cultist: 'blood', bloater: 'goo', troll: 'blood', shaman: 'bone',
  insect: 'goo', rat: 'blood', toad: 'goo', hag: 'ichor', bogbeast: 'wood', mummy: 'stone', scarab: 'goo', jackal: 'blood', golem: 'stone',
  wraith: 'shadow', yeti: 'blood', imp: 'ember', hound: 'ember', demon: 'ember', eye: 'shadow',
};
const SKIN: Partial<Record<string, Partial<Record<string, HitStuff>>>> = {
  desert: { bloater: 'stone' },
  snow: { ghoul: 'ice', archer: 'ice', bloater: 'ice', shaman: 'ice' },
  hell: { ghoul: 'ember', archer: 'ember', cultist: 'ember', bloater: 'ember', shaman: 'ember' },
  rift: { bloater: 'shadow' },
};
const BY_ID: Partial<Record<MonsterId, HitStuff>> = {
  butcher: 'blood', wolfLord: 'blood', witch: 'ichor', forestHorror: 'wood',
  giantToad: 'goo', plagueLord: 'goo', swampQueen: 'goo', rotMother: 'goo',
  mummyKing: 'stone', giantScarab: 'goo', sandWitch: 'stone', tombLord: 'bone',
  yetiKing: 'blood', frostWolf: 'ice', frostQueen: 'ice', iceHeart: 'ice',
  gatekeeper: 'ember', fireLord: 'ember', demonWitch: 'ember', fallenKing: 'ember', riftLord: 'shadow',
  egg: 'goo', swampBubble: 'goo', crow: 'shadow', leech: 'goo', jackalWarrior: 'blood', iceSpirit: 'ice', hellhound: 'ember', ripper: 'shadow', stalker: 'shadow', crystalHulk: 'shadow', coffin: 'stone', iceWall: 'ice',
};

export function hitStuff(id: MonsterId): HitStuff {
  const art = MONSTER_ART[id];
  return BY_ID[id] ?? (art ? SKIN[art[1]]?.[art[0]] ?? BODY[art[0]] : undefined) ?? 'ichor';
}
