// 아직 못 깬 균열로 부르는 빛: 처음 깰 때까지 마을의 균열 문 둘레가 은은하게 밝아졌다 어두워진다 (유저 결정: 강제 대신 어디인지만 보이게)

import type Phaser from 'phaser';
import { GATE_CALL, RIFT_GATE } from '../data/townArt';
import { LAYER } from './layers';

export class GateCall {
  private halo: Phaser.GameObjects.Image;
  private pool: Phaser.GameObjects.Image;

  /** sx·sy = 문이 선 자리 (화면 좌표) */
  constructor(scene: Phaser.Scene, private sx: number, private sy: number) {
    const glow = (y: number, [w, h]: readonly [number, number], color: number) =>
      scene.add.image(sx, y, 'fx_glow').setBlendMode('ADD').setTint(color).setDisplaySize(w * RIFT_GATE.scale, h * RIFT_GATE.scale);
    // 문 뒤에서 새는 빛 + 문 앞 바닥에 고인 빛
    this.halo = glow(sy - RIFT_GATE.up * RIFT_GATE.scale, GATE_CALL.halo, GATE_CALL.color).setDepth(sy - 0.2);
    this.pool = glow(sy + 6, GATE_CALL.pool, GATE_CALL.floor).setDepth(LAYER.decal + 6);
  }

  /** t = 장면 시간 (초) */
  update(t: number, light: (sx: number, sy: number, r: number, k: number) => void): void {
    const k = 0.5 - Math.cos((t * Math.PI * 2) / GATE_CALL.sec) * 0.5;
    const a = GATE_CALL.alpha[0] + (GATE_CALL.alpha[1] - GATE_CALL.alpha[0]) * k;
    this.halo.setAlpha(a);
    this.pool.setAlpha(a * 0.8);
    light(this.sx, this.sy - 50, GATE_CALL.light * (0.85 + 0.15 * k), 0.5 + 0.5 * k);
  }
}
