// 5장 보스들의 새 기술 (유저 결정 2027-01-01): 타락의 왕 셋, 지옥문 수문장·불의 군주·악마 마녀 하나씩. 수치는 data/bossSkills.ts.
// 규칙: 몸짓 + 바닥 표시, 이동기 없이 걸어서 피할 수 있게 (tests/bossDodge.test.ts).
// [ONLINE] 기술 시작·자리는 서버가 정하고, 화면은 이 대본으로 그린다.

import type Phaser from 'phaser';
import { BOSS_FX as F, bossFxKey } from '../../data/bossFx';
import { BOSS_SKILLS as K } from '../../data/bossSkills';
import { MONSTERS, type BossPatternId } from '../../data/monsters';
import { sfx } from '../../audio/sfx';
import { edictOrder, gatePair, inTriangle, nearSeg, partHp, soulSpot, trianglePoints } from '../../core/bossKit';
import { moveWithCollision } from '../../core/collision';
import { randRange } from '../../core/rng';
import { normalize, type Vec2 } from '../../core/vec';
import type { Monster } from '../../entities/Monster';
import { GroundLayer } from '../../render/groundLayer';
import { ISO_UNIT, depthOf, isoX, isoY } from '../../render/iso';
import { LAYER } from '../../render/layers';
import { TEX } from '../../render/textures';
import type { BossSkills } from '../bossSkills';

type Move = (m: Monster) => { duration: number };
type Img = Phaser.GameObjects.Image;
const FIRE = 0xff7030;
const TOAST = '#ffb080';
const DEG = Math.PI / 180;
const turn = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** 땅에 붙은 불 여러 칸: add 로 붙이고 tick 으로 태운다 */
interface Flames { add(x: number, y: number, sec: number, size?: number): void; tick(dt: number): boolean; end(): void }

export function act5Moves(s: BossSkills): Partial<Record<BossPatternId, Move>> {
  const h = s.h;

  const flames = (): Flames => {
    const list: { x: number; y: number; img: Img; t: number; sec: number; size: number; at: number; flip: boolean }[] = [];
    const q = s.fx.seq('blaze', 'burn');
    let lit = 0;
    return {
      add(x, y, sec, size = 1) {
        const img = s.fx.image('blaze', 'burn', 0, isoX(x, y), isoY(x, y), 0.01)?.setDepth(depthOf(x, y) + 1).setTint(F.blaze.tint);
        if (img) list.push({ x, y, img, t: 0, sec, size: size * F.blaze.size * randRange(h.rng, 0.9, 1.12), at: h.rng.next() * 8, flip: h.rng.next() < 0.5 });
      },
      tick(dt) {
        lit -= dt;
        for (let i = list.length - 1; i >= 0; i--) {
          const f = list[i];
          f.t += dt;
          if (f.t >= f.sec || !f.img.active) {
            f.img.destroy();
            list.splice(i, 1);
            continue;
          }
          const k = Math.min(1, f.t / 0.16, (f.sec - f.t) / 0.3);
          const z = q!.s * f.size * (0.35 + 0.65 * k);
          f.img.setFrame(`burn_${Math.floor(f.at + f.t * F.blaze.fps) % q!.n}`).setScale(f.flip ? -z : z, z * (0.5 + 0.5 * k)).setAlpha(Math.min(1, k * 1.5));
        }
        if (lit <= 0 && list.length) {
          lit = 0.1;
          for (let i = Math.floor(h.rng.next() * 3); i < list.length; i += 3) h.light(isoX(list[i].x, list[i].y), isoY(list[i].x, list[i].y) - 20, 95, 0.14);
        }
        return list.length > 0;
      },
      end() {
        for (const f of list) f.img.destroy();
        list.length = 0;
      },
    };
  };
  const midDamage = (m: Monster): number => (m.damageMin + m.damageMax) / 2;

  /** 불타는 돌진: 나를 지나쳐 달리고, 지나간 길이 불탄다. 돌아서서 한 번 더 */
  const fireDash: Move = (m) => {
    const c = s.k(m, 'fireDash');
    const p = h.player;
    s.once('fireDash', c.spread ? '불길이 양옆으로 번진다! 멀찍이 비켜라!' : '지나간 길이 불탄다! 옆으로 두 번 비켜라!', TOAST);
    const fire = flames();
    const trail = { at: 0 }; // 길 하나로 셈 (겹친 불이 두 번 아프지 않게)
    let over = false;
    const dash = (n: number): void => {
      if (!m.alive) return;
      const warn = n ? c.warn2 : c.warn;
      const dir = normalize(p.x - m.x, p.y - m.y);
      const from = { x: m.x, y: m.y };
      const want = Math.min(c.length, Math.max(c.least, Math.hypot(p.x - m.x, p.y - m.y) + c.past));
      let len = 0;
      while (len < want && s.ok(from.x + dir.x * (len + 1), from.y + dir.y * (len + 1))) len += 0.5;
      const dur = Math.max(0.1, len / c.speed);
      m.look(dir.x, dir.y);
      m.castMove('fireDash', 'a1', warn + dur * 0.55);
      if (!n) sfx.monsterCast();
      h.hazards.telegraphLane([{ ...from, a: Math.atan2(dir.y, dir.x), len, half: c.half }], warn, () => {
        if (!m.alive) return;
        sfx.swing();
        sfx.cast('fire');
        let hit = false;
        let laid = 0;
        s.run(m, (_dt, t) => {
          const k = Math.min(1, t / dur);
          const at = len * k;
          m.place(from.x + dir.x * at, from.y + dir.y * at);
          for (; laid <= at; laid += c.step) {
            const x = from.x + dir.x * laid;
            const y = from.y + dir.y * laid;
            fire.add(x, y, c.burn, 1);
            h.hazards.addPool(x, y, c.half * 0.8, c.burn - 0.15, midDamage(m) * c.dpsMul, 'fire', trail);
          }
          if (!hit && h.inside(m.x, m.y, c.half)) {
            hit = true;
            h.hurt(m, c.damageMul, 'fire');
          }
          if (k < 1) return true;
          h.effects.dustBurst(isoX(m.x, m.y), isoY(m.x, m.y), 8);
          if (c.spread) h.hazards.telegraphLane([{ ...from, a: Math.atan2(dir.y, dir.x), len, half: c.spread }], c.spreadWarn, () => {
            // 어려움: 길의 불이 양옆으로 번진다
            if (!m.alive) return;
            sfx.cast('fire');
            const off = c.spread - 0.7;
            for (let d = 0.4; d <= len; d += 1.25) for (const side of [-1, 1]) {
              const x = from.x + dir.x * d - dir.y * off * side;
              const y = from.y + dir.y * d + dir.x * off * side;
              if (!s.ok(x, y)) continue;
              fire.add(x, y, c.burn - c.spreadWarn - 0.3, 0.9);
              h.hazards.addPool(x, y, 0.8, c.burn - c.spreadWarn - 0.45, midDamage(m) * c.dpsMul, 'fire', trail);
            }
          }, 'fire');
          if (n + 1 < c.times) s.after(m, c.gap, () => dash(n + 1));
          else {
            over = true;
            m.hold(c.tired);
          }
          return false;
        });
      }, 'fire');
    };
    s.after(m, 0.01, () => dash(0));
    s.run(m, (dt, t) => fire.tick(dt) || (!over && t < 12), () => fire.end());
    return { duration: c.warn + c.warn2 + c.gap + (2 * c.length) / c.speed + 0.15 };
  };

  /** 타락한 날갯짓: 내 뒤에 불벽이 솟고, 날갯바람이 그쪽으로 민다. 바람을 거슬러 걸으면 된다 */
  const wingGale: Move = (m) => {
    const c = s.k(m, 'wingGale');
    const flip = c.turnWind ? c.time / 2 : 99; // 어려움: 이때 바람이 뒤집혀 왕 쪽으로 빨아들인다
    const p = h.player;
    const { x, y } = m;
    const mid = Math.atan2(p.y - y, p.x - x);
    const R = Math.max(c.near, Math.hypot(p.x - x, p.y - y) + c.behind);
    const half = (c.spanDeg * DEG) / 2;
    const wall: Vec2[] = [];
    for (let a = -half; a <= half + 0.001; a += c.step / R) {
      const q = { x: x + Math.cos(mid + a) * R, y: y + Math.sin(mid + a) * R };
      if (s.ok(q.x, q.y)) wall.push(q);
    }
    m.castMove('wingGale', 's1', c.warn);
    m.anchor(c.warn + c.time);
    sfx.monsterCast();
    s.once('wingGale', '바람을 거슬러 앞으로 걸어라! 뒤는 불벽이다!', TOAST);
    let core = false; // 왕 둘레가 불타는 중
    const danger = (px: number, py: number): boolean => wall.some((q) => Math.hypot(px - q.x, py - q.y) < c.thick + 0.8) || (core && Math.hypot(px - x, py - y) < c.turnWind + 0.9);
    s.danger.add(danger);
    const fire = flames();
    h.hazards.telegraph(wall.map((q) => ({ ...q, r: c.thick })), c.warn, () => {
      if (!m.alive) return;
      for (const q of wall) fire.add(q.x, q.y, c.time + 0.2, 1);
      sfx.cast('fire');
    }, 'fire');
    // 바람 줄기: 왕에게서 바깥으로 길게 흐른다
    const box = h.scene.add.container(0, 0).setScale(1, 0.5).setDepth(LAYER.glowOverDark);
    const streaks: { img: Img; a: number; d: number; v: number }[] = [];
    let next = 0;
    let beat = 0;
    let hurtT = 0;
    s.run(m, (dt, t) => {
      const u = t - c.warn;
      if (u > c.time || !p.alive) return false;
      fire.tick(dt);
      const way = u < flip ? 1 : -1;
      if (!core && u >= flip - 1.0) {
        core = true;
        s.once('wingTurn', '바람이 뒤집힌다! 왕에게 끌려가지 마라!', TOAST);
        h.hazards.telegraph([{ x, y, r: c.turnWind }], 1.0, () => {
          if (!m.alive) return;
          for (let i = 0; i < 9; i++) fire.add(x + Math.cos(i * 0.698) * (c.turnWind - 0.5), y + Math.sin(i * 0.698) * (c.turnWind - 0.5), c.time - flip + 0.1, 0.9);
          sfx.cast('fire');
        }, 'fire');
      }
      for (let i = streaks.length - 1; i >= 0; i--) {
        const w = streaks[i];
        w.d += w.v * dt * way;
        if (w.d > R + 0.6 || (way < 0 && w.d < 1.1)) {
          w.img.destroy();
          streaks.splice(i, 1);
          continue;
        }
        GroundLayer.at(w.img, x + Math.cos(w.a) * w.d, y + Math.sin(w.a) * w.d, w.a);
        w.img.setAlpha(0.34 * Math.min(1, (w.d - 1) / 1.2, (R + 0.6 - w.d) / 1.4));
      }
      if (u < 0) return true;
      // 날개를 칠 때마다 세차게
      if (u >= beat * c.flap && beat * c.flap < c.time - 0.3) {
        beat++;
        m.look(Math.cos(mid), Math.sin(mid));
        m.castMove('wingGale', 's1', c.flap * 0.5);
        sfx.swing();
        h.effects.dustBurst(isoX(x, y), isoY(x, y), 6);
      }
      const phase = (u / c.flap) % 1;
      const gust = 0.72 + 0.28 * Math.sin(phase * Math.PI * 2);
      next -= dt;
      if (next <= 0 && u < c.time - 0.5) {
        next = 0.05;
        const a = mid + randRange(h.rng, -half, half);
        const img = h.scene.make.image({ key: TEX.light, add: false }).setBlendMode('ADD').setTint(h.rng.next() < 0.25 ? 0xff8a40 : 0xc8a890);
        img.setScale((randRange(h.rng, 1.4, 2.6) * ISO_UNIT) / img.width, 5 / img.height);
        box.add(img);
        streaks.push({ img, a, d: way > 0 ? 1.1 : R + 0.5, v: randRange(h.rng, 9, 14) });
      }
      const d = Math.hypot(p.x - x, p.y - y);
      if (p.alive && !p.isAirborne && d > 0.5 && d < R + 2 && Math.abs(turn(Math.atan2(p.y - y, p.x - x) - mid)) < half + 0.1) {
        const v = way * c.push * gust * Math.min(1, d / c.calm) * dt; // 날개 바로 밑은 바람이 약하다
        moveWithCollision(h.grid, p, ((p.x - x) / d) * v, ((p.y - y) / d) * v, p.radius);
      }
      hurtT -= dt;
      if (hurtT <= 0 && !p.isAirborne && (wall.some((q) => h.inside(q.x, q.y, c.thick)) || (u >= flip && h.inside(x, y, c.turnWind)))) {
        hurtT = c.again;
        h.hurt(m, c.damageMul, 'fire');
        s.burst(p.x, p.y, 'fire', 8);
      }
      return true;
    }, () => {
      fire.end();
      box.destroy();
      s.danger.delete(danger);
      if (m.alive) s.tired(m, c.tired);
    });
    return { duration: c.warn + c.time + 0.3 };
  };

  /** 처형의 순서: 불의 고리 안에 문장 넷. 빛난 순서대로 칼이 떨어진다. 순서를 외워 옮겨 다닌다 */
  const executionOrder: Move = (m) => {
    const c = K.executionOrder;
    const p = h.player;
    const d0 = Math.hypot(m.x - p.x, m.y - p.y) || 1;
    const k0 = Math.min(1.4, d0 / 2) / d0; // 왕과 나 사이쯤 (붙어 싸우던 사람이 왕을 놓치지 않게)
    const o = { x: p.x + (m.x - p.x) * k0, y: p.y + (m.y - p.y) * k0 };
    const order = edictOrder(h.rng);
    const n = order.length;
    const base = randRange(h.rng, 0, Math.PI * 2);
    const half = Math.PI / n;
    const ang = (i: number): number => base + (i / n) * Math.PI * 2;
    const first = c.cast + n * c.show + c.pause;
    const total = first + (n - 1) * c.every;
    m.castMove('executionOrder', 's2', c.cast);
    sfx.monsterCast();
    s.once('executionOrder', '문장이 빛나는 순서를 외워라! 그 순서대로 칼이 떨어진다!', TOAST);
    const clear = h.hazards.reach(o.x, o.y, c.radius, c.cast, FIRE);
    // 문장: 바닥의 쇠 낙인 + 달아오른 빛
    const box = h.scene.add.container(0, 0).setScale(1, 0.5).setDepth(LAYER.decal + 42);
    const glow = h.scene.add.container(0, 0).setScale(1, 0.5).setDepth(LAYER.glowOverDark + 1);
    const q = s.fx.seq('edict', 'dim');
    const marks = [...Array(n).keys()].map((i) => {
      const at = { x: o.x + Math.cos(ang(i)) * c.radius * 0.58, y: o.y + Math.sin(ang(i)) * c.radius * 0.58 };
      const mk = (name: string, to: Phaser.GameObjects.Container): Img | null => {
        if (!q) return null;
        const img = h.scene.make.image({ key: bossFxKey('edict'), frame: `${name}_0`, add: false }).setAlpha(0);
        img.setScale(s.fx.seq('edict', name)!.s * F.edict.mark);
        GroundLayer.at(img, at.x, at.y, 0);
        to.add(img);
        return img;
      };
      return { ...at, dim: mk('dim', box), lit: mk('lit', box), add: mk('lit', glow)?.setBlendMode('ADD') ?? null, done: -1 };
    });
    // 둘레의 불
    const fire = flames();
    const rim: Vec2[] = [];
    const steps = Math.round((Math.PI * 2 * c.radius) / 0.85);
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const e = { x: o.x + Math.cos(a) * (c.radius + 0.3), y: o.y + Math.sin(a) * (c.radius + 0.3) };
      if (s.ok(e.x, e.y)) rim.push(e);
    }
    let now = -1;
    const inWedge = (i: number, px: number, py: number, pad: number): boolean => {
      const d = Math.hypot(px - o.x, py - o.y);
      return d < c.radius + pad && Math.abs(turn(Math.atan2(py - o.y, px - o.x) - ang(i))) * d <= half * d + pad;
    };
    const danger = (px: number, py: number): boolean => Math.abs(Math.hypot(px - o.x, py - o.y) - c.radius - 0.3) < 0.95 || (now >= 0 && inWedge(order[now], px, py, 0.35));
    s.danger.add(danger);
    let hurtT = 0;
    let shown = -1;
    let lit = false;
    s.run(m, (dt, t) => {
      if (t > total + c.linger || !p.alive) return false;
      if (!lit && t >= c.cast) {
        lit = true;
        clear();
        for (const e of rim) fire.add(e.x, e.y, total - c.cast + 0.5, 0.7);
        m.pose('s2', 0.97); // 칼을 꽂은 채 차례를 부른다
      }
      fire.tick(dt);
      const u = t - c.cast;
      const i = Math.floor(u / c.show);
      if (i > shown && i < n) {
        shown = i;
        sfx.forgeBeat();
        const w = marks[order[i]];
        h.light(isoX(w.x, w.y), isoY(w.x, w.y), 170, c.show);
      }
      now = t >= first - c.every ? Math.min(n - 1, Math.max(0, Math.ceil((t - first) / c.every))) : -1;
      marks.forEach((w, j) => {
        const turnNo = order.indexOf(j);
        const since = u - turnNo * c.show;
        const show = since >= 0 && since < c.show ? Math.min(1, since / 0.08, (c.show - since) / 0.12) : 0;
        const at = first + turnNo * c.every;
        const near = t > at - c.warn && t < at ? 0.35 + 0.65 * ((t - at + c.warn) / c.warn) : 0;
        const k = Math.max(show, near);
        const fade = w.done >= 0 ? Math.max(0, 1 - (t - w.done) / 0.5) : Math.min(1, t / 0.4);
        w.dim?.setAlpha(0.9 * fade);
        w.lit?.setAlpha(k * fade);
        w.add?.setAlpha(k * 0.55 * fade);
      });
      hurtT -= dt;
      if (lit && hurtT <= 0 && t < total && p.alive && !p.isAirborne && rim.some((e) => h.inside(e.x, e.y, 0.45))) {
        hurtT = 0.7;
        h.hurt(m, c.rimMul, 'fire');
      }
      return true;
    }, () => {
      clear();
      fire.end();
      box.destroy();
      glow.destroy();
      s.danger.delete(danger);
      if (m.alive) s.tired(m, c.tired);
    });
    order.forEach((j, i) => {
      const at = first + i * c.every;
      const w = marks[j];
      s.after(m, at - c.warn, () => h.hazards.telegraphCone(o.x, o.y, c.radius, ang(j), half, c.warn, () => {
        if (!m.alive) return;
        w.done = at;
        s.fx.once('edict', 'stuck', isoX(w.x, w.y), isoY(w.x, w.y), F.edict.sword, 0.05, 0.75, 0.3);
        s.boom(w.x, w.y, 2, FIRE);
        s.burst(w.x, w.y, 'fire', 16);
        h.shake(false);
        sfx.heavyHit();
        for (let e = 0; e < 7; e++) {
          const a = ang(j) + ((e % 3) - 1) * half * 0.62;
          const r = c.radius * [0.3, 0.55, 0.85][Math.floor(e / 3) % 3];
          fire.add(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, 0.55, 1.1);
        }
        if (inWedge(j, p.x, p.y, p.radius) && p.alive && !p.isAirborne) h.hurt(m, c.damageMul, 'fire');
      }, 'fire'));
      // 하늘에서 떨어지는 칼
      s.after(m, at - c.drop, () => {
        const img = s.fx.image('edict', 'fall', 0, isoX(w.x, w.y), isoY(w.x, w.y) - 700, F.edict.sword)?.setDepth(depthOf(w.x, w.y) + 2);
        s.run(m, (_dt, t) => {
          const k = Math.min(1, t / c.drop);
          img?.setY(isoY(w.x, w.y) - 620 * (1 - k * k));
          return k < 1;
        }, () => img?.destroy());
      });
    });
    return { duration: total + 0.35 };
  };

  /** 마주 선 지옥문: 문 두 개가 나를 사이에 두고 솟고, 그 사이로 불길이 쏟아진다. 두 번째 쌍은 엇갈리게 */
  const hellGates: Move = (m) => {
    const c = K.hellGates;
    const p = h.player;
    s.once('hellGates', '두 문 사이에서 비켜라!', TOAST);
    let base = Math.atan2(p.y - m.y, p.x - m.x) + (Math.PI / 2) * (h.rng.next() < 0.5 ? 1 : -1) + randRange(h.rng, -0.35, 0.35);
    const pair = (): void => {
      if (!m.alive) return;
      m.look(p.x - m.x, p.y - m.y);
      m.castMove('hellGates', 'a1', c.warn * 0.55);
      sfx.portal();
      const [A, B] = gatePair(p, base, (x, y) => s.ok(x, y));
      base += Math.PI / 2 + randRange(h.rng, -0.3, 0.3);
      const a = Math.atan2(B.y - A.y, B.x - A.x);
      const len = Math.hypot(B.x - A.x, B.y - A.y);
      const up = s.fx.seq('gate', 'up');
      const burn = s.fx.seq('gate', 'burn');
      const imgs = [A, B].map((q) => s.fx.image('gate', 'up', 0, isoX(q.x, q.y), isoY(q.x, q.y), F.gate.size)?.setDepth(depthOf(q.x, q.y)) ?? null);
      // 서로 마주 보게 좌우를 뒤집는다
      const left = isoX(A.x, A.y) < isoX(B.x, B.y);
      imgs[0]?.setFlipX(!left);
      imgs[1]?.setFlipX(left);
      for (const q of [A, B]) h.effects.dustBurst(isoX(q.x, q.y), isoY(q.x, q.y), 14);
      const fire: { img: Img; d: number; off: number; at: number; k: number }[] = [];
      const fq = s.fx.seq('blaze', 'burn');
      let hurtT = 0;
      let next = 0;
      let flow = false;
      const danger = (x: number, y: number): boolean => flow && nearSeg({ x, y }, A, B) < c.half + 0.45;
      s.danger.add(danger);
      h.hazards.telegraphLane([{ ...A, a, len, half: c.half }], c.warn, () => {
        if (!m.alive) return;
        flow = true;
        sfx.cast('fire');
        h.shake(false);
      }, 'fire');
      s.run(m, (dt, t) => {
        const u = t - c.warn;
        imgs.forEach((img, i) => {
          const k = t / (c.warn * 0.5);
          if (img) s.veil(img, [A, B][i].x, [A, B][i].y, 70, 150);
          img?.setFrame(k < 1 ? `up_${Math.min(up!.n - 1, Math.floor(k * up!.n))}` : `burn_${Math.floor(t * F.gate.fps + i * 3) % burn!.n}`);
        });
        next -= dt;
        if (next <= 0) {
          next = 0.1;
          for (const q of [A, B]) h.light(isoX(q.x, q.y), isoY(q.x, q.y) - 50, 130, 0.14);
          if (flow) h.light(isoX((A.x + B.x) / 2, (A.y + B.y) / 2), isoY((A.x + B.x) / 2, (A.y + B.y) / 2) - 20, 220, 0.14);
        }
        if (u > 0 && u < c.stream) {
          // 불길: 한쪽 문에서 반대쪽 문으로 밀려간다
          for (let i = 0; i < 2; i++) {
            const img = s.fx.image('blaze', 'burn', 0, 0, 0, 0.1)?.setFlipX(h.rng.next() < 0.5).setTint(F.blaze.tint);
            if (img) fire.push({ img, d: 0.3, off: randRange(h.rng, -0.8, 0.8) * c.half, at: h.rng.next() * 8, k: randRange(h.rng, 0.75, 1.25) });
          }
          hurtT -= dt;
          if (hurtT <= 0 && p.alive && !p.isAirborne && nearSeg(p, A, B) < c.half + p.radius * 0.6) {
            hurtT = c.again;
            h.hurt(m, c.damageMul, 'fire');
            s.burst(p.x, p.y, 'fire', 8);
          }
        }
        for (let i = fire.length - 1; i >= 0; i--) {
          const f = fire[i];
          f.d += c.speed * f.k * dt;
          if (f.d > len - 0.2) {
            f.img.destroy();
            fire.splice(i, 1);
            continue;
          }
          const x = A.x + Math.cos(a) * f.d - Math.sin(a) * f.off;
          const y = A.y + Math.sin(a) * f.d + Math.cos(a) * f.off;
          const z = fq!.s * F.blaze.size * f.k * Math.min(1, 0.4 + f.d, 0.4 + len - f.d);
          f.img.setFrame(`burn_${Math.floor(f.at + t * 20) % fq!.n}`).setScale(z * 1.15, z * 0.85).setPosition(isoX(x, y), isoY(x, y)).setDepth(depthOf(x, y) + 1);
        }
        return u < c.stream + 0.45;
      }, () => {
        flow = false;
        s.danger.delete(danger);
        for (const f of fire) f.img.destroy();
        imgs.forEach((img, i) => {
          const q = [A, B][i];
          img?.destroy();
          s.fx.sinkBack('gate', 'up', isoX(q.x, q.y), isoY(q.x, q.y), F.gate.size, 0.4);
        });
      });
    };
    for (let n = 0; n < c.pairs; n++) s.after(m, 0.01 + n * c.every, pair);
    return { duration: (c.pairs - 1) * c.every + c.warn + 0.5 };
  };

  /** 불의 삼각형: 불씨 셋이 나를 둘러싸고 차례로 이어진다. 다 이어지면 안쪽이 통째로 탄다 */
  const fireTriangle: Move = (m) => {
    const c = K.fireTriangle;
    const p = h.player;
    m.castMove('fireTriangle', 'a2', c.cast);
    sfx.monsterCast();
    s.once('fireTriangle', '불씨가 다 이어지기 전에 밖으로 나가라!', TOAST);
    const V = trianglePoints(h.rng, p, (x, y) => s.ok(x, y));
    const from = { x: m.x, y: m.y };
    const q = s.fx.seq('blaze', 'seed');
    const seeds = V.map(() => s.fx.image('blaze', 'seed', 0, 0, 0, F.blaze.seed)?.setVisible(false) ?? null);
    const fire = flames();
    const walls: [Vec2, Vec2][] = [];
    const lay = V.map(() => 0);
    const start = c.cast + c.air;
    const shut = start + V.length * c.link;
    const g = h.scene.add.graphics().setDepth(LAYER.decal + 31);
    const pts = V.map((v) => ({ x: isoX(v.x, v.y), y: isoY(v.x, v.y) }));
    const danger = (x: number, y: number): boolean => inTriangle({ x, y }, V, 0.45) || walls.some(([a, b]) => nearSeg({ x, y }, a, b) < 0.75);
    s.danger.add(danger);
    V.forEach((v, i) => {
      const w = V[(i + 1) % V.length];
      // 다음에 이어질 줄을 미리 보여 준다
      s.after(m, start + i * c.link - (i ? 0 : 0.35), () => h.hazards.telegraphLane([{ ...v, a: Math.atan2(w.y - v.y, w.x - v.x), len: Math.hypot(w.x - v.x, w.y - v.y), half: 0.4 }], c.link + (i ? 0 : 0.35), () => {
        if (!m.alive) return;
        walls.push([v, w]);
        sfx.forgeBeat();
      }, 'fire'));
    });
    let hurtT = 0;
    let lit = 0;
    let burst = false;
    s.run(m, (dt, t) => {
      if (t > shut + c.burst + 0.7) return false;
      seeds.forEach((img, i) => {
        if (!img || !q) return;
        const k = Math.max(0, Math.min(1, (t - c.cast) / c.air));
        if (t < c.cast) return;
        if (!img.visible && i === 0) sfx.cast('fire');
        const x = from.x + (V[i].x - from.x) * k;
        const y = from.y + (V[i].y - from.y) * k;
        img.setVisible(!burst || t < shut + c.burst + 0.1).setFrame(`seed_${Math.floor(t * F.blaze.fps + i * 2) % q.n}`).setPosition(isoX(x, y), isoY(x, y) - 50 * (1 - k) - Math.sin(k * Math.PI) * 70).setDepth(depthOf(x, y) + 3);
      });
      // 줄을 따라 불이 번진다
      V.forEach((v, i) => {
        const w = V[(i + 1) % V.length];
        const len = Math.hypot(w.x - v.x, w.y - v.y);
        const k = Math.min(1, (t - start - i * c.link) / c.link);
        while (k > 0 && lay[i] * 0.72 < len * k) {
          const d = lay[i]++ * 0.72;
          fire.add(v.x + ((w.x - v.x) * d) / len, v.y + ((w.y - v.y) * d) / len, shut + c.burst + 0.3 - t, 0.85);
        }
      });
      fire.tick(dt);
      lit -= dt;
      if (lit <= 0) {
        lit = 0.1;
        if (t > start) for (const v of pts) h.light(v.x, v.y - 40, 130, 0.14);
      }
      hurtT -= dt;
      if (hurtT <= 0 && !burst && p.alive && !p.isAirborne && walls.some(([a, b]) => nearSeg(p, a, b) < 0.35 + p.radius)) {
        hurtT = 0.8;
        h.hurt(m, c.wallMul, 'fire');
        s.burst(p.x, p.y, 'fire', 6);
      }
      // 안쪽이 달아오른다
      const heat = t < start ? 0 : t < shut ? 0.1 * ((t - start) / (shut - start)) : t < shut + c.burst ? 0.14 + 0.3 * ((t - shut) / c.burst) : 0.44 * Math.max(0, 1 - (t - shut - c.burst) / 0.6);
      g.clear();
      if (heat > 0) {
        g.fillStyle(0xa82a08, heat);
        g.fillTriangle(pts[0].x, pts[0].y, pts[1].x, pts[1].y, pts[2].x, pts[2].y);
      }
      if (!burst && t >= shut + c.burst) {
        burst = true;
        const mid = { x: (V[0].x + V[1].x + V[2].x) / 3, y: (V[0].y + V[1].y + V[2].y) / 3 };
        for (let i = 0; i < 26; i++) {
          let a = h.rng.next();
          let b = h.rng.next();
          if (a + b > 1) {
            a = 1 - a;
            b = 1 - b;
          }
          fire.add(V[0].x + (V[1].x - V[0].x) * a + (V[2].x - V[0].x) * b, V[0].y + (V[1].y - V[0].y) * a + (V[2].y - V[0].y) * b, randRange(h.rng, 0.5, 0.7), randRange(h.rng, 1.1, 1.6));
        }
        s.boom(mid.x, mid.y, 2.6, FIRE);
        s.burst(mid.x, mid.y, 'fire', 24);
        h.light(isoX(mid.x, mid.y), isoY(mid.x, mid.y), 420, 0.5);
        h.shake(true);
        sfx.heavyHit();
        if (p.alive && !p.isAirborne && inTriangle(p, V, p.radius * 0.5)) h.hurt(m, c.damageMul, 'fire');
      }
      return true;
    }, () => {
      fire.end();
      g.destroy();
      for (const img of seeds) img?.destroy();
      s.danger.delete(danger);
    });
    return { duration: shut + 0.2 };
  };

  /** 영혼 뽑기: 내 그림자가 뽑혀 나와 마녀에게 걸어간다. 닿기 전에 부수거나, 내가 먼저 닿아 되찾는다 */
  const soulPull: Move = (m) => {
    const c = K.soulPull;
    const p = h.player;
    m.castMove('soulPull', 'a2', c.cast);
    sfx.monsterCast();
    s.once('soulPull', '내 그림자를 부수거나 붙잡아라! 마녀에게 닿으면 안 된다!', TOAST);
    h.hazards.reach(p.x, p.y, 0.9, c.cast, 0xc04030);
    s.after(m, c.cast, () => {
      const g = p.ghost();
      if (!p.alive || !g) return;
      const o = p.ghostOrigin();
      const from = { x: p.x, y: p.y };
      const to = soulSpot(p, m, (x, y) => s.ok(x, y));
      const e = h.spawn(MONSTERS.soulShade, p.x, p.y, m);
      e.hp = e.maxHp = partHp(m, c.hpPct);
      const mine = (): boolean => e.alive && e.summoner === m;
      e.dress(g.key, String(g.frame), o.y, g.scale, 90, 1, g.flip);
      sfx.teleport();
      h.effects.shockwave(isoX(p.x, p.y), isoY(p.x, p.y), 1.3, 0xd04030, 0.35);
      const v = Math.max(0.6, (Math.hypot(m.x - to.x, m.y - to.y) - c.grab) / c.walk); // 어디서 시작하든 걸리는 시간이 같게
      let puff = 0;
      const last = { x: p.x, y: p.y };
      const back = (): void => {
        // 그림자가 나에게 돌아온다
        for (let i = 0; i < 6; i++) s.burst(last.x + ((p.x - last.x) * i) / 6, last.y + ((p.y - last.y) * i) / 6, 'rift', 3);
      };
      // 붉게 타는 혼과, 마녀의 손으로 이어진 붉은 실
      const spirit = h.scene.add.image(0, 0, g.key, g.frame).setTintFill(0xe0402c).setBlendMode('ADD').setDepth(LAYER.darkness + 2);
      const thread = h.scene.add.graphics().setDepth(LAYER.darkness + 2).setBlendMode('ADD');
      const glow = (f: { key: string; frame: string | number; flip: boolean; scale: number }, t: number): void => {
        const q = p.ghostOrigin();
        const x = isoX(e.x, e.y);
        const y = isoY(e.x, e.y);
        spirit.setTexture(f.key, f.frame).setOrigin(q.x, q.y).setFlipX(f.flip).setScale(f.scale * (1.03 + 0.03 * Math.sin(t * 9))).setPosition(x, y).setAlpha(0.5 + 0.14 * Math.sin(t * 7));
        const bx = isoX(m.x, m.y);
        const by = isoY(m.x, m.y) - 74;
        const pts: Phaser.Types.Math.Vector2Like[] = [];
        for (let i = 0; i <= 14; i++) {
          const k = i / 14;
          pts.push({ x: x + (bx - x) * k, y: y - 42 + (by - y + 42) * k + Math.sin(k * Math.PI) * (16 + 5 * Math.sin(t * 5)) + Math.sin(k * 11 - t * 9) * 2.5 * Math.sin(k * Math.PI) });
        }
        thread.clear();
        for (const [w, a] of [[8, 0.1], [3.5, 0.28], [1.4, 0.75]]) {
          thread.lineStyle(w, 0xd03a28, a);
          thread.strokePoints(pts as Phaser.Math.Vector2[], false);
        }
      };
      m.rest(c.walk + 0.5);
      s.run(m, (dt, t) => {
        if (!mine()) {
          back();
          m.stagger(c.stun); // 부수면 마녀가 휘청인다
          return false;
        }
        if (!p.alive) return false;
        last.x = e.x;
        last.y = e.y;
        const now = p.ghost();
        glow(now ?? g, t);
        if (now) e.dress(now.key, String(now.frame), p.ghostOrigin().y, now.scale * (1 + 0.03 * Math.sin(t * 9)), 90, 1, now.flip);
        if (t < 0.4) {
          const k = 1 - (1 - t / 0.4) ** 2;
          e.place(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k);
          return true;
        }
        const n = normalize(m.x - e.x, m.y - e.y);
        moveWithCollision(h.grid, e, n.x * v * dt, n.y * v * dt, 0.3);
        puff -= dt;
        if (puff <= 0) {
          puff = 0.16;
          h.light(isoX(e.x, e.y), isoY(e.x, e.y) - 30, 110, 0.2);
        }
        if (Math.hypot(p.x - e.x, p.y - e.y) < c.touch && t > 0.55) {
          back();
          e.release();
          return false;
        }
        if (Math.hypot(m.x - e.x, m.y - e.y) > c.grab && t < c.walk + 2) return true;
        // 마녀가 그림자를 움켜쥔다
        m.castMove('soulPull', 'a1', 0.25);
        s.boom(e.x, e.y, 1.2, 0xd04030);
        s.burst(p.x, p.y, 'rift', 16);
        h.effects.shockwave(isoX(p.x, p.y), isoY(p.x, p.y), 1.2, 0xd04030, 0.3);
        h.shake(false);
        h.hurt(m, c.damageMul, 'fire');
        h.chill(c.chill, c.chillSec);
        e.release();
        return false;
      }, () => {
        spirit.destroy();
        thread.destroy();
        if (mine()) e.release();
      });
    });
    return { duration: c.cast + 0.5 };
  };

  return { fireDash, wingGale, executionOrder, hellGates, fireTriangle, soulPull };
}
