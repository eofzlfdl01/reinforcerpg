// 아이폰은 ✔ ◀ ▶ ↕ 같은 글자를 제멋대로 그림문자로 바꿔 그린다 (유저 화면: 체크가 시커멓게 나와서 안 보임).
// 화면에 쓰는 글자는 뒤에 \uFE0E(글자 그대로)를 붙이거나, 바뀌지 않는 글자(✓ ▲ ▼ ✕)를 쓴다.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : []));

it('아이폰에서 그림문자로 바뀌는 글자를 그냥 쓰지 않는다', () => {
  const bad: string[] = [];
  for (const f of files(join(__dirname, '..', 'src'))) {
    readFileSync(f, 'utf8').split(/\r?\n/).forEach((line, i) => {
      if (/^\s*(\/\/|\/?\*)/.test(line)) return;
      const code = line.replace(/\s\/\/ .*$/, '').replace(/\/\*.*?\*\//g, '');
      if (/(?!\p{Emoji_Presentation})\p{Extended_Pictographic}(?!\uFE0E|\\uFE0E)/u.test(code)) bad.push(`${f}:${i + 1}`);
    });
  }
  expect(bad).toEqual([]);
});
