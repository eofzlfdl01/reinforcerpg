// 장별 의뢰 (유저 결정: 무기 줍기가 힘드니 의뢰 보상으로 무기를 준다).
// 각 장 마을의 잡화상이 3구역 준보스를 잡아 달라고 한다 → 잡은 뒤 잡화상에게 돌아가면 내 직업 무기를 준다.
// 난이도마다 한 번씩. 숫자는 여기서만 바꾼다.

import type { ItemGrade } from './items';

export interface QuestDef {
  /** 의뢰 이름 */
  title: string;
  /** 잡화상이 부탁하는 말 ({boss} = 대상 준보스 이름) */
  ask: string;
  /** 잡고 돌아왔을 때 */
  thanks: string;
}

/** 대상: 그 장 필드의 세 번째 준보스 (data/areas.ts ACTS의 subbosses[QUEST_TARGET_INDEX]) */
export const QUEST_TARGET_INDEX = 2;

export const QUESTS: Record<number, QuestDef> = {
  1: {
    title: '숲 깊은 곳의 그림자',
    ask: '숲 3구역에 {boss}(이)가 자리를 틀었네. 그놈 때문에 짐수레가 하나도 안 들어와. 잡아 준다면 내가 아껴 둔 무기를 내주지.',
    thanks: '정말 해냈군! 약속대로 이걸 받게. 자네 손에 더 어울릴 거야.',
  },
  2: {
    title: '늪의 주인',
    ask: '{boss}(이)가 늪 3구역 물길을 막고 있어요. 그게 사라지면 나루터도 숨을 좀 쉬겠지요. 보답은 섭섭지 않게 하리다.',
    thanks: '물이 다시 흐르기 시작했어요. 이건 늪에서 건져 올린 물건인데, 당신 몫이에요.',
  },
  3: {
    title: '모래 밑의 저주',
    ask: '모래 무덤 3구역의 {boss}… 그 저주 때문에 대상들이 길을 잃고 있소. 끝내 주시오. 귀한 물건으로 갚으리다.',
    thanks: '저주가 걷혔다는 소문이 벌써 돌고 있소. 약속한 물건이오.',
  },
  4: {
    title: '얼어붙은 숨결',
    ask: '{boss}(이)가 봉우리 3구역에서 내려오는 눈보라를 부르고 있어. 그대로 두면 요새가 묻혀 버릴 거야. 부탁해.',
    thanks: '바람이 잦아들었어. 고마워. 이거, 얼음 속에서 꺼낸 거야.',
  },
  5: {
    title: '마지막 문지기',
    ask: '지옥 3구역의 {boss}… 그것이 버티는 한 보루는 오래 못 가. 쓰러뜨려 다오. 남은 것 중 가장 좋은 무기를 주마.',
    thanks: '아직 희망이 있군. 이 무기와 함께 끝까지 가게.',
  },
};

/** 의뢰 완료 팝업의 "아이템 먼저 줍기": 쓰러진 자리 near칸 안의 장비를 다 주우면 다시 물어봄, leave칸 넘게 떠나면 안 물어봄 */
export const QUEST_LOOT = { near: 4, leave: 14 };

export const QUEST_REWARD = {
  /** 보상 무기 등급 (유저 결정: 무조건 유니크. 예전 레어 70 · 유니크 22 · 세트 8) */
  gradeWeights: { unique: 100 } as Partial<Record<ItemGrade, number>>,
  /** 아이템 레벨 = 그 장 몹 최고 레벨 + levelBonus */
  levelBonus: 1,
};
