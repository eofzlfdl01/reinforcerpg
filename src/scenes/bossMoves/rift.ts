// 균열의 군주가 제 몸으로 쓰는 기술 (유저 결정 2027-01-01): 흩어진 대검 · 꺼지는 바닥(어려움) · 마지막 별빛.
// 과거의 나와 공간 붕괴는 bossSkills.ts. 수치는 data/bossSkills.ts.
// 규칙: 몸짓 + 바닥 표시, 이동기 없이 걸어서 피할 수 있게 (tests/bossDodge.test.ts).
// [ONLINE] 기술 시작·자리는 서버가 정하고, 화면은 이 대본으로 그린다.

import type Phaser from 'phaser';
import { BOSS_FX as F } from '../../data/bossFx';
import { BOSS_SKILLS as K } from '../../data/bossSkills';
import { WARN } from '../../data/warnFx';
import type { BossPatternId } from '../../data/monsters';
import { sfx } from '../../audio/sfx';
import { cellOf, lightPath, shardSpots, sinkCells } from '../../core/bossKit';
import { randRange } from '../../core/rng';
import type { Vec2 } from '../../core/vec';
import type { Monster } from '../../entities/Monster';
import { Abyss } from '../../render/abyss';
import { GroundLayer } from '../../render/groundLayer';
import { ISO_UNIT, isoX, isoY } from '../../render/iso';
import { LAYER } from '../../render/layers';
import { TEX } from '../../render/textures';
import type { BossSkills } from '../bossSkills';

type Move = (m: Monster) => { duration: number };
type Img = Phaser.GameObjects.Image;
const VIOLET = 0xb070ff;
const TOAST = '#d8a0ff';

export function riftMoves(s: BossSkills): Partial<Record<BossPatternId, Move>> {
  const h = s.h;

  /** 대검을 크게 한 바퀴 돌린다: 긴 칼날 자국이 둘레를 쓸고 지나간다 (r = 칸) */
  const sweep = (m: Monster, r: number): void => {
    const sx = isoX(m.x, m.y);
    const layer = new GroundLayer(h.scene, isoY(m.x, m.y) + 6);
    const a0 = Math.atan2(h.player.y - m.y, h.player.x - m.x) - 1.9;
    const arcs = [0, 0.55, 1.05].map((late, i) => ({ late, a: [0.85, 0.4, 0.18][i], img: layer.take(TEX.slash).setBlendMode('ADD').setTint([0x9a60ff, 0x6a2ad8, 0x4a18a8][i]) }));
    s.run(m, (_dt, t) => {
      const k = Math.min(1, t / 0.3);
      const turn = (1 - (1 - k) ** 2) * Math.PI * 2;
      const out = Math.max(0, 1 - Math.max(0, t - 0.22) / 0.2);
      for (const q of arcs) GroundLayer.at(q.img, m.x, m.y, a0 + Math.max(0, turn - q.late)).setScale((r * ISO_UNIT) / 54).setAlpha(q.a * out * Math.min(1, t / 0.04));
      h.light(sx, isoY(m.x, m.y), r * ISO_UNIT, 0.06);
      return t < 0.42;
    }, () => layer.destroy());
  };

  /** 꺼지는 바닥 (어려움): 바닥이 바둑판처럼 번갈아 별이 뜬 어둠으로 무너졌다가 다시 맞춰진다. 군주도 박자에 맞춰 안 꺼지는 칸으로 뛴다 */
  const sinkFloor: Move = (m) => {
    const c = K.sinkFloor;
    const p = h.player;
    m.castMove('sinkFloor', 'a2', c.cast);
    m.rest(c.cast + c.beats * c.every + 0.6); // 바닥이 저절로 꺼지는 동안에는 평타만
    sfx.growl(true);
    s.once('sinkFloor', '금 간 바닥이 꺼진다! 옆 칸으로 옮겨라!', TOAST);
    const o = { x: p.x + randRange(h.rng, -0.5, 0.5), y: p.y + randRange(h.rng, -0.5, 0.5) };
    // 물드는 칸은 사람 밑에, 어두운 데서도 보이게 옅은 빛만 위에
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
    s.after(m, c.cast, () => s.boom(m.x, m.y, 1.6, VIOLET, false));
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
          h.hurt(m, c.damageMul, 'light');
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
          for (const [d, color, n] of [[g, 0xa03ae0, a], [glow, 0x6a20c0, a * 0.2]] as const) d.fillStyle(color, n).beginPath().moveTo(sx - w, sy).lineTo(sx, sy - w / 2).lineTo(sx + w, sy).lineTo(sx, sy + w / 2).closePath().fillPath();
          g.lineStyle(2.5, 0xc890ff, 0.45 + 0.45 * k).strokePath();
        } else if (q.img && fall) {
          // 꺼졌다가 (fallSec) 조각이 도로 떠올라 맞춰진다 (fill)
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

  /**
   * 흩어진 대검: 내리친 대검이 다섯 조각으로 부서져 바닥에 박힌다. 밟은 조각은 빛을 잃고, 남은 조각만 군주에게 돌아가 대검이 된다.
   * 마지막에 둘레를 크게 벤다: 많이 밟을수록 좁게. 닿는 자리는 바닥의 테로 내내 보인다
   */
  const swordShards: Move = (m) => {
    const c = K.swordShards;
    const p = h.player;
    const ok = (x: number, y: number): boolean => s.ok(x, y);
    m.look(p.x - m.x, p.y - m.y);
    m.castMove('swordShards', 'a2', c.slam);
    sfx.growl(true);
    s.once('swordShards', '부서진 대검 조각을 밟아라! 남은 만큼 크게 벤다!', TOAST);
    type Shard = Vec2 & { i: number; img: Img | null; halo: Img | null; lit: boolean };
    let shards: Shard[] = [];
    const glow = h.scene.add.graphics().setDepth(LAYER.glowOverDark).setBlendMode('ADD');
    /** 벨 자리의 테 (거친 기운이 천천히 돈다) */
    const rim = new GroundLayer(h.scene, LAYER.decal + 21);
    const edge = [0, 1].map(() => rim.take('fx_wave').setBlendMode('ADD').setTint(0x8040e0).setAlpha(0));
    const fly = { from: { sx: 0, sy: 0 }, at: 0 };
    /** 조각의 모습: 날 때는 가운데를 축으로 돌고, 박히면 밑동이 땅에 붙는다 */
    const wear = (q: Shard, look: 'fly' | 'lit' | 'dark'): void => {
      const d = s.fx.seq('blade', look);
      if (q.img && d) q.img.setFrame(`${look}_${q.i}`).setOrigin(0.5, look === 'fly' ? 0.5 : 1 - d.foot).setRotation(0);
    };
    /** 칼자루 끝 (화면 좌표): 조각이 나가고 돌아오는 자리 */
    const hilt = (up: number): { sx: number; sy: number } => ({ sx: isoX(m.x, m.y) + (m.isFacingLeft ? 1 : -1) * F.blade.hilt.x, sy: isoY(m.x, m.y) - F.blade.hilt.y * up });
    const reach = (): number => c.base + c.per * shards.filter((q) => q.lit).length;
    let r = reach();
    let stuck = false;
    let back = false;
    let done = false;
    const danger = (x: number, y: number): boolean => Math.hypot(x - m.x, y - m.y) < reach() + 0.5;
    const end = c.slam + c.fly + c.time; // 조각을 부르기 시작하는 때
    s.after(m, c.slam, () => {
      // 쾅: 대검이 부서진다
      const side = m.isFacingLeft ? -1 : 1;
      fly.from = { sx: isoX(m.x, m.y) + side * 96, sy: isoY(m.x, m.y) + 34 };
      fly.at = c.slam;
      h.effects.elementBurst(fly.from.sx, fly.from.sy - 12, 'light', 14);
      h.effects.dustBurst(fly.from.sx, fly.from.sy, 12);
      h.shake(true);
      sfx.forgeBreak();
      shards = shardSpots(h.rng, m, p, ok).map((q, i) => ({ ...q, i: i % 5, lit: true, halo: null, img: s.fx.image('blade', 'fly', i % 5, fly.from.sx, fly.from.sy, F.blade.size) }));
      if (!shards.length) return m.hold(0.4); // 사방이 막혀 박힐 데가 없으면 내리치기로 끝
      for (const q of shards) wear(q, 'fly');
      r = reach();
      m.channel('reach', c.fly + c.time + 2, 0.9);
    });
    s.run(m, (dt, t) => {
      if (!shards.length) return t < c.slam + 0.2;
      glow.clear();
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      const u = (t - fly.at) / c.fly;
      if (u < 1) {
        // 조각이 포물선으로 날아가 박힌다
        for (const q of shards) {
          const ex = isoX(q.x, q.y);
          const ey = isoY(q.x, q.y);
          q.img?.setPosition(fly.from.sx + (ex - fly.from.sx) * u, fly.from.sy + (ey - fly.from.sy) * u - Math.sin(u * Math.PI) * 92).setRotation((q.i % 2 ? 1 : -1) * (1 - u) * 7).setDepth(LAYER.glowOverDark - 1);
        }
        return true;
      }
      if (!stuck) {
        stuck = true;
        for (const q of shards) {
          const sx = isoX(q.x, q.y);
          const sy = isoY(q.x, q.y);
          wear(q, 'lit');
          q.img?.setPosition(sx, sy).setDepth(sy + 1);
          q.halo = h.scene.add.image(sx, sy - 12, 'fx_glow').setBlendMode('ADD').setTint(0x6a28d0).setDepth(LAYER.glowOverDark).setDisplaySize(104, 84);
          h.effects.dustBurst(sx, sy, 5);
        }
        sfx.heavyHit();
        h.shake(false);
      }
      const left = end - t;
      // 밟으면 빛이 꺼진다
      if (left > 0) for (const q of shards) {
        if (!q.lit || !p.alive || p.isAirborne || Math.hypot(p.x - q.x, p.y - q.y) > c.step) continue;
        q.lit = false;
        q.halo?.setVisible(false);
        wear(q, 'dark');
        h.effects.elementBurst(isoX(q.x, q.y), isoY(q.x, q.y) - 16, 'light', 7);
        h.effects.dustBurst(isoX(q.x, q.y), isoY(q.x, q.y), 5);
        sfx.forgeBreak();
      }
      const R = reach();
      r += (R - r) * Math.min(1, dt * 7);
      const H = hilt(1);
      if (!done) {
        // 벨 자리의 테: 밟을 때마다 줄어든다
        const soon = left < c.soon ? 1 - Math.max(0, left) / c.soon : 0;
        const show = back ? 0 : Math.min(1, (t - fly.at - c.fly) / 0.4) * (0.45 + 0.5 * soon * (0.6 + 0.4 * pulse));
        edge.forEach((e, k) => GroundLayer.disc(e, m.x, m.y, r, WARN.pad, (k ? -0.22 : 0.3) * t).setAlpha(show * (k ? 0.6 : 1)));
        // 살아 있는 조각에서 칼자루로 이어진 실
        if (left > 0) for (const q of shards) {
          if (!q.lit) continue;
          const ax = isoX(q.x, q.y);
          const ay = isoY(q.x, q.y) - 20;
          const bend = Math.sin(t * 2.2 + q.i * 2) * 10;
          glow.lineStyle(1.5, VIOLET, 0.16 + 0.1 * pulse).beginPath().moveTo(ax, ay);
          for (let k = 1; k <= 8; k++) glow.lineTo(ax + ((H.sx - ax) * k) / 8, ay + ((H.sy - ay) * k) / 8 + Math.sin((k / 8) * Math.PI) * (24 + bend));
          glow.strokePath();
        }
      }
      if (left <= 0 && !back) {
        // 남은 조각이 돌아가 대검이 되고, 이어서 벤다
        back = true;
        const live = shards.filter((q) => q.lit);
        for (const q of live) {
          wear(q, 'fly');
          q.halo?.setVisible(false);
          q.img?.setDepth(LAYER.glowOverDark - 1);
        }
        sfx.teleport();
        h.hazards.telegraph([{ x: m.x, y: m.y, r: R }], c.warn, () => {
          done = true;
          if (!m.alive) return;
          sweep(m, R);
          h.shake(true);
          sfx.heavyHit();
          sfx.swing();
          if (h.inside(m.x, m.y, R)) h.hurt(m, c.damageMul, 'light');
          s.after(m, 0.3, () => s.tired(m, c.tired));
        }, 'rift');
        s.after(m, c.join, () => {
          const at = hilt(1);
          h.effects.elementBurst(at.sx, at.sy, 'light', 6 + live.length * 3);
          m.look(p.x - m.x, p.y - m.y);
          m.castMove('swordShards', 'a1', c.warn - c.join);
          sfx.forgeMend();
          for (const q of live) q.img?.destroy();
        });
      }
      if (back && !done) {
        const k = Math.min(1, (t - end) / c.join);
        for (const q of shards) if (q.lit && q.img?.active) {
          const e = k * k;
          q.img.setPosition(isoX(q.x, q.y) + (H.sx - isoX(q.x, q.y)) * e, isoY(q.x, q.y) + (H.sy - isoY(q.x, q.y)) * e - Math.sin(k * Math.PI) * 40).setRotation((q.i % 2 ? 1 : -1) * k * 5);
        }
      }
      // 살아 있는 조각은 어둠 속에서도 보이게 숨 쉬듯 빛난다
      if (left > 0) for (const q of shards) q.halo?.setAlpha(0.42 + 0.14 * Math.sin(t * 3 + q.i));
      if (left < c.soon) s.danger.add(danger);
      if (back) s.danger.delete(danger);
      // 꺼진 조각은 벤 뒤 천천히 바스러진다
      if (done) {
        const fade = 1 - (t - end - c.warn) / 0.6;
        for (const q of shards) if (q.img?.active) q.img.setAlpha(Math.max(0, fade));
        return fade > 0;
      }
      return true;
    }, () => {
      glow.destroy();
      rim.destroy();
      s.danger.delete(danger);
      for (const q of shards) {
        q.img?.destroy();
        q.halo?.destroy();
      }
    });
    return { duration: end + c.warn + 0.3 + c.tired };
  };

  /** 마지막 별빛: 땅이 별이 뜬 어둠으로 바뀌고 둥근 빛 하나만 남아 걸음보다 느리게 떠다닌다. 빛 밖에서는 체력이 샌다. 군주는 그대로 쫓아와 때린다 */
  const lastLight: Move = (m) => {
    const c = K.lastLight;
    const p = h.player;
    m.castMove('lastLight', 's1', c.cast);
    m.rest(c.cast + c.sec + 0.8);
    sfx.portal();
    s.once('lastLight', '빛 안에 머물러라! 어둠이 체력을 빨아들인다!', TOAST);
    const path = lightPath(h.rng, p, (x, y) => s.ok(x, y));
    const floor = new Abyss(h.scene);
    const at: Vec2 = { ...path[0] };
    let out = 0;
    let lit = 0;
    const dark = (x: number, y: number): boolean => Math.hypot(x - at.x, y - at.y) > c.radius - 0.35;
    const total = c.cast + c.sec;
    s.run(m, (dt, t) => {
      const u = Math.max(0, t - c.cast) / c.beat;
      const i = Math.min(path.length - 1, Math.floor(u));
      const a = path[i];
      const b = path[Math.min(path.length - 1, i + 1)];
      at.x = a.x + (b.x - a.x) * (u - i > 1 ? 1 : u - i);
      at.y = a.y + (b.y - a.y) * (u - i > 1 ? 1 : u - i);
      const k = Math.min(1, t / c.cast, Math.max(0, (total - t) / c.fade));
      const away = Math.hypot(p.x - at.x, p.y - at.y) > c.radius + 0.15;
      const live = t > c.cast && t < total - c.fade * 0.5;
      if (live) s.danger.add(dark);
      else s.danger.delete(dark);
      // 잠깐 벗어난 것은 봐준다
      out = live && away && p.alive ? out + dt : Math.max(0, out - dt * 2);
      if (out > c.grace) h.drain(m, c.drain * dt, 'light');
      h.dim(0.12 * k);
      const sx = isoX(at.x, at.y);
      const sy = isoY(at.x, at.y);
      lit -= dt;
      if (lit <= 0) {
        lit = 0.1;
        h.light(sx, sy, c.radius * ISO_UNIT * 1.25, 0.22);
      }
      floor.draw(sx, sy, c.radius, k, Math.min(1, out / c.grace), t);
      return t < total;
    }, () => {
      floor.destroy();
      s.danger.delete(dark);
      h.dim(0);
    });
    return { duration: c.cast + 0.35 };
  };

  return { sinkFloor, swordShards, lastLight };
}
