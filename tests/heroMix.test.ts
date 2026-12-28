import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { HEAD_NO, type HeroLooks, mixFrame, type MixSource, PART_NO, partOfColor, sameLook } from '../src/core/heroMix';
import { HERO_SHEETS, heroLooksOf } from '../src/data/art';

const { armor: A, gloves: G, pants: P, boots: B } = PART_NO;
/** 글자 그림 → 몸 그림 한 벌. A 갑옷, G 장갑, P 바지, B 신발, . 빈 곳. 색은 모습 번호로 구별 (r = 모습 × 60 + 60) */
function look(l: number, rows: string[]): MixSource {
  const w = rows[0].length;
  const lab = new Uint8Array(rows.flatMap((r) => [...r].map((c) => ({ A, G, P, B, H: HEAD_NO })[c] ?? 0)));
  const px = new Uint8ClampedArray(lab.length * 4);
  lab.forEach((p, i) => p && px.set([60 + l * 60, 60 + l * 60, 60, 255], i * 4));
  return { px, lab, stride: w, rect: (n) => (n === 'f' ? { x: 0, y: 0, w, h: rows.length, ox: 0, oy: 0 } : null) };
}
/** 합친 결과 → 자리마다 '부위+모습' (모습은 색으로 되짚음, 그늘 때문에 어두워진 건 부위만 봄) */
const parts = (f: NonNullable<ReturnType<typeof mixFrame>>, w: number, h: number) =>
  Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => ' AGPBH'[f.lab[(y - f.oy) * f.w + x - f.ox]]).join(''));
const looks = (armor: number, gloves: number, pants: number, boots: number): HeroLooks => ({ armor, gloves, pants, boots });

const bare = look(0, ['..AAA..', '..AAA..', '.GAAAG.', '..PPP..', '..PPP..', '..PPP..', '..BBB..']);
const plate = look(3, ['.AAAAA.', '.AAAAA.', '.GAAAG.', '.PPPPP.', '.PPPPP.', '..PPP..', '..BBB..']);

describe('입은 방어구대로 섞은 몸 그림', () => {
  it('같은 모습이면 섞지 않는다', () => {
    expect(sameLook(looks(2, 2, 2, 2))).toBe(2);
    expect(sameLook(looks(2, 2, 1, 2))).toBeNull();
  });

  it('갑옷만 입으면 위만 바뀌고 바지는 맨몸 그대로', () => {
    const f = mixFrame([bare, , , plate], looks(3, 0, 0, 0), 'f')!;
    expect(parts(f, 7, 7)).toEqual([' AAAAA ', ' AAAAA ', ' GAAAG ', '  PPP  ', '  PPP  ', '  PPP  ', '  BBB  ']);
  });

  it('바지만 입으면 자락은 넓어지고 몸통은 맨몸 그대로', () => {
    const f = mixFrame([bare, , , plate], looks(0, 0, 3, 0), 'f')!;
    expect(parts(f, 7, 7)).toEqual(['  AAA  ', '  AAA  ', ' GAAAG ', ' PPPPP ', ' PPPPP ', '  PPP  ', '  BBB  ']);
  });

  it('허리 높이가 달라도 구멍이 안 난다 (바지의 허리띠로 채움)', () => {
    const low = look(0, ['.AAA.', '.AAA.', '.PPP.', '.PPP.', '.BBB.']);
    const belt = look(3, ['.AAA.', '.AAA.', '.AAA.', '.PPP.', '.BBB.']);
    const f = mixFrame([low, , , belt], looks(0, 0, 3, 3), 'f')!;
    for (let y = 0; y < 5; y++) for (let x = 1; x < 4; x++) expect(f.px[((y - f.oy) * f.w + x - f.ox) * 4 + 3], `${x},${y}`).toBe(255);
  });

  it('손이 얇아져 드러난 몸은 옆 색으로 메운다', () => {
    const thin = look(0, ['AAAAAAA', 'AAAGAAA', 'AAAAAAA', 'PPPPPPP', 'BBBBBBB']);
    const big = look(3, ['AAAAAAA', 'AAGGGAA', 'AAAAAAA', 'PPPPPPP', 'BBBBBBB']);
    const f = mixFrame([thin, , , big], looks(3, 0, 3, 3), 'f')!;
    expect(parts(f, 7, 5)[1]).toBe('AAAGAAA');
    expect(f.px[((1 - f.oy) * f.w + 2 - f.ox) * 4]).toBeGreaterThan(80); // 갑옷 색이지 까만 구멍이 아님
  });

  it('긴 자락에 가려졌던 신발도 바지를 안 입으면 보인다', () => {
    const bare2 = look(0, ['AAA', 'PPP', 'BBB', 'BBB']);
    const robe = look(3, ['AAA', 'PPP', 'PPP', 'BBB']);
    const f = mixFrame([bare2, , , robe], looks(0, 0, 0, 3), 'f')!;
    expect(parts(f, 3, 4)).toEqual(['AAA', 'PPP', 'BBB', 'BBB']);
  });

  it('몸과 떨어져 허공에 뜬 부스러기는 지운다', () => {
    const bare2 = look(0, ['AAA....', 'AAA....', 'PPP....', 'PPP...B', 'BBB....']);
    const robe = look(3, ['AAA....', 'AAA....', 'PPP....', 'PPP...P', 'BBB....']);
    const f = mixFrame([bare2, , , robe], looks(0, 0, 0, 3), 'f')!;
    expect(parts(f, 7, 5)[3].slice(3).trim()).toBe('');
  });

  it('입은 장비 → 부위마다 모습 번호 (1·2 / 3·4 / 5 단계, 안 입으면 0)', () => {
    expect(heroLooksOf({ armor: { baseId: 'armor5' }, pants: { baseId: 'pants2' }, boots: { baseId: 'boots3' }, gloves: null })).toEqual({ armor: 3, gloves: 0, pants: 1, boots: 2 });
  });

  it('이름표 색 → 번호', () => {
    expect([[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0], [255, 0, 255], [0, 0, 0]].map(([r, g, b]) => partOfColor(r, g, b))).toEqual([A, G, P, B, HEAD_NO, 0]);
  });

  it('머리 모습은 갑옷을 따라가고, 강화 빛 부위에는 안 들어간다', () => {
    const a = look(0, ['HHH', 'AAA', 'PPP', 'BBB']);
    const b = look(3, ['HHH', 'AAA', 'PPP', 'BBB']);
    const f = mixFrame([a, , , b], looks(3, 0, 0, 0), 'f')!;
    expect(parts(f, 3, 4)[0]).toBe('HHH');
    expect(f.px[((0 - f.oy) * f.w + 1 - f.ox) * 4]).toBe(240);
    expect(Object.values(PART_NO)).not.toContain(HEAD_NO);
  });

  it('다섯 직업 모두 이름표 그림이 있고 몸 그림과 크기가 같다', () => {
    const size = (f: string) => {
      const b = readFileSync(f);
      return [b.readUInt32BE(16), b.readUInt32BE(20)];
    };
    for (const [cls, h] of Object.entries(HERO_SHEETS))
      for (const p of ['', 'p_'])
        for (let l = 0; l <= (h?.looks ?? 0); l++) {
          const at = (k: string) => `public/art/heroes/hero_${cls}_${p}${k}${l}.png`;
          expect(existsSync(at('part')), at('part')).toBe(true);
          expect(size(at('part')), at('part')).toEqual(size(at('body')));
        }
  });
});
