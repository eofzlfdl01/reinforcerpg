// 스킬·타격 이펙트 그림 (유저 요청: 이펙트 다듬기). 부드러운 빛 번짐이 있는 그라데이션으로 그린다.
// 게임 시작 때 한 번만 그리므로 실행 중 부담은 없다. 색은 쓰는 쪽에서 tint로 입힌다(흰색 기반).

import Phaser from 'phaser';
import { canvasTex, type Ctx } from './bossArt';

/** 원소별 파티클 텍스처 키 */
export const FX_TEX = {
  ember: 'fx_ember',
  shard: 'fx_shard',
  bubble: 'fx_bubble',
  star: 'fx_star',
} as const;

function softDot(c: Ctx, cx: number, cy: number, r: number, core = 0.35): void {
  const g = c.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(core, 'rgba(255,255,255,0.85)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.fill();
}

/** 기본 이펙트 텍스처를 새 그림으로 덮어쓴다 (키는 그대로라 쓰는 코드는 안 바뀜) */
export function makeFxArt(scene: Phaser.Scene, keys: { slash: string; ring: string; spark: string; projOrb: string }): void {
  // 베기 궤적: 칼끝이 가장 밝고 안쪽으로 부드럽게 사라지는 초승달 (0도 = 오른쪽)
  canvasTex(scene, keys.slash, 128, 128, (c) => {
    const cx = 64;
    const cy = 64;
    for (let i = 0; i < 18; i++) {
      const t = i / 17;
      const r = 30 + t * 30;
      c.strokeStyle = `rgba(255,255,255,${0.04 + Math.pow(t, 2.2) * 0.75})`;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(cx, cy, r, -1.0 + (1 - t) * 0.35, 1.0 - (1 - t) * 0.35);
      c.stroke();
    }
    // 가장자리 빛
    c.save();
    c.shadowColor = 'white';
    c.shadowBlur = 8;
    c.strokeStyle = 'rgba(255,255,255,0.95)';
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(cx, cy, 60, -0.95, 0.95);
    c.stroke();
    c.restore();
  });

  // 충격파: 바깥이 밝고 안쪽으로 번지는 고리
  canvasTex(scene, keys.ring, 128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 30, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.18)');
    g.addColorStop(0.88, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.94, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(64, 64, 64, 0, Math.PI * 2);
    c.fill();
  });

  // 불꽃 알갱이: 부드러운 빛 점
  canvasTex(scene, keys.spark, 16, 16, (c) => softDot(c, 8, 8, 8, 0.2));

  // 마법 구슬 탄: 밝은 심 + 넓은 빛 번짐 + 꼬리
  canvasTex(scene, keys.projOrb, 24, 24, (c) => {
    softDot(c, 12, 12, 12, 0.15);
    softDot(c, 12, 12, 5.5, 0.5);
  });

  // ─ 원소별 파티클 ─
  // 불씨: 위가 뾰족한 불꽃 조각
  canvasTex(scene, FX_TEX.ember, 16, 24, (c) => {
    const g = c.createRadialGradient(8, 16, 0, 8, 14, 10);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(8, 1);
    c.quadraticCurveTo(15, 12, 13, 18);
    c.quadraticCurveTo(8, 24, 3, 18);
    c.quadraticCurveTo(1, 12, 8, 1);
    c.fill();
  });
  // 얼음 조각: 각진 결정
  canvasTex(scene, FX_TEX.shard, 12, 20, (c) => {
    c.save();
    c.shadowColor = 'white';
    c.shadowBlur = 4;
    c.fillStyle = 'rgba(255,255,255,0.9)';
    c.beginPath();
    c.moveTo(6, 1);
    c.lineTo(11, 9);
    c.lineTo(6, 19);
    c.lineTo(1, 9);
    c.closePath();
    c.fill();
    c.restore();
    c.fillStyle = 'rgba(255,255,255,1)';
    c.fillRect(5, 3, 2, 12);
  });
  // 독 거품: 속이 빈 방울
  canvasTex(scene, FX_TEX.bubble, 16, 16, (c) => {
    c.strokeStyle = 'rgba(255,255,255,0.95)';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(8, 8, 6, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.3)';
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.95)';
    c.fillRect(5, 4, 2, 2);
  });
  // 번개·빛 별: 십자 빛
  canvasTex(scene, FX_TEX.star, 20, 20, (c) => {
    softDot(c, 10, 10, 6, 0.3);
    const g = c.createLinearGradient(0, 10, 20, 10);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 9, 20, 2);
    const g2 = c.createLinearGradient(10, 0, 10, 20);
    g2.addColorStop(0, 'rgba(255,255,255,0)');
    g2.addColorStop(0.5, 'rgba(255,255,255,1)');
    g2.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g2;
    c.fillRect(9, 0, 2, 20);
  });
}
