// 임시 효과음: 소리 파일 없이 Web Audio로 합성한다. (Phase 4에서 정식 사운드로 교체)
// 브라우저는 첫 터치 전에는 소리를 막으므로 unlock()을 첫 터치에서 호출한다.

import { AUDIO } from '../data/audio';

type SfxName = keyof Omit<typeof AUDIO, 'master'>;

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private lastPlayed = new Map<string, number>();

  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = AUDIO.master;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 0.5;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  /** 같은 소리가 너무 촘촘히 겹치지 않게 */
  private gate(name: string, minGapMs: number): boolean {
    if (!this.ctx || this.ctx.state !== 'running') return false;
    const now = performance.now();
    const last = this.lastPlayed.get(name) ?? 0;
    if (now - last < minGapMs) return false;
    this.lastPlayed.set(name, now);
    return true;
  }

  private env(vol: number, attack: number, decay: number, at: number): GainNode {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    g.connect(this.master!);
    return g;
  }

  private tone(type: OscillatorType, f0: number, f1: number, vol: number, attack: number, decay: number, delay = 0) {
    const t = this.ctx!.currentTime + delay;
    const o = this.ctx!.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + attack + decay);
    o.connect(this.env(vol, attack, decay, t));
    o.start(t);
    o.stop(t + attack + decay + 0.05);
  }

  private noiseBurst(filter: BiquadFilterType, freq: number, q: number, vol: number, attack: number, decay: number, freqEnd?: number) {
    const t = this.ctx!.currentTime;
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx!.createBiquadFilter();
    f.type = filter;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + attack + decay);
    f.Q.value = q;
    src.connect(f);
    f.connect(this.env(vol, attack, decay, t));
    src.start(t);
    src.stop(t + attack + decay + 0.05);
  }

  private vol(name: SfxName): number {
    return AUDIO[name];
  }

  hit(): void {
    if (!this.gate('hit', 35)) return;
    const v = this.vol('hit');
    this.noiseBurst('lowpass', 2200, 1, v * 0.7, 0.002, 0.08);
    this.tone('sine', 140, 50, v, 0.002, 0.12);
  }

  heavyHit(): void {
    if (!this.gate('heavy', 60)) return;
    const v = this.vol('heavyHit');
    this.noiseBurst('lowpass', 1400, 1, v * 0.8, 0.002, 0.25, 200);
    this.tone('sine', 110, 32, v, 0.003, 0.3);
    this.tone('triangle', 70, 40, v * 0.6, 0.003, 0.25);
  }

  swing(): void {
    if (!this.gate('swing', 60)) return;
    this.noiseBurst('bandpass', 700, 2, this.vol('swing'), 0.03, 0.1, 2400);
  }

  whirlTick(): void {
    if (!this.gate('whirl', 100)) return;
    this.noiseBurst('bandpass', 500, 3, this.vol('whirl'), 0.04, 0.14, 1600);
  }

  gold(): void {
    if (!this.gate('gold', 50)) return;
    const v = this.vol('gold');
    this.tone('sine', 2100, 2000, v, 0.002, 0.09);
    this.tone('sine', 2800, 2700, v * 0.7, 0.002, 0.12, 0.05);
  }

  /** 강화석 드랍: 맑게 울리는 종소리 */
  stone(): void {
    if (!this.gate('stone', 100)) return;
    const v = this.vol('stone');
    this.tone('sine', 1320, 1318, v, 0.004, 1.4);
    this.tone('sine', 1980, 1976, v * 0.5, 0.004, 1.1, 0.02);
    this.tone('sine', 2640, 2636, v * 0.3, 0.004, 0.9, 0.04);
    this.tone('sine', 3960, 3950, v * 0.15, 0.004, 0.6, 0.15);
  }

  itemDrop(): void {
    if (!this.gate('itemDrop', 60)) return;
    this.tone('triangle', 300, 120, this.vol('itemDrop'), 0.002, 0.1);
  }

  pickup(): void {
    if (!this.gate('pickup', 60)) return;
    const v = this.vol('pickup');
    this.tone('square', 600, 600, v * 0.3, 0.002, 0.04);
    this.tone('square', 900, 900, v * 0.3, 0.002, 0.06, 0.05);
  }

  playerHurt(): void {
    if (!this.gate('hurt', 120)) return;
    const v = this.vol('playerHurt');
    this.tone('sawtooth', 220, 90, v * 0.4, 0.005, 0.15);
    this.noiseBurst('lowpass', 900, 1, v * 0.5, 0.002, 0.1);
  }

  levelUp(): void {
    if (!this.gate('levelUp', 300)) return;
    const v = this.vol('levelUp');
    [523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, v, 0.01, 0.5, i * 0.09));
  }

  shout(): void {
    if (!this.gate('shout', 150)) return;
    const v = this.vol('shout');
    this.tone('sawtooth', 130, 70, v * 0.5, 0.03, 0.5);
    this.noiseBurst('bandpass', 400, 1.5, v * 0.6, 0.03, 0.5, 200);
  }

  potion(): void {
    if (!this.gate('potion', 100)) return;
    const v = this.vol('potion');
    this.tone('sine', 300, 600, v, 0.01, 0.12);
    this.tone('sine', 350, 700, v * 0.7, 0.01, 0.12, 0.13);
  }

  denied(): void {
    if (!this.gate('denied', 400)) return;
    this.tone('square', 180, 150, this.vol('pickup') * 0.3, 0.005, 0.12);
  }

  monsterDeath(): void {
    if (!this.gate('death', 70)) return;
    const v = this.vol('monsterDeath');
    this.tone('sawtooth', 190, 55, v * 0.35, 0.01, 0.35);
    this.noiseBurst('lowpass', 600, 1, v * 0.4, 0.01, 0.3, 150);
  }
}

export const sfx = new Sfx();
