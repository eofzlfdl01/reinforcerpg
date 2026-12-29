// 무기가 지나간 자국: 날이 실제로 지나간 길(data/bladeTrail.ts)을 따라 띠를 그린다.
// 몸 뒤로 돌아간 부분은 캐릭터 뒤에, 앞부분은 앞에 (띠 두 장을 같은 모양으로 겹쳐 두고 투명도만 나눔).

import Phaser from 'phaser';
import { BLADE_SPIN, TRAIL_LOOK, WHIRL_TRAIL, type Swing, type SwingPath, type TrailLook } from '../data/bladeTrail';
import { ISO_UNIT } from './iso';

/** 지금 그려진 캐릭터 그림의 자리·방향 */
export interface BladeBase {
  /** 발 위치 (떠 있으면 그만큼 위) */
  x: number;
  y: number;
  back: boolean;
  flip: boolean;
  depth: number;
  /** 회전베기 중이면 지금까지 돈 바퀴 수 */
  turns: number | null;
}

const N = 26;
const TEX_KEY = 'fx_trail';
/** 띠에서 날 끝 선이 놓이는 자리 (그림의 위에서 이만큼, fx_sheets.py trail 과 같음) */
const EDGE = 0.1;
const rad = Math.PI / 180;

/** 띠 한 벌 (뒤·앞) */
class Ribbon {
  private ropes: Phaser.GameObjects.Rope[];
  constructor(scene: Phaser.Scene) {
    this.ropes = [0, 1].map(() => {
      const r = scene.add.rope(0, 0, TEX_KEY, undefined, Array.from({ length: N }, () => new Phaser.Math.Vector2())).setVisible(false);
      // 꼭짓점은 여기서 직접 놓는다 (두께가 자리마다 다름)
      r.dirty = false;
      return r;
    });
  }

  hide(): void {
    for (const r of this.ropes) r.setVisible(false);
  }

  /** at(t): 꼬리 0 → 날 1. [바깥 x, y, 안쪽 x, y, 앞쪽인지 0~1]. over = 앞쪽 띠를 얼마나 앞에 (몹 앞까지) */
  draw(look: TrailLook, alpha: number, depth: number, at: (t: number) => readonly [number, number, number, number, number], over = 0.05): void {
    this.ropes.forEach((r, side) => {
      r.setVisible(alpha > 0.01).setDepth(depth + (side ? over : -0.05));
      r.dirty = false;
    });
    for (let i = 0; i < N; i++) {
      const [ox, oy, ix, iy, front] = at(i / (N - 1));
      this.ropes.forEach((r, side) => {
        const v = i * 4;
        r.vertices[v] = ox;
        r.vertices[v + 1] = oy;
        r.vertices[v + 2] = ix;
        r.vertices[v + 3] = iy;
        const a = alpha * (side ? front : 1 - front);
        r.alphas[i * 2] = a;
        r.alphas[i * 2 + 1] = a;
        r.colors[i * 2] = look.edge;
        r.colors[i * 2 + 1] = look.wind;
      });
    }
  }
}

/** 두께: 꼬리는 가늘고, 날 쪽이 굵고, 맨 끝은 다시 살짝 오므라듦 */
const girth = (t: number) => Math.sqrt(t) * (t > 0.8 ? 1 - ((t - 0.8) / 0.2) ** 2 * 0.45 : 1);

/** 점들을 부드럽게 이은 길 위의 한 점과 나아가는 방향 (s: 0~1) */
function along(path: SwingPath, s: number): { x: number; y: number; dx: number; dy: number } {
  const P = path.pts;
  const u = Math.min(0.9999, Math.max(0, s)) * (P.length - 1);
  const i = Math.floor(u);
  const at = (f: number, k: 0 | 1) => {
    const p = (n: number) => P[Math.min(P.length - 1, Math.max(0, n))][k];
    return Phaser.Math.CatmullRom(f, p(i - 1), p(i), p(i + 1), p(i + 2));
  };
  const f = u - i;
  const g = f > 0.95 ? f - 0.05 : f;
  return { x: at(f, 0), y: at(f, 1), dx: at(g + 0.05, 0) - at(g, 0), dy: at(g + 0.05, 1) - at(g, 1) };
}

/** 길의 볼록한 쪽이 나아가는 방향의 왼쪽(-1)인지 오른쪽(1)인지 */
export function bulgeSide(path: SwingPath): 1 | -1 {
  const a = path.pts[0];
  const b = path.pts[path.pts.length - 1];
  const m = path.pts[path.pts.length >> 1];
  return (b[0] - a[0]) * (m[1] - a[1]) - (b[1] - a[1]) * (m[0] - a[0]) > 0 ? 1 : -1;
}

export class BladeTrail {
  private pool: Ribbon[] = [];
  private swings: { r: Ribbon; path: SwingPath; side: 1 | -1; look: TrailLook; flip: boolean; t: number }[] = [];
  private spin: { blade: Ribbon; gale: Ribbon; wind: Ribbon } | null = null;
  /** 방금 살을 벤 만큼 (1 → 0) */
  private bite = 0;
  /** 회전베기를 멈춘 뒤 잦아드는 정도 */
  private spinK = 0;
  private lastTurns = 0;
  private spinLook: TrailLook = TRAIL_LOOK.whirl;
  private spinRadius = 2;

  constructor(private scene: Phaser.Scene) {}

  private get ok(): boolean {
    return this.scene.textures.exists(TEX_KEY) && this.scene.game.renderer.type === Phaser.WEBGL;
  }

  /** 한 번 휘두른 자국 */
  swing(base: BladeBase, swing: Swing | undefined, look: TrailLook): void {
    if (!swing || !this.ok) return;
    const path = swing[base.back ? 'b' : 'f'];
    this.swings.push({ r: this.pool.pop() ?? new Ribbon(this.scene), path, side: bulgeSide(path), look, flip: base.flip, t: 0 });
  }

  /** 회전베기 모습 (레벨·범위에 따라) */
  setSpin(look: TrailLook, radius: number): void {
    this.spinLook = look;
    this.spinRadius = radius;
  }

  /** 회전베기가 몹을 벴다: 자국이 순간 굵고 진해진다 */
  spinHit(): void {
    this.bite = 1;
  }

  update(dt: number, base: BladeBase): void {
    for (let i = this.swings.length - 1; i >= 0; i--) {
      const s = this.swings[i];
      s.t += dt;
      const k = s.t / s.look.life;
      if (k >= 1) {
        s.r.hide();
        this.pool.push(s.r);
        this.swings.splice(i, 1);
        continue;
      }
      // 꼬리부터 지워지며 날 쪽으로 모인다. 두께는 꼬리가 가늘고 날 쪽이 굵게
      const tail = k * 0.88;
      const m = s.flip ? -1 : 1;
      s.r.draw(s.look, s.look.alpha * Math.pow(1 - k, 0.6), base.depth, (t) => {
        const p = along(s.path, tail + (1 - tail) * t);
        const w = (s.look.width * girth(t) * s.side) / (Math.hypot(p.dx, p.dy) || 1);
        // 바깥(볼록한 쪽)으로 살짝, 나머지는 안쪽으로
        const nx = -p.dy * w;
        const ny = p.dx * w;
        return [base.x + (p.x + nx * EDGE * 2) * m, base.y + p.y + ny * EDGE * 2, base.x + (p.x - nx * (1 - EDGE * 2)) * m, base.y + p.y - ny * (1 - EDGE * 2), s.path.front ? 1 : 0];
      });
    }
    this.updateSpin(dt, base);
  }

  private updateSpin(dt: number, base: BladeBase): void {
    const on = base.turns !== null && this.ok;
    if (on) {
      this.lastTurns = base.turns!;
      this.spinK = 1;
      this.spin ??= { blade: new Ribbon(this.scene), gale: new Ribbon(this.scene), wind: new Ribbon(this.scene) };
    } else this.spinK = Math.max(0, this.spinK - dt / this.spinLook.life);
    this.bite = Math.max(0, this.bite - dt * WHIRL_TRAIL.fade);
    const S = this.spin;
    if (!S) return;
    if (this.spinK <= 0) {
      S.blade.hide();
      S.gale.hide();
      S.wind.hide();
      return;
    }
    const L = this.spinLook;
    const W = WHIRL_TRAIL;
    // 그림은 한 바퀴에 8장뿐이라 날 자리(장면 번호)에서 크게 벗어나지 않게 조금만 앞뒤로 움직인다
    const step = this.lastTurns * BLADE_SPIN.frames;
    const f = step - Math.floor(step);
    const head = BLADE_SPIN.start - (360 / BLADE_SPIN.frames) * (Math.floor(step) - 0.25 + f * 0.5);
    const grown = Math.min(1, this.lastTurns / 0.6);
    const ring = (R: number, cy: number, arc: number, lag: number, width: number) => (t: number) => {
      const a = (head + lag + arc * grown * (1 - t)) * rad;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const r1 = R - width * girth(t);
      return [base.x + c * R, base.y + cy + s * R * 0.5, base.x + c * r1, base.y + cy + s * r1 * 0.5, Math.min(1, Math.max(0, s * 4 + 0.5))] as const;
    };
    const hit = 1 + W.hit * this.bite;
    S.blade.draw(L, Math.min(1, L.alpha * hit) * this.spinK, base.depth, ring(BLADE_SPIN.r + W.bladeOut, BLADE_SPIN.cy, W.arc, 0, L.width * hit));
    S.gale.draw(L, Math.min(1, L.alpha * W.galeAlpha * hit) * this.spinK, base.depth, ring(this.spinRadius * ISO_UNIT * W.galeR, W.galeY, W.galeArc, W.galeLag, W.galeWidth * hit), W.galeOver);
    S.wind.draw({ ...L, edge: L.wind }, L.alpha * W.windAlpha * this.spinK, base.depth - 0.2, ring(this.spinRadius * ISO_UNIT, W.windY, W.windArc, W.windLag, W.windWidth));
  }
}
