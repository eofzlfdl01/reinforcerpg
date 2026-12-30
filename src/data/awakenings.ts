// 각성기 (설계서 6-15): 직업마다 하나, 캐릭터 레벨 40부터. 10초 동안 세지고 1분에 한 번.
// 스킬 칸 네 개와 따로 있는 각성 버튼으로 쓴다. 배우는 조건은 core/awaken.ts, 모습은 render/awakenFx.ts · data/skillFx.ts.

import type { ClassId } from './classes';
import type { Scaled, SkillDef } from './skills';

/** 1레벨 a → 10레벨 b (수치표는 20레벨 기준) */
const grow = (a: number, b: number): Scaled => ({ base: a, perLevel: (b - a) / 19 });

/** 각성기는 세 갈래 어디에도 속하지 않는다 (스킬 창에서 맨 아래 가운데) */
export const AWAKEN_TREE = 'awaken';

export const AWAKEN = {
  reqLevel: 40,
  /** 마지막 스킬 하나에 직접 찍은 포인트 (유저 12-31: 아이템으로 오른 것은 안 침) */
  lastSkillPoints: 10,
  duration: 10,
  cooldown: 60,
  mana: 20,
};

/** 불멸의 광기가 끝나기 직전 (끝까지 남은 초): 피가 몸으로 빨려 들기 시작, 빨라지는 심장 소리 */
export const RAGE_END = { gather: 0.8, beats: [1.6, 1.05, 0.62, 0.3] };

const base = (cls: ClassId, o: Pick<SkillDef, 'id' | 'name' | 'desc' | 'params'> & Partial<SkillDef>): SkillDef => ({
  cls, tree: AWAKEN_TREE, tier: 0, prereq: null, reqLevel: AWAKEN.reqLevel, kind: 'awaken', aim: false, mana: { base: AWAKEN.mana }, ...o,
  params: { duration: { base: AWAKEN.duration }, ...o.params },
});

export const AWAKEN_SKILLS: Record<string, SkillDef> = {
  awBerserker: base('berserker', {
    id: 'awBerserker', name: '불멸의 광기',
    desc: '피에 미쳐 날뛴다. 그동안 죽지 않고, 회전베기와 피의 칼날을 거저 쓴다. 체력은 차지 않다가 끝나는 순간 한꺼번에 차오른다.',
    params: { atkSpd: { base: 70 }, moveSpd: { base: 30 }, awDmgPct: grow(3, 27), endHealPct: grow(50, 100) },
  }),
  awPaladin: base('paladin', {
    id: 'awPaladin', name: '수호의 빛',
    desc: '하늘에서 빛이 내려와 나를 따라다닌다. 빛 속에서 나는 회복하고 적은 타들어 간다.',
    params: { radius: grow(4, 4.6), tickRate: { base: 2 }, magMin: grow(730, 1560), magMax: grow(970, 2040), healPct: grow(3, 6) },
  }),
  awMage: base('mage', {
    id: 'awMage', name: '원소 융합',
    desc: '메테오·블리자드·번개 폭풍이 배워 둔 다른 속성과 하나로 합쳐진다. 번개를 두른 운석, 얼음 운석, 불타는 눈보라가 떨어진다.',
    params: { fusePct: grow(45, 110) },
  }),
  awArcher: base('archer', {
    id: 'awArcher', name: '메아리 화살',
    desc: '쏘는 화살마다 메아리가 따라간다. 화살비도 두 겹으로 쏟아진다.',
    params: { echoPct: grow(50, 95) },
  }),
  awNecro: base('necromancer', {
    id: 'awNecro', name: '망자의 검령',
    desc: '소환수가 모두 하나로 합쳐져 팔 넷 달린 검령이 된다. 두 칼로 휩쓸고 혼불을 터뜨리며 쓰러지지 않는다. 많이 합칠수록 강하고, 끝나면 도로 나뉜다.',
    params: { mergePct: grow(270, 450) },
  }),
};

/** 원소 융합: 준보스·보스는 얼지 않으므로 냉기를 두른 것은 그만큼 더 아프게 (화상 30%·감전 30% 와 같게) */
export const FUSE = { coldBossMul: 1.25 };

/** 메아리 화살이 뒤따르는 때 (초), 화살비에서 한 번에 섞이는 메아리 화살 비율 */
export const ECHO = { delay: 0.12, rain: 0.5 };

/** 망자의 검령 (강령술사). 그림은 tools/blender/mobs_fourblade.py, 장면마다 10장 */
export const SPIRIT = {
  art: 'art_fourblade_necro',
  scale: 0.62,
  /** 걷기 한 바퀴 (칸), 서 있을 때·때릴 때 한 바퀴 (초) */
  cycle: 2.6, idleSec: 1.1,
  radius: 0.6, moveSpeed: 6.5,
  /** 이 거리 안의 몹은 나 대신 검령을 노린다 */
  aggro: 6,
  /** 칼 휩쓸기: 한 번에 걸리는 시간, 맞는 순간 (0~1), 다가가는 거리, 맞는 반지름 */
  sweep: { sec: 0.7, at: 0.56, reach: 1.7, radius: 2.5 },
  /** 혼불: 노린 적 자리에서 터짐. 몇 번 휩쓸 때마다, 피해 = 휩쓸기의 몇 배 */
  burst: { sec: 0.95, at: 0.62, reach: 5, radius: 2.7, every: 2, mul: 1.5 },
  /** 노린 적(보스가 있으면 보스)은 온전히, 함께 휩쓸린 둘레 적은 이만큼만 */
  splash: 0.35,
  /** 합쳐지는 시간, 나뉘는 시간 (초) */
  merge: 0.55, split: 0.35,
};
