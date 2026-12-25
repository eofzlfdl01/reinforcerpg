// 서 있는 캐릭터의 숨쉬기. 몸·갑옷·투구·무기를 한 장면에 세워 두고 모두 똑같이 움직인다
// (유저: 갑옷·몸·모자가 따로 숨쉬는 것처럼 보임 — 층마다 다른 서기 장면을 넘기던 것).
import { HERO_BREATH as B } from '../data/art';

/** t = 초. 발을 축으로 sy = 세로 배율, rot = 기울기 (라디안) */
export function heroBreath(t: number): { sy: number; rot: number } {
  const a = (t / B.sec) * Math.PI * 2;
  return { sy: 1 + Math.sin(a) * B.stretch, rot: Math.sin(a / 2) * B.sway };
}
