import { describe, expect, it } from 'vitest';
import { josa } from '../src/core/josa';

describe('조사', () => {
  it('받침에 맞게 고른다', () => {
    expect(josa('도살자이(가) 깨어난다')).toBe('도살자가 깨어난다');
    expect(josa('숲의 공포(이)가')).toBe('숲의 공포가');
    expect(josa('늑대 왕이(가)')).toBe('늑대 왕이');
    expect(josa('궁수은(는) 쓸 수 없어요')).toBe('궁수는 쓸 수 없어요');
    expect(josa('골드 1200을(를) 잃었다')).toBe('골드 1200을 잃었다');
  });
  it('(으)로: ㄹ 받침은 로', () => {
    expect(josa('잿빛 야영지(으)로')).toBe('잿빛 야영지로');
    expect(josa('서리 요새(으)로')).toBe('서리 요새로');
    expect(josa('마을(으)로')).toBe('마을로');
    expect(josa('숲(으)로 나가기')).toBe('숲으로 나가기');
  });
  it('꾸밈 태그와 괄호를 건너뛴다', () => {
    expect(josa('<b>검</b> <b class="bad">+7</b>은(는)')).toBe('<b>검</b> <b class="bad">+7</b>은');
    expect(josa('철퇴 (낡음)이(가)')).toBe('철퇴 (낡음)이');
  });
});
