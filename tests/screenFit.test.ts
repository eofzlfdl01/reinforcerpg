// 폰을 돌린 뒤 게임 그림이 작게 굳지 않는지 (유저 화면 2027-01-01: 932×430 화면에 430 폭으로 떠 있었음)
import { describe, expect, it } from 'vitest';
import { isMisfit } from '../src/game/screenFit';

const game = { width: 1561, height: 720 };

describe('화면에 꽉 차게', () => {
  it('세로 폭에 맞춘 작은 그림은 어긋난 것', () => {
    expect(isMisfit({ width: 932, height: 430 }, game, 430)).toBe(true);
  });

  it('꽉 찬 그림은 그대로 둔다 (반올림 조금은 봐줌, 위아래·양옆이 남는 화면도)', () => {
    expect(isMisfit({ width: 932, height: 430 }, game, 931)).toBe(false);
    expect(isMisfit({ width: 430, height: 932 }, game, 430)).toBe(false);
    expect(isMisfit({ width: 1200, height: 430 }, game, 932)).toBe(false);
    expect(isMisfit({ width: 0, height: 0 }, game, 430)).toBe(false);
  });
});
