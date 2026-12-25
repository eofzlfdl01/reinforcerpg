// 매판 바뀌는 균열 (유저 결정 2026-12-25: 맵·몹·보스가 전부 무작위). 뽑기와 힘 맞추기는 core/riftRoll.ts.
// 어느 균열이 걸려도 순위가 공평하게: 몹 수·전체 체력·아픈 정도는 자동으로 같아지고, 맵은 넓이와 도는 거리가 비슷한 것만 쓴다.

import type { MonsterId } from './monsters';
import { THEMES, type ThemeData } from './themes';

export type RiftThemeId = 'blood' | 'rot' | 'sand' | 'frost' | 'fire' | 'twisted';

export interface RiftTheme {
  name: string;
  /** 나올 비중 */
  weight: number;
  /** 가장 많은 근거리 무리 / 큰 몹 / 섞이는 무리(하나 뽑기) / 터지는 몹 */
  main: MonsterId;
  big: MonsterId;
  sides: MonsterId[];
  burst: MonsterId;
  /** 무리에 한두 마리씩 섞이는 원거리 (치료하는 몹은 넣지 않음: 시간이 들쭉날쭉해짐) */
  shots: MonsterId[];
  /** 손님으로 균열 전용 몹 하나가 섞인다 (전용 몹만 나오는 균열은 없음) */
  guest: boolean;
  /** 땅·나무·안개 색 */
  look: ThemeData;
}

const R = THEMES.rift;
const look = (o: Partial<ThemeData>): ThemeData => ({ ...R, ...o });

export const RIFT_THEMES: Record<RiftThemeId, RiftTheme> = {
  blood: {
    name: '핏빛 균열', weight: 3, main: 'ghoul', big: 'troll', sides: ['wolf', 'skeleton'], burst: 'bloater', shots: ['archer', 'cultist'], guest: true,
    look: look({ ground: [0x31201f, 0x2d1d1d, 0x352323, 0x291a1b], blocked: [0x130a0c, 0x11090a, 0x150b0e, 0x0f0709], speck: [0x5c3032, 0x1c0f10], treeTint: 0x94606a, deadTreeTexture: 'deadTree', deadTreeTint: 0x7c5058, rockTint: 0x8a6068, treeRatio: 0.5, fogColor: 0xc05060 }),
  },
  rot: {
    name: '썩은 균열', weight: 3, main: 'bogGhoul', big: 'bogGiant', sides: ['leech'], burst: 'plagueCorpse', shots: ['spitter'], guest: true,
    look: look({ ground: [0x232a23, 0x202620, 0x272e27, 0x1d231d], blocked: [0x0b110e, 0x0a0f0c, 0x0d1310, 0x090d0b], speck: [0x3c4a34, 0x131811], treeTexture: 'tree', treeTint: 0x6c7c6c, deadTreeTexture: 'deadTree', deadTreeTint: 0x5e6e5c, rockTint: 0x68786a, treeRatio: 0.5, fogColor: 0x70a878 }),
  },
  sand: {
    name: '무너진 균열', weight: 3, main: 'mummy', big: 'sandGolem', sides: ['jackalWarrior'], burst: 'bloatedMummy', shots: ['sandArcher'], guest: true,
    look: look({ ground: [0x40342e, 0x3c302b, 0x443832, 0x382d28], blocked: [0x1c1416, 0x1a1214, 0x1e1618, 0x181012], speck: [0x685442, 0x261e1a], deadTreeTexture: 'tomb', treeTint: 0x907860, deadTreeTint: 0xa08c78, rockTint: 0xa08870, treeRatio: 0.45, fogColor: 0xc09a80 }),
  },
  frost: {
    name: '얼어붙은 균열', weight: 3, main: 'frozenGhoul', big: 'yeti', sides: ['snowWolf'], burst: 'frozenCorpse', shots: ['iceArcher', 'frostWitch'], guest: true,
    look: look({ ground: [0x3e4256, 0x3a3e50, 0x42465c, 0x363a4c], blocked: [0x161826, 0x141624, 0x181a2a, 0x121420], speck: [0x6c7490, 0x242838], treeTexture: 'pine', treeTint: 0xa0a8d0, deadTreeTexture: 'deadTree', deadTreeTint: 0x8890b8, rockTint: 0x8c94c0, treeRatio: 0.6, fogColor: 0xa8b4ff }),
  },
  fire: {
    name: '불타는 균열', weight: 3, main: 'hellGhoul', big: 'demon', sides: ['hellhound'], burst: 'burningCorpse', shots: ['flamePriest', 'demonArcher'], guest: true,
    look: look({ ground: [0x32181c, 0x2e1519, 0x361b20, 0x2a1316], blocked: [0x12060a, 0x100508, 0x14070c, 0x0e0406], speck: [0x642c1c, 0x1c0a0c], treeTint: 0x7a3030, deadTreeTint: 0x6a2828, rockTint: 0x8c4440, fogColor: 0xff6040 }),
  },
  // 균열 전용 몹만 나오는 판
  twisted: {
    name: '뒤틀린 균열', weight: 4, main: 'ripper', big: 'crystalHulk', sides: ['stalker'], burst: 'fleshMass', shots: ['eyeStalk'], guest: false,
    // 전용 몹이 보랏빛이라 땅은 조금 덜 보라색으로 (몹이 묻히지 않게)
    look: look({ ground: [0x272029, 0x241d26, 0x2b232d, 0x201a23], blocked: [0x0d0a10, 0x0b080e, 0x0f0c12, 0x09070c], fogAlpha: 0.06 }),
  },
};

/** 무리 비중 (유저: 큰 근거리 무리 위주, 작은 몹·자폭·원거리는 적게) / refHit = 방어를 체력으로 칠 때 쓰는 기준 타격 */
export const RIFT_PACK = { main: 4, big: 5, side: 1, burst: 1, guest: 2, refHit: 60 };
/** 손님으로 섞이는 균열 전용 몹 */
export const RIFT_GUESTS: MonsterId[] = ['ripper', 'stalker', 'crystalHulk'];

export interface RiftMap {
  size: number;
  /** [이름, 가로, 세로, 반지름]. gate = 들어오는 곳 */
  landmarks: [string, number, number, number][];
  routes: string[][];
  pathWidth: [number, number];
  /** 길 옆에 더 파는 공터·샛길 수 */
  clearings: number;
  trails: number;
  /** 넓이와 도는 거리가 비슷한 씨앗만 골라 둔 것 (tests/riftRoll.test.ts 가 확인) / 좌우로 뒤집은 맵의 씨앗 */
  seeds: number[];
  flipped: number[];
}

/** 균열 맵 생김새 */
export const RIFT_MAPS: Record<string, RiftMap> = {
  // 벌판: 사방이 트인 땅
  open: {
    size: 68, landmarks: [['gate', 0.85, 0.85, 6], ['waypoint', 0.5, 0.5, 10], ['a', 0.2, 0.75, 10], ['b', 0.75, 0.2, 10], ['c', 0.2, 0.2, 12]],
    routes: [['gate', 'waypoint', 'c'], ['waypoint', 'a', 'c'], ['waypoint', 'b', 'c'], ['gate', 'a'], ['gate', 'b']],
    pathWidth: [11, 16], clearings: 16, trails: 18, seeds: [2, 3, 4, 5, 6, 7, 9, 10], flipped: [1, 2, 3, 5, 7, 9, 10, 11],
  },
  // 고리: 가운데가 막힌 둥근 길
  ring: {
    size: 78, landmarks: [['gate', 0.84, 0.84, 7], ['a', 0.84, 0.3, 9], ['waypoint', 0.5, 0.15, 9], ['c', 0.15, 0.15, 9], ['b', 0.15, 0.5, 9], ['d', 0.3, 0.84, 9]],
    routes: [['gate', 'a', 'waypoint', 'c', 'b', 'd', 'gate']],
    pathWidth: [14, 17], clearings: 0, trails: 0, seeds: [1, 4, 5, 7, 8, 9, 16, 17], flipped: [1, 2, 5, 7, 9, 14, 17, 20],
  },
  // 굽이길: 갈지자로 접힌 긴 길
  snake: {
    size: 78, landmarks: [['gate', 0.85, 0.86, 7], ['a', 0.16, 0.86, 8], ['b', 0.16, 0.5, 8], ['waypoint', 0.84, 0.5, 8], ['d', 0.84, 0.14, 8], ['c', 0.16, 0.14, 9]],
    routes: [['gate', 'a'], ['a', 'b'], ['b', 'waypoint'], ['waypoint', 'd'], ['d', 'c']],
    pathWidth: [11, 14], clearings: 0, trails: 0, seeds: [1, 7, 9, 11, 15, 21, 30, 36], flipped: [8, 21, 26, 29, 31, 33, 35, 38],
  },
  // 갈래길: 가운데 넓은 터에서 여섯 갈래
  star: {
    size: 80, landmarks: [['gate', 0.86, 0.86, 8], ['waypoint', 0.5, 0.5, 14], ['a', 0.14, 0.72, 10], ['b', 0.72, 0.14, 10], ['c', 0.15, 0.15, 11], ['d', 0.42, 0.88, 9], ['e', 0.88, 0.42, 9]],
    routes: [['gate', 'waypoint'], ['waypoint', 'a'], ['waypoint', 'b'], ['waypoint', 'c'], ['waypoint', 'd'], ['waypoint', 'e']],
    pathWidth: [11, 14], clearings: 0, trails: 0, seeds: [2, 8, 16, 18, 23, 24, 25, 26], flipped: [4, 5, 6, 7, 9, 11, 16, 18],
  },
  // 방들: 좁은 길로 이어진 둥근 터 아홉
  rooms: {
    size: 74, landmarks: [['gate', 0.85, 0.85, 8], ['a', 0.5, 0.84, 9.5], ['b', 0.84, 0.5, 9.5], ['waypoint', 0.5, 0.5, 9.5], ['d', 0.16, 0.8, 9.5], ['e', 0.8, 0.16, 9.5], ['f', 0.16, 0.46, 9.5], ['g', 0.46, 0.16, 9.5], ['c', 0.15, 0.15, 9.5]],
    routes: [['gate', 'a', 'd', 'f', 'c'], ['gate', 'b', 'e', 'g', 'c'], ['a', 'waypoint', 'g'], ['b', 'waypoint', 'f']],
    pathWidth: [6.5, 8.5], clearings: 0, trails: 0, seeds: [2, 88, 107, 130, 157, 184, 215, 232], flipped: [9, 382, 398],
  },
};
