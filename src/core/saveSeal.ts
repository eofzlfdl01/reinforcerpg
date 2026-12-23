// 저장 서명: 저장 글자로 만든 도장. 밖에서 저장을 고치면 도장이 안 맞아서 티가 난다.
// 도장 찍는 법이 게임 안에 들어 있으니 아주 잘 아는 사람까지 막지는 못한다 (그건 서버가 전투를 직접 계산해야 함).
// [ONLINE] edited 표시가 있는 저장은 순위에 올리지 않는다.

const SALT = 'ember-of-the-hollow-crown/7';

/** 글자 → 106비트 도장 (빠르게: 저장할 때마다 부름) */
function stamp(text: string, seed: number): string {
  let a = 0xdeadbeef ^ seed;
  let b = 0x41c6ce57 ^ seed;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    a = Math.imul(a ^ ch, 2654435761);
    b = Math.imul(b ^ ch, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

function sealOf(plain: object): string {
  const text = SALT + JSON.stringify(plain) + SALT;
  return `${stamp(text, 17)}.${stamp(text, 90210)}`;
}

/** 저장할 모양(순수 글자로 바뀌는 값만)에 도장을 찍어 돌려준다 */
export function sealSave<T extends object>(data: T): T & { seal: string } {
  const plain = JSON.parse(JSON.stringify(data)) as T & { seal?: string };
  delete plain.seal;
  return { ...plain, seal: sealOf(plain) };
}

/** ok = 그대로 / none = 도장 없음 (도장이 생기기 전 저장) / bad = 밖에서 고침 */
export function checkSeal(raw: object): 'ok' | 'none' | 'bad' {
  const { seal, ...plain } = raw as { seal?: unknown };
  if (seal === undefined) return 'none';
  return seal === sealOf(plain) ? 'ok' : 'bad';
}
