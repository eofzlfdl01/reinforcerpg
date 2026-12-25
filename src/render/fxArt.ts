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
export function makeFxArt(scene: Phaser.Scene, keys: { slash: string; ring: string; spark: string }): void {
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
  makeSigils(scene);
}

/** 별 모양 꼭짓점 잇기 */
function star(c: Ctx, cx: number, cy: number, r: number, n: number, step: number, rot = -Math.PI / 2): void {
  c.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = rot + ((i * step) % n) * ((Math.PI * 2) / n);
    c[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  c.stroke();
}

/** 바닥 문양(신성·마력·저주·조준)과 몹 머리 위 표시. 문양은 흰색으로 그려 쓰는 쪽에서 색을 입힌다 */
function makeSigils(scene: Phaser.Scene): void {
  const S = 256;
  const H = S / 2;
  const glow = (c: Ctx, blur: number, w: number, a = 1) => {
    c.shadowColor = 'white';
    c.shadowBlur = blur;
    c.lineWidth = w;
    c.strokeStyle = c.fillStyle = `rgba(255,255,255,${a})`;
    c.lineCap = 'round';
  };
  const circle = (c: Ctx, r: number) => {
    c.beginPath();
    c.arc(H, H, r, 0, Math.PI * 2);
    c.stroke();
  };
  /** 룬 글자처럼 보이는 짧은 획들을 원 둘레에 */
  const runes = (c: Ctx, r: number, n: number, size: number, seed: number) => {
    let q = seed;
    const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
      c.save();
      c.translate(H, H);
      c.rotate((i / n) * Math.PI * 2);
      c.translate(0, -r);
      c.beginPath();
      c.moveTo(0, -size);
      c.lineTo(0, size);
      for (let k = 0; k < 2; k++) {
        const y = (rnd() - 0.6) * size;
        c.moveTo(0, y);
        c.lineTo((rnd() < 0.5 ? -1 : 1) * size * 0.75, y + (rnd() - 0.2) * size);
      }
      c.stroke();
      c.restore();
    }
  };

  // 부드러운 빛 (불 바닥·망치 둘레)
  canvasTex(scene, 'fx_glow', 128, 128, (c) => softDot(c, 64, 64, 64, 0.12));
  // 화살이 지나간 빛줄기: 왼쪽 끝에서 사라지고 오른쪽(촉)으로 갈수록 또렷, 위아래로 부드럽게
  canvasTex(scene, 'fx_streak', 128, 16, (c) => {
    const im = c.createImageData(128, 16);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 128; x++) {
      const k = (x + 0.5) / 128;
      const v = (y + 0.5 - 8) / 8;
      const w = 0.12 + 0.4 * k;
      const a = k ** 1.7 * Math.min(1, (1 - k) * 9) * Math.exp(-((v / w) ** 2) * 1.6);
      im.data.set([255, 255, 255, Math.round(255 * a)], (y * 128 + x) * 4);
    }
    c.putImageData(im, 0, 0);
  });
  // 빛으로 된 방패 (응징의 오라): 가장자리가 밝고 속은 비침, 가운데 십자
  canvasTex(scene, 'fx_ward', 128, 128, (c) => {
    const shape = (k: number) => {
      c.beginPath();
      c.moveTo(64 - 40 * k, 60 - 40 * k);
      c.quadraticCurveTo(64 - 18 * k, 60 - 42 * k, 64, 60 - 50 * k);
      c.quadraticCurveTo(64 + 18 * k, 60 - 42 * k, 64 + 40 * k, 60 - 40 * k);
      c.bezierCurveTo(64 + 42 * k, 60 + 8 * k, 64 + 26 * k, 60 + 38 * k, 64, 60 + 58 * k);
      c.bezierCurveTo(64 - 26 * k, 60 + 38 * k, 64 - 42 * k, 60 + 8 * k, 64 - 40 * k, 60 - 40 * k);
      c.closePath();
    };
    const g = c.createRadialGradient(64, 58, 6, 64, 62, 58);
    g.addColorStop(0, 'rgba(255,255,255,0.1)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.2)');
    g.addColorStop(1, 'rgba(255,255,255,0.6)');
    c.fillStyle = g;
    shape(1);
    c.fill();
    c.shadowColor = 'white';
    c.lineJoin = 'round';
    c.shadowBlur = 9;
    c.strokeStyle = 'rgba(255,255,255,0.95)';
    c.lineWidth = 3;
    shape(1);
    c.stroke();
    c.shadowBlur = 3;
    c.strokeStyle = 'rgba(255,255,255,0.4)';
    c.lineWidth = 1.5;
    shape(0.8);
    c.stroke();
    // 끝이 뾰족한 십자
    c.shadowBlur = 8;
    c.fillStyle = 'rgba(255,255,255,0.9)';
    for (const [y, rot, up, down] of [[60, 0, 28, 40], [48, Math.PI / 2, 20, 20]] as const) {
      c.save();
      c.translate(64, y);
      c.rotate(rot);
      c.beginPath();
      c.moveTo(0, -up);
      c.lineTo(4.5, 0);
      c.lineTo(0, down);
      c.lineTo(-4.5, 0);
      c.fill();
      c.restore();
    }
  });
  // 신성: 햇살이 뻗는 십자
  canvasTex(scene, 'fx_sigil_holy', S, S, (c) => {
    glow(c, 10, 3);
    circle(c, 112);
    glow(c, 6, 1.5, 0.8);
    circle(c, 100);
    circle(c, 46);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const long = i % 6 === 0;
      c.save();
      c.translate(H, H);
      c.rotate(a);
      c.globalAlpha = long ? 1 : i % 2 ? 0.35 : 0.65;
      c.beginPath();
      c.moveTo(0, -(long ? 98 : 88));
      c.lineTo(long ? 9 : 4, -48);
      c.lineTo(long ? -9 : -4, -48);
      c.fill();
      c.restore();
    }
    glow(c, 12, 1);
    c.fillRect(H - 5, H - 36, 10, 72);
    c.fillRect(H - 26, H - 16, 52, 10);
  });
  // 마력: 겹친 삼각별과 룬
  canvasTex(scene, 'fx_sigil_arcane', S, S, (c) => {
    glow(c, 10, 3);
    circle(c, 114);
    glow(c, 6, 1.6, 0.9);
    circle(c, 90);
    star(c, H, H, 90, 7, 3);
    circle(c, 34);
    glow(c, 5, 2.4);
    runes(c, 102, 14, 7, 77);
    softDot(c, H, H, 26, 0.1);
  });
  // 저주: 안으로 휘어드는 가시와 거꾸로 선 별
  canvasTex(scene, 'fx_sigil_curse', S, S, (c) => {
    glow(c, 12, 4);
    circle(c, 108);
    glow(c, 6, 1.8, 0.85);
    star(c, H, H, 82, 5, 2, Math.PI / 2);
    circle(c, 82);
    for (let i = 0; i < 12; i++) {
      c.save();
      c.translate(H, H);
      c.rotate((i / 12) * Math.PI * 2);
      c.beginPath();
      c.moveTo(-9, -110);
      c.quadraticCurveTo(2, -96, 12, -78);
      c.quadraticCurveTo(10, -98, 9, -110);
      c.fill();
      c.restore();
    }
    glow(c, 5, 2.2);
    runes(c, 95, 10, 6, 13);
  });
  // 집중·정조준: 조준 고리
  canvasTex(scene, 'fx_reticle', S, S, (c) => {
    glow(c, 9, 4);
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.arc(H, H, 100, i * (Math.PI / 2) + 0.28, (i + 1) * (Math.PI / 2) - 0.28);
      c.stroke();
      c.save();
      c.translate(H, H);
      c.rotate(i * (Math.PI / 2));
      c.beginPath();
      c.moveTo(0, -120);
      c.lineTo(8, -88);
      c.lineTo(0, -58);
      c.lineTo(-8, -88);
      c.fill();
      c.restore();
    }
    glow(c, 6, 1.6, 0.7);
    circle(c, 74);
  });

  // ─ 몹 머리 위 표시 ─ (색까지 그림)
  const mark = (key: string, color: string, dark: string, draw: (c: Ctx) => void) =>
    canvasTex(scene, key, 52, 52, (c) => {
      const g = c.createRadialGradient(26, 26, 4, 26, 26, 26);
      g.addColorStop(0, dark);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 52, 52);
      c.shadowColor = color;
      c.shadowBlur = 8;
      c.fillStyle = c.strokeStyle = color;
      c.lineWidth = 3.5;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      draw(c);
      c.shadowBlur = 0;
    });
  // 쇠약: 아래로 꺾인 겹화살
  mark('fx_mark_weaken', '#c890ff', 'rgba(50,10,80,0.75)', (c) => {
    for (const y of [12, 23]) {
      c.beginPath();
      c.moveTo(13, y);
      c.lineTo(26, y + 13);
      c.lineTo(39, y);
      c.stroke();
    }
  });
  // 생명 흡수: 핏방울
  mark('fx_mark_siphon', '#ff5048', 'rgba(70,5,5,0.75)', (c) => {
    c.beginPath();
    c.moveTo(26, 8);
    c.bezierCurveTo(36, 22, 39, 27, 38, 33);
    c.arc(26, 32, 12, 0.08, Math.PI - 0.08);
    c.bezierCurveTo(13, 27, 16, 22, 26, 8);
    c.fill();
    c.shadowBlur = 0;
    c.fillStyle = 'rgba(255,220,210,0.85)';
    c.beginPath();
    c.ellipse(21, 32, 2.6, 5, 0.3, 0, Math.PI * 2);
    c.fill();
  });
  // 공포: 소리 지르는 해골
  mark('fx_mark_fear', '#e8dcff', 'rgba(40,10,70,0.8)', (c) => {
    c.beginPath();
    c.arc(26, 22, 13, Math.PI * 0.86, Math.PI * 0.14);
    c.lineTo(35, 34);
    c.lineTo(32, 43);
    c.lineTo(20, 43);
    c.lineTo(17, 34);
    c.closePath();
    c.fill();
    c.shadowBlur = 0;
    c.fillStyle = '#1c0a30';
    c.beginPath();
    c.ellipse(20.5, 22, 3.6, 4.6, 0.2, 0, Math.PI * 2);
    c.ellipse(31.5, 22, 3.6, 4.6, -0.2, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(26, 36, 3.6, 5.2, 0, 0, Math.PI * 2);
    c.fill();
  });
}
