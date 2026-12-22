import { describe, expect, it } from 'vitest';
import { addError, type ErrorEntry } from '../src/game/errorLog';

describe('오류 기록', () => {
  const e = (msg: string) => ({ at: 't', version: 'v', where: 'w', msg, stack: '' });
  it('같은 오류는 횟수만 늘고, 20개까지만 남는다', () => {
    let l: ErrorEntry[] = [];
    for (let i = 0; i < 100; i++) l = addError(l, e('같음'));
    expect(l).toHaveLength(1);
    expect(l[0].n).toBe(100);
    for (let i = 0; i < 30; i++) l = addError(l, e(`오류${i}`));
    expect(l).toHaveLength(20);
    expect(l[19].msg).toBe('오류29');
  });
});
