// 몬스터 무리 리젠 규칙 (설계서 7장 리젠). 순수 로직.
// 무리가 전멸하면 30~60초 뒤, 플레이어 시야 밖일 때 같은 지점에 다시 생긴다.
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
  /** 다음 리젠 예정 시각 (초). null이면 예정 없음 */
  respawnAt: number | null;
}

export class Spawner {
  private points: PointState[];

  constructor(
    points: Vec2[],
    private grid: Grid,
    private rng: Rng,
    private packWeights: Partial<Record<MonsterId, number>>,
    private maxMonsters: number,
    /** 무리 크기 배율 (균열) */
    private packMul = 1,
    /** 리젠 간격 배율 */
    private respawnMul = 1,
  ) {
    this.points = points.map((p) => ({ pos: p, respawnAt: null }));
  }

  get pointCount(): number {
    return this.points.length;
  }

  pointPos(i: number): Vec2 {
    return this.points[i].pos;
  }

  /** 게임 시작 시 모든 지점에 무리 배치 */
  initialRequests(): SpawnRequest[] {
    return this.points.map((_, i) => this.makePack(i));
  }

  /**
   * @param now 경과 시간 (초)
   * @param aliveAt i번 지점 출신으로 살아있는 몹 수
   */
  update(now: number, player: Vec2, aliveAt: (i: number) => number, totalAlive: number): SpawnRequest[] {
    const out: SpawnRequest[] = [];
    let total = totalAlive;
    for (let i = 0; i < this.points.length; i++) {
      const pt = this.points[i];
      if (aliveAt(i) > 0) {
        pt.respawnAt = null;
        continue;
      }
      if (pt.respawnAt === null) {
        pt.respawnAt = now + randRange(this.rng, SPAWN.respawnInterval.min, SPAWN.respawnInterval.max) * this.respawnMul;
        continue;
      }
      if (now < pt.respawnAt) continue;
      const dx = pt.pos.x - player.x;
      const dy = pt.pos.y - player.y;
      if (dx * dx + dy * dy < SPAWN.minDistanceFromPlayer ** 2) continue; // 시야 안이면 보류
      if (total >= this.maxMonsters) continue;
      const req = this.makePack(i);
      total += req.positions.length;
      pt.respawnAt = null;
      out.push(req);
    }
    return out;
  }

  private makePack(i: number): SpawnRequest {
    const monsterId = weightedPick(this.rng, this.packWeights as Record<MonsterId, number>);
    const data = MONSTERS[monsterId];
    const n = Math.round(randInt(this.rng, data.packSize.min, data.packSize.max) * this.packMul);
    const center = this.points[i].pos;
    const positions: Vec2[] = [];
    for (let k = 0; k < n; k++) {
      let p = center;
      for (let t = 0; t < 10; t++) {
        const ang = randRange(this.rng, 0, Math.PI * 2);
        const r = randRange(this.rng, 0, SPAWN.packSpread);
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
