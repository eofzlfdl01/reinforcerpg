// 2장 보스들의 새 기술 (유저 결정 2027-01-01): 늪의 여왕 셋, 거대 두꺼비·역병 군주·부패의 어머니 하나씩. 수치는 data/bossSkills.ts.
// 규칙: 몸짓 + 바닥 표시, 이동기 없이 걸어서 피할 수 있게 (tests/bossDodge.test.ts).
// [ONLINE] 기술 시작·자리는 서버가 정하고, 화면은 이 대본으로 그린다.

import type Phaser from 'phaser';
import { BOSS_FX as F } from '../../data/bossFx';
import { BOSS_SKILLS as K } from '../../data/bossSkills';
import { MONSTERS, type BossPatternId } from '../../data/monsters';
import { sfx } from '../../audio/sfx';
import { partHp, scatterSpots, ventSpots } from '../../core/bossKit';
import { moveWithCollision } from '../../core/collision';
import { randRange } from '../../core/rng';
import { normalize, type Vec2 } from '../../core/vec';
import type { Monster } from '../../entities/Monster';
import { Settings } from '../../game/settings';
import { isoX, isoY } from '../../render/iso';
import { LAYER } from '../../render/layers';
import type { BossSkills } from '../bossSkills';

type Move = (m: Monster) => { duration: number };
type Img = Phaser.GameObjects.Image;
const BOG = 0x7a9050;

export function act2Moves(s: BossSkills): Partial<Record<BossPatternId, Move>> {
  const h = s.h;
  /** 지금 나를 가둔 물거품이 있나 (그동안 따라오던 독물은 기다린다) */
  let caught = false;

  /** 따라오는 독물: 땅속의 죽은 손들이 독을 끌고 쫓아온다. 지나간 자리에 독이 고인다. 부르고 나면 여왕은 계속 싸운다 */
  const creepPool: Move = (m) => {
    const c = s.k(m, 'creepPool');
    const p = h.player;
    m.castMove('creepPool', 'a2', c.cast);
    m.rest(c.cast + 1.2); // 독이 쫓아다니는 동안에도 다른 기술을 쓴다
    sfx.monsterCast();
    const to = normalize(p.x - m.x, p.y - m.y);
    const head = { x: m.x + to.x * 0.8, y: m.y + to.y * 0.8 };
    const dps = ((m.damageMin + m.damageMax) / 2) * c.dpsMul;
    const trail = { at: -1 };
    let gone: number = c.step; // 마지막으로 고인 뒤 간 거리 (처음에는 바로 하나)
    let hand = 0;
    let side = 1;
    s.run(m, (dt, t) => {
      if (t < c.cast) return true;
      if (t > c.cast + c.time || !p.alive) return false;
      s.once('creepPool', c.lead ? '독이 앞을 막아선다! 방향을 꺾어라!' : '독이 따라온다! 멈추지 말고 끌고 다녀라!', '#a8c070');
      const from = { x: head.x, y: head.y };
      // 어려움: 내가 걸어갈 앞을 노린다 (가까우면 나에게)
      const far = Math.hypot(p.x - head.x, p.y - head.y);
      const to = c.lead ? s.ahead(c.lead * Math.min(1, far / 2.5)) : p;
      const d = Math.hypot(to.x - head.x, to.y - head.y);
      const v = caught ? 0 : Math.min(d, c.speed * dt);
      if (d > 0.05) moveWithCollision(h.grid, head, ((to.x - head.x) / d) * v, ((to.y - head.y) / d) * v, 0.3);
      const went = Math.hypot(head.x - from.x, head.y - from.y);
      gone += went;
      if (gone >= c.step) {
        gone = 0;
        const q = { x: head.x, y: head.y };
        h.hazards.telegraph([{ ...q, r: c.radius }], c.warn, () => {
          h.effects.hitBurst(isoX(q.x, q.y), isoY(q.x, q.y), 'goo', 4);
          h.hazards.addPool(q.x, q.y, c.radius, c.stay, dps, 'poison', trail);
        }, 'poison');
      }
      // 앞장서는 손들: 좌우로 엇갈리며 땅을 긁는다
      hand -= dt;
      if (hand <= 0 && went > 0) {
        hand = 0.17;
        side = -side;
        const n = normalize(head.x - from.x, head.y - from.y);
        const w = randRange(h.rng, 0.15, 0.4) * side;
        s.fx.rise('hand', 'one', head.x - n.y * w, head.y + n.x * w, { up: 0.15, stay: 0.14, down: 0.24, peak: 4, size: randRange(h.rng, 0.5, 0.66) });
        h.effects.hitBurst(isoX(head.x, head.y), isoY(head.x, head.y) - 4, 'goo', 2);
      }
      return true;
    });
    return { duration: c.cast + 0.25 };
  };

  /** 여왕의 물거품: 내 둘레에서 떠올라 느리게 쫓아온다. 닿으면 갇히고, 갇혀도 때리거나 굴러서 깰 수 있다 */
  const bubbles: Move = (m) => {
    const c = s.k(m, 'bubbles');
    const p = h.player;
    m.castMove('bubbles', 's1', c.cast);
    m.rest(c.cast + 1);
    sfx.monsterCast();
    const base = Math.atan2(m.y - p.y, m.x - p.x) + Math.PI / c.count; // 여왕 쪽은 비워서 여왕과 겹치지 않게
    const spots: Vec2[] = [];
    for (let i = 0; i < c.count; i++) {
      const a = base + (i / c.count) * Math.PI * 2;
      for (let r = c.dist; r >= 2.4; r -= 0.5) {
        const q = { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r };
        if (!s.ok(q.x, q.y)) continue;
        spots.push(q);
        break;
      }
    }
    if (!spots.length) return { duration: c.cast + 0.3 };
    h.hazards.telegraph(spots.map((q) => ({ ...q, r: 0.7 })), c.cast, () => {
      if (!m.alive) return;
      s.once('bubbles', c.dart ? '부푼 물거품이 달려든다! 옆으로 비켜라!' : '물거품에 닿으면 갇힌다! 때려서 터뜨려라!', '#a8c070');
      let trap: Monster | null = null;
      // 어려움: 하나가 부풀었다가 곧게 달려든다
      let rush: { b: Monster; t: number; x: number; y: number; stop: () => void } | null = null;
      let wait = c.dart;
      const all = spots.map((q) => {
        const b = h.spawn(MONSTERS.swampBubble, q.x, q.y, m);
        b.hp = b.maxHp = partHp(m, c.hpPct);
        b.rise = 0;
        s.stand(b, 'bubble', 'float', F.bubble.size, F.bubble.tall, (age, k) => `${b === trap ? 'trap' : 'float'}_${Math.floor((age + q.x) * F.bubble.fps) % k.n}`);
        h.effects.hitBurst(isoX(q.x, q.y), isoY(q.x, q.y), 'goo', 6);
        return b;
      });
      const mine = (b: Monster) => b.alive && b.summoner === m;
      const fit = (s.fx.seq('bubble', 'trap')?.s ?? 1) / (s.fx.seq('bubble', 'float')?.s ?? 1); // 가둔 그림은 더 곱게 구워서 배율이 다르다
      let held = 0;
      let calm = 0;
      const pop = (b: Monster): void => {
        s.propBroken(b);
      };
      s.run(m, (dt, t) => {
        const left = all.filter(mine);
        if (trap && !mine(trap)) {
          // 때려서 깼다
          trap = null;
          calm = c.calm;
        }
        if (!left.length) return false;
        if (trap || t < 3) m.rest(0.6); // 갇힌 채로 큰 것을 맞지 않게
        if (!p.alive) return false;
        calm -= dt;
        if (c.dart) {
          if (rush && (!mine(rush.b) || trap || m.gone)) {
            rush.stop();
            if (mine(rush.b) && rush.b !== trap) rush.b.swell = 1;
            rush = null;
            wait = c.dart;
          }
          if (!rush && !trap && !m.gone && m.sink === 0 && t < c.life - 1.5) wait -= dt;
          if (!rush && wait <= 0) {
            const b = left.reduce((u, o) => (Math.hypot(o.x - p.x, o.y - p.y) < Math.hypot(u.x - p.x, u.y - p.y) ? o : u));
            const n = normalize(p.x - b.x, p.y - b.y);
            rush = { b, t: 0, x: n.x, y: n.y, stop: h.hazards.telegraphLane([{ x: b.x, y: b.y, a: Math.atan2(n.y, n.x), len: c.dartLen, half: c.touch + 0.1 }], c.dartWarn, () => sfx.swing()) };
          }
          if (rush) {
            rush.t += dt;
            rush.b.swell = rush.t < c.dartWarn ? 1 + 0.35 * (rush.t / c.dartWarn) + Math.sin(rush.t * 40) * 0.03 : 1.1;
            if (rush.t >= c.dartWarn) moveWithCollision(h.grid, rush.b, rush.x * c.dartSpeed * dt, rush.y * c.dartSpeed * dt, 0.3);
            if (rush.t >= c.dartWarn + c.dartLen / c.dartSpeed) {
              rush.b.swell = 1;
              rush = null;
              wait = c.dart;
            }
          }
        }
        if (trap) {
          held += dt;
          trap.place(p.x + 0.02, p.y + 0.02);
          h.hold(0.08);
          const k = Math.min(1, held / 0.14);
          const wob = Math.sin(held * 26) * 0.05 * (held > c.hold - 0.6 ? 1.6 : 0.6);
          trap.swell = (1 + (F.bubble.trap / F.bubble.size - 1) * k * (1 + wob)) * fit;
          trap.rise = F.bubble.low * k;
          if (p.isAirborne) {
            pop(trap);
            trap = null;
            calm = c.calm;
          } else if (held >= c.hold) {
            pop(trap);
            trap = null;
            calm = c.calm;
            h.hurt(m, c.damageMul, 'poison');
            h.shake(false);
          }
        }
        for (const b of left) {
          if (b === trap || !mine(b)) continue;
          if (t > c.life) {
            pop(b);
            continue;
          }
          const d = Math.hypot(p.x - b.x, p.y - b.y) || 1;
          // 좌우로 흔들리며 떠온다
          const sway = Math.sin(t * 2.3 + b.radius * 10 + all.indexOf(b) * 2) * 0.45;
          const nx = (p.x - b.x) / d;
          const ny = (p.y - b.y) / d;
          // 내가 갇혀 있는 동안, 그리고 풀려난 바로 뒤에는 조금 떨어져서 기다린다
          const go = (trap || calm > 0) && d < 2.3 ? (d < 2 ? -0.9 : 0) : 1;
          const v = rush?.b === b ? 0 : c.speed * dt * Math.min(1, t / 0.6);
          moveWithCollision(h.grid, b, (nx * go - ny * sway) * v, (ny * go + nx * sway) * v, 0.3);
          for (const o of left) {
            // 저희끼리는 겹치지 않는다
            const gap = Math.hypot(b.x - o.x, b.y - o.y);
            if (o === b || gap >= 1.15 || gap < 0.01) continue;
            const push = Math.min(1.15 - gap, 1.6 * dt);
            moveWithCollision(h.grid, b, ((b.x - o.x) / gap) * push, ((b.y - o.y) / gap) * push, 0.3);
          }
          // 여왕이 가라앉아 쫓아오는 동안에는 가두지 않는다 (갇힌 채로 솟구치는 것을 맞지 않게)
          if (!trap && calm <= 0 && !p.isAirborne && !m.gone && m.sink === 0 && d < c.touch + p.radius) {
            trap = b;
            held = 0;
            sfx.playerHurt();
            h.effects.hitBurst(isoX(p.x, p.y), isoY(p.x, p.y) - 30, 'goo', 8);
          }
        }
        caught = !!trap;
        return true;
      }, () => {
        caught = false;
        for (const b of all) if (mine(b)) pop(b);
      });
    }, 'poison');
    return { duration: c.cast + 0.3 };
  };

  /** 되돌아가는 저주: 내 머리 위에서 저주가 커진다. 여왕은 멀리 물러나고, 여왕 둘레 안에서 터지면 저주가 여왕에게 되돌아간다 */
  const returnCurse: Move = (m) => {
    const c = K.returnCurse;
    const p = h.player;
    m.castMove('returnCurse', 's1', c.cast);
    m.rest(c.burst + c.fly + 1);
    sfx.monsterCast();
    const back = c.cast + c.down;
    let spot: Vec2 | null = null;
    for (let i = 0; i < 16 && !spot; i++) {
      // 지금 여왕이 있는 쪽부터, 점점 옆으로. 가는 길이 뚫린 곳만
      const a = Math.atan2(m.y - p.y, m.x - p.x) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4 + randRange(h.rng, -0.2, 0.2);
      const q = { x: p.x + Math.cos(a) * c.away, y: p.y + Math.sin(a) * c.away };
      if ([0.25, 0.5, 0.75, 1].every((k) => s.ok(p.x + (q.x - p.x) * k, p.y + (q.y - p.y) * k))) spot = q;
    }
    const orb = s.fx.image('bubble', 'orb', 0, 0, 0, F.orb.from);
    const q = s.fx.seq('bubble', 'orb');
    let clear: (() => void) | null = null;
    let moved = false;
    let near = 0;
    /** 저주를 그린다. k = 얼마나 컸나, (x, y) = 화면 자리 */
    const draw = (t: number, k: number, x: number, y: number, depth: number): void => {
      if (!orb || !q) return;
      const beat = k > 0.7 ? 1 + Math.sin(t * (18 + 16 * k)) * 0.07 * k : 1 + Math.sin(t * 6) * 0.03;
      const size = (F.orb.from + (F.orb.to - F.orb.from) * k) * Math.min(1, t / 0.2);
      orb.setFrame(`orb_${Math.floor(t * F.orb.fps) % q.n}`).setScale(q.s * size * beat, (q.s * size) / beat).setPosition(x, y).setDepth(depth);
    };
    s.run(m, (dt, t) => {
      if (!p.alive) return false;
      const px = isoX(p.x, p.y);
      const py = isoY(p.x, p.y) - F.orb.over;
      if (t < c.burst) {
        if (spot && t >= c.cast && t < back) {
          m.sink = (t - c.cast) / c.down;
          if (m.sink > 0.9) m.gone = true;
        } else if (spot && t >= back && t < back + c.up) {
          if (!moved) {
            moved = true;
            s.burst(m.x, m.y, 'poison', 8);
            m.place(spot.x, spot.y);
            m.look(p.x - m.x, p.y - m.y);
            h.effects.shockwave(isoX(m.x, m.y), isoY(m.x, m.y), 1.3, BOG, 0.5);
            sfx.teleport();
          }
          m.sink = 1 - (t - back) / c.up;
        } else if (t >= (spot ? back + c.up : c.cast) && !clear) {
          m.sink = 0;
          m.gone = false;
          clear = h.hazards.reach(m.x, m.y, c.radius, c.burst - t, 0xc8d070, m);
          m.anchor(c.burst - t + 0.1);
          s.once('returnCurse', '저주가 터지기 전에 여왕 곁으로! 되돌려 줘라!', '#c8d080');
        }
        // 여왕에게 가까우면 저주가 그쪽으로 끌린다
        const inside = !!clear && Math.hypot(p.x - m.x, p.y - m.y) <= c.radius + p.radius;
        near += ((inside ? 1 : 0) - near) * Math.min(1, dt * 8);
        const dir = Math.sign(isoX(m.x, m.y) - px) || 1;
        draw(t, t / c.burst, px + dir * near * 12, py - near * 4 + Math.sin(t * 3) * 3, isoY(p.x, p.y) + 30);
        orb?.setRotation(dir * near * 0.35);
        return true;
      }
      if (near < 5) {
        // 터지는 순간
        const hit = m.alive && !m.gone && Math.hypot(p.x - m.x, p.y - m.y) <= c.radius + p.radius;
        if (!hit) {
          s.fx.pop(px, isoY(p.x, p.y), F.orb.splash * 0.75, 'bubble', 'splash');
          h.effects.hitBurst(px, py, 'goo', 14);
          sfx.gore();
          h.shake(true);
          if (h.inside(p.x, p.y, 1)) h.hurt(m, c.damageMul, 'poison');
          return false;
        }
        near = 9;
        sfx.swing();
      }
      // 여왕에게 날아간다
      const k = (t - c.burst) / c.fly;
      const tx = isoX(m.x, m.y);
      const ty = isoY(m.x, m.y) - m.bodyHeight() * 0.45;
      if (k < 1) {
        draw(t, 1, px + (tx - px) * k * k, py + (ty - py) * k * k - Math.sin(k * Math.PI) * 30, isoY(m.x, m.y) + 40);
        return true;
      }
      s.fx.pop(tx, isoY(m.x, m.y) + 4, F.orb.splash, 'bubble', 'splash');
      s.boom(m.x, m.y, 1.6, BOG, false);
      h.effects.hitBurst(tx, ty, 'goo', 22);
      sfx.gore();
      h.strike(m, m.maxHp * c.backPct);
      m.stagger(c.tired);
      return false;
    }, () => {
      orb?.destroy();
      clear?.();
      m.gone = false;
      m.sink = 0;
      m.anchor(0);
    });
    return { duration: (spot ? back + c.up : c.cast) + 0.15 };
  };

  /** 배 부풀리기: 제자리에서 부푼다. 그동안 많이 때리면 꺼지고, 못 꺼뜨리면 터지면서 독 덩이가 바깥으로 흩어진다 */
  const swell: Move = (m) => {
    const c = K.swell;
    const p = h.player;
    const { x, y } = m;
    const need = partHp(m, c.breakPct);
    const from = m.hp;
    const puff = m.sheetData?.anims.s2?.hit ?? 0.75;
    m.part('s2', 0, puff, c.time);
    sfx.growl(true);
    s.once('swell', '배가 터지기 전에 때려서 꺼뜨려라! 못 하겠으면 물러나라!', '#a8c070');
    const g = h.scene.add.graphics().setDepth(LAYER.glowOverDark + 3);
    let over = false;
    const cancel = h.hazards.telegraph([{ x, y, r: c.radius }], c.time, () => {
      if (!m.alive || over) return;
      over = true;
      m.part('s2', puff, 1, 0.55);
      m.hold(0.55 + c.after);
      const sx = isoX(x, y);
      const sy = isoY(x, y);
      s.boom(x, y, c.radius, BOG);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        s.fx.pop(isoX(x + Math.cos(a) * 1.9, y + Math.sin(a) * 1.9), isoY(x + Math.cos(a) * 1.9, y + Math.sin(a) * 1.9), randRange(h.rng, 1, 1.35), 'pot', 'splat');
      }
      h.effects.hitBurst(sx, sy - 40, 'goo', 26);
      sfx.gore();
      if (h.inside(x, y, c.radius)) h.hurt(m, c.damageMul, 'poison');
      const spots = scatterSpots(h.rng, { x, y }, p, (qx, qy) => s.ok(qx, qy));
      for (const q of spots) s.fx.lob('pot', 'blob', sx, sy - 70, q.x, q.y, c.blobWarn, 190, 1.25);
      h.hazards.telegraph(spots.map((q) => ({ ...q, r: c.blobRadius })), c.blobWarn, () => {
        for (const q of spots) s.fx.pop(isoX(q.x, q.y), isoY(q.x, q.y), 1, 'pot', 'splat');
        sfx.gore();
        if (m.alive && spots.some((q) => h.inside(q.x, q.y, c.blobRadius))) h.hurt(m, c.blobMul, 'poison');
      }, 'poison');
    }, 'poison');
    s.run(m, (_dt, t) => {
      if (over) return false;
      const u = t / c.time;
      m.swell = 1 + 0.24 * u ** 1.6 + Math.sin(t * (14 + 22 * u)) * 0.012 * u; // 커질수록 파르르 떤다
      const lost = from - m.hp;
      const sx = isoX(m.x, m.y);
      const sy = isoY(m.x, m.y);
      if (lost >= need) {
        // 바람이 새며 꺼진다
        over = true;
        cancel();
        h.effects.hitBurst(sx, sy - 50, 'goo', 16);
        h.effects.dustBurst(sx, sy - 40, 14);
        h.effects.shockwave(sx, sy, 1.6, BOG, 0.35);
        sfx.gore();
        m.part('s2', 0.84, 1, 1.2); // 납작하게 주저앉은 데서부터
        m.stagger(c.tired);
        return false;
      }
      // 얼마나 더 때려야 꺼지는지
      const w = 76;
      const top = sy - m.bodyHeight() * (1 + 0.5 * u) - 16;
      const k = 1 - Math.max(0, lost) / need;
      g.clear().fillStyle(0x0c0a08, 0.85).fillRect(sx - w / 2 - 2, top - 2, w + 4, 9).fillStyle(t > c.time * 0.7 && Math.floor(t * 8) % 2 ? 0xc8a040 : 0x8a9a3c, 1).fillRect(sx - w / 2, top, w * k, 5);
      return true;
    }, () => {
      g.destroy();
      if (!over) cancel();
      const big = m.swell - 1;
      if (!m.alive) m.swell = 1;
      else s.run(m, (_dt, t) => {
        m.swell = 1 + big * Math.max(0, 1 - t / 0.16);
        return t < 0.16;
      });
    });
    return { duration: c.time + 0.1 };
  };

  /** 역병 안개: 안개를 두르고 쫓아온다. 걷히면 지쳐서 틈이 난다 */
  const plagueFog: Move = (m) => {
    const c = K.plagueFog;
    m.castMove('plagueFog', 'a2', c.cast);
    m.rest(c.cast + c.time + c.tired + 0.5);
    sfx.monsterCast();
    h.hazards.telegraph([{ x: m.x, y: m.y, r: c.radius }], c.cast, () => {
      if (!m.alive) return;
      s.once('plagueFog', '역병 안개를 둘렀다! 걷힐 때까지 거리를 벌려라!', '#a8c070');
      h.hazards.reach(m.x, m.y, c.radius, c.time, 0x9aa060, m);
      sfx.cast('poison');
      const q = s.fx.seq('fog', 'puff');
      const n = q ? (Settings.quality === 'low' ? Math.round(F.fog.puffs / 2) : F.fog.puffs) : 0;
      const puffs: { img: Img; a: number; r: number; v: number; up: number; size: number }[] = [];
      for (let i = 0; i < n; i++) {
        const img = s.fx.image('fog', 'puff', i % q!.n, 0, 0, 1);
        if (img) puffs.push({ img: img.setFlipX(i % 3 === 0).setAlpha(0), a: i * 2.4, r: c.radius * Math.sqrt((i + 0.6) / n) * 0.88, v: randRange(h.rng, 0.35, 0.8) * (i % 2 ? 1 : 0.7), up: randRange(h.rng, 0, 1) ** 2 * F.fog.up, size: F.fog.size * randRange(h.rng, 0.8, 1.2) });
      }
      let tick = 0.2;
      s.run(m, (dt, t) => {
        const k = Math.min(1, t / 0.35) * Math.min(1, (c.time - t) / 0.5);
        puffs.forEach((u, i) => {
          u.a += u.v * dt;
          const gx = m.x + Math.cos(u.a) * u.r;
          const gy = m.y + Math.sin(u.a) * u.r;
          const breathe = 1 + Math.sin(t * 1.7 + u.a * 3) * 0.1;
          u.img.setPosition(isoX(gx, gy), isoY(gx, gy) + F.fog.low - u.up - Math.sin(t * 1.3 + i * 2) * 4).setDepth(isoY(gx, gy) + 8).setScale(q!.s * u.size * breathe * (0.6 + 0.4 * k)).setAlpha(Math.max(0, k) * F.fog.alpha * (0.85 + 0.15 * Math.sin(t * 2 + i)));
        });
        if (t >= c.time) {
          m.stagger(c.tired);
          return false;
        }
        tick -= dt;
        if (tick <= 0) {
          tick = c.every;
          if (h.inside(m.x, m.y, c.radius - 0.15)) h.hurt(m, c.damageMul, 'poison');
        }
        return true;
      }, () => {
        const imgs = puffs.map((u) => u.img);
        if (imgs.length) h.scene.tweens.add({ targets: imgs, alpha: 0, duration: 350, onComplete: () => imgs.forEach((i) => i.destroy()) });
      });
    }, 'poison');
    return { duration: c.cast + 0.2 };
  };

  /** 독 분수: 내 둘레에 구멍이 바둑판처럼 벌어지고 두 무리가 번갈아 솟구친다. 부르고 나면 어머니는 계속 싸운다 */
  const venomSprings: Move = (m) => {
    const c = K.venomSprings;
    const p = h.player;
    const total = c.cast + (c.beats - 1) * c.every + c.warn;
    m.castMove('venomSprings', 'a2', c.cast);
    m.rest(total + 0.4);
    sfx.monsterCast();
    h.shake(false);
    const spots = ventSpots(h.rng, p, m, (x, y) => s.ok(x, y));
    const q = s.fx.seq('spring', 'hole');
    const S = F.spring;
    const holes = q ? spots.map((v, i) => {
      const img = s.fx.image('spring', 'hole', i % q.n, isoX(v.x, v.y), isoY(v.x, v.y), S.size);
      return img?.setDepth(isoY(v.x, v.y) - 16).setFlipX(i % 2 > 0) ?? null;
    }) : [];
    s.once('venomSprings', '구멍이 번갈아 솟구친다! 쉬는 구멍 쪽으로!', '#a8c070');
    for (let b = 0; b < c.beats; b++) {
      s.after(m, c.cast + b * c.every, () => {
        const now = spots.filter((v) => v.turn === b % 2);
        if (!now.length) return;
        h.hazards.telegraph(now.map((v) => ({ x: v.x, y: v.y, r: c.radius })), c.warn, () => {
          if (!m.alive) return;
          for (const v of now) {
            s.fx.once('spring', 'jet', isoX(v.x, v.y), isoY(v.x, v.y) + 3, S.jet * randRange(h.rng, 0.9, 1.1), S.rise * randRange(h.rng, 0.9, 1.15), 0, 0.14);
            h.effects.hitBurst(isoX(v.x, v.y), isoY(v.x, v.y), 'goo', 3);
          }
          h.shake(false);
          sfx.gore();
          if (now.some((v) => h.inside(v.x, v.y, c.radius))) h.hurt(m, c.damageMul, 'poison');
        }, 'poison');
      });
    }
    s.run(m, (_dt, t) => {
      const left = total + 0.5 - t;
      holes.forEach((img, i) => {
        if (!img || !q) return;
        const up = Math.max(0, Math.min(1, (t - (i % 5) * 0.05) / S.open));
        const k = (1 - (1 - up) ** 2) * Math.min(1, Math.max(0, left / 0.35));
        // 곧 솟을 구멍은 밝게 끓고, 쉬는 구멍은 어둡게 가라앉는다
        const beat = Math.floor((t - c.cast) / c.every);
        const hot = t >= c.cast && beat < c.beats && spots[i].turn === beat % 2;
        const pulse = hot ? 1 + Math.sin(t * 22) * 0.03 : 1;
        img.setFrame(`hole_${(Math.floor(t * S.fps * (hot ? 2.2 : 0.6)) + i) % q.n}`).setScale(q.s * S.size * k * pulse).setAlpha(Math.min(1, k * 1.5)).setTint(hot ? 0xffffff : 0x6c6c6c);
      });
      return left > 0;
    }, () => {
      for (const i of holes) i?.destroy();
    });
    return { duration: c.cast + 0.3 };
  };

  return { creepPool, bubbles, returnCurse, swell, plagueFog, venomSprings };
}
