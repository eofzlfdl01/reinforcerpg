// 3장 보스들의 새 기술 (유저 결정 2027-01-01): 무덤의 군주 셋, 미라 왕·거대 스카라브·모래 마녀 하나씩. 수치는 data/bossSkills.ts.
// 규칙: 몸짓 + 바닥 표시, 이동기 없이 걸어서 피할 수 있게 (tests/bossDodge.test.ts).
// [ONLINE] 기술 시작·자리는 서버가 정하고, 화면은 이 대본으로 그린다.

import type Phaser from 'phaser';
import { BOSS_FX as F } from '../../data/bossFx';
import { BOSS_SKILLS as K } from '../../data/bossSkills';
import type { BossPatternId } from '../../data/monsters';
import { sfx } from '../../audio/sfx';
import { bossFxKey } from '../../data/bossFx';
import { bentPath, cellOf, gazeBeats, guardSpot, netLines, sinkCells, type Seg } from '../../core/bossKit';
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
const SAND = 0xb08a50;
const turn = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** 점에서 선까지의 거리 */
const gapTo = (p: Vec2, l: Seg): number => {
  const dx = l.x1 - l.x0;
  const dy = l.y1 - l.y0;
  const k = Math.max(0, Math.min(1, ((p.x - l.x0) * dx + (p.y - l.y0) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - l.x0 - dx * k, p.y - l.y0 - dy * k);
};

export function act3Moves(s: BossSkills): Partial<Record<BossPatternId, Move>> {
  const h = s.h;
  const warnColor = 0xd04822;

  /** 잇단 도약: 내가 있는 자리로 세 번 이어서 뛰어든다. 마지막이 가장 크다 */
  const tripleLeap: Move = (m) => {
    const c = s.k(m, 'tripleLeap');
    const p = h.player;
    s.once('tripleLeap', c.late ? '마지막 도약은 한 박자 늦다! 그림자가 멈추면 피해라!' : '세 번 뛰어든다! 끝까지 움직여라!', '#ffd090');
    let n = 0;
    const jump = (): void => {
      const last = n === c.hits - 1;
      const warn = last ? c.lastWarn : c.warn;
      const r = last ? c.lastRadius : c.radius;
      const from = { x: m.x, y: m.y };
      const to = { x: p.x, y: p.y };
      n++;
      m.look(to.x - m.x, to.y - m.y);
      m.castMove('tripleLeap', 'a2', warn);
      if (n === 1) sfx.growl(true);
      h.hazards.telegraph([{ ...to, r }], warn, () => {
        if (!m.alive) return;
        m.place(to.x, to.y);
        m.rise = 0;
        s.boom(to.x, to.y, r, 0xffa040);
        s.burst(to.x, to.y, 'sand', last ? 18 : 8);
        if (h.inside(to.x, to.y, r)) h.hurt(m, last ? c.lastMul : c.damageMul, 'physical');
        if (last) s.tired(m, c.tired);
        else if (n === c.hits - 1 && c.late) {
          // 어려움: 마지막은 그림자가 나를 따라다니다가 멈춘다
          m.hold(c.late + c.lastWarn + 0.3);
          m.channel('s1', c.late, 0.5);
          sfx.growl(true);
          h.hazards.reach(p.x, p.y, c.lastRadius, c.late, 0xd08040, p);
          s.after(m, c.late, jump);
        } else jump();
      });
      s.run(m, (_dt, t) => {
        const k = (t - (warn - c.air)) / c.air;
        if (k <= 0) return true;
        if (k >= 1) return false;
        if (m.rise === 0) {
          sfx.swing();
          h.effects.dustBurst(isoX(from.x, from.y), isoY(from.x, from.y), 8);
        }
        m.place(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k);
        m.rise = Math.max(0.01, Math.sin(k * Math.PI) * c.high);
        return true;
      }, () => {
        m.rise = 0;
      });
    };
    jump();
    return { duration: c.warn * (c.hits - 1) + c.late + c.lastWarn + 0.3 };
  };

  /** 돌아오는 도끼: 모래로 빚은 도끼가 곧게 날아갔다가, 끝에서 맴돌고, 나를 지나 군주에게 돌아온다 */
  const axeBack: Move = (m) => {
    const c = s.k(m, 'axeBack');
    const p = h.player;
    const dir = normalize(p.x - m.x, p.y - m.y);
    let len = 2;
    while (len < c.length && s.ok(m.x + dir.x * (len + 0.5), m.y + dir.y * (len + 0.5))) len += 0.5;
    const from = { x: m.x, y: m.y };
    const end = { x: from.x + dir.x * len, y: from.y + dir.y * len };
    m.castMove('axeBack', 'a1', c.warn);
    m.rest(c.warn + len / c.speed + c.wait + 0.5);
    s.once('axeBack', c.bend ? '도끼가 휘어서 돌아온다! 길을 보고 비켜라!' : '도끼가 되돌아온다! 두 번 비켜서라!', '#ffd090');
    h.hazards.telegraphLane([{ ...from, a: Math.atan2(dir.y, dir.x), len, half: c.half }], c.warn, () => {
      if (!m.alive) return;
      sfx.swing();
      const q = s.fx.seq('axe', 'spin');
      const img = s.fx.image('axe', 'spin', 0, 0, 0, F.axe.size);
      const shade = h.scene.add.image(0, 0, TEX.shadow).setDepth(LAYER.shadow).setAlpha(0.5);
      shade.setScale((c.half * 2 * ISO_UNIT) / shade.width);
      const at = { ...from };
      let glint = 0;
      let hit = false;
      let back: { path: Vec2[]; len: number; go: number } | null = null; // 돌아오는 길 (어려움에서는 휜다)
      const fly = len / c.speed;
      s.run(m, (dt, t) => {
        const cut = (): void => {
          if (!hit && h.inside(at.x, at.y, c.half)) {
            hit = true;
            h.hurt(m, c.damageMul, 'physical');
          }
        };
        if (t < fly) {
          at.x = from.x + dir.x * c.speed * t;
          at.y = from.y + dir.y * c.speed * t;
          cut();
        } else if (!back) {
          // 끝에 닿았다: 지금 내가 있는 쪽을 겨눈다
          at.x = end.x;
          at.y = end.y;
          hit = false;
          const to = { x: p.x - end.x, y: p.y - end.y };
          const d = Math.hypot(to.x, to.y);
          const past = Math.min(c.length + 3, d + c.past) - d;
          const path = c.bend ? bentPath(end, p, past, c.bend, h.rng.next() < 0.5 ? 1 : -1) : [{ ...end }, { x: end.x + (to.x / d) * (d + past), y: end.y + (to.y / d) * (d + past) }];
          const legs = path.slice(1).map((q, i) => ({ ...path[i], a: Math.atan2(q.y - path[i].y, q.x - path[i].x), len: Math.hypot(q.x - path[i].x, q.y - path[i].y), half: c.half }));
          back = { path, len: legs.reduce((n, l) => n + l.len, 0), go: t + c.wait };
          h.hazards.telegraphLane(legs, c.wait, () => sfx.swing());
          h.effects.dustBurst(isoX(end.x, end.y), isoY(end.x, end.y), 8);
        } else if (t > back.go) {
          const d = (t - back.go) * c.speed;
          if (d <= back.len) {
            let left = d;
            for (let i = 1; i < back.path.length; i++) {
              const a = back.path[i - 1];
              const b = back.path[i];
              const n = Math.hypot(b.x - a.x, b.y - a.y);
              at.x = a.x + ((b.x - a.x) * Math.min(left, n)) / n;
              at.y = a.y + ((b.y - a.y) * Math.min(left, n)) / n;
              left -= n;
              if (left <= 0) break;
            }
            cut();
          } else {
            // 나를 지난 뒤에는 군주의 손으로
            const g = { x: m.x - at.x, y: m.y - at.y };
            const r = Math.hypot(g.x, g.y);
            const v = c.speed * 1.2 * dt;
            if (r <= Math.max(0.5, v) || d > back.len + 14) {
              s.burst(m.x, m.y, 'sand', 10);
              return false;
            }
            at.x += (g.x / r) * v;
            at.y += (g.y / r) * v;
          }
        }
        const sx = isoX(at.x, at.y);
        const sy = isoY(at.x, at.y);
        if (img && q) {
          const grow = Math.min(1, 0.4 + t / 0.15);
          img.setFrame(`spin_${Math.floor(t * F.axe.fps) % q.n}`).setScale(q.s * F.axe.size * grow).setPosition(sx, sy).setDepth(depthOf(at.x, at.y) + 6);
        }
        shade.setPosition(sx, sy);
        glint -= dt;
        if (glint <= 0) {
          glint = 0.07;
          h.light(sx, sy - 24, 120, 0.18);
        }
        if (h.rng.next() < dt * 22) h.effects.dustBurst(sx + randRange(h.rng, -30, 30), sy, 1);
        return true;
      }, () => {
        img?.destroy();
        shade.destroy();
      });
    });
    return { duration: c.warn + 0.3 };
  };

  /**
   * 파수꾼의 눈 (무궁화 꽃, 유저 결정 2027-01-01): 큰 석상 하나가 솟아 (셋에서 하나로: 유저 2027-01-01) 눈을 떴다 감았다 한다. 뜬 동안 걷거나 때리면 들켜서 빛을 맞는다.
   * 그동안은 군주와 졸개도 멈추므로 가만히 있으면 안전하다. 눈을 감으면 다시 싸운다
   */
  const watcherEyes: Move = (m) => {
    const c = K.watcherEyes;
    const G = F.guard;
    const p = h.player;
    const beats = gazeBeats(h.rng);
    let over = beats[beats.length - 1].shut;
    let waited = 0;
    m.castMove('watcherEyes', 'a2', c.cast);
    m.rest(over + c.sink);
    sfx.growl(true);
    s.once('watcherEyes', '석상이 눈을 뜨면 멈춰라! 걸어도, 때려도 들킨다!', '#ffd090');
    const up = s.fx.seq('guard', 'up');
    const eye = s.fx.seq('guard', 'eye');
    const at = guardSpot(p, m, (x, y) => s.ok(x, y)) ?? { x: m.x, y: m.y };
    const gx = isoX(at.x, at.y);
    const gy = isoY(at.x, at.y);
    const ex = gx + G.eye.x * G.size;
    const ey = gy - G.eye.y * G.size;
    const img = s.fx.image('guard', 'up', 0, gx, gy, G.size)?.setVisible(false) ?? null;
    const glow = h.scene.add.image(ex, ey, 'fx_glow').setBlendMode('ADD').setTint(0xff7018).setDepth(LAYER.glowOverDark).setVisible(false);
    const rays = h.scene.add.graphics().setDepth(LAYER.glowOverDark).setBlendMode('ADD');
    const mark = h.scene.add.graphics().setDepth(LAYER.label);
    let from = { walked: 0, acts: -1 };
    let caught = -9; // 들킨 때
    let seen = -1; // 몇 번째에 들켰나 (한 번 뜰 때마다 한 번만)
    let heard = 0;
    let dark = 0;
    s.after(m, c.cast, () => s.boom(at.x, at.y, 1.9, SAND));
    s.run(m, (dt, t) => {
      // 피해야 할 것(석관, 터질 자리)이 남아 있으면 그게 끝난 뒤에 눈을 뜬다: 움직여야 사는데 멈추라고 하지 않게
      const next = beats.find((q) => t < q.warn);
      if (next && t + dt >= next.warn && waited < c.wait && h.busy(m)) {
        waited += dt;
        for (const q of beats) if (q.warn >= next.warn) for (const k of ['warn', 'open', 'shut'] as const) q[k] += dt;
        over = beats[beats.length - 1].shut;
      }
      m.rest(over - t + c.sink); // 체력 단계가 바뀌어도 그동안은 다른 기술을 안 쓴다
      const b = beats.findIndex((q) => t < q.shut + 0.2);
      const q = b >= 0 && t >= beats[b].warn ? beats[b] : null;
      // 뜬 정도: 천천히 실눈을 뜨다가 번쩍, 감을 때는 빠르게
      const k = q ? Math.min(1, (t - q.warn) / c.warn) : 0;
      const wide = !q ? 0 : t < q.open ? 0.5 * k ** 1.5 : t < q.shut ? Math.min(1, 0.5 + (t - q.open) * 8) : Math.max(0, 1 - (t - q.shut) / 0.2);
      const look = !!q && t >= q.open && t < q.shut;
      s.gaze = q && t < q.shut ? q.open - t : null;
      if (q && t < q.shut) h.hush(q.shut - t);
      // 심장 소리 세 번, 점점 빠르게 → 번쩍
      const beat = !q ? 0 : t >= q.open ? 4 : k > 0.8 ? 3 : k > 0.5 ? 2 : 1;
      if (beat > heard) {
        if (beat < 4) sfx.forgeBeat();
        else {
          sfx.heavyHit();
          h.shake(false);
        }
      }
      heard = beat;
      // 밀린 것은 세지 않고, 손을 떼기 전에 눌러 둔 공격은 잊는다
      if (look && t < q.open + c.grace) {
        p.forget();
        from = { walked: p.walked, acts: p.acts };
      } else if (look && seen !== b && p.alive && from.acts >= 0 && (p.walked - from.walked > c.slack || p.acts > from.acts)) {
        seen = b;
        caught = t;
        h.hurt(m, c.damageMul, 'fire');
        s.burst(p.x, p.y, 'fire', 16);
        h.shake(true);
        sfx.heavyHit();
      }
      if (!look) from.acts = -1;

      const aim = look ? c.dim : q ? c.dim * 0.55 * k : 0;
      dark += (aim - dark) * Math.min(1, dt * 7);
      h.dim(dark);
      const sx = isoX(p.x, p.y);
      const sy = isoY(p.x, p.y);
      rays.clear();
      const hot = Math.max(0, 1 - (t - caught) / 0.32);
      const r = (t - c.cast) / c.rise;
      const down = (t - over - 0.25) / (c.sink - 0.1);
      if (img && up && eye && r >= 0) {
        img.setVisible(true);
        if (down > 0) img.setFrame(`up_${Math.max(0, Math.round((1 - down * down) * (up.n - 1)))}`).setAlpha(Math.min(1, Math.max(0, 1 - down) * 2.5));
        else {
          img.setFrame(r < 1 ? `up_${Math.min(up.n - 1, Math.floor((1 - (1 - r) ** 2) * up.n))}` : `eye_${Math.round(wide * (eye.n - 1))}`);
          s.veil(img, at.x, at.y, 84 * G.size, 130 * G.size);
        }
      }
      glow.setVisible(wide > 0.03).setDisplaySize((50 + 80 * wide) * 1.35, (28 + 40 * wide) * 1.35).setAlpha(0.7 * wide);
      if (wide > 0.03) h.light(ex, ey, 70 + 90 * wide, 0.05);
      // 두 눈빛이 나에게 모인다. 들키면 그 길로 빛이 쏟아진다
      for (const side of [-1, 1]) {
        const x = ex + side * G.eye.half * G.size;
        if (wide > 0.03 && p.alive) for (const w of [30, 20, 10]) rays.fillStyle(0xe87820, 0.045 * wide).fillTriangle(x, ey, sx - w, sy, sx + w, sy).fillEllipse(sx, sy, w * 2.4, w * 1.2);
        if (hot > 0) for (const [w, color, a] of [[34, 0x8a2a06, 0.3], [20, 0xc04c0c, 0.35], [8, 0xf0943c, 0.5]]) rays.fillStyle(color, a * hot).fillTriangle(x, ey, sx - w * 0.9, sy - 34, sx + w * 0.9, sy - 34).fillEllipse(sx, sy - 34, w * 2, w * 1.5);
      }
      // 내 머리 위의 눈: 화면 밖 석상을 안 봐도 언제 멈출지 보이게
      mark.clear();
      if (q && p.alive && t < q.shut + 0.2) {
        const M = G.mark;
        const mx = sx;
        const my = sy - M.up;
        const show = Math.min(1, (t - q.warn) / 0.15) * (t > q.shut ? 1 - (t - q.shut) / 0.2 : 1);
        const pop = look ? 1 + 0.25 * Math.max(0, 1 - (t - q.open) / 0.18) : 1;
        const lid = (side: number, hh: number): { x: number; y: number }[] => Array.from({ length: 13 }, (_, i) => ({ x: mx + (i / 6 - 1) * M.w * pop, y: my + side * Math.sin((i / 12) * Math.PI) * hh * pop }));
        const hh = Math.max(0.6, M.h * wide);
        const shape = [...lid(-1, hh), ...lid(1, hh).reverse()] as Phaser.Math.Vector2[];
        const red = seen === b && look;
        mark.fillStyle(0x0c0705, 0.72 * show).fillEllipse(mx, my, M.w * 2.9 * pop, M.h * 3.5 * pop);
        mark.fillStyle(red ? 0x8a1a0c : 0x8a4210, show).fillPoints(shape, true);
        if (wide > 0.1) {
          const ir = Math.min(M.h * 0.78, hh * 0.92) * pop;
          mark.fillStyle(red ? 0xff5030 : 0xffb040, show).fillCircle(mx, my, ir);
          mark.fillStyle(0x140a05, show).fillCircle(mx, my, ir * 0.42);
        }
        mark.lineStyle(2.5, red ? 0xff6040 : 0xe8b068, show).strokePoints(shape, true);
      }
      return t < over + c.sink + 0.2;
    }, () => {
      s.gaze = null;
      s.fadeDim(dark);
      rays.destroy();
      mark.destroy();
      img?.destroy();
      glow.destroy();
    });
    return { duration: c.cast + 0.35 };
  };

  /** 꺼지는 바닥: 바닥이 바둑판처럼 번갈아 무너졌다가 다시 차오른다. 군주도 박자에 맞춰 안 꺼지는 칸으로 뛴다 */
  const sinkFloor: Move = (m) => {
    const c = K.sinkFloor;
    const p = h.player;
    m.castMove('sinkFloor', 'a2', c.cast);
    m.rest(c.cast + c.beats * c.every + 0.6); // 바닥이 저절로 꺼지는 동안에는 평타만
    sfx.growl(true);
    s.once('sinkFloor', '금 간 바닥이 꺼진다! 옆 칸으로 옮겨라!', '#ffd090');
    const o = { x: p.x + randRange(h.rng, -0.5, 0.5), y: p.y + randRange(h.rng, -0.5, 0.5) };
    // 붉은 칸은 사람 밑에, 어두운 데서도 보이게 옅은 빛만 위에
    const g = h.scene.add.graphics().setDepth(LAYER.decal + 31);
    const glow = h.scene.add.graphics().setDepth(LAYER.glowOverDark + 1).setBlendMode('ADD');
    const crack = s.fx.seq('floor', 'crack');
    const fall = s.fx.seq('floor', 'fall');
    type Tile = Vec2 & { img: Img | null; at: number };
    let tiles: Tile[] = [];
    let beat = -1;
    let hop: { from: Vec2; to: Vec2; at: number } | null = null;
    let falls = 0; // 이번 박자가 꺼지는 때 (0 = 이미 꺼짐)
    let danger: ((x: number, y: number) => boolean) | null = null;
    const swap = (hit: typeof danger): void => {
      if (danger) s.danger.delete(danger);
      danger = hit;
      if (danger) s.danger.add(danger);
    };
    s.after(m, c.cast, () => s.boom(m.x, m.y, 1.6, SAND, false));
    s.run(m, (_dt, t) => {
      const now = t - c.cast;
      // 다음 박자: 내 둘레에서 이번에 꺼질 칸들에 금이 간다
      if (beat < c.beats - 1 && now >= (beat + 1) * c.every) {
        beat++;
        const odd = beat % 2;
        const due = c.cast + beat * c.every + c.warn;
        const list = sinkCells(o, p, odd, (x, y) => s.ok(x, y));
        for (const q of list) {
          const img = s.fx.image('floor', 'crack', 0, isoX(q.x, q.y), isoY(q.x, q.y), F.floor.size)?.setDepth(LAYER.decal + 30).setAlpha(0) ?? null;
          tiles.push({ ...q, img, at: due });
        }
        swap((x, y) => cellOf(o, x, y, c.edge + 0.1).includes(odd));
        falls = due;
      }
      if (falls && !hop && beat < c.stomps && t < falls) {
        const odd = beat % 2;
        // 군주: 옆 칸 가운데 내게 가까운 안전한 칸으로
        const near = sinkCells(o, m, 1 - odd, (x, y) => s.ok(x, y)).filter((q) => Math.hypot(q.x - m.x, q.y - m.y) < c.half * 2.9);
        near.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
        hop = { from: { x: m.x, y: m.y }, to: near[0] ?? { x: m.x, y: m.y }, at: falls };
        m.look(hop.to.x - m.x || p.x - m.x, hop.to.y - m.y || p.y - m.y);
        m.castMove('sinkFloor', 'a2', c.warn);
      }
      if (hop) {
        const k = 1 - (hop.at - t) / c.air;
        if (k > 0 && k < 1) {
          m.place(hop.from.x + (hop.to.x - hop.from.x) * k, hop.from.y + (hop.to.y - hop.from.y) * k);
          m.rise = Math.sin(k * Math.PI) * 52;
        } else if (k >= 1) {
          // 쿵: 군주가 밟으면 금 간 칸이 꺼진다
          m.place(hop.to.x, hop.to.y);
          m.rise = 0;
          hop = null;
          h.effects.dustBurst(isoX(m.x, m.y), isoY(m.x, m.y), 10);
        }
      }
      if (falls && t >= falls) {
        falls = 0;
        swap(null);
        h.shake(beat < c.stomps);
        sfx.heavyHit();
        if (p.alive && !p.isAirborne && cellOf(o, p.x, p.y, c.edge).includes(beat % 2)) {
          h.hurt(m, c.damageMul, 'physical');
          h.chill(c.chill, c.chillSec);
        }
      }
      g.clear();
      glow.clear();
      for (const q of tiles) {
        const k = 1 - (q.at - t) / c.warn;
        const sx = isoX(q.x, q.y);
        const sy = isoY(q.x, q.y);
        const w = (c.half * ISO_UNIT * Math.SQRT2) * 0.97;
        if (k < 1) {
          if (q.img && crack) q.img.setFrame(`crack_${Math.min(crack.n - 1, Math.floor(k * crack.n))}`).setAlpha(Math.min(1, k * 7));
          const a = 0.18 + 0.36 * k + (k > 0.7 ? Math.sin(k * 60) * 0.08 : 0);
          for (const [d, color, n] of [[g, warnColor, a], [glow, 0xa03010, a * 0.2]] as const) d.fillStyle(color, n).beginPath().moveTo(sx - w, sy).lineTo(sx, sy - w / 2).lineTo(sx + w, sy).lineTo(sx, sy + w / 2).closePath().fillPath();
          g.lineStyle(2.5, 0xe08850, 0.45 + 0.45 * k).strokePath();
        } else if (q.img && fall) {
          // 꺼졌다가 (fallSec) 모래가 차올라 메워진다 (fill)
          const u = t - q.at;
          const back = u - c.fallSec;
          const f = back < 0 ? u / c.fallSec : 1 - back / c.fill;
          q.img.setFrame(`fall_${Math.max(0, Math.min(fall.n - 1, Math.floor(f * fall.n)))}`).setAlpha(Math.min(1, Math.max(0, (c.fallSec + c.fill - u) / 0.15)));
          if (u >= c.fallSec + c.fill) q.img.destroy();
        }
      }
      tiles = tiles.filter((q) => t < q.at + c.fallSec + c.fill);
      if (beat === c.beats - 1 && !falls && !tiles.length) return false;
      return true;
    }, () => {
      g.destroy();
      glow.destroy();
      swap(null);
      if (hop) m.rise = 0;
      for (const q of tiles) q.img?.destroy();
    });
    return { duration: c.cast + (c.stomps - 1) * c.every + c.warn + 0.25 };
  };

  /** 붕대 그물: 바닥에 늘어진 붕대가 확 조여든다. 줄 사이에 서야 한다. 한 번 더, 이번에는 줄이 어긋나게 */
  const bandageNet: Move = (m) => {
    const c = K.bandageNet;
    const p = h.player;
    m.castMove('bandageNet', 'a2', c.cast);
    m.rest(c.warn + c.every + 0.6);
    sfx.monsterCast();
    s.once('bandageNet', '붕대가 조여든다! 줄 사이에 서라!', '#d8c8a0');
    const base = randRange(h.rng, 0, Math.PI);
    const o = { x: p.x, y: p.y };
    for (let k = 0; k < c.nets; k++) {
      s.after(m, 0.01 + k * (c.warn + c.every - c.warn2), () => {
        const warn = k ? c.warn2 : c.warn;
        const lines = netLines(o, base, k, (x, y) => s.ok(x, y));
        const net = clothNet(h.scene, s, lines);
        h.hazards.telegraphLane(lines.map((l) => ({ x: l.x0, y: l.y0, a: Math.atan2(l.y1 - l.y0, l.x1 - l.x0), len: Math.hypot(l.x1 - l.x0, l.y1 - l.y0), half: c.half })), warn, () => {
          if (!m.alive) return;
          h.shake(k > 0);
          sfx.swing();
          sfx.hit();
          for (const l of lines) for (const u of [0.25, 0.5, 0.75]) h.effects.dustBurst(isoX(l.x0 + (l.x1 - l.x0) * u, l.y0 + (l.y1 - l.y0) * u), isoY(l.x0 + (l.x1 - l.x0) * u, l.y0 + (l.y1 - l.y0) * u), 1);
          if (p.alive && !p.isAirborne && lines.some((l) => gapTo(p, l) <= c.half + p.radius)) {
            h.hurt(m, c.damageMul, 'physical');
            h.hold(c.hold);
          }
        });
        s.run(m, (_dt, t) => {
          const u = (t - warn) / c.snap;
          if (u >= 1) return false;
          if (u < 0) net.lie(Math.min(1, t / 0.45));
          else net.snap(u, t);
          return true;
        }, () => net.end());
      });
    }
    return { duration: c.cast + 0.3 };
  };

  /** 모래공 굴리기: 커다란 공이 나를 따라 휘며 굴러다니고 벽에 튕긴다. 스카라브는 계속 싸운다 */
  const sandBall: Move = (m) => {
    const c = K.sandBall;
    const p = h.player;
    let a = Math.atan2(p.y - m.y, p.x - m.x);
    const b = { x: m.x + Math.cos(a) * 1.5, y: m.y + Math.sin(a) * 1.5 };
    if (!s.ok(b.x, b.y)) Object.assign(b, { x: m.x, y: m.y });
    m.castMove('sandBall', 'a1', c.warn);
    m.rest(c.warn + 2.2);
    sfx.growl(true);
    s.once('sandBall', '모래공이 굴러온다! 길에서 비켜라!', '#ffd090');
    let len = 1.5;
    while (len < 7 && s.ok(b.x + Math.cos(a) * (len + 0.5), b.y + Math.sin(a) * (len + 0.5))) len += 0.5;
    h.hazards.telegraphLane([{ ...b, a, len, half: c.radius }], c.warn, () => {
      if (!m.alive) return;
      sfx.heavyHit();
      h.shake(false);
    });
    const q = s.fx.seq('ball', 'd0');
    const img = s.fx.image('ball', 'd0', 0, 0, 0, F.ball.size);
    const shade = h.scene.add.image(0, 0, TEX.shadow).setDepth(LAYER.shadow).setAlpha(0.65);
    let dist = 0;
    let hurtT = 0;
    let way = 0;
    let dust = 0;
    /** 닿는 자리 + 굴러올 길 (0.5초 앞) */
    const danger = (x: number, y: number): boolean => {
      const t = Math.max(0, Math.min(c.speed * 0.5, (x - b.x) * Math.cos(a) + (y - b.y) * Math.sin(a)));
      return Math.hypot(x - b.x - Math.cos(a) * t, y - b.y - Math.sin(a) * t) <= c.radius + 0.45;
    };
    s.danger.add(danger);
    const bump = (): void => {
      h.effects.dustBurst(isoX(b.x, b.y), isoY(b.x, b.y), 12);
      sfx.heavyHit();
      if (Math.hypot(p.x - b.x, p.y - b.y) < 7) h.shake(false);
    };
    s.run(m, (dt, t) => {
      const grow = Math.min(1, 0.25 + (t / c.warn) * 0.75);
      if (t > c.warn + c.time || !p.alive) return false;
      if (t > c.warn) {
        const v = c.speed * Math.min(1, 0.35 + (t - c.warn) / 0.5) * dt;
        const d = Math.hypot(p.x - b.x, p.y - b.y);
        const off = turn(Math.atan2(p.y - b.y, p.x - b.x) - a);
        // 가까이서는 곧게 지나가고, 지나친 뒤에 크게 돌아 나온다
        if (d > c.straight) a += Math.sign(off) * Math.min(Math.abs(off), (Math.abs(off) < 1.3 ? c.turn : c.turnBack) * dt);
        let vx = Math.cos(a);
        let vy = Math.sin(a);
        const R = c.radius * 0.85;
        const wx = !s.ok(b.x + Math.sign(vx) * R, b.y);
        const wy = !s.ok(b.x, b.y + Math.sign(vy) * R);
        if ((wx && Math.abs(vx) > 0.1) || (wy && Math.abs(vy) > 0.1)) {
          if (wx) vx = -vx;
          if (wy) vy = -vy;
          a = Math.atan2(vy, vx);
          bump();
          if (!s.ok(b.x + vx * v, b.y + vy * v)) return false; // 틈에 끼면 부서진다
        } else if (!s.ok(b.x + vx * R, b.y + vy * R)) {
          // 모서리: 온 쪽으로
          a = turn(a + Math.PI);
          vx = -vx;
          vy = -vy;
          bump();
        }
        b.x += vx * v;
        b.y += vy * v;
        dist += v;
        hurtT -= dt;
        if (hurtT <= 0 && h.inside(b.x, b.y, c.radius)) {
          hurtT = c.again;
          h.hurt(m, c.damageMul, 'physical');
          h.shake(true);
          sfx.heavyHit();
        }
        dust -= dt;
        if (dust <= 0) {
          dust = 0.09;
          h.effects.dustBurst(isoX(b.x - vx * 0.6, b.y - vy * 0.6), isoY(b.x - vx * 0.6, b.y - vy * 0.6), 1);
        }
      }
      if (img && q) {
        // 굴러가는 쪽에 맞는 그림 (왼쪽은 뒤집어서). 방향이 바뀌는 언저리에서 깜박이지 않게 조금 버틴다
        const r = (Math.cos(a) - Math.sin(a)) * Math.SQRT1_2;
        const f = (Math.cos(a) + Math.sin(a)) * Math.SQRT1_2;
        const deg = (Math.atan2(f, Math.abs(r)) * 180) / Math.PI;
        if (Math.abs(deg - (way * 45 - 90)) > 27) way = Math.max(0, Math.min(4, Math.round(deg / 45) + 2));
        const roll = Math.floor((dist / (Math.PI * 0.86 * F.ball.size)) * q.n) % q.n;
        const sz = q.s * F.ball.size * grow;
        img.setFrame(`d${way}_${roll}`).setFlipX(r < 0).setScale(sz).setPosition(isoX(b.x, b.y), isoY(b.x, b.y)).setDepth(depthOf(b.x, b.y) + 4);
      }
      shade.setPosition(isoX(b.x, b.y), isoY(b.x, b.y)).setScale(((c.radius * 2.5 * ISO_UNIT) / shade.width) * grow);
      return true;
    }, () => {
      s.danger.delete(danger);
      img?.destroy();
      shade.destroy();
      // 모래로 무너진다
      for (const [dx, dy] of [[0, 0], [0.5, 0.2], [-0.4, 0.4], [0.1, -0.5]]) h.effects.dustBurst(isoX(b.x + dx, b.y + dy), isoY(b.x + dx, b.y + dy) - 14, 9);
      sfx.gore();
    });
    return { duration: c.warn + 0.35 };
  };

  /** 떠도는 회오리: 둘이 내 둘레를 제멋대로 떠다닌다 (걷는 것보다 느림). 마녀는 계속 싸운다 */
  const dustDevils: Move = (m) => {
    const c = K.dustDevils;
    const p = h.player;
    m.castMove('dustDevils', 'a2', c.warn);
    m.rest(c.warn + 2);
    sfx.monsterCast();
    s.once('dustDevils', '회오리가 떠돈다! 길을 비켜라!', '#ffd090');
    const base = Math.atan2(m.y - p.y, m.x - p.x) + Math.PI / 2;
    const spots: Vec2[] = [];
    for (let i = 0; i < c.count; i++) {
      const a = base + (i / c.count) * Math.PI * 2;
      for (let r = c.dist; r >= 2.2; r -= 0.5) {
        const q = { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r };
        if (!s.ok(q.x, q.y)) continue;
        spots.push(q);
        break;
      }
    }
    if (!spots.length) return { duration: c.warn + 0.3 };
    h.hazards.telegraph(spots.map((q) => ({ ...q, r: c.radius })), c.warn, () => {
      if (!m.alive) return;
      sfx.cast('cold');
      const seq = s.fx.seq('twister', 'spin');
      const g = h.scene.add.graphics().setDepth(LAYER.decal + 20);
      const all = spots.map((q, i) => ({ ...q, vx: 0, vy: 0, want: { ...q }, left: 0, i, img: s.fx.image('twister', 'spin', 0, 0, 0, F.twister.size) }));
      let hurtT = 0;
      const danger = (x: number, y: number): boolean => all.some((w) => Math.hypot(x - w.x - w.vx * 0.25, y - w.y - w.vy * 0.25) <= c.radius + 0.5);
      s.danger.add(danger);
      s.run(m, (dt, t) => {
        if (t > c.time || !p.alive) return false;
        const k = Math.min(1, t / 0.35, (c.time - t) / 0.5);
        hurtT -= dt;
        g.clear();
        for (const w of all) {
          w.left -= dt;
          if (w.left <= 0 || Math.hypot(w.want.x - w.x, w.want.y - w.y) < 0.4) {
            // 내 둘레 아무 데나 다음 갈 곳으로
            w.left = randRange(h.rng, 1, 1.9);
            for (let n = 0; n < 6; n++) {
              const a = randRange(h.rng, 0, Math.PI * 2);
              const r = randRange(h.rng, 0.3, c.roam);
              const q = { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r };
              if (!s.ok(q.x, q.y) || all.some((o) => o !== w && Math.hypot(o.want.x - q.x, o.want.y - q.y) < 1.8)) continue;
              w.want = q;
              break;
            }
          }
          const n = normalize(w.want.x - w.x, w.want.y - w.y);
          const e = Math.min(1, dt * 2.4);
          w.vx += (n.x * c.speed - w.vx) * e;
          w.vy += (n.y * c.speed - w.vy) * e;
          if (s.ok(w.x + w.vx * dt, w.y)) w.x += w.vx * dt;
          else w.vx = -w.vx;
          if (s.ok(w.x, w.y + w.vy * dt)) w.y += w.vy * dt;
          else w.vy = -w.vy;
          if (k >= 1 && hurtT <= 0 && h.inside(w.x, w.y, c.radius)) {
            hurtT = c.again;
            h.hurt(m, c.damageMul, 'physical');
            h.chill(c.chill, c.chillSec);
            h.effects.dustBurst(isoX(p.x, p.y), isoY(p.x, p.y) - 20, 8);
            sfx.playerHurt();
          }
          const sx = isoX(w.x, w.y);
          const sy = isoY(w.x, w.y);
          const r = (c.radius + 0.1) * ISO_UNIT * k;
          g.fillStyle(warnColor, 0.16 * k).fillEllipse(sx, sy, r * 2, r);
          g.lineStyle(2, 0xff9050, 0.5 * k).strokeEllipse(sx, sy, r * 2, r);
          if (w.img && seq) {
            const sway = 1 + Math.sin(t * 5 + w.i * 2) * 0.04;
            w.img.setFrame(`spin_${Math.floor(t * F.twister.fps + w.i * 4) % seq.n}`).setScale(seq.s * F.twister.size * sway * (0.4 + 0.6 * k), (seq.s * F.twister.size * k) / sway).setAlpha(Math.min(1, k * 1.4)).setPosition(sx, sy).setDepth(depthOf(w.x, w.y) + 4);
          }
          if (h.rng.next() < dt * 9) h.effects.dustBurst(sx + randRange(h.rng, -18, 18), sy, 1);
        }
        return true;
      }, () => {
        g.destroy();
        s.danger.delete(danger);
        for (const w of all) {
          w.img?.destroy();
          h.effects.dustBurst(isoX(w.x, w.y), isoY(w.x, w.y) - 20, 8);
        }
      });
    });
    return { duration: c.warn + 0.35 };
  };

  return { tripleLeap, axeBack, sinkFloor, watcherEyes, bandageNet, sandBall, dustDevils };
}

/** 바닥에 깔린 붕대 그물: 늘어져 있다가(lie) 팽팽해지며 튀어 오른다(snap). 땅에 눕힌 그림을 줄마다 둘씩 잇는다 */
function clothNet(scene: Phaser.Scene, s: BossSkills, lines: Seg[]): { lie(k: number): void; snap(u: number, t: number): void; end(): void } {
  const q = s.fx.seq('wrap', 'loose');
  const box = scene.add.container(0, 0).setScale(1, 0.5).setDepth(LAYER.decal + 40); // 세로로 절반 = 땅에 눕힌 것 (render/groundLayer.ts)
  const key = bossFxKey('wrap');
  const W = F.wrap;
  const parts: { img: Img; from: number; len: number; full: number }[] = [];
  if (q) lines.forEach((l, n) => {
    const len = Math.hypot(l.x1 - l.x0, l.y1 - l.y0);
    const a = Math.atan2(l.y1 - l.y0, l.x1 - l.x0);
    for (let at = 0; at < len - 0.05; at += W.len) {
      const img = scene.make.image({ key, frame: 'loose_0', add: false }).setOrigin(0, 0.5);
      GroundLayer.at(img, l.x0 + Math.cos(a) * at, l.y0 + Math.sin(a) * at, a).setScale(q.s * (ISO_UNIT * W.len) / (img.width * q.s), q.s * W.wide * (n % 2 ? -1 : 1));
      box.add(img);
      parts.push({ img, from: at, len: Math.min(W.len, len - at), full: len });
    }
  });
  let tight = false;
  return {
    lie(k) {
      // 한쪽 끝에서 기어 나온다
      for (const p of parts) p.img.setCrop(0, 0, p.img.width * Math.max(0, Math.min(p.len, p.full * k - p.from)) / W.len, p.img.height);
    },
    snap(u, t) {
      if (!tight) {
        tight = true;
        box.setDepth(LAYER.glowOverDark + 2);
        for (const p of parts) p.img.setFrame('tight_0').setCrop(0, 0, (p.img.width * p.len) / W.len, p.img.height);
      }
      box.setY(-W.lift * Math.min(1, u * 7) + Math.sin(t * 95) * 2.5 * (1 - u)).setAlpha(1 - u * u);
    },
    end: () => box.destroy(),
  };
}
