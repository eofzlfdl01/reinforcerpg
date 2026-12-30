// 강화 연출의 때·색·세기 (움직임은 src/ui/forgeShow.ts). 시간은 ms.
// 유저와 정한 방향 (2026-12-30): 진짜 대장간에서 쇠를 두드리는 느낌. 결과가 나오기 전까지는 성공이든 실패든 똑같이, 누르면 바로 결과로.

export interface ForgeTier {
  /** 이 단계 도전부터 */
  from: number;
  /** 망치가 닿는 때 */
  hits: number[];
  /** 마지막 망치 뒤 숨 멎는 시간 */
  hush: number;
  /** 뒤 화면을 덮는 어둠 */
  dark: number;
}

export const FORGE_SHOW = {
  /** 이 단계 도전부터 큰 연출 (유저 12-30: +4 부터는 너무 자주 나와 과함 → 깨질 수 있는 단계부터만). 공짜 첫 강화는 한 번뿐이라 늘 큰 연출 */
  bigFrom: 8,
  tiers: [
    { from: 4, hits: [360, 760], hush: 620, dark: 0.94 },
    { from: 7, hits: [430, 890, 1370], hush: 1150, dark: 0.97 },
    { from: 10, hits: [560, 1200, 1840, 2520], hush: 1700, dark: 0.985 },
  ] as ForgeTier[],
  /** 처음에 어두워지는 시간, 끝나고 걷히는 시간 */
  open: 220,
  close: 200,
  /** 누르자마자 또 눌린 것은 건너뛰기로 안 침 (버튼을 두 번 두드린 것) */
  tapFrom: 300,
  /** 그림을 이만큼 기다려도 안 오면 작은 연출로 */
  loadMs: 1500,
  /** 결과마다 보여 주는 시간 */
  show: { success: 1750, golden: 2700, fail: 1000, drop: 1500, destroy: 1900, protected: 2350, held: 2200 },
  /** 도전하는 단계의 빛 (강화 빛과 같은 색) */
  light: [
    { from: 1, color: 0xdde8ff },
    { from: 6, color: 0x5aa0ff },
    { from: 8, color: 0xa850ff },
    { from: 9, color: 0xff3048 },
    { from: 10, color: 0xffc030 },
  ],
  heat: 0xff7a28,
  protect: 0x6ab8ff,
  gold: 0xffc440,
  /** 조각 수, 불똥 수 (망치 한 번) */
  shards: 18,
  sparks: 34,
  /** 화면 출렁임 (px): 망치, 성공, 깨짐 */
  shake: { hit: 5, success: 8, destroy: 10 },
};
