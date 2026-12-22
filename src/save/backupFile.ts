// 저장을 파일로 내보내고 불러오기 (폰을 바꾸거나 지웠을 때). 서버 없이 된다.
// [ONLINE] 서버 저장이 생기면 필요 없어짐.

/** 파일로 내보내기: 폰은 공유 창(드라이브·카톡 등), 안 되면 내려받기. 취소하면 false */
export async function saveTextFile(name: string, text: string): Promise<boolean> {
  // 공유할 수 있는 파일 종류가 정해져 있어서 .txt 로
  const file = new File([text], name, { type: 'text/plain' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}

/** 파일 고르기 → 글자. 취소하면 아무 일도 없음 */
export function pickTextFile(done: (text: string) => void): void {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = '.txt,.json,text/plain,application/json';
  inp.onchange = () => {
    const f = inp.files?.[0];
    if (f) void f.text().then(done, () => done(''));
  };
  inp.click();
}
