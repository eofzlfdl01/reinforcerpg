// 방어구 강화 빛: 부위마다 제 때에, 제 강화 색의 비스듬한 빛 띠가 왼쪽 위 → 오른쪽 아래로 스쳐 지나간다 (필드·선택창·시상대가 같이 씀).
// 높이 강화한 부위일수록 자주·밝게 지나가고, +8부터는 그 부위에 은은한 빛이 늘 깔려 있다 (data/enhance.ts ARMOR_SHINE).
// 부위 그림은 갑옷의 명암대로 빛나고(heroLoad), 겹친 띠 몇 장으로 가장자리를 부드럽게 한다. 빛이 지나갈 때만 그린다.

import Phaser from 'phaser';
import { armorSweepAt, type ArmorShine } from '../core/enhance';
import { ARMOR_SHINE } from '../data/enhance';
import { Settings } from '../game/settings';

export type SweepPart = keyof typeof ARMOR_SHINE.phase;

interface Band {
  spr: Phaser.GameObjects.Sprite;
  /** 띠 모양 가림막 */
  g: Phaser.GameObjects.Graphics;
  w: number;
  a: number;
}
interface Lit {
  bands: Band[];
  /** 늘 깔려 있는 빛 (+8부터) */
  rest: Phaser.GameObjects.Sprite | null;
  shine: ArmorShine;
  mul: number;
}

export class BodySweep {
  private parts = new Map<SweepPart, Lit>();

  constructor(private scene: Phaser.Scene) {}

  /** 부위 하나의 그림과 색. 그림이 없거나 강화가 낮으면 null */
  set(part: SweepPart, key: string | null, style: ArmorShine | null): void {
    let q = this.parts.get(part);
    if (!key || !style || !this.scene.textures.exists(key)) {
      if (q) this.drop(q);
      this.parts.delete(part);
      return;
    }
    const add = () => this.scene.add.sprite(0, 0, key).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    if (!q) {
      const soft = Settings.quality === 'low' ? ARMOR_SHINE.softLow : ARMOR_SHINE.soft;
      const bands = soft.map(({ w, a }) => {
        const g = this.scene.make.graphics({}, false);
        const spr = add();
        spr.setMask(g.createGeometryMask());
        return { spr, g, w, a };
      });
      this.parts.set(part, (q = { bands, rest: null, shine: style, mul: 1 }));
    }
    q.shine = style;
    // 투구는 투구 그림 자체를 물들여 더함 (명암이 그대로 남음) → 어두워진 만큼 세게
    q.mul = part === 'helm' ? ARMOR_SHINE.helmMul : 1;
    // 가장 좁은 띠 = 한가운데라 흰빛에 가깝게
    q.bands.forEach((b, i) => b.spr.setTexture(key).setTint(i ? style.color : style.hot));
    if (style.rest) (q.rest ??= add()).setTexture(key).setTint(style.color);
    else {
      q.rest?.destroy();
      q.rest = null;
    }
  }

  /**
   * t = 흐른 시간 (초, null = 감춤). x, foot = 발 위치, height = 사람 키 (화면 픽셀).
   * place = 몸 그림과 똑같은 자리·크기로 맞추기 (장면 이름·뒤집기·숨쉬기까지)
   */
  update(t: number | null, x: number, foot: number, height: number, depth: number, place: (s: Phaser.GameObjects.Sprite, part: SweepPart) => void): void {
    const B = ARMOR_SHINE.breath;
    const u = height / 100;
    const top = foot - height * 1.15;
    const bot = foot + height * 0.1;
    const sl = ARMOR_SHINE.slant * u;
    for (const [part, q] of this.parts) {
      const up = part === 'helm' ? 0.002 : 0;
      if (q.rest) {
        q.rest.setVisible(t !== null);
        if (t !== null) {
          place(q.rest, part);
          q.rest.setAlpha(Math.min(1, q.shine.rest * q.mul * (1 + B.amp * Math.sin((t / B.sec) * Math.PI * 2)))).setDepth(depth + 0.0018 + up);
        }
      }
      const k = t === null ? null : armorSweepAt(t, part, q.shine.every);
      if (k === null) {
        for (const b of q.bands) b.spr.setVisible(false);
        continue;
      }
      const bx = x + (k * 1.1 - 0.55) * height;
      // 처음과 끝에서만 살짝 흐리게: 투구는 앞쪽, 신발은 뒤쪽에 지나가서 천천히 흐려지면 그 둘만 덜 반짝임
      const a = q.shine.alpha * q.mul * Math.min(1, Math.sin(k * Math.PI) * 3);
      q.bands.forEach((b, i) => {
        const hw = b.w * u;
        b.g.clear().fillStyle(0xffffff).fillPoints([{ x: bx - hw + sl, y: top }, { x: bx + hw + sl, y: top }, { x: bx + hw - sl, y: bot }, { x: bx - hw - sl, y: bot }], true);
        place(b.spr, part);
        b.spr.setVisible(true).setAlpha(Math.min(1, a * b.a)).setDepth(depth + 0.002 + up + i * 0.0001);
      });
    }
  }

  private drop(q: Lit): void {
    q.rest?.destroy();
    for (const b of q.bands) {
      b.spr.destroy();
      b.g.destroy();
    }
  }

  destroy(): void {
    for (const q of this.parts.values()) this.drop(q);
    this.parts.clear();
  }
}
