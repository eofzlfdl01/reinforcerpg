// 4장 보스들의 새 기술 (유저 결정 2027-01-01): 서리 여왕 셋, 설인 왕·빙결 늑대·얼음 심장 하나씩. 수치는 data/bossSkills.ts.
// 규칙: 몸짓 + 바닥 표시, 이동기 없이 걸어서 피할 수 있게 (tests/bossDodge.test.ts).
// [ONLINE] 기술 시작·자리는 서버가 정하고, 화면은 이 대본으로 그린다.

import type Phaser from 'phaser';
import { BOSS_FX as F, bossFxKey } from '../../data/bossFx';
import { BOSS_SKILLS as K } from '../../data/bossSkills';
import type { BossPatternId } from '../../data/monsters';
import { sfx } from '../../audio/sfx';
import { mirrorPath, mirrorSpots, nearSeg, onRay, type Seg } from '../../core/bossKit';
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
const ICE = 0x90d0ff;
const TOAST = '#a0d8ff';
const DEG = Math.PI / 180;
const turn = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export function act4Moves(s: BossSkills): Partial<Record<BossPatternId, Move>> {
  const h = s.h;

  /** 쓸어 가는 숨결: 부채꼴 다섯 조각이 한쪽에서 반대쪽으로 차례로 얼어붙는다. 지나간 쪽으로 넘어가면 된다 */
  const sweepBreath: Move = (m) => {
    const c = s.k(m, 'sweepBreath');
    const p = h.player;
    const half = (c.spanDeg * DEG) / c.wedges / 2;
    const side = h.rng.next() < 0.5 ? 1 : -1;
    const mid = Math.atan2(p.y - m.y, p.x - m.x);
    const { x, y } = m;
    const angle = (k: number): number => mid + side * (k - (c.wedges - 1) / 2) * half * 2;
    const total = c.warn + (c.wedges - 1) * c.every;
    // 얼어 가는 차례. 어려움: 가운데까지 갔다가 되돌아오기도 한다
    const last = c.wedges - 1;
    const back = h.rng.next() < c.turnBack;
    const wedge = (i: number): number => (back ? last / 2 - Math.abs(i - last / 2) : i);
    let hit = false;
    m.castMove('sweepBreath', 's2', c.warn);
    sfx.monsterCast();
    s.once('sweepBreath', c.turnBack ? '숨결이 되돌아오기도 한다! 끝까지 지켜봐라!' : '숨결이 지나간 쪽으로 넘어가라!', TOAST);
    for (let k = 0; k < c.wedges; k++) {
      const a = angle(wedge(k));
      // 같은 조각이 또 얼 때는 먼저 것이 얼고 나서 비친다
      const show = back && k > last / 2 ? c.warn + (last - k) * c.every + 0.02 : 0.01 + k * c.show;
      s.after(m, show, () => h.hazards.telegraphCone(x, y, c.length, a, half, c.warn + k * c.every - show, () => {
        if (!m.alive) return;
        const spots: Vec2[] = [];
        for (let d = 1.6; d < c.length; d += 1.15) spots.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d });
        s.fx.breath(x, y, a, half, c.length, spots);
        sfx.cast('cold');
        const d = Math.hypot(p.x - x, p.y - y);
        if (hit || !p.alive || p.isAirborne || d > c.length + p.radius) return;
        if (Math.abs(turn(Math.atan2(p.y - y, p.x - x) - a)) * d > half * d + p.radius) return;
        hit = true;
        h.hurt(m, c.damageMul, 'cold');
        h.chill(c.chill, c.chillSec);
      }, 'cold'));
    }
    s.run(m, (_dt, t) => {
      // 숨결을 따라 고개를 돌린다
      const k = Math.max(0, Math.min(c.wedges - 1, (t - c.warn) / c.every));
      const a = angle(t < c.warn ? 0 : wedge(k));
      m.look(Math.cos(a), Math.sin(a));
      if (t < total) return true;
      s.tired(m, c.tired);
      return false;
    });
    return { duration: total + 0.4 };
  };

  /** 얼음 거울: 거울 셋이 솟고, 여왕이 던진 창이 거울에 꺾이며 날아간다. 마지막에는 나를 겨눈다. 두 번째 창은 마지막 거울이 도로 뱉는다 (그동안 여왕은 걸어와 때린다) */
  const iceMirror: Move = (m) => {
    const c = s.k(m, 'iceMirror');
    const p = h.player;
    m.castMove('iceMirror', 's2', c.cast);
    m.rest(c.cast + c.warn + (c.shots - 1) * (c.gap + c.next) + 1.6);
    sfx.monsterCast();
    s.once('iceMirror', c.fade ? '선이 곧 사라진다! 창이 올 길을 기억해라!' : '창이 거울에 꺾인다! 선 밖에 서라!', TOAST);
    const spots = mirrorSpots(h.rng, p, m, (x, y) => s.ok(x, y));
    const up = s.fx.seq('mirror', 'up');
    const imgs: (Img | null)[] = spots.map((q, i) => s.fx.image('mirror', 'up', 0, isoX(q.x, q.y), isoY(q.x, q.y), F.mirror.size)?.setDepth(depthOf(q.x, q.y)).setFlipX(i % 2 > 0).setVisible(false) ?? null);
    const shine: number[] = spots.map(() => 0);
    let broken = false;
    const shatter = (): void => {
      if (broken) return;
      broken = true;
      spots.forEach((q, i) => {
        imgs[i]?.destroy();
        s.fx.once('mirror', 'break', isoX(q.x, q.y), isoY(q.x, q.y), F.mirror.size, 0.42, 0.05, 0.25);
        s.burst(q.x, q.y, 'cold', 8);
      });
      if (spots.length) sfx.forgeCrack(0.7);
    };
    // 거울: 땅에서 솟고, 창이 부딪히면 번쩍
    s.run(m, (dt, t) => {
      imgs.forEach((img, i) => {
        if (!img?.active || !up) return;
        const k = (t - i * 0.12) / (c.cast * 0.6);
        if (k <= 0) return;
        if (!img.visible) s.burst(spots[i].x, spots[i].y, 'cold', 5);
        shine[i] = Math.max(0, shine[i] - dt * 5);
        img.setVisible(true).setFrame(`up_${Math.min(up.n - 1, Math.floor(k * up.n))}`).setScale(img.scaleX < 0 ? -up.s * F.mirror.size : up.s * F.mirror.size, up.s * F.mirror.size * (1 + 0.06 * shine[i]));
        s.veil(img, spots[i].x, spots[i].y, 62, 120);
        if (shine[i] > 0.5) img.setTintFill(0xd8ecff);
        else img.clearTint();
      });
      return !broken;
    }, shatter);
    const shot = (n: number, warn: number): void => {
      if (!m.alive) return;
      const back = [...spots].reverse();
      const order = n ? back.slice(1) : spots;
      if (n) {
        const k = spots.length - 1;
        s.run(m, (_dt, t) => {
          if (broken || t >= warn) return false;
          shine[k] = 0.45 + 0.35 * Math.sin(t * 16) ** 2; // 창을 머금은 거울이 떤다
          return true;
        });
        sfx.cast('cold');
      } else {
        m.look(p.x - m.x, p.y - m.y);
        m.castMove('iceMirror', 'a1', warn);
      }
      const path = mirrorPath(n ? back[0] ?? m : m, order, p, c.over, (x, y) => s.ok(x, y));
      const go = (): void => {
        if (!m.alive) return;
        sfx.bow();
        fly(path, order);
        if (n + 1 < c.shots) s.after(m, c.gap, () => shot(n + 1, c.next));
      };
      const hide = h.hazards.telegraphLane(path.map((l) => ({ x: l.x0, y: l.y0, a: Math.atan2(l.y1 - l.y0, l.x1 - l.x0), len: Math.hypot(l.x1 - l.x0, l.y1 - l.y0), half: c.half })), warn, c.fade ? () => {} : go);
      if (!c.fade) return;
      // 어려움: 선이 먼저 사라지고, 창은 그 길로 날아온다
      const inWay = (x: number, y: number): boolean => path.some((l) => nearSeg({ x, y }, { x: l.x0, y: l.y0 }, { x: l.x1, y: l.y1 }) <= c.half + 0.35);
      s.after(m, warn * c.fade, hide);
      s.run(m, (_dt, t) => {
        if (t >= 0.1) s.danger.add(inWay);
        return t < warn + 0.7;
      }, () => s.danger.delete(inWay));
      s.after(m, warn, go);
    };
    const fly = (path: Seg[], order: Vec2[]): void => {
      const q = s.fx.seq('mirror', 'lance');
      const img = s.fx.image('mirror', 'lance', 0, 0, 0, F.mirror.lance)?.setOrigin(0.68, 0.5) ?? null;
      let leg = 0;
      let d = 0;
      let hit = false;
      const line = h.scene.add.graphics().setDepth(LAYER.decal + 41); // 창이 아직 지나지 않은 길
      const draw = (): void => {
        if (s.k(m, 'iceMirror').fade) return;
        line.clear();
        for (let i = leg; i < path.length; i++) {
          const l = path[i];
          const k = i === leg ? d / Math.hypot(l.x1 - l.x0, l.y1 - l.y0) : 0;
          const x = l.x0 + (l.x1 - l.x0) * k;
          const y = l.y0 + (l.y1 - l.y0) * k;
          for (const [w, a] of [[9, 0.12], [3, 0.4]]) line.lineStyle(w, ICE, a).lineBetween(isoX(x, y), isoY(x, y), isoX(l.x1, l.y1), isoY(l.x1, l.y1));
        }
      };
      s.run(m, (dt) => {
        draw();
        let left = c.speed * dt;
        while (left > 0) {
          const l = path[leg];
          const len = Math.hypot(l.x1 - l.x0, l.y1 - l.y0);
          const go = Math.min(left, len - d, 0.4);
          d += go;
          left -= go;
          const x = l.x0 + ((l.x1 - l.x0) * d) / len;
          const y = l.y0 + ((l.y1 - l.y0) * d) / len;
          if (!hit && h.inside(x, y, c.half)) {
            hit = true;
            h.hurt(m, c.damageMul, 'cold');
            h.chill(c.chill, c.chillSec);
            s.burst(p.x, p.y, 'cold', 10);
          }
          if (img && q) img.setPosition(isoX(x, y), isoY(x, y) - 30).setDepth(depthOf(x, y) + 20).setRotation(Math.atan2(isoY(l.x1, l.y1) - isoY(l.x0, l.y0), isoX(l.x1, l.y1) - isoX(l.x0, l.y0)));
          if (d >= len - 0.001) {
            leg++;
            d = 0;
            s.burst(x, y, 'cold', 7);
            sfx.block();
            const i = spots.indexOf(order[leg - 1]);
            if (i >= 0) shine[i] = 1;
            h.light(isoX(x, y), isoY(x, y) - 40, 130, 0.25);
            if (leg >= path.length) return false;
          }
        }
        return true;
      }, () => {
        line.destroy();
        img?.destroy();
      });
    };
    s.after(m, c.cast, () => shot(0, c.warn));
    const last = c.cast + c.warn + (c.shots - 1) * (c.gap + c.next);
    s.after(m, last + 1.5, shatter);
    return { duration: c.cast + c.warn + 0.35 };
  };

  /** 서리 눈꽃: 여왕에게서 뻗은 여섯 갈래 얼음 빛이 천천히 돈다. 빛 사이에서 같이 돈다. 중간에 한 번 반대로 */
  const frostStar: Move = (m) => {
    const c = K.frostStar;
    const p = h.player;
    const { x, y } = m;
    const base = Math.atan2(p.y - y, p.x - x) + Math.PI / c.rays; // 처음에는 빛 사이에 선다
    let spin = h.rng.next() < 0.5 ? 1 : -1;
    let a = base;
    let hurtT = 0;
    let puff = 0;
    m.castMove('frostStar', 's1', c.cast);
    m.anchor(c.cast + c.time);
    sfx.monsterCast();
    s.once('frostStar', '빛 사이에서 같이 돌아라!', TOAST);
    const box = h.scene.add.container(0, 0).setScale(1, 0.5).setDepth(LAYER.decal + 42);
    const glow = h.scene.add.container(0, 0).setScale(1, 0.5).setDepth(LAYER.glowOverDark + 1);
    const q = s.fx.seq('ray', 'glow');
    const parts: [Img, Img][] = [];
    for (let i = 0; q && i < c.rays; i++) {
      const mk = (to: Phaser.GameObjects.Container): Img => {
        const img = h.scene.make.image({ key: bossFxKey('ray'), frame: 'glow_0', add: false }).setOrigin(0, 0.5).setAlpha(0);
        to.add(img);
        return img;
      };
      parts.push([mk(box), mk(glow).setBlendMode('ADD')]);
    }
    const rays = (): number[] => [...Array(c.rays).keys()].map((i) => a + (i / c.rays) * Math.PI * 2);
    const danger = (px: number, py: number): boolean => rays().some((r) => onRay(px - x, py - y, r, 0.1) || onRay(px - x, py - y, r + spin * c.spin * 0.35, 0.1));
    s.danger.add(danger);
    h.hazards.telegraphLane(rays().map((r) => ({ x: x + Math.cos(r), y: y + Math.sin(r), a: r, len: c.length - 1, half: c.half })), c.cast, () => {
      if (!m.alive) return;
      s.boom(x, y, 1.7, ICE);
      sfx.cast('cold');
    });
    s.run(m, (dt, t) => {
      const u = t - c.cast;
      if (u > c.time || !p.alive) return false;
      if (u > 0) {
        m.pose('s1', 0.95);
        // 한가운데서 멈췄다가 반대로 돈다
        const turnAt = c.time / 2;
        const ease = Math.min(1, u / 0.5, Math.abs(u - turnAt) / 0.35);
        if (u >= turnAt && u - dt < turnAt) spin = -spin;
        a += spin * c.spin * ease * dt;
        hurtT -= dt;
        if (hurtT <= 0 && p.alive && !p.isAirborne && rays().some((r) => onRay(p.x - x, p.y - y, r, 0))) {
          hurtT = c.again;
          h.hurt(m, c.damageMul, 'cold');
          s.burst(p.x, p.y, 'cold', 8);
        }
        puff -= dt;
        if (puff <= 0) {
          puff = 0.12;
          const r = rays()[Math.floor(h.rng.next() * c.rays)];
          const d = randRange(h.rng, 1.5, c.length);
          s.burst(x + Math.cos(r) * d, y + Math.sin(r) * d, 'cold', 1);
        }
      }
      // 빛줄기: 여왕 발밑에서 뻗어 나온다
      const k = Math.max(0, Math.min(1, (t - c.cast * 0.55) / (c.cast * 0.45)));
      const out = Math.min(1, (c.time - u) / 0.35);
      const list = rays();
      parts.forEach((pr, i) => pr.forEach((img, n) => {
        const r = list[i];
        GroundLayer.at(img, x + Math.cos(r) * 0.8, y + Math.sin(r) * 0.8, r);
        img.setScale((((c.length - 0.8) * ISO_UNIT) / img.width) * k, q!.s * F.ray.wide * (u > 0 ? 1 + Math.sin(t * 9 + i) * 0.06 : 0.5));
        img.setAlpha((n ? 0.16 + 0.07 * Math.sin(t * 7 + i * 2) : 0.95) * Math.min(1, k * 2) * out * (u > 0 ? 1 : 0.55));
      }));
      return true;
    }, () => {
      box.destroy();
      glow.destroy();
      s.danger.delete(danger);
      if (m.alive) s.tired(m, c.tired);
    });
    return { duration: c.cast + c.time + 0.3 };
  };

  /** 얼음 바위: 바위 둘을 던진다. 바위는 땅에 남는다. 이어지는 돌진이 바위에 부딪히면 기절한다 */
  const iceBoulder: Move = (m) => {
    const c = K.iceBoulder;
    const p = h.player;
    type Rock = Vec2 & { img: Img | null; gone: boolean };
    const rocks: Rock[] = [];
    s.once('iceBoulder', '바위 뒤에 서라! 돌진하다 부딪히면 기절한다!', TOAST);
    const crumble = (r: Rock): void => {
      if (r.gone) return;
      r.gone = true;
      r.img?.destroy();
      s.fx.once('boulder', 'break', isoX(r.x, r.y), isoY(r.x, r.y), F.boulder.size, 0.45, 0.05, 0.3);
      s.burst(r.x, r.y, 'cold', 14);
      h.effects.dustBurst(isoX(r.x, r.y), isoY(r.x, r.y), 8);
    };
    const toss = (n: number): void => {
      m.look(p.x - m.x, p.y - m.y);
      m.castMove('iceBoulder', 'a2', c.cast);
      let to = { x: p.x, y: p.y };
      if (n) {
        // 둘째는 내 옆, 설인과 나 사이 쪽에
        const d = normalize(p.x - m.x, p.y - m.y);
        const side = h.rng.next() < 0.5 ? 1 : -1;
        for (const k of [side, -side]) {
          const q = { x: p.x - d.x * 1.2 - d.y * k * 2, y: p.y - d.y * 1.2 + d.x * k * 2 };
          if (s.ok(q.x, q.y)) {
            to = q;
            break;
          }
        }
      }
      const land = c.cast + c.air;
      h.hazards.telegraph([{ ...to, r: c.radius }], land, () => {
        if (!m.alive) return;
        s.boom(to.x, to.y, c.radius, ICE);
        s.burst(to.x, to.y, 'cold', 10);
        if (h.inside(to.x, to.y, c.radius)) h.hurt(m, c.damageMul, 'cold');
        rocks.push({ ...to, gone: false, img: s.fx.image('boulder', 'sit', 0, isoX(to.x, to.y), isoY(to.x, to.y), F.boulder.size)?.setDepth(depthOf(to.x, to.y)) ?? null });
      }, 'cold');
      const q = s.fx.seq('boulder', 'fly');
      const img = s.fx.image('boulder', 'fly', 0, 0, 0, F.boulder.size)?.setVisible(false) ?? null;
      const shade = h.scene.add.image(0, 0, TEX.shadow).setDepth(LAYER.shadow).setAlpha(0);
      s.run(m, (_dt, t) => {
        const k = (t - c.cast) / c.air;
        if (k >= 1) return false;
        if (k < 0) return true;
        if (!img?.visible) {
          img?.setVisible(true);
          sfx.swing();
        }
        const x = m.x + (to.x - m.x) * k;
        const y = m.y + (to.y - m.y) * k;
        const up = 105 * (1 - k) + Math.sin(k * Math.PI) * 80;
        if (q) img?.setFrame(`fly_${Math.floor(t * 14) % q.n}`);
        img?.setPosition(isoX(x, y), isoY(x, y) - up).setDepth(depthOf(x, y) + 60);
        shade.setPosition(isoX(x, y), isoY(x, y)).setScale(((1.6 * ISO_UNIT) / shade.width) * (0.5 + 0.5 * k)).setAlpha(0.6 * k);
        return true;
      }, () => {
        img?.destroy();
        shade.destroy();
      });
    };
    for (let n = 0; n < c.rocks; n++) s.after(m, 0.01 + n * c.every, () => toss(n));
    const at = (c.rocks - 1) * c.every + c.cast + c.air + 0.2;
    s.after(m, at, () => {
      const dir = normalize(p.x - m.x, p.y - m.y);
      const from = { x: m.x, y: m.y };
      let len = 1;
      while (len < c.length && s.ok(m.x + dir.x * (len + 0.9), m.y + dir.y * (len + 0.9))) len += 0.5;
      // 길에 바위가 있으면 거기까지
      let block: Rock | null = null;
      for (const r of rocks) {
        const along = (r.x - from.x) * dir.x + (r.y - from.y) * dir.y;
        const off = Math.abs((r.x - from.x) * dir.y - (r.y - from.y) * dir.x);
        if (r.gone || off > c.half + 0.35 || along < 0.5 || along - 0.7 > len) continue;
        len = Math.max(0.4, along - 0.7);
        block = r;
      }
      const dur = Math.max(0.08, len / c.speed);
      m.look(dir.x, dir.y);
      m.castMove('iceBoulder', 'a1', c.chargeWarn + dur * 0.7);
      let hit = false;
      h.hazards.telegraphLane([{ ...from, a: Math.atan2(dir.y, dir.x), len, half: c.half }], c.chargeWarn, () => {
        if (!m.alive) return;
        sfx.monsterAttack(true);
        s.run(m, (_dt, t) => {
          const k = Math.min(1, t / dur);
          m.place(from.x + dir.x * len * k, from.y + dir.y * len * k);
          h.effects.dustBurst(isoX(m.x, m.y), isoY(m.x, m.y), 1);
          if (!hit && h.inside(m.x, m.y, c.half)) {
            hit = true;
            h.hurt(m, c.chargeMul, 'physical');
          }
          if (k < 1) return true;
          if (block && !block.gone) {
            s.boom(block.x, block.y, 1.6, ICE);
            crumble(block);
            m.stagger(c.stun);
          }
          return false;
        });
      });
    });
    const total = at + c.chargeWarn + c.length / c.speed;
    // 남은 바위는 조금 있다 부서진다
    s.run(m, (_dt, t) => {
      for (const r of rocks) if (!r.gone && r.img) s.veil(r.img, r.x, r.y, 52, 75);
      return t < total + 1.2;
    }, () => {
      for (const r of rocks) crumble(r);
    });
    return { duration: total + 0.3 };
  };

  /** 서리 질주: 늑대가 나를 빙 둘러 달리며 얼음 가시를 세운다. 고리가 닫히면 안쪽이 얼어 터진다 */
  const frostDash: Move = (m) => {
    const c = K.frostDash;
    const p = h.player;
    m.castMove('frostDash', 's2', c.cast);
    sfx.howl();
    s.once('frostDash', '얼음 고리가 닫히기 전에 나가라!', TOAST);
    const o = { x: p.x, y: p.y };
    const a0 = Math.atan2(m.y - o.y, m.x - o.x);
    const spin = h.rng.next() < 0.5 ? 1 : -1;
    const clear = h.hazards.reach(o.x, o.y, c.radius, c.cast + c.run + c.burst, ICE);
    const from = { x: m.x, y: m.y };
    const spikes: Vec2[] = [];
    const danger = (x: number, y: number): boolean => spikes.some((q) => Math.hypot(x - q.x, y - q.y) < c.thorn + 0.35);
    s.danger.add(danger);
    let laid = 0;
    let hurtT = 0;
    let running = false;
    const n = Math.round((Math.PI * 2 * c.radius) / c.step);
    s.run(m, (dt, t) => {
      const u = t - c.cast;
      if (u < -0.18) return true;
      const ring = (k: number): Vec2 => ({ x: o.x + Math.cos(a0 + spin * k * Math.PI * 2) * c.radius, y: o.y + Math.sin(a0 + spin * k * Math.PI * 2) * c.radius });
      if (!running) {
        running = true;
        m.play('walk', 0.42, true);
        sfx.swing();
      }
      const was = { x: m.x, y: m.y };
      if (u < 0) {
        // 고리로 뛰어든다
        const k = (u + 0.18) / 0.18;
        const q = ring(0);
        m.place(from.x + (q.x - from.x) * k, from.y + (q.y - from.y) * k);
      } else if (u < c.run) {
        const q = ring(u / c.run);
        if (s.ok(q.x, q.y)) m.place(q.x, q.y);
      }
      if (u < c.run) m.look(m.x - was.x, m.y - was.y);
      while (laid < n && u > ((laid + 0.9) / n) * c.run) {
        // 지나온 자리에서 솟는다
        const q = ring(laid++ / n);
        if (!s.ok(q.x, q.y)) continue;
        spikes.push(q);
        s.fx.rise('ice', 'spike', q.x + randRange(h.rng, -0.1, 0.1), q.y + randRange(h.rng, -0.1, 0.1), { up: 0.12, stay: Math.max(0.2, c.run + c.burst - u), down: 0.3, size: randRange(h.rng, 0.95, 1.2), peak: 0 });
        h.effects.dustBurst(isoX(q.x, q.y), isoY(q.x, q.y), 1);
      }
      hurtT -= dt;
      if (hurtT <= 0 && p.alive && !p.isAirborne && spikes.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < c.thorn + p.radius)) {
        hurtT = 0.9;
        h.hurt(m, c.thornMul, 'cold');
        s.burst(p.x, p.y, 'cold', 6);
      }
      return u < c.run + c.burst;
    }, () => {
      clear();
      s.danger.delete(danger);
    });
    s.after(m, c.cast + c.run, () => {
      m.castMove('frostDash', 's2', c.burst);
      h.hazards.telegraph([{ ...o, r: c.radius - 0.1 }], c.burst, () => {
        if (!m.alive) return;
        s.iceBloom(o.x, o.y, c.radius * 0.95);
        s.boom(o.x, o.y, c.radius, ICE);
        for (let i = 0; i < 12; i++) {
          const a = i * 2.4;
          const r = Math.sqrt((i + 1) / 12) * (c.radius - 0.7);
          s.fx.rise('ice', 'spike', o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, { up: 0.12, stay: 0.35, down: 0.3, size: randRange(h.rng, 0.9, 1.5), peak: 0 });
        }
        sfx.cast('cold');
        if (h.inside(o.x, o.y, c.radius - 0.1)) {
          h.hurt(m, c.damageMul, 'cold');
          h.chill(c.chill, c.chillSec);
        }
      }, 'cold');
    });
    return { duration: c.cast + c.run + c.burst + 0.3 };
  };

  /** 심장 박동: 세 번 뛰며 점점 크게 터진다. 마지막 박동에는 얼음 조각이 사방으로 날아간다 */
  const heartBeat: Move = (m) => {
    const c = K.heartBeat;
    const { x, y } = m;
    s.once('heartBeat', '점점 크게 터진다! 한 걸음씩 물러나라!', TOAST);
    const total = c.warn + (c.radii.length - 1) * c.every;
    const beat = (n: number): void => {
      const warn = n ? c.every : c.warn;
      const r = c.radii[n];
      m.castMove('heartBeat', 'a1', warn);
      h.hazards.telegraph([{ x, y, r }], warn, () => {
        if (!m.alive) return;
        s.boom(x, y, r, ICE, n === 2);
        sfx.forgeBeat();
        const k = 7 + n * 4;
        for (let i = 0; i < k; i++) {
          const a = (i / k) * Math.PI * 2 + n;
          const q = { x: x + Math.cos(a) * (r - 0.45), y: y + Math.sin(a) * (r - 0.45) };
          if (s.ok(q.x, q.y)) s.fx.rise('ice', 'spike', q.x, q.y, { up: 0.1, stay: 0.25, down: 0.3, size: 0.85 + n * 0.2, peak: 0 });
        }
        if (h.inside(x, y, r)) {
          h.hurt(m, c.damageMul[n], 'cold');
          h.chill(c.chill, c.chillSec);
        }
        if (n + 1 < c.radii.length) beat(n + 1);
        else {
          const at = Math.atan2(h.player.y - y, h.player.x - x);
          for (let i = 0; i < c.bolts; i++) {
            const a = at + ((i + 0.5) / c.bolts) * Math.PI * 2;
            h.hazards.shoot(x + Math.cos(a) * (r - 0.5), y + Math.sin(a) * (r - 0.5), { x: Math.cos(a), y: Math.sin(a) }, 'iceBolt', c.boltSpeed, ((m.damageMin + m.damageMax) / 2) * c.boltMul, 'cold', m);
          }
        }
      }, 'cold');
    };
    beat(0);
    s.run(m, (_dt, t) => {
      if (t > total) return false;
      // 뛸 때마다 부풀었다 오므라든다
      const n = t < c.warn ? 0 : 1 + Math.floor((t - c.warn) / c.every);
      const k = t < c.warn ? t / c.warn : ((t - c.warn) % c.every) / c.every;
      m.swell = 1 + (0.05 + 0.045 * n) * k ** 3 + (k < 0.15 && n ? 0.08 * (1 - k / 0.15) : 0);
      return true;
    }, () => {
      m.swell = 1;
      if (m.alive) m.hold(c.tired);
    });
    return { duration: total + 0.3 };
  };

  return { sweepBreath, iceMirror, frostStar, iceBoulder, frostDash, heartBeat };
}
