// 몬스터 무리 생성·리젠 (설계서 7장 리젠). 순수 로직.
// 성능을 위해 플레이어 근처의 무리만 실제로 만든다 (디아블로 방식):
//  - 가까워지면(activateRange) 무리가 생기고, 멀어지면(deactivateRange) 잠시 치운다 (다시 오면 남은 수만큼 다시 생김)
//  - 무리를 전멸시키면 그 지점은 respawnInterval × respawnMul 뒤에 다시 채워진다 (필드·균열은 사실상 안 채워짐)
// [ONLINE] 온라인에서는 서버가 몹 생성을 결정하고 모든 플레이어에게 알려야 한다.

import { SPAWN } from '../data/spawn';
import { MONSTERS, type MonsterId } from '../data/monsters';
import { isWalkable, type Grid } from './collision';
import { randInt, randRange, weightedPick, type Rng } from './rng';
import type { Vec2 } from './vec';

export interface SpawnRequest {
  pointIndex: number;
  monsterId: MonsterId;
  positions: Vec2[];
}

interface PointState {
  pos: Vec2;
  /** 지금 무리가 실제로 있는지 */
  active: boolean;
  /** 전멸 후 다시 채워질 시각 (초). null이면 채워져 있음 */
  respawnAt: number | null;
  /** 멀어져서 치운 무리: 다시 만들 때 같은 몹, 남은 수만큼 */
  kept: { id: MonsterId; n: number } | null;
}

export interface PointSnapshot {
  pos: Vec2;
  dead?: boolean;
  kept?: { id: MonsterId; n: number };
}

export interface SpawnUpdate {
  spawn: SpawnRequest[];
  /** 멀어져서 치울 지점 */
  despawn: number[];
}

export class Spawner {
  private points: PointState[];

  constructor(
    points: Vec2[],
    private grid: Grid,
    private rng: Rng,
    private packWeights: Partial<Record<MonsterId, number>>,
    /** 무리 크기 배율 */
    private packMul = 1,
    /** 리젠 간격 배율 (균열은 매우 커서 다시 안 생김) */
    private respawnMul = 1,
  ) {
    this.points = points.map((p) => ({ pos: p, active: false, respawnAt: null, kept: null }));
  }

  /** 마을 포탈로 잠깐 떠날 때: 지점마다 상태 저장 (전멸 / 남은 몹 / 아직 안 만남) */
  snapshot(aliveAt: (i: number) => number, kindAt: (i: number) => MonsterId | null): PointSnapshot[] {
    return this.points.map((pt, i) => {
      if (pt.active) {
        const n = aliveAt(i);
        const id = kindAt(i);
        return n > 0 && id ? { pos: pt.pos, kept: { id, n } } : { pos: pt.pos, dead: true };
      }
      if (pt.respawnAt !== null) return { pos: pt.pos, dead: true };
      return { pos: pt.pos, kept: pt.kept ?? undefined };
    });
  }

  /** 포탈로 돌아왔을 때: 저장한 상태 그대로 */
  restore(snap: PointSnapshot[]): void {
    snap.forEach((s, i) => {
      const pt = this.points[i];
      if (!pt) return;
      if (s.dead) pt.respawnAt = Number.POSITIVE_INFINITY;
      else if (s.kept) pt.kept = { ...s.kept };
    });
  }

  /** 아직 전멸시키지 않은 무리 자리 (균열: 다 잡으면 보스) */
  remaining(): Vec2[] {
    return this.points.filter((pt) => pt.respawnAt === null).map((pt) => pt.pos);
  }

  get pointCount(): number {
    return this.points.length;
  }

  pointPos(i: number): Vec2 {
    return this.points[i].pos;
  }

  /**
   * @param now 경과 시간 (초)
   * @param aliveAt i번 지점 출신으로 살아있는 몹 수
   * @param nearAt i번 지점 무리 중 플레이어를 쫓아와 가까이 있는 몹이 있는지 (있으면 치우지 않음)
   */
  update(now: number, player: Vec2, aliveAt: (i: number) => number, nearAt: (i: number) => boolean = () => false, kindAt: (i: number) => MonsterId | null = () => null): SpawnUpdate {
    const out: SpawnUpdate = { spawn: [], despawn: [] };
    const on2 = SPAWN.activateRange ** 2;
    const off2 = SPAWN.deactivateRange ** 2;
    const near2 = SPAWN.minDistanceFromPlayer ** 2;
    for (let i = 0; i < this.points.length; i++) {
      const pt = this.points[i];
      const d2 = (pt.pos.x - player.x) ** 2 + (pt.pos.y - player.y) ** 2;
      if (pt.active) {
        if (aliveAt(i) === 0) {
          // 전멸: 일정 시간 뒤 다시 채움
          pt.active = false;
          pt.respawnAt = now + randRange(this.rng, SPAWN.respawnInterval.min, SPAWN.respawnInterval.max) * this.respawnMul;
        } else if (d2 > off2 && !nearAt(i)) {
          // 멀어짐: 치웠다가 다시 오면 새로 만든다
          pt.active = false;
          const id = kindAt(i);
          pt.kept = id ? { id, n: aliveAt(i) } : null;
          out.despawn.push(i);
        }
        continue;
      }
      if (pt.respawnAt !== null) {
        if (now < pt.respawnAt) continue;
        if (d2 < near2) continue; // 눈앞에서 갑자기 생기지 않게
        pt.respawnAt = null;
      }
      if (d2 < on2) {
        pt.active = true;
        out.spawn.push(this.makePack(i));
      }
    }
    return out;
  }

  private makePack(i: number): SpawnRequest {
    const kept = this.points[i].kept;
    this.points[i].kept = null;
    const monsterId = kept ? kept.id : weightedPick(this.rng, this.packWeights as Record<MonsterId, number>);
    const data = MONSTERS[monsterId];
    const n = kept ? kept.n : Math.max(1, Math.round(randInt(this.rng, data.packSize.min, data.packSize.max) * this.packMul));
    const center = this.points[i].pos;
    const positions: Vec2[] = [];
    for (let k = 0; k < n; k++) {
      let p = center;
      for (let t = 0; t < 10; t++) {
        const ang = randRange(this.rng, 0, Math.PI * 2);
        const r = randRange(this.rng, 0, SPAWN.packSpread * Math.sqrt(this.packMul));
        const cand = { x: center.x + Math.cos(ang) * r, y: center.y + Math.sin(ang) * r };
        if (isWalkable(this.grid, cand.x, cand.y)) {
          p = cand;
          break;
        }
      }
      positions.push({ x: p.x, y: p.y });
    }
    return { pointIndex: i, monsterId, positions };
  }
}
