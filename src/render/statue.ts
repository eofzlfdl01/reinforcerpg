// 마을 동상: 정면 초상화 그림(몸·무기·투구·보조)을 겹쳐 쇠 색으로 물들이고 돌 받침 위에 세운다. 그림 파일을 더 받지 않음

import Phaser from 'phaser';
import type { RankRow } from '../core/rank';
import { HERO_SHEETS, heroBodyKey, heroHelmOf, heroLookOf, heroOffKey, weaponTierOf } from '../data/art';
import { STATUES } from '../data/rank';

/** 카메라가 확대해도 또렷하게 */
const RES = 2;
const W = 150;
const TOP = 26;
/** 받침 폭의 절반 */
const RX = 25;
const RY = 11;

const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

/** 사람 모습을 쇠 색으로. 그림이 없으면 null */
function figure(scene: Phaser.Scene, row: RankRow, place: number): { img: HTMLCanvasElement; foot: number; tall: number } | null {
  const sheet = HERO_SHEETS[row.cls];
  const P = sheet?.portrait;
  const g = row.gear;
  const body = heroBodyKey(row.cls, heroLookOf(g.armor), true);
  if (!P || !scene.textures.exists(body)) return null;
  const helm = heroHelmOf(g.helm);
  const keys = [
    body,
    g.weapon ? `hero_${row.cls}_p_w${weaponTierOf(g.weapon)}` : null,
    helm ? `hero_${row.cls}_p_helm${helm}` : null,
    heroOffKey(row.cls, g.offhand ? weaponTierOf(g.offhand) : 0, true),
  ];
  const img = document.createElement('canvas');
  img.width = P.frameW;
  img.height = P.frameH;
  const x = img.getContext('2d', { willReadFrequently: true })!;
  let top = P.frameH;
  for (const k of keys) {
    if (!k || !scene.textures.exists(k) || !scene.textures.get(k).has('idle_p_0')) continue;
    const f = scene.textures.getFrame(k, 'idle_p_0')!;
    x.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, f.cutWidth, f.cutHeight, f.x, f.y, f.cutWidth, f.cutHeight);
    if (k === body) top = f.y;
  }
  // 밝기만 남겨 어두운 곳 → 밝은 곳 쇠 색으로. 어두운 옷도 결이 보이게 가장 밝은 곳 기준으로 넓힘
  const d = x.getImageData(0, 0, img.width, img.height);
  const p = d.data;
  const lum = (i: number) => p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11;
  const hist = new Uint32Array(256);
  let n = 0;
  for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 128) (hist[Math.floor(lum(i))]++, n++);
  let hi = 255;
  for (let sum = 0; hi > 40 && (sum += hist[hi]) < n * 0.02; ) hi--;
  const [lo, mid, up] = STATUES.metal[place].map(rgb);
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const v = Math.min(1, lum(i) / hi) ** 0.7;
    const [a, b, t] = v < 0.5 ? [lo, mid, v * 2] : [mid, up, v * 2 - 1];
    for (let k = 0; k < 3; k++) p[i + k] = a[k] + (b[k] - a[k]) * t;
  }
  x.putImageData(d, 0, 0);
  return { img, foot: P.frameH - P.foot, tall: P.frameH - P.foot - top };
}

/** 돌기둥 한 단: 어두운 돌, 벽돌 줄눈, 자잘한 얼룩 */
function drum(g: CanvasRenderingContext2D, cx: number, bottom: number, h: number, rx: number, ry: number, rnd: () => number): void {
  const side = g.createLinearGradient(cx - rx, 0, cx + rx, 0);
  side.addColorStop(0, '#38332e');
  side.addColorStop(0.35, '#665e54');
  side.addColorStop(1, '#1c1916');
  g.save();
  g.beginPath();
  g.ellipse(cx, bottom, rx, ry, 0, 0, Math.PI);
  g.lineTo(cx - rx, bottom - h);
  g.ellipse(cx, bottom - h, rx, ry, 0, Math.PI, 0, true);
  g.closePath();
  g.fillStyle = side;
  g.fill();
  g.clip();
  g.strokeStyle = 'rgba(12,9,7,0.6)';
  g.lineWidth = 0.9;
  const rows = Math.max(1, Math.round(h / 9));
  for (let r = 0; r < rows; r++) {
    const y = bottom - (h * r) / rows;
    if (r) {
      g.beginPath();
      g.ellipse(cx, y, rx, ry, 0, 0, Math.PI);
      g.stroke();
    }
    for (let k = 0; k < 6; k++) {
      const t = ((k + (r % 2 ? 0.5 : 0.1)) / 6) * Math.PI;
      const x = cx + Math.cos(t) * rx;
      const yy = y + Math.sin(t) * ry;
      g.beginPath();
      g.moveTo(x, yy);
      g.lineTo(x, yy - h / rows);
      g.stroke();
    }
  }
  for (let k = 0; k < rx * h * 0.12; k++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.2)' : 'rgba(190,176,150,0.1)';
    g.fillRect(cx - rx + rnd() * rx * 2, bottom - h + rnd() * (h + ry), 1 + rnd() * 2, 0.8 + rnd());
  }
  g.restore();
  g.fillStyle = '#6e665b';
  g.strokeStyle = '#8f8575';
  g.lineWidth = 0.8;
  g.beginPath();
  g.ellipse(cx, bottom - h, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
}

/** place = 0·1·2 (금·은·동). row 가 없으면 받침만. 텍스처 키와 발밑 기준점, 그림 키(화면 픽셀) */
export function statueTexture(scene: Phaser.Scene, place: number, row: RankRow | null): { key: string; originY: number; scale: number; height: number } {
  const key = `statue_${place}`;
  const base = STATUES.base[place];
  const H = TOP + STATUES.height[place] + base + RY + 8;
  const had = scene.textures.exists(key);
  const tex = had ? (scene.textures.get(key) as Phaser.Textures.CanvasTexture) : scene.textures.createCanvas(key, W * RES, H * RES)!;
  const g = tex.getContext();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, W * RES, H * RES);
  g.setTransform(RES, 0, 0, RES, 0, 0);
  g.imageSmoothingQuality = 'high';
  const cx = W / 2;
  const floor = H - RY - 4;
  // 바닥 그림자 → 넓은 단 → 기둥
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.beginPath();
  g.ellipse(cx + 5, floor + 3, RX + 7, RY + 3, 0, 0, Math.PI * 2);
  g.fill();
  let seed = 7 + place;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  drum(g, cx, floor, 6, RX + 5, RY + 3, rnd);
  drum(g, cx, floor - 6, base - 6, RX, RY, rnd);
  // 쇠 명패에 몇 등인지
  const [, mid, up] = STATUES.metal[place];
  const py = floor - 6 - (base - 6) / 2 + RY - 1;
  g.fillStyle = mid;
  g.strokeStyle = up;
  g.lineWidth = 1;
  g.beginPath();
  g.arc(cx, py, 6.5, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = '#160e08';
  g.font = 'bold 10px serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(place + 1), cx, py + 0.5);
  const f = row && figure(scene, row, place);
  if (f) {
    const k = STATUES.height[place] / f.tall;
    g.drawImage(f.img, cx - (f.img.width * k) / 2, floor - base + 3 - f.foot * k, f.img.width * k, f.img.height * k);
  }
  tex.refresh();
  return { key, originY: floor / H, scale: 1 / RES, height: f ? STATUES.height[place] + base : base + RY };
}
