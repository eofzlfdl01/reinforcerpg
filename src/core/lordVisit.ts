// 균열의 군주가 마을에 오는 때와 어려움 열기 (data/lordVisit.ts). 순수 로직.
// [ONLINE] 어려움을 여는 것은 서버가 확정

import type { Difficulty } from '../data/difficulty';
import type { Character } from './character';

/** 일반 균열을 깬 적이 있고 아직 군주를 만나지 않았다 (이 기능이 생기기 전에 깬 캐릭터도 한 번은 본다) */
export function lordVisitDue(c: Character): boolean {
  return c.difficulty === 'normal' && !c.lordCame && (!!c.riftGift || !!c.riftRecords?.best?.normal);
}

/** 군주가 다녀갔다: 이때부터 어려움을 고를 수 있다 (유저 결정: 5장 보스가 아니라 이 장면에서) */
export function openHard(c: Character): void {
  c.lordCame = true;
  c.hardUnlocked = true;
}

/** 난이도 바꾸기: 그 난이도의 1장 마을부터. 바뀌었으면 true */
export function switchDifficulty(c: Character, d: Difficulty): boolean {
  if (c.difficulty === d || (d === 'hard' && !c.hardUnlocked)) return false;
  c.difficulty = d;
  c.lastArea = 'act1Town';
  c.fieldPortal = null;
  c.riftRun = null;
  return true;
}
