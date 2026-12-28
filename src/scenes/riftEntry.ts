// 균열 입장 연출 (유저: 바로 어두워지지 말고 열쇠가 깨지고 문이 돌며 빨려 들어가게).
// 열쇠가 문으로 날아가 꽂힘 → 금이 가고 산산조각 → 소용돌이가 점점 빨라지며 주변을 빨아들임 → 캐릭터가 문 속으로 사라짐.
// 게임이 멈춘 동안 화면(트윈)만 움직인다. 끝나면 done.

import Phaser from 'phaser';
import { RIFT_ENTRY as T } from '../data/townArt';
import { Settings } from '../game/settings';
import type { BodyLayer } from '../render/skillFx';
import { LAYER } from '../render/layers';
import { sfx } from '../audio/sfx';

export interface RiftEntryInput {
  scene: Phaser.Scene;
  /** 문 구멍 가운데 (화면 세계 좌표) */
  gate: { x: number; y: number };
  swirl: Phaser.GameObjects.Image;
  /** 캐릭터 발 위치와 지금 몸 그림들 */
  foot: { x: number; y: number };
  body: BodyLayer[];
  /** 진짜 캐릭터 숨기기 */
  hideBody(): void;
  keyTex: string;
  done(): void;
}

export function playRiftEntry(o: RiftEntryInput): void {
  const { scene, gate, swirl, foot } = o;
  const ADD = Phaser.BlendModes.ADD;
  const top = LAYER.glowOverDark;
  const low = Settings.quality === 'low';
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);
  const cam = scene.cameras.main;
  const glow = (x: number, y: number, size: number, color: number, alpha: number) => scene.add.image(x, y, 'fx_glow').setBlendMode(ADD).setTint(color).setDisplaySize(size, size).setAlpha(alpha).setDepth(top);

  cam.pan((gate.x * 2 + foot.x) / 3, (gate.y * 2 + foot.y - 40) / 3, T.total, 'Sine.easeInOut');
  cam.zoomTo(cam.zoom * T.zoom, T.total, 'Sine.easeIn');

  // 소용돌이: 점점 빨라지고 밝아진다
  const spin = { v: swirl.angle };
  scene.tweens.add({ targets: spin, v: spin.v - T.spin, duration: T.total, ease: 'Cubic.easeIn', onUpdate: () => swirl.setAngle(spin.v % 360) });
  const core = glow(gate.x, gate.y, 40, 0x9a48f0, 0);
  scene.tweens.add({ targets: core, alpha: 0.9, displayWidth: 190, displayHeight: 220, delay: T.shatter, duration: T.total - T.shatter, ease: 'Quad.easeIn' });

  // 열쇠: 가슴께에서 떠올라 문 가운데로 → 덜덜 떨다 깨짐
  const key = scene.add.image(foot.x, foot.y - 60, o.keyTex).setDepth(top + 2).setAlpha(0);
  key.setScale(T.keySize / key.width);
  const s0 = key.scaleX;
  const kg = glow(key.x, key.y, 70, 0xb070ff, 0);
  const near = { x: gate.x + (foot.x - gate.x) * 0.12, y: gate.y + (foot.y - 60 - gate.y) * 0.12 };
  scene.tweens.add({ targets: [key, kg], alpha: { value: 1, duration: 160 }, x: { value: near.x, duration: T.fly, ease: 'Cubic.easeInOut' }, y: { value: near.y, duration: T.fly, ease: 'Back.easeOut' } });
  sfx.gold();
  scene.time.delayedCall(T.fly, () => {
    scene.tweens.add({ targets: key, angle: { from: -5, to: 5 }, duration: 38, yoyo: true, repeat: Math.floor((T.shatter - T.fly) / 76) });
    scene.tweens.add({ targets: kg, displayWidth: 130, displayHeight: 130, duration: T.shatter - T.fly, ease: 'Quad.easeIn' });
  });
  scene.time.delayedCall(T.shatter, () => {
    sfx.enhanceDestroy();
    cam.shake(220, 0.006);
    // 조각: 열쇠 그림을 칸으로 쪼개 밖으로 튀었다가 문 속으로 빨려 듦
    const C = 3;
    const w = key.width / C;
    const h = key.height / C;
    for (let i = 0; i < C * C; i++) {
      const cx = i % C;
      const cy = Math.floor(i / C);
      const p = scene.add.image(key.x, key.y, o.keyTex).setCrop(cx * w, cy * h, w, h).setOrigin((cx + 0.5) / C, (cy + 0.5) / C).setScale(s0).setDepth(top + 2);
      p.setPosition(key.x + ((cx + 0.5) * w - key.width / 2) * s0, key.y + ((cy + 0.5) * h - key.height / 2) * s0);
      const a = Math.atan2(cy - 1, cx - 1) + rnd(-0.5, 0.5);
      scene.tweens.add({ targets: p, x: p.x + Math.cos(a) * rnd(34, 74), y: p.y + Math.sin(a) * rnd(26, 56), angle: rnd(-220, 220), duration: 240, ease: 'Cubic.easeOut', onComplete: () => {
        scene.tweens.add({ targets: p, x: gate.x, y: gate.y, scale: 0.04, angle: p.angle - 260, delay: rnd(0, 160), duration: 380, ease: 'Cubic.easeIn', onComplete: () => p.destroy() });
      } });
    }
    key.destroy();
    scene.tweens.add({ targets: kg, displayWidth: 320, displayHeight: 320, alpha: 0, duration: 300, onComplete: () => kg.destroy() });
    sfx.portal();
  });

  // 빨려 드는 빛줄기와 먼지
  scene.time.delayedCall(T.shatter + 120, () => {
    scene.time.addEvent({ delay: low ? 60 : 26, repeat: Math.floor((T.total - T.shatter - 300) / (low ? 60 : 26)), callback: () => {
      const a = rnd(0, Math.PI * 2);
      const r = rnd(120, 230);
      const x = gate.x + Math.cos(a) * r;
      const y = gate.y + Math.sin(a) * r * 0.75;
      const q = scene.add.image(x, y, 'fx_streak').setOrigin(1, 0.5).setBlendMode(ADD).setTint(Math.random() < 0.3 ? 0xe8d0ff : 0x8a48d8).setDisplaySize(rnd(30, 80), rnd(3, 7)).setRotation(Math.atan2(gate.y - y, gate.x - x)).setAlpha(0).setDepth(top + 1);
      scene.tweens.add({ targets: q, x: gate.x, y: gate.y, alpha: { from: 0, to: 0.85 }, duration: rnd(260, 420), ease: 'Cubic.easeIn', onComplete: () => q.destroy() });
    } });
  });

  // 캐릭터: 버티다가 발이 떨어지며 돌면서 작아져 문 속으로
  scene.time.delayedCall(T.pull, () => {
    o.hideBody();
    const cy = foot.y - 46;
    const box = scene.add.container(foot.x, cy).setDepth(LAYER.glowOverDark - 1);
    for (const L of o.body) box.add(scene.add.image(L.x - foot.x, L.y - cy, L.key, L.frame).setOrigin(L.ox, L.oy).setScale(L.scaleX, L.scaleY).setRotation(L.rot).setFlipX(L.flip));
    const d = T.total - T.pull;
    const side = gate.x < foot.x ? -1 : 1;
    scene.tweens.add({ targets: box, x: gate.x, duration: d, ease: 'Cubic.easeIn' });
    scene.tweens.add({ targets: box, y: gate.y, duration: d, ease: 'Quad.easeIn' });
    scene.tweens.add({ targets: box, angle: side * 210, scale: 0.06, duration: d, ease: 'Cubic.easeIn' });
    scene.tweens.add({ targets: box, alpha: 0, delay: d * 0.82, duration: d * 0.18 });
  });
  scene.time.delayedCall(T.total - 180, () => cam.flash(420, 44, 16, 80));
  scene.time.delayedCall(T.total, o.done);
}
