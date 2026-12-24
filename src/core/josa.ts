// 조사 고르기: "숲(으)로", "철퇴이(가)" 같은 글자를 앞말 받침에 맞게 바꾼다 (유저에게 알려 준 어색한 글자).
// 쓰는 법: josa(`${이름}이(가) 깨어난다`) → "도살자가 깨어난다"

/** 숫자로 끝날 때 읽는 소리의 받침: 0 영·3 삼 ㅇㅁ, 1 일·7 칠·8 팔 ㄹ, 6 육 ㄱ */
const DIGIT: Record<string, number> = { '0': 21, '1': 8, '2': 0, '3': 16, '4': 0, '5': 0, '6': 1, '7': 8, '8': 8, '9': 0 };
const RIEUL = 8;

/** 받침 번호 (0 = 없음) */
function tail(ch: string): number {
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28;
  return DIGIT[ch] ?? 0;
}

const FORMS: Record<string, [string, string]> = {
  '이(가)': ['이', '가'], '(이)가': ['이', '가'],
  '은(는)': ['은', '는'],
  '을(를)': ['을', '를'],
  '와(과)': ['과', '와'],
  '(으)로': ['으로', '로'],
};

export function josa(text: string): string {
  // 앞말과 조사 사이의 닫는 괄호·따옴표·꾸밈 태그는 건너뛴다
  return text.replace(/([가-힣0-9A-Za-z])((?:<[^>]*>|[)\]'"’”])*)(이\(가\)|\(이\)가|은\(는\)|을\(를\)|와\(과\)|\(으\)로)/g, (_m, ch: string, mid: string, p: string) => {
    const t = tail(ch);
    const has = p === '(으)로' ? t !== 0 && t !== RIEUL : t !== 0;
    return ch + mid + FORMS[p][has ? 0 : 1];
  });
}
