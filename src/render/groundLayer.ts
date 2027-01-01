// 바닥에 눕힌 그림 층: 위에서 내려다본 그림을 땅 위에 원하는 방향으로 놓는다.
// 층 전체를 세로로 절반 눌러 두면 그 안에서는 땅을 똑바로 내려다보는 것과 같다 (돌리기·늘이기를 마음대로).

import Phaser from 'phaser';
import { ISO_UNIT, isoX, isoY } from './iso';

export class GroundLayer {
  private box: Phaser.GameObjects.Container;
  private pool: Phaser.GameObjects.Image[] = [];

  constructor(private scene: Phaser.Scene, depth: number) {
    this.box = scene.add.container(0, 0).setDepth(depth).setScale(1, 0.5);
  }

  take(key: string, frame = 0): Phaser.GameObjects.Image {
    let img = this.pool.pop();
    if (!img) {
      img = this.scene.make.image({ key, add: false });
      this.box.add(img);
    }
    return img.setTexture(key, frame).setOrigin(0.5).setAlpha(1).clearTint().setVisible(true);
  }

  release(img: Phaser.GameObjects.Image): void {
    this.pool.push(img.setVisible(false));
  }

  destroy(): void {
    this.box.destroy(true);
  }

  /** 땅 위의 자리와 방향 (월드 라디안) */
  static at(img: Phaser.GameObjects.Image, x: number, y: number, angle: number): Phaser.GameObjects.Image {
    return img.setPosition(isoX(x, y), isoY(x, y) * 2).setRotation(angle + Math.PI / 4);
  }

  /** 반지름 r 짜리 원 그림 (pad = 그림 반쪽이 반지름의 몇 배) */
  static disc(img: Phaser.GameObjects.Image, x: number, y: number, r: number, pad: number, angle = 0): Phaser.GameObjects.Image {
    return GroundLayer.at(img, x, y, angle).setScale((r * ISO_UNIT * pad * 2) / img.width);
  }
}
