// 어려움 필드: 여러 보스가 같이 쓰는 기술의 다른 대본 (유저 결정 2027-01-01: 개수가 아니라 피하는 법이 달라지게). 수치는 data/hardSkills.ts.
// 웅덩이·졸개·알·바위비는 조금만 달라서 WorldScene.onPattern 에 있다. null 을 돌려주면 일반 대본이 이어진다.
// 규칙: 피해는 일반과 같고, 이동기 없이 걸어서 피할 수 있게 (tests/hardSkills.test.ts).
// [ONLINE] 기술 시작·자리는 서버가 정하고, 화면은 이 대본으로 그린다.

import { LASH } from '../../data/bossSkills';
import { HARD_SHARED as H } from '../../data/hardSkills';
import { BOSS_PATTERNS as P, boltOf, type BossPatternId, type Element } from '../../data/monsters';
import { sfx } from '../../audio/sfx';
import { nearSeg } from '../../core/bossKit';
import { normalize, type Vec2 } from '../../core/vec';
import type { Monster } from '../../entities/Monster';
import { isoX, isoY } from '../../render/iso';
import { LAYER } from '../../render/layers';
import type { BossSkills } from '../bossSkills';

type Move = (m: Monster) => { duration: number } | null;
const DEG = Math.PI / 180;
const TOAST = '#e0c8a0';
const turn = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const warnKind = (el: Element): 'fire' | 'cold' | 'poison' => (el === 'cold' || el === 'fire' ? el : 'poison');

export function hardMoves(s: BossSkills): Partial<Record<BossPatternId, Move>> {
  const h = s.h;
  const midDamage = (m: Monster): number => (m.damageMin + m.damageMax) / 2;
  /** from 에서 dir 쪽으로 걸을 수 있는 데까지 (want 칸까지) */
  const room = (from: Vec2, dir: Vec2, want: number): number => {
    let len = 0;
    while (len < want && s.ok(from.x + dir.x * (len + 1), from.y + dir.y * (len + 1))) len += 0.5;
    return Math.min(len, want);
  };

  /** 돌진: 내 옆까지 달려와 미끄러지며 한 번 꺾는다 */
  const charge: Move = (m) => {
    const c = P.charge;
    const p = h.player;
    const leg = (n: number): void => {
      if (!m.alive) return;
      const from = { x: m.x, y: m.y };
      const dir = normalize(p.x - m.x, p.y - m.y);
      const len = room(from, dir, n ? c.length : Math.min(c.length, Math.hypot(p.x - m.x, p.y - m.y) + H.charge.past));
      const dur = Math.max(0.1, len / c.speed);
      const warn = n ? H.charge.turn : c.warn;
      m.look(dir.x, dir.y);
      m.castMove('charge', 'a1', warn + dur * 0.6);
      h.hazards.telegraphLane([{ ...from, a: Math.atan2(dir.y, dir.x), len, half: c.width / 2 + 0.2 }], warn, () => {
        if (!m.alive) return;
        sfx.monsterCast();
        let hit = false;
        s.run(m, (_dt, t) => {
          const k = Math.min(1, t / dur);
          m.place(from.x + dir.x * len * k, from.y + dir.y * len * k);
          if (!hit && h.inside(m.x, m.y, c.width / 2 + 0.3)) {
            hit = true;
            h.hurt(m, c.damageMul, 'physical');
          }
          if (k < 1) return true;
          h.effects.dustBurst(isoX(m.x, m.y), isoY(m.x, m.y), n ? 8 : 16);
          if (n) m.hold(0.3);
          else leg(1);
          return false;
        });
      });
    };
    s.once('hard.charge', '달려오다가 꺾는다! 끝까지 지켜봐라!', TOAST);
    leg(0);
    return { duration: c.warn + H.charge.turn + (2 * c.length) / c.speed + 0.4 };
  };

  /** 도약: 뛰어오른 뒤 공중에서 내가 옮겨 간 자리를 다시 노린다 */
  const leapAt: Move = (m) => {
    const c = P.leapAt;
    const q = H.leapAt;
    const p = h.player;
    const from = { x: m.x, y: m.y };
    const a = { x: p.x, y: p.y };
    const mid = { x: from.x + (a.x - from.x) * 0.45, y: from.y + (a.y - from.y) * 0.45 };
    let to: Vec2 | null = null;
    const clear = h.hazards.telegraph([{ ...a, r: c.radius }], c.warn, () => {});
    const end = q.look + q.lock;
    m.castMove('leapAt', 'a2', q.look + 0.25);
    s.once('hard.leap', '공중에서 다시 노린다! 그림자가 바뀐 뒤에 피해라!', TOAST);
    s.run(m, (_dt, t) => {
      if (t < q.look - 0.25) return true;
      if (!to && t >= q.look) {
        clear();
        to = { x: p.x, y: p.y };
        const at = to;
        m.look(at.x - m.x, at.y - m.y);
        h.hazards.telegraph([{ ...at, r: c.radius }], q.lock, () => {
          if (!m.alive) return;
          m.place(at.x, at.y);
          m.rise = 0;
          s.boom(at.x, at.y, c.radius, 0xffa040);
          if (h.inside(at.x, at.y, c.radius)) h.hurt(m, c.damageMul, 'physical');
        });
      }
      if (t < q.look) {
        // 뛰어오른다
        const k = (t - q.look + 0.25) / 0.25;
        if (m.rise === 0) {
          sfx.swing();
          h.effects.dustBurst(isoX(from.x, from.y), isoY(from.x, from.y), 8);
        }
        m.rise = Math.max(0.01, q.high * (1 - (1 - k) ** 2));
        if (s.ok(mid.x, mid.y)) m.place(from.x + (mid.x - from.x) * k, from.y + (mid.y - from.y) * k);
        return true;
      }
      const left = end - t;
      if (left <= 0) return false;
      if (left > q.drop) {
        m.rise = q.high + Math.sin(t * 9) * 3; // 허공에서 맴돈다
        return true;
      }
      const k = 1 - left / q.drop;
      const at = to!;
      m.place(m.x + (at.x - m.x) * k * 0.5, m.y + (at.y - m.y) * k * 0.5);
      m.rise = Math.max(0.01, q.high * (1 - k * k));
      return true;
    }, () => {
      m.rise = 0;
    });
    return { duration: end + 0.35 };
  };

  /** 둘레 찍기: 반은 고리 모양 (안으로 붙어야 안 맞는다) */
  const slam: Move = (m) => {
    if (h.rng.next() >= H.slam.ring) return null;
    const c = P.slam;
    const { x, y } = m;
    const p = h.player;
    m.castMove('slam', 'a2', c.warn);
    s.once('hard.slam', '고리 모양이면 안으로 붙어라!', TOAST);
    h.hazards.telegraphRing(x, y, H.slam.outer, c.warn, () => {
      if (!m.alive) return;
      s.boomRing(x, y, H.slam.outer * H.slam.hole, H.slam.outer, 0xff6030);
      if (h.inside(x, y, H.slam.outer) && Math.hypot(p.x - x, p.y - y) > H.slam.outer * H.slam.hole) h.hurt(m, c.damageMul, 'physical');
    });
    return { duration: c.warn + 0.3 };
  };

  /** 부채꼴 탄: 날아오다 허공에 멈췄다가 나를 다시 겨눈다 */
  const volley: Move = (m) => {
    const c = P.volley;
    const p = h.player;
    m.castMove('volley', null, 0.45);
    s.once('hard.volley', '멈춘 탄이 다시 나를 겨눈다!', TOAST);
    s.after(m, 0.45, () => {
      const base = Math.atan2(p.y - m.y, p.x - m.x);
      const spread = c.spreadDeg * DEG;
      const at = Math.min(0.75, Math.max(0.25, (Math.hypot(p.x - m.x, p.y - m.y) * H.volley.part) / c.speed));
      const once = { hit: false };
      for (let i = 0; i < c.count; i++) {
        const a = base - spread / 2 + (spread * i) / (c.count - 1);
        h.hazards.shoot(m.x, m.y, { x: Math.cos(a), y: Math.sin(a) }, boltOf(m.data.id, m.element) ?? c.projectile, c.speed, midDamage(m) * 0.8, m.element, undefined, once, {
          at, wait: H.volley.wait, speed: H.volley.speed, life: 1.4, aim: (x, y) => normalize(p.x - x, p.y - y),
        });
      }
      sfx.swing();
    });
    return { duration: 0.8 };
  };

  /** 사방 탄: 멀리 나갔다가 되돌아온다. 보스 곁까지 오면 스러진다 */
  const ring: Move = (m) => {
    const c = P.ring;
    m.castMove('ring', null, 0.6);
    s.once('hard.ring', '나갔던 탄이 되돌아온다!', TOAST);
    const { x, y } = m;
    h.hazards.telegraph([{ x, y, r: 1.2 }], 0.6, () => {
      if (!m.alive) return;
      const once = { hit: false };
      for (let i = 0; i < c.count; i++) {
        const a = (i / c.count) * Math.PI * 2;
        h.hazards.shoot(x, y, { x: Math.cos(a), y: Math.sin(a) }, boltOf(m.data.id, m.element) ?? c.projectile, c.speed, midDamage(m) * 0.8, m.element, undefined, once, {
          at: H.ring.far / c.speed, wait: H.ring.wait, speed: c.speed, life: (H.ring.far - H.ring.near) / c.speed, aim: (px, py) => normalize(x - px, y - py),
        });
      }
      sfx.monsterCast();
    }, warnKind(m.element));
    return { duration: 1 };
  };

  /** 땅속 기습: 솟은 뒤 흙이 바깥 고리로 쏟아진다. 솟는 것은 일반 대본 그대로 */
  const burrow: Move = (m) => {
    const c = P.burrow;
    const q = H.burrow;
    const p = h.player;
    const { x, y } = p;
    s.once('hard.burrow', '솟은 뒤에는 바깥이 무너진다! 다시 안으로!', TOAST);
    s.after(m, c.warn - q.early, () => h.hazards.telegraphRing(x, y, q.outer, q.next + q.early, () => {
      if (!m.alive) return;
      s.boomRing(x, y, q.outer * H.slam.hole, q.outer, 0xc09060, false);
      for (let i = 0; i < 12; i++) s.burst(x + Math.cos(i * 0.5236) * q.outer * 0.76, y + Math.sin(i * 0.5236) * q.outer * 0.76, 'sand', 5);
      if (h.inside(x, y, q.outer) && Math.hypot(p.x - x, p.y - y) > q.outer * H.slam.hole) h.hurt(m, q.damageMul, 'physical');
    }));
    return null;
  };

  /** 숨결: 세 갈래가 먼저 얼고, 이어서 그 사이가 언다 */
  const breath: Move = (m) => {
    const c = P.breath;
    const q = H.breath;
    const p = h.player;
    const el = warnKind(m.element);
    const half = q.halfDeg * DEG;
    const { x, y } = m;
    const base = Math.atan2(p.y - y, p.x - x);
    const R = c.length + 1.1;
    m.castMove('breath', 's2', c.warn);
    s.once('hard.breath', '갈래 사이로! 곧 그 사이가 언다!', TOAST);
    const wave = (ks: number[], warn: number): void => {
      ks.forEach((k, i) => {
        const a = base + k * half * 2;
        h.hazards.telegraphCone(x, y, R, a, half, warn, () => {
          if (!m.alive) return;
          const spots: Vec2[] = [];
          for (let d = 1.6; d < R; d += 1.15) spots.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d });
          if (el === 'cold') s.fx.breath(x, y, a, half, R, spots);
          else for (const v of spots) s.burst(v.x, v.y, el, 5);
          if (i) return;
          // 갈래 여럿에 걸쳐도 한 번만
          sfx.cast(el === 'cold' ? 'cold' : 'fire');
          const d = Math.hypot(p.x - x, p.y - y);
          const at = Math.atan2(p.y - y, p.x - x);
          if (!p.alive || p.isAirborne || d > R + p.radius || !ks.some((n) => Math.abs(turn(at - base - n * half * 2)) * d <= half * d + p.radius * 0.5)) return;
          h.hurt(m, c.damageMul, m.element === 'physical' ? 'cold' : m.element);
          if (el === 'cold') h.chill(c.slowPct, c.slowDur);
        }, el);
      });
    };
    wave([0, -2, 2], c.warn);
    s.after(m, c.warn, () => wave([-1, 1], q.next));
    return { duration: c.warn + q.next + 0.35 };
  };

  /** 줄기 솟기: 나를 향해 휘며 쫓아온다 */
  const rootLine: Move = (m) => {
    const c = P.rootLine;
    const q = H.rootLine;
    const p = h.player;
    let a = Math.atan2(p.y - m.y, p.x - m.x);
    const at = { x: m.x + Math.cos(a) * 1.5, y: m.y + Math.sin(a) * 1.5 };
    let k = 0;
    m.castMove('rootLine', 's1', q.warn);
    s.once('hard.root', '뿌리가 휘어서 쫓아온다! 옆으로 계속 걸어라!', TOAST);
    s.run(m, (_dt, t) => {
      while (k < c.count && t >= k * q.step) {
        if (k) {
          const to = turn(Math.atan2(p.y - at.y, p.x - at.x) - a);
          a += Math.max(-q.turnDeg * DEG, Math.min(q.turnDeg * DEG, to));
          at.x += Math.cos(a) * c.spacing;
          at.y += Math.sin(a) * c.spacing;
        }
        k++;
        const { x, y } = at;
        if (!s.ok(x, y)) return false;
        h.hazards.telegraph([{ x, y, r: c.radius }], q.warn, () => {
          if (!m.alive) return;
          s.boom(x, y, c.radius, m.element === 'cold' ? 0x90c8ff : 0x90ff40);
          if (m.element === 'cold') s.iceBloom(x, y, c.radius);
          else s.rootUp(x, y, c.radius);
          if (h.inside(x, y, c.radius)) h.hurt(m, c.damageMul, 'physical');
        }, m.element === 'cold' ? 'cold' : 'root');
      }
      return k < c.count;
    });
    return { duration: q.warn + c.count * q.step + 0.2 };
  };

  /** 끌어당기기: 빗나간 줄이 땅에 남는다. 밟으면 끌려간다 */
  const pull: Move = (m) => {
    const c = P.pull;
    const p = h.player;
    m.castMove('pull', null, c.warn);
    const from = { x: m.x, y: m.y };
    const dir = normalize(p.x - m.x, p.y - m.y);
    let len = 0;
    while (len < c.length && s.ok(from.x + dir.x * (len + 1), from.y + dir.y * (len + 1))) len += 1;
    h.hazards.telegraphLane([{ ...from, a: Math.atan2(dir.y, dir.x), len, half: c.width / 2 + 0.15 }], c.warn, () => {
      if (!m.alive) return;
      sfx.swing();
      const along = Math.max(0, Math.min(c.length, (p.x - from.x) * dir.x + (p.y - from.y) * dir.y));
      const hit = h.inside(from.x + dir.x * along, from.y + dir.y * along, c.width / 2 + 0.3);
      if (hit) h.hurt(m, c.damageMul, 'physical');
      s.lash(m, dir, len, hit, 1.6);
      if (hit || len < 2) return;
      s.once('hard.pull', '줄이 땅에 남았다! 밟으면 끌려간다!', TOAST);
      strip(m, { x: from.x + dir.x * 1.2, y: from.y + dir.y * 1.2 }, { x: from.x + dir.x * len, y: from.y + dir.y * len });
    });
    return { duration: c.warn + 0.4 };
  };

  /** 땅에 늘어진 혀·붕대 한 줄 */
  const strip = (m: Monster, a: Vec2, b: Vec2): void => {
    const c = P.pull;
    const q = H.pull;
    const p = h.player;
    const L = m.data.id === 'giantToad' ? LASH.tongue : LASH.wrap;
    const g = h.scene.add.graphics().setDepth(LAYER.decal + 42);
    const inWay = (x: number, y: number): boolean => nearSeg({ x, y }, a, b) <= q.half + 0.3;
    s.danger.add(inWay);
    const N = 22;
    const n = normalize(-(b.y - a.y), b.x - a.x);
    s.run(m, (_dt, t) => {
      const on = Math.min(1, t / 0.15, (q.stay - t) / 0.3);
      if (on <= 0 && t > 0.2) return false;
      const pts: Vec2[] = [];
      for (let i = 0; i <= N; i++) {
        const k = i / N;
        const v = Math.sin(k * 9 + t * 2.2) * 0.13 * Math.sin(k * Math.PI);
        const x = a.x + (b.x - a.x) * k + n.x * v;
        const y = a.y + (b.y - a.y) * k + n.y * v;
        pts.push({ x: isoX(x, y), y: isoY(x, y) });
      }
      g.clear().setAlpha(on);
      const draw = (color: number, w: number, dy: number, al = 1): void => {
        g.lineStyle(w, color, al).beginPath().moveTo(pts[0].x, pts[0].y + dy);
        for (const v of pts) g.lineTo(v.x, v.y + dy);
        g.strokePath();
      };
      draw(0xb03020, 30 + Math.sin(t * 7) * 3, 0, 0.16); // 밟지 말라는 붉은 기운
      draw(L.edge, 14, 2);
      draw(L.body, 10, 0);
      draw(L.shine, 3, -2, 0.8);
      if (L.strip) {
        g.lineStyle(1.2, L.edge, 0.7);
        for (let i = 1; i < N; i++) g.lineBetween(pts[i].x - 3, pts[i].y - 5, pts[i].x + 3, pts[i].y + 5);
      }
      if (t > 0.25 && p.alive && !p.isAirborne && nearSeg(p, a, b) <= q.half + p.radius * 0.5) {
        const to = normalize(p.x - m.x, p.y - m.y);
        h.hurt(m, c.damageMul * 0.5, 'physical');
        s.lash(m, to, Math.hypot(p.x - m.x, p.y - m.y), true, 1.6);
        return false;
      }
      return true;
    }, () => {
      g.destroy();
      s.danger.delete(inWay);
    });
  };

  return { charge, leapAt, slam, volley, ring, burrow, breath, rootLine, pull };
}
