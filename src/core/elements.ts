// 속성 특성 계산: 화상·얼리기·방전 (숫자는 data/elements.ts). 화면과 무관한 순수 로직.
// [ONLINE] 파티에서는 몹의 화상·얼음·감전 상태를 서버(또는 호스트)가 확정해야 한다.

import { TRAITS } from '../data/elements';

export interface TraitState {
  /** 화상: 한 번에 들어가는 피해, 남은 시간, 다음 피해까지 */
  burnHit: number;
  burnT: number;
  burnNext: number;
  /** 냉기: 맞은 횟수, 잊기까지, 얼어 있는 시간, 안 어는 시간 */
  cold: number;
  coldT: number;
  frozenT: number;
  immuneT: number;
  /** 번개: 맞은 횟수, 모인 피해, 잊기까지, 다음 방전까지 */
  shock: number;
  shockSum: number;
  shockT: number;
  shockCd: number;
}

export function newTraits(): TraitState {
  return { burnHit: 0, burnT: 0, burnNext: 0, cold: 0, coldT: 0, frozenT: 0, immuneT: 0, shock: 0, shockSum: 0, shockT: 0, shockCd: 0 };
}

export function resetTraits(s: TraitState): void {
  Object.assign(s, newTraits());
}

/** 화상: 지금 타는 것보다 세거나 같을 때만 새로 붙는다 (큰 화상을 작은 불로 계속 이어가지 못하게) */
export function addBurn(s: TraitState, dealt: number): void {
  const B = TRAITS.burn;
  const hit = (dealt * B.pct * B.every) / B.sec;
  if (s.burnT > 0 && hit < s.burnHit) return;
  if (s.burnT <= 0) s.burnNext = B.every;
  s.burnHit = hit;
  // 다음 피해 때를 그대로 두고, 앞으로 sec 초만큼의 횟수를 채운다
  s.burnT = s.burnNext + B.sec - B.every;
}

/** 냉기에 한 번 맞음 (n = 몇 번으로 셀지). 얼어붙으면 true */
export function addCold(s: TraitState, n = 1): boolean {
  const F = TRAITS.freeze;
  if (s.frozenT > 0 || s.immuneT > 0) return false;
  s.coldT = F.forget;
  if ((s.cold += n) < F.hits) return false;
  s.cold = 0;
  s.frozenT = F.sec;
  s.immuneT = F.sec + F.immune;
  return true;
}

/** 번개에 한 번 맞음. 방전되면 그 피해, 아니면 0 (쉬는 동안 맞은 피해도 모였다가 같이 터진다) */
export function addShock(s: TraitState, dealt: number, n = 1): number {
  const S = TRAITS.shock;
  s.shockT = S.forget;
  s.shock += n;
  s.shockSum += dealt;
  if (s.shock < S.hits || s.shockCd > 0) return 0;
  const out = s.shockSum * S.pct;
  s.shock = s.shockSum = 0;
  s.shockCd = S.gap;
  return out;
}

/** 시간이 흐름. 이번에 들어갈 화상 피해를 돌려준다 (없으면 0) */
export function tickTraits(s: TraitState, dt: number): number {
  if (dt <= 0) return 0;
  if (s.frozenT > 0) s.frozenT -= dt;
  if (s.immuneT > 0) s.immuneT -= dt;
  if (s.shockCd > 0) s.shockCd -= dt;
  if (s.coldT > 0 && (s.coldT -= dt) <= 0) s.cold = 0;
  if (s.shockT > 0 && (s.shockT -= dt) <= 0) s.shock = s.shockSum = 0;
  if (s.burnT <= 0) return 0;
  s.burnT -= dt;
  s.burnNext -= dt;
  if (s.burnNext > 1e-6) return 0;
  s.burnNext += TRAITS.burn.every;
  if (s.burnT < TRAITS.burn.every / 2) s.burnT = 0; // 마지막 한 번
  return s.burnHit;
}
