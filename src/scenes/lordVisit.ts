// 마을에 나타난 균열의 군주 (data/lordVisit.ts). 클리어 창이 안 닫힌다 → 창까지 찢고 걸어 나온다 → 대검을 꽂고 사라진다 → 어려움.
// 이 장면 동안 나는 움직일 수 없고, 마을은 그대로 살아 있다. 창과 글자는 ui/lordStage.ts.

import type Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { bossSheetKey } from '../data/bossArt';
import { CAMERA } from '../data/display';
import { KING_LIGHTS, VISIT, VISIT_TEXT } from '../data/lordVisit';
import type { Item } from '../core/items';
import type { Vec2 } from '../core/vec';
import { Monster } from '../entities/Monster';
import { vibrate } from '../game/settings';
import { MONSTERS } from '../data/monsters';
import type { BossFx } from '../render/bossFx';
import type { Effects } from '../render/effects';
import { isoX, isoY } from '../render/iso';
import { Scar } from '../render/scar';
import { LordStage } from '../ui/lordStage';

export interface VisitHost {
  scene: Phaser.Scene;
  fx: BossFx;
  effects: Effects;
  /** 대검을 꽂을 자리와 내 자리 */
  at: Vec2;
  hero: Vec2;
  /** 균열에서 받은 선물 (모르면 null) 과 대신 보여 줄 무기 그림 */
  gift: Item | null;
  weaponIcon: string;
  shake(big: boolean): void;
  light(sx: number, sy: number, r: number, life: number): void;
  /** 군주 한 프레임 */
  step(m: Monster, dt: number): void;
  /** 어려움이 열린다 (저장) */
  open(): void;
  /** 끝. start = 바로 시작 */
  done(start: boolean): void;
}

const clamp = (k: number): number => Math.min(1, Math.max(0, k));
const soft = (k: number): number => clamp(k) ** 2 * (3 - 2 * clamp(k));

export class LordVisit {
  readonly scar: Scar;
  /** 마을이 어두워진 정도 (0 = 그대로, 1 = 어려움 마을보다 조금 더) */
  dark = 0;
  /** 보스전 음악을 트는 동안 */
  loud = false;
  private stage = new LordStage();
  private lord: Monster | null = null;
  private phase: 'wait' | 'window' | 'scene' | 'end' = 'wait';
  private t = 0;
  private left = VISIT.wait;
  private presses = 0;
  /** 틈이 다 그어진 때 (창이 떨어지기 시작) */
  private slitAt = -1;
  private cues: [at: number, run: () => void][] = [];
  private from: Vec2;
  private walkAt = 99;
  private hitAt = 99;
  private goneAt = 99;
  /** 카메라가 물러난 정도 (0~1): 틈과 치켜든 대검이 다 보이게 */
  private wide = 0;

  constructor(private h: VisitHost) {
    this.scar = new Scar(h.scene, isoX(h.at.x, h.at.y), isoY(h.at.x, h.at.y), 0);
    this.from = { x: h.at.x - VISIT.back, y: h.at.y - VISIT.back };
    h.scene.events.once('shutdown', () => this.stage.destroy());
  }

  /** 카메라가 볼 곳 (화면 좌표) */
  focus(): { sx: number; sy: number } {
    const { at, hero } = this.h;
    const k = VISIT.look;
    return { sx: isoX(at.x, at.y), sy: isoY(at.x, at.y) * (1 - k) + isoY(hero.x, hero.y) * k - VISIT.up[0] - (VISIT.up[1] - VISIT.up[0]) * this.wide };
  }

  update(dt: number, now: number): void {
    this.t += dt;
    this.scar.update(now, (sx, sy, r, k) => this.h.light(sx, sy, r * k, 0.05));
    if (this.phase === 'wait' && this.t >= VISIT.open) {
      this.phase = 'window';
      sfx.levelUp();
      this.stage.clear(this.h.gift, this.h.weaponIcon, () => this.press());
    } else if (this.phase === 'window') {
      const was = this.left;
      this.left -= dt;
      // 건드리지 않아도 찢어지기 직전에 한 번 금이 간다
      if (was > 1 && this.left <= 1 && !this.presses) this.hurt();
      if (this.left <= 0) this.begin();
    } else if (this.phase === 'scene') this.play(dt);
  }

  /** 확인을 눌렀지만 닫히지 않는다 */
  private press(): void {
    if (this.phase !== 'window') return;
    const P = VISIT.pressed;
    this.left = Math.min(this.left, P[Math.min(this.presses, P.length - 1)]);
    this.presses++;
    sfx.denied();
    this.hurt();
  }

  private hurt(): void {
    sfx.forgeCrack(Math.min(3, this.presses));
    vibrate(30);
    this.stage.crack();
  }

  /** 창이 찢어지기 시작 */
  private begin(): void {
    const { fx, effects, at, scene } = this.h;
    // 그림을 못 받았으면 (끊긴 인터넷) 장면 없이 어려움만 연다
    if (!scene.textures.exists(bossSheetKey('riftLord'))) return this.finish();
    const V = VISIT;
    const hit = V.lift + V.plunge;
    this.phase = 'scene';
    this.t = 0;
    this.loud = true;
    this.hitAt = hit;
    this.goneAt = hit + V.after + V.afterFor + 0.3;
    sfx.swing();
    this.stage.cinema(() => this.finish());
    const sx = isoX(this.from.x, this.from.y);
    const sy = isoY(this.from.x, this.from.y);
    const shown = fx.tear(sx, sy, this.goneAt + 0.35, {
      tick: () => undefined,
      tip: (x, y) => effects.sparkBurst(x, y, 2),
      slit: () => this.slit(),
      wide: () => {
        sfx.portal();
        this.enter();
      },
    });
    if (!shown) {
      this.slit();
      this.enter();
    }
    this.cues = [
      [V.say, () => this.stage.say(VISIT_TEXT.say, V.sayFor)],
      [V.say, () => sfx.growl(true)],
      [V.lift, () => this.lord?.strike('s2', V.plunge)],
      [V.lift + 0.25, () => sfx.monsterCast()],
      [hit, () => this.plunge()],
      [hit + V.after, () => this.stage.say(VISIT_TEXT.after, V.afterFor)],
      [this.goneAt, () => {
        sfx.portal();
        effects.elementBurst(isoX(at.x, at.y), isoY(at.x, at.y) - 60, 'light', 16);
      }],
      [this.goneAt + V.fade + 0.5, () => {
        this.h.open();
        sfx.bossRoar();
        scene.cameras.main.flash(260, 60, 20, 100);
        this.stage.title();
      }],
      [this.goneAt + V.fade + 0.5 + V.title, () => this.finish()],
    ];
  }

  private slit(): void {
    this.slitAt = this.t;
    this.stage.cut(1);
    this.stage.split();
    this.h.shake(true);
    sfx.forgeBreak();
    sfx.heavyHit();
    vibrate([40, 30, 90]);
    this.h.scene.cameras.main.flash(220, 70, 25, 110);
  }

  private enter(): void {
    const m = new Monster(this.h.scene);
    m.spawn(MONSTERS.riftLord, this.from.x, this.from.y, -1, 30);
    m.gone = m.solid = true;
    m.veil = 1;
    m.look(1, 1);
    m.daze(999);
    m.play('walk', 0.9, true);
    this.lord = m;
    this.walkAt = this.t;
  }

  private plunge(): void {
    const { at, effects, fx, scene } = this.h;
    const sx = isoX(at.x, at.y);
    const sy = isoY(at.x, at.y);
    this.lord?.pose('s2', 0.985); // 꽂은 채로 버틴다
    effects.shockwave(sx, sy, 4.6, 0x9a5cf0, 0.55);
    effects.dustBurst(sx, sy, 18);
    effects.elementBurst(sx, sy - 12, 'light', 20);
    fx.soar(sx, sy, KING_LIGHTS);
    this.h.light(sx, sy - 40, 340, 0.9);
    this.h.shake(true);
    scene.cameras.main.flash(280, 60, 24, 104);
    sfx.heavyHit();
    sfx.bossRoar();
    vibrate([60, 40, 140]);
  }

  private play(dt: number): void {
    const t = this.t;
    if (this.slitAt < 0) this.stage.cut(t / 0.4);
    else this.stage.fall(t - this.slitAt);
    for (let i = 0; i < this.cues.length; i++) {
      if (t < this.cues[i][0]) continue;
      const [, run] = this.cues[i];
      this.cues.splice(i--, 1);
      run();
      if (this.phase !== 'scene') return;
    }
    // 불이 잦아들다가, 칼이 꽂히면 한 번 훅 꺼졌다 돌아온다
    const after = t - this.hitAt;
    this.dark = after < 0 ? 0.55 * soft((t - 0.4) / 1.2) : after < 0.12 ? 1.5 : 1.5 - 0.5 * soft((after - 0.12) / 1.4);
    if (after >= 0) this.scar.k = soft(after / 0.45);
    // 카메라: 틈이 그어지면 물러났다가, 칼이 꽂힐 때까지 아주 조금씩 다가가고, 사라지면 제자리로
    const V = VISIT;
    this.wide = soft(t / 1.5) * (1 - soft((t - this.goneAt - 0.4) / 1.6));
    this.h.scene.cameras.main.setZoom(CAMERA.townZoom * (1 - (1 - V.far - V.near * soft((t - 1.5) / (this.hitAt - 1.5))) * this.wide));
    const m = this.lord;
    if (!m) return;
    const k = clamp((t - this.walkAt) / VISIT.walk);
    const { at, hero } = this.h;
    m.x = this.from.x + (at.x - this.from.x) * k;
    m.y = this.from.y + (at.y - this.from.y) * k;
    if (k >= 1 && this.walkAt > -1) {
      this.walkAt = -99;
      m.play('idle', 3.3, true);
      m.look(hero.x - at.x, hero.y - at.y);
      this.h.shake(false);
    }
    const out = clamp((t - this.goneAt) / VISIT.fade);
    m.veil = out > 0 ? out : Math.max(0, 1 - (t - this.walkAt) / (VISIT.walk * 0.75));
    this.h.step(m, dt);
    if (out < 1) this.h.light(isoX(m.x, m.y), isoY(m.x, m.y) - 75, 190 * (1 - out * 0.6), 0.05);
    else {
      m.destroy();
      this.lord = null;
    }
  }

  /** 마지막 창으로 (다 봤거나 건너뛰었을 때) */
  private finish(): void {
    if (this.phase === 'end') return;
    this.phase = 'end';
    this.loud = false;
    this.h.open();
    this.lord?.destroy();
    this.lord = null;
    this.h.fx.clear();
    this.wide = 0;
    this.h.scene.cameras.main.setZoom(CAMERA.townZoom);
    this.scar.k = 1;
    this.dark = 1;
    this.stage.hard((start) => {
      sfx.click();
      this.stage.destroy();
      this.h.done(start);
    });
  }
}
