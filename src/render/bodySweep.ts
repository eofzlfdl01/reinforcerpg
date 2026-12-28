// 방어구 강화 빛: 빛 한 줄기가 이따금 머리에서 발끝까지 온몸을 훑는다. 지나는 부위마다 제 강화 색 (필드·선택창·시상대가 같이 씀).
// 부위 그림은 갑옷의 명암대로 빛나고(heroLoad), 겹친 띠 몇 장으로 가장자리를 부드럽게 한다. 빛이 지나갈 때만 그린다.

import Phaser from 'phaser';
import { ARMOR_SHINE } from '../data/enhance';
import { Settings } from '../game/settings';

export type SweepPart = 'helm' | 'armor' | 'gloves' | 'boots' | 'pants';

interface Lit {
  sprs: Phaser.GameObjects.Sprite[];
  key: string;
  alpha: number;
}

export class BodySweep {
  private bands: { g: Phaser.GameObjects.Graphics; mask: Phaser.Display.Masks.GeometryMask; w: number; a: number }[];
  private parts = new Map<SweepPart, Lit>();

  constructor(private scene: Phaser.Scene) {
    const soft = Settings.quality === 'low' ? ARMOR_SHINE.softLow : ARMOR_SHINE.soft;
    this.bands = soft.map(({ w, a }) => {
      const g = scene.make.graphics({}, false);
      return { g, mask: g.createGeometryMask(), w, a };
    });
  }

  /** 부위 하나의 그림과 색. 그림이 없거나 강화가 낮으면 null */
  set(part: SweepPart, key: string | null, style: { color: number; alpha: number } | null): void {
    let q = this.parts.get(part);
    if (!key || !style || !this.scene.textures.exists(key)) {
      q?.sprs.forEach((s) => s.destroy());
      this.parts.delete(part);
      return;
    }
    if (!q) {
      const sprs = this.bands.map((b) => {
        const s = this.scene.add.sprite(0, 0, key).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
        s.setMask(b.mask);
        return s;
      });
      this.parts.set(part, (q = { sprs, key, alpha: 1 }));
    }
    q.key = key;
    // 투구는 투구 그림 자체를 물들여 더함 (명암이 그대로 남음) → 어두워진 만큼 세게
    q.alpha = part === 'helm' ? Math.min(1, style.alpha * ARMOR_SHINE.helmMul) : style.alpha;
    for (const s of q.sprs) s.setTexture(key).setTint(style.color);
  }

  /**
   * k = 빛이 있는 곳 (0 = 머리 위, 1 = 발아래, null = 쉬는 중). x, foot = 발 위치, height = 사람 키 (화면 픽셀).
   * place = 몸 그림과 똑같은 자리·크기로 맞추기 (장면 이름·뒤집기·숨쉬기까지)
   */
  update(k: number | null, x: number, foot: number, height: number, depth: number, place: (s: Phaser.GameObjects.Sprite, part: SweepPart) => void): void {
    if (k === null) {
      for (const q of this.parts.values()) for (const s of q.sprs) s.setVisible(false);
      return;
    }
    if (!this.parts.size) return;
    const u = height / 100;
    const y = foot - height * 1.12 + k * height * 1.26;
    const sl = ARMOR_SHINE.slant * u;
    const bw = height * 0.9;
    for (const b of this.bands) {
      const hw = b.w * u;
      b.g.clear().fillStyle(0xffffff).fillPoints([{ x: x - bw, y: y - hw + sl }, { x: x + bw, y: y - hw - sl }, { x: x + bw, y: y + hw - sl }, { x: x - bw, y: y + hw + sl }], true);
    }
    for (const [part, q] of this.parts) {
      q.sprs.forEach((s, i) => {
        place(s, part);
        s.setVisible(true).setAlpha(q.alpha * this.bands[i].a).setDepth(depth + (part === 'helm' ? 0.004 : 0.002) + i * 0.0001);
      });
    }
  }

  destroy(): void {
    for (const q of this.parts.values()) for (const s of q.sprs) s.destroy();
    for (const b of this.bands) b.g.destroy();
    this.parts.clear();
  }
}
