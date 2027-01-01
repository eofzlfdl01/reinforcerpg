// 1장 보스들의 새 기술 (유저 결정 2027-01-01): 숲의 타락자 넷, 늑대 군주 하나, 썩은 마녀 하나. 수치는 data/bossSkills.ts.
// 규칙: 몸짓 + 바닥 표시, 이동기 없이 걸어서 피할 수 있게 (tests/bossDodge.test.ts).
// [ONLINE] 기술 시작·자리는 서버가 정하고, 화면은 이 대본으로 그린다.

import Phaser from 'phaser';
import { BOSS_FX as F } from '../../data/bossFx';
import { BOSS_SKILLS as K } from '../../data/bossSkills';
import { MONSTERS, type BossPatternId } from '../../data/monsters';
import { sfx } from '../../audio/sfx';
import { fruitSpots, gapAngle, partHp, snapDist } from '../../core/bossKit';
import { moveWithCollision } from '../../core/collision';
import { randRange } from '../../core/rng';
import { normalize, type Vec2 } from '../../core/vec';
import type { Monster } from '../../entities/Monster';
import { Settings } from '../../game/settings';
import { isoX, isoY } from '../../render/iso';
import { LAYER } from '../../render/layers';
import type { BossSkills } from '../bossSkills';

type Move = (m: Monster) => { duration: number };
const DEG = Math.PI / 180;
const WOOD = 0x9a7a48;
const turn = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export function act1Moves(s: BossSkills): Partial<Record<BossPatternId, Move>> {
  const h = s.h;

  /** 두 겹 내려찍기: 안쪽이 터지고, 한 번 더 찍으면 바깥 고리에서 뿌리가 솟는다 */
  const doubleSlam: Move = (m) => {
    const c = s.k(m, 'doubleSlam');
    const swap = h.rng.next() < c.swap; // 어려움: 바깥이 먼저 터지기도 한다
    const p = h.player;
    const { x, y } = m;
    m.castMove('doubleSlam', 'a2', c.warn);
    s.once('doubleSlam', c.swap ? '어디가 먼저 터지는지 바닥을 봐라!' : '안쪽 다음은 바깥쪽! 나갔다가 다시 들어와라!', '#ffd090');
    const inner = (warn: number, then: () => void): unknown => h.hazards.telegraph([{ x, y, r: c.inner }], warn, () => {
      if (!m.alive) return;
      s.boom(x, y, c.inner, 0xff6030);
      if (h.inside(x, y, c.inner)) h.hurt(m, c.damageMul, 'physical');
      then();
    });
    const outer = (warn: number, then: () => void): void => h.hazards.telegraphRing(x, y, c.outer, warn, () => {
      if (!m.alive) return;
      s.boomRing(x, y, c.inner, c.outer, WOOD, false);
      const n = Settings.quality === 'low' ? 9 : 14;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + randRange(h.rng, -0.1, 0.1);
        const r = (c.inner + c.outer) / 2 + (i % 2 ? 0.45 : -0.35);
        const q = { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r };
        if (s.ok(q.x, q.y)) s.rootUp(q.x, q.y, randRange(h.rng, 0.75, 1.05));
      }
      if (h.inside(x, y, c.outer) && Math.hypot(p.x - x, p.y - y) > c.inner) h.hurt(m, c.outerMul, 'physical');
      then();
    });
    (swap ? outer : inner)(c.warn, () => m.castMove('doubleSlam', 'a2', c.next));
    s.after(m, c.warn - c.early, () => (swap ? inner : outer)(c.next + c.early, () => m.hold(0.25 + c.tired)));
    return { duration: c.warn + c.next + 0.3 };
  };

  /** 썩은 열매: 땅을 쿵 치면 열매가 우수수 떨어지고, 부풀다가 한꺼번에 터진다. 부푸는 동안 보스는 계속 때린다 */
  const rotFruit: Move = (m) => {
    const c = s.k(m, 'rotFruit');
    const spots = fruitSpots(h.rng, h.player, m, (x, y) => s.ok(x, y));
    m.castMove('rotFruit', 'a2', c.cast);
    m.rest(c.burst + (c.turns - 1) * c.every + 0.4);
    sfx.monsterCast();
    s.after(m, c.cast, () => {
      h.shake(false);
      sfx.heavyHit();
      h.effects.dustBurst(isoX(m.x, m.y), isoY(m.x, m.y), 10);
    });
    s.once('rotFruit', c.turns > 1 ? '두 번에 나뉘어 터진다! 터진 자리로 옮겨라!' : '열매가 터지기 전에 열매 사이로!', '#d8d080');
    const [lo, hi] = c.land;
    for (const q of spots) {
      const land = randRange(h.rng, lo, hi);
      const burst = c.burst + (q.turn % c.turns) * c.every;
      s.fx.fruit(q.x, q.y, land, burst);
      // 떨어지기 조금 전부터 바닥이 물든다
      s.after(m, land - 0.25, () => h.hazards.telegraph([{ x: q.x, y: q.y, r: c.radius }], burst - land + 0.25, () => {
        if (!m.alive) return;
        h.effects.hitBurst(isoX(q.x, q.y), isoY(q.x, q.y), 'goo', 5);
        h.effects.shockwave(isoX(q.x, q.y), isoY(q.x, q.y), c.radius, 0x8a9040, 0.3);
      }, 'poison'));
      s.after(m, land, () => h.effects.dustBurst(isoX(q.x, q.y), isoY(q.x, q.y), 3));
    }
    for (let n = 0; n < c.turns; n++) s.after(m, c.burst + n * c.every, () => {
      h.shake(true);
      sfx.gore();
      sfx.heavyHit();
      // 여러 개에 닿아도 한 번만
      if (spots.some((q) => q.turn % c.turns === n && h.inside(q.x, q.y, c.radius))) h.hurt(m, c.damageMul, 'poison');
    });
    return { duration: c.cast + 0.25 };
  };

  /** 옭아매는 덩굴: 덩굴이 몸에 감긴다. 둘레 밖까지 달아나면 끊기고, 못 끊으면 조여든다. 묶인 동안 보스는 계속 때린다 */
  const bind: Move = (m) => {
    const c = s.k(m, 'bind');
    let open: number | null = null; // 어려움: 이쪽 둘레로만 끊긴다 (방향)
    let arc: Phaser.GameObjects.Graphics | null = null;
    const p = h.player;
    const g = h.scene.add.graphics().setDepth(LAYER.decal + 40);
    let coil: Phaser.GameObjects.Image | null = null;
    let clear: (() => void) | null = null;
    let snap = 0;
    let pain = 0;
    m.castMove('bind', 'a2', c.cast);
    m.rest(c.cast + c.time + 0.5);
    m.anchor(c.cast + c.time);
    sfx.monsterCast();
    s.run(m, (dt, t) => {
      if (!p.alive) return false;
      const d = Math.hypot(p.x - m.x, p.y - m.y);
      if (t < c.cast) {
        // 땅을 기어 온다
        vine(g, m, p, (t / c.cast) ** 1.4, 0, t);
        return true;
      }
      if (!clear) {
        // 달아날 수 있는 만큼만 (구석이면 가까워도 끊긴다)
        let room = 0;
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          for (let r = 0.5; r <= 9 && s.ok(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); r += 0.5) room = Math.max(room, Math.hypot(p.x + Math.cos(a) * r - m.x, p.y + Math.sin(a) * r - m.y));
        }
        snap = snapDist(d, room);
        if (c.openDeg) {
          const from = Math.atan2(p.y - m.y, p.x - m.x);
          const side = h.rng.next() < 0.5 ? 1 : -1;
          for (const k of [1, -1, 0.75, -0.75, 1.4, -1.4]) {
            const a = from + side * k * c.asideDeg * DEG;
            const to = { x: m.x + Math.cos(a) * (snap + 0.3), y: m.y + Math.sin(a) * (snap + 0.3) };
            if (!s.ok(to.x, to.y) || !s.ok((to.x + p.x) / 2, (to.y + p.y) / 2)) continue;
            open = a;
            break;
          }
        }
        clear = h.hazards.reach(m.x, m.y, snap, c.time, open === null ? 0xc8b070 : 0x4a4038);
        if (open !== null) arc = h.scene.add.graphics().setDepth(LAYER.decal + 41);
        coil = s.fx.image('fruit', 'coil', 0, 0, 0, F.coil.size);
        s.once('bind', open === null ? '덩굴에 묶였다! 멀리 달아나면 끊긴다!' : '덩굴에 묶였다! 빛나는 쪽으로만 끊긴다!', '#d8c080');
        sfx.playerHurt();
        h.shake(false);
      }
      const u = (t - c.cast) / c.time;
      if (arc && open !== null) {
        // 끊기는 쪽 둘레가 빛난다
        const beat = 0.6 + 0.4 * Math.sin(t * 8);
        arc.clear();
        for (const [w, color, al] of [[16, 0xe8b850, 0.16 * beat], [7, 0xe8b850, 0.5], [3, 0xfff0c0, 0.55 + 0.4 * beat]] as const) {
          arc.lineStyle(w, color, al).beginPath();
          for (let i = 0; i <= 14; i++) {
            const a = open + ((i / 14) * 2 - 1) * c.openDeg * DEG;
            const q = { x: isoX(m.x + Math.cos(a) * snap, m.y + Math.sin(a) * snap), y: isoY(m.x + Math.cos(a) * snap, m.y + Math.sin(a) * snap) };
            if (i) arc.lineTo(q.x, q.y);
            else arc.moveTo(q.x, q.y);
          }
          arc.strokePath();
        }
      }
      const off = open === null ? 0 : Math.abs(turn(Math.atan2(p.y - m.y, p.x - m.x) - open));
      if (d > snap && off > c.openDeg * DEG && !p.isAirborne) {
        // 다른 쪽은 질겨서 안 끊긴다
        const q = { x: m.x + ((p.x - m.x) / d) * snap, y: m.y + ((p.y - m.y) / d) * snap };
        if (s.ok(q.x, q.y)) Object.assign(p, q);
      } else if (d >= snap) {
        // 가운데가 터지고 양 끝이 튕겨 말려 들어간다
        const from = { x: m.x, y: m.y };
        const to = { x: p.x, y: p.y };
        const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
        for (const [q, n] of [[mid, 14], [to, 8]] as const) h.effects.hitBurst(isoX(q.x, q.y), isoY(q.x, q.y) - 8, 'wood', n);
        const ends = h.scene.add.graphics().setDepth(LAYER.decal + 40);
        s.run(m, (_dt, v) => {
          const k = Math.max(0, 1 - v / 0.22);
          ends.clear();
          vine(ends, from, mid, k * k, 0, t + v * 3, false);
          vine(ends, to, mid, k * k, 0, t + v * 3, false);
          return k > 0;
        }, () => ends.destroy());
        h.effects.shockwave(isoX(p.x, p.y), isoY(p.x, p.y), 1, 0xd8c080, 0.3);
        sfx.forgeBreak();
        m.stagger(c.tired);
        return false;
      }
      if (u >= 1) {
        s.boom(p.x, p.y, 1.3, WOOD);
        for (let i = 0; i < 5; i++) s.rootUp(p.x + Math.cos(i * 1.257) * 0.75, p.y + Math.sin(i * 1.257) * 0.75, 0.8);
        h.hurt(m, c.damageMul, 'physical');
        return false;
      }
      const n = normalize(m.x - p.x, m.y - p.y);
      if (!p.isAirborne && d > 1.2) moveWithCollision(h.grid, p, n.x * c.drag * dt, n.y * c.drag * dt, p.radius);
      const pull = Math.min(1, d / snap);
      vine(g, m, p, 1, pull, t);
      const q = coil && s.fx.seq('fruit', 'coil');
      if (coil && q) {
        const sq = 1 + Math.sin(t * 20) * 0.02;
        coil.setFrame(`coil_${Math.min(q.n - 1, Math.floor(u * 1.25 * q.n))}`).setPosition(isoX(p.x, p.y), isoY(p.x, p.y)).setDepth(isoY(p.x, p.y) + 3).setScale(q.s * F.coil.size * sq, q.s * F.coil.size / sq).setVisible(!p.isAirborne);
      }
      pain -= dt;
      if (pain <= 0) {
        pain = 0.3;
        h.effects.dustBurst(isoX(p.x, p.y), isoY(p.x, p.y), 2);
      }
      return true;
    }, () => {
      g.destroy();
      coil?.destroy();
      arc?.destroy();
      clear?.();
      m.anchor(0);
    });
    return { duration: c.cast + 0.25 };
  };

  /** 뿌리 파도: 땅을 찍으면 뿌리가 둥글게 번져 나온다. 한 군데만 비어 있고, 두 번째는 빈틈이 옆으로 옮겨 간다 */
  const rootWave: Move = (m) => {
    const c = K.rootWave;
    const p = h.player;
    const { x, y } = m;
    const clear = (a: number) => [2, 3.2, 4.4].every((r) => s.ok(x + Math.cos(a) * r, y + Math.sin(a) * r));
    s.once('rootWave', '뿌리가 퍼진다! 비어 있는 틈으로!', '#ffd090');
    const wave = (k: number, from: number): void => {
      const a = gapAngle(h.rng, from, clear);
      m.castMove('rootWave', 'a2', c.warn);
      m.hold(c.warn + 1);
      h.hazards.telegraphGap(x, y, c.radius, a, c.warn, () => {
        if (!m.alive) return;
        s.boom(x, y, 1.5, WOOD);
        let ring = 0;
        let hit = false;
        s.run(m, (_dt, t) => {
          const front = 1.3 + t * c.speed;
          while (1.5 + ring * 0.85 <= Math.min(front, c.radius)) roots(x, y, 1.5 + ring++ * 0.85, a);
          const d = Math.hypot(p.x - x, p.y - y);
          const off = Math.abs(turn(Math.atan2(p.y - y, p.x - x) - a));
          if (!hit && d <= c.radius && Math.abs(d - front) < 0.5 && off > c.gapDeg * DEG && h.inside(x, y, c.radius)) {
            hit = true;
            h.hurt(m, c.damageMul, 'physical');
          }
          return front < c.radius + 0.5;
        });
        if (k + 1 < c.waves) s.after(m, c.every, () => wave(k + 1, a));
        else {
          m.hold(0.9 + c.tired);
          s.after(m, 0.9, () => s.tired(m, c.tired));
        }
      });
    };
    wave(0, Math.atan2(p.y - y, p.x - x));
    return { duration: c.warn + 1 };
  };

  /** 고리 하나만큼 뿌리를 솟게 (빈틈 쪽은 비움) */
  const roots = (x: number, y: number, r: number, gap: number): void => {
    const step = (Settings.quality === 'low' ? 2.7 : 1.9) / r;
    const edge = K.rootWave.gapDeg * DEG + 0.45 / r;
    for (let a = edge + randRange(h.rng, 0, step * 0.4); a < Math.PI * 2 - edge; a += step * randRange(h.rng, 0.85, 1.15)) {
      const q = { x: x + Math.cos(gap + a) * r, y: y + Math.sin(gap + a) * r };
      if (s.ok(q.x, q.y)) s.fx.rise('root', 'up', q.x, q.y, { up: 0.1, stay: 0.03, down: 0.17, size: randRange(h.rng, 0.72, 0.98) + r * 0.03 });
    }
  };

  /** 어둠 사냥: 울부짖으면 어두워지고, 늑대는 사라져 눈빛만 맴돈다. 눈빛이 멈추면 그쪽에서 덮친다 */
  const darkHunt: Move = (m) => {
    const c = K.darkHunt;
    const p = h.player;
    const g = h.scene.add.graphics().setDepth(LAYER.glowOverDark + 2);
    const glow = h.scene.add.image(0, 0, 'fx_glow').setBlendMode('ADD').setTint(0xffa020).setDepth(LAYER.glowOverDark + 1).setVisible(false);
    const past: { x: number; y: number }[] = [];
    let dark = 0;
    let n = 0; // 몇 번째 사냥
    let t0 = c.howl; // 이번에 맴돌기 시작한 때
    let ang = Math.atan2(m.y - p.y, m.x - p.x);
    let dir = h.rng.next() < 0.5 ? 1 : -1;
    let aim: { from: Vec2; to: Vec2 } | null = null;
    let leapt = false;
    const total = c.howl + c.circle + c.lock + (c.times - 1) * (c.again + c.lock + 0.25);
    m.castMove('darkHunt', 'a2', c.howl * 0.8);
    sfx.howl();
    s.once('darkHunt', '어둠 속에서 눈빛이 노린다! 눈빛 반대쪽으로!', '#ffc060');
    /** 플레이어에게서 dist 떨어진 자리 (막혔으면 가까이) */
    const spot = (): Vec2 => {
      for (let r = c.dist; r > 1.6; r -= 0.4) {
        const q = { x: p.x + Math.cos(ang) * r, y: p.y + Math.sin(ang) * r };
        if (s.ok(q.x, q.y)) return q;
      }
      return { x: m.x, y: m.y };
    };
    const end = (): void => {
      g.destroy();
      glow.destroy();
      m.gone = false;
      m.veil = 0;
      m.rise = 0;
    };
    s.run(m, (dt, t) => {
      dark = Math.min(1, dark + dt / 0.6);
      h.dim(dark);
      if (t < c.howl) {
        m.veil = Math.max(0, (t - c.howl * 0.55) / (c.howl * 0.45));
        return true;
      }
      const long = n ? c.again : c.circle;
      const u = t - t0;
      if (u < long) {
        // 맴돌기: 가끔 방향을 바꿔 어디서 올지 모르게
        m.gone = true;
        m.veil = 1;
        if (h.rng.next() < dt * 0.9) dir = -dir;
        ang += dir * c.spin * dt * (1 + 0.35 * Math.sin(u * 5));
        const q = spot();
        const k = Math.min(1, dt * 9);
        m.place(m.x + (q.x - m.x) * k, m.y + (q.y - m.y) * k);
        eyes(g, glow, m, p, past, 0.75 + 0.25 * Math.sin(t * 7), 1);
        return true;
      }
      if (!aim) {
        const from = { x: m.x, y: m.y };
        const v = normalize(m.x - p.x, m.y - p.y);
        let to = { x: p.x + v.x * c.shift, y: p.y + v.y * c.shift };
        if (!s.ok(to.x, to.y)) to = { x: p.x, y: p.y };
        aim = { from, to };
        leapt = false;
        sfx.growl(true);
        h.hazards.telegraph([{ ...to, r: c.radius }], c.lock, () => {
          if (!m.alive) return;
          s.boom(to.x, to.y, c.radius, 0xffa040);
          const a = Math.atan2(to.y - from.y, to.x - from.x);
          h.effects.slash(isoX(to.x, to.y), isoY(to.x, to.y) - 26, a, 1.6, 0x8a7a60, 0.16);
          if (h.inside(to.x, to.y, c.radius)) h.hurt(m, c.damageMul, 'physical');
        });
      }
      const left = c.lock - (u - long);
      if (left > c.leap) {
        eyes(g, glow, m, p, past, 1, 1.35 + 0.25 * Math.sin(t * 24));
        return true;
      }
      if (!leapt) {
        leapt = true;
        g.clear();
        glow.setVisible(false);
        past.length = 0;
        m.look(aim.to.x - aim.from.x, aim.to.y - aim.from.y);
        m.castMove('darkHunt', 's1', c.leap);
        m.strike('s1', c.leap);
        sfx.swing();
      }
      const k = Math.max(0, Math.min(1, 1 - left / c.leap));
      m.veil = Math.max(0, 1 - k * 3);
      m.rise = Math.sin(k * Math.PI) * 52;
      m.place(aim.from.x + (aim.to.x - aim.from.x) * k, aim.from.y + (aim.to.y - aim.from.y) * k);
      if (left > 0) return true;
      m.gone = false;
      if (left > -0.25) return true; // 덮친 채로 잠깐: 이때는 때릴 수 있다
      n++;
      if (n < c.times) {
        ang = Math.atan2(m.y - p.y, m.x - p.x);
        t0 = t;
        aim = null;
        h.effects.dustBurst(isoX(m.x, m.y), isoY(m.x, m.y) - 20, 10);
        return true;
      }
      s.tired(m, c.tired);
      return false;
    }, () => {
      end();
      s.fadeDim(dark);
    });
    return { duration: total + 0.4 };
  };

  /** 끓는 솥: 등에 진 솥을 내려놓으면 독을 계속 뿜는다. 부수거나 시간이 지나면 멈춘다 */
  const boilPot: Move = (m) => {
    const c = K.boilPot;
    const p = h.player;
    m.castMove('boilPot', 'a2', c.cast);
    sfx.monsterCast();
    // 나와 마녀 사이, 손이 닿는 곳에
    const a0 = Math.atan2(m.y - p.y, m.x - p.x);
    let at: Vec2 | null = null;
    for (const da of [0, 0.5, -0.5, 1, -1, 1.7, -1.7, 2.5, -2.5]) {
      const q = { x: p.x + Math.cos(a0 + da) * c.dist, y: p.y + Math.sin(a0 + da) * c.dist };
      if (s.ok(q.x, q.y) && Math.hypot(q.x - m.x, q.y - m.y) > 0.9) {
        at = q;
        break;
      }
    }
    if (!at) return { duration: c.cast + 0.3 };
    const spot = at;
    h.hazards.telegraph([{ ...spot, r: 0.7 }], c.cast, () => {
      if (!m.alive) return;
      const pot = h.spawn(MONSTERS.boilingPot, spot.x, spot.y, m);
      pot.hp = pot.maxHp = partHp(m, c.hpPct);
      const sx = isoX(spot.x, spot.y);
      const sy = isoY(spot.x, spot.y);
      const mouth = sy - F.pot.tall * F.pot.size * 0.82;
      s.stand(pot, 'pot', 'boil', F.pot.size, F.pot.tall, (age, q) => `boil_${Math.floor(age * F.pot.fps) % q.n}`);
      h.effects.dustBurst(sx, sy, 14);
      h.shake(false);
      sfx.heavyHit();
      s.once('boilPot', '솥이 독을 뿜는다! 솥을 부숴라!', '#a0c060');
      const mine = () => pot.alive && pot.summoner === m;
      let next = c.first;
      s.run(m, (_dt, t) => {
        if (!mine()) return false;
        h.light(sx, sy - 20, 120, 0.06);
        if (t >= c.life) return false;
        if (t < next || t > c.life - 1) return true;
        next += c.every;
        // 하나는 내 자리, 나머지는 그 옆으로
        const base = randRange(h.rng, 0, Math.PI * 2);
        for (let i = 0; i < c.blobs; i++) {
          const a = base + (i / Math.max(1, c.blobs - 1)) * Math.PI * randRange(h.rng, 0.85, 1.15);
          const q = i ? { x: p.x + Math.cos(a) * c.spread, y: p.y + Math.sin(a) * c.spread } : { x: p.x, y: p.y };
          if (!s.ok(q.x, q.y)) continue;
          s.fx.lob('pot', 'blob', sx, mouth, q.x, q.y, c.warn, F.pot.lob);
          h.hazards.telegraph([{ ...q, r: c.radius }], c.warn, () => {
            s.fx.pop(isoX(q.x, q.y), isoY(q.x, q.y), 0.9, 'pot', 'splat');
            h.effects.hitBurst(isoX(q.x, q.y), isoY(q.x, q.y), 'goo', 5);
            sfx.gore();
            if (m.alive && h.inside(q.x, q.y, c.radius)) h.hurt(m, c.damageMul, 'poison');
          }, 'poison');
        }
        h.effects.hitBurst(sx, mouth, 'goo', 6);
        sfx.cast('poison');
        return true;
      }, () => {
        if (!mine()) return;
        s.fx.linger('pot', 'boil', 0, sx, sy, F.pot.size, 0, 0.5);
        pot.release();
      });
    }, 'sand');
    return { duration: c.cast + 0.4 };
  };

  return { doubleSlam, rotFruit, bind, rootWave, darkHunt, boilPot };
}

/** 땅을 기는 덩굴 한 줄기: 보스 발밑 → 나. grow = 얼마나 뻗었나, pull = 얼마나 팽팽한가 (1 = 끊어지기 직전) */
function vine(g: Phaser.GameObjects.Graphics, m: Vec2, p: Vec2, grow: number, pull: number, t: number, wipe = true): void {
  const d = Math.hypot(p.x - m.x, p.y - m.y) || 1;
  const from = Math.min(0.8, d * 0.3) / d;
  const x0 = isoX(m.x + (p.x - m.x) * from, m.y + (p.y - m.y) * from);
  const y0 = isoY(m.x + (p.x - m.x) * from, m.y + (p.y - m.y) * from);
  const x1 = x0 + (isoX(p.x, p.y) - x0) * grow;
  const y1 = y0 + (isoY(p.x, p.y) - 4 - y0) * grow;
  const L = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = -(y1 - y0) / L;
  const ny = (x1 - x0) / L;
  const N = 22;
  const wave = 11 * (1 - 0.8 * pull);
  const jolt = pull > 0.55 ? (pull - 0.55) * 4 : 0;
  const pts: { x: number; y: number; w: number }[] = [];
  for (let i = 0; i <= N; i++) {
    const q = i / N;
    const o = (Math.sin(q * 11 + t * 2.2) * wave + Math.sin(q * 23 - t * 3) * wave * 0.35) * Math.sin(q * Math.PI) + Math.sin(t * 70 + i * 2) * jolt;
    pts.push({ x: x0 + (x1 - x0) * q + nx * o, y: y0 + (y1 - y0) * q + ny * o * 0.6, w: (12 - 4.5 * q) * (1 - 0.3 * pull) * (0.85 + 0.15 * Math.sin(i * 2.3)) });
  }
  if (wipe) g.clear();
  const line = (color: number, alpha: number, mul: number, add: number, dy: number): void => {
    g.fillStyle(color, alpha);
    for (let i = 0; i < N; i++) {
      const w = Math.max(1, pts[i].w * mul + add);
      g.lineStyle(w, color, alpha).lineBetween(pts[i].x, pts[i].y + dy, pts[i + 1].x, pts[i + 1].y + dy);
      g.fillCircle(pts[i + 1].x, pts[i + 1].y + dy, w / 2);
    }
  };
  line(0x000000, 0.35, 1.25, 4, 5); // 그림자
  // 가시
  g.fillStyle(0x6a5236, 1);
  for (let i = 1; i < N; i += 2) {
    const a = pts[i];
    const b = pts[i + 1];
    const s = i % 4 === 1 ? 1 : -1;
    const k = 5 + a.w * 0.7;
    g.fillTriangle(a.x - 2.5, a.y, b.x * 0.35 + a.x * 0.65 + 2.5, b.y * 0.35 + a.y * 0.65, a.x + nx * s * k + 2, a.y + ny * s * k - 2);
  }
  line(0x120c07, 1, 1, 3, 0);
  line(0x3e2c1c, 1, 1, 0, 0);
  // 팽팽할수록 결이 밝게 드러난다 (곧 끊어진다는 신호)
  line(Phaser.Display.Color.GetColor(106 + 90 * pull, 82 + 62 * pull, 54 + 20 * pull), 1, 0.32, 0, -1.6);
}

/** 어둠 속 두 눈: 나를 보는 쪽으로 기울고, 움직이면 꼬리가 남는다 */
function eyes(g: Phaser.GameObjects.Graphics, glow: Phaser.GameObjects.Image, m: Vec2, p: Vec2, past: { x: number; y: number }[], alpha: number, size: number): void {
  const x = isoX(m.x, m.y);
  const y = isoY(m.x, m.y) - 44;
  const side = isoX(p.x, p.y) < x ? -1 : 1;
  past.push({ x, y });
  if (past.length > 9) past.shift();
  g.clear();
  const pair = (cx: number, cy: number, k: number, a: number, color: number): void => {
    g.fillStyle(color, a);
    for (const [ox, w] of [[-7, side < 0 ? 1.1 : 0.85], [7, side < 0 ? 0.85 : 1.1]] as const) {
      const ex = cx + side * 5 + ox * k;
      const q = 4.6 * k * w;
      const lift = Math.sign(ox) * 1.6 * k; // 눈꼬리가 올라간 성난 눈
      g.fillPoints([new Phaser.Math.Vector2(ex - q, cy - (lift < 0 ? 2.6 * k : -0.6 * k)), new Phaser.Math.Vector2(ex, cy - 1.7 * k), new Phaser.Math.Vector2(ex + q, cy - (lift > 0 ? 2.6 * k : -0.6 * k)), new Phaser.Math.Vector2(ex, cy + 1.9 * k)], true);
    }
  };
  for (let i = 0; i < past.length - 1; i++) pair(past[i].x, past[i].y, size * (0.5 + 0.05 * i), (i / past.length) * 0.28 * alpha, 0xd07010);
  pair(x, y, size * 1.25, 0.55 * alpha, 0xc85a08);
  pair(x, y, size, alpha, 0xffc848);
  pair(x, y, size * 0.45, alpha, 0xfff2c0);
  glow.setVisible(true).setPosition(x + side * 5, y).setDisplaySize(70 * size, 44 * size).setAlpha(0.34 * alpha);
}

